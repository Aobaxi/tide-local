'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {once} = require('node:events');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const vm = require('node:vm');

process.env.TIDE_TEST_PORT = '0';
process.env.TIDE_OLLAMA = path.join(__dirname, 'missing-ollama.exe');
process.env.OLLAMA_MODELS = path.join(__dirname, 'missing-models');
process.env.TIDE_PAUSE_APPS = '';

test('隔离工作区', async t => {
  const {server, dir} = require('./server.cjs');
  t.after(() => {
    server.close();
    assert.equal(path.dirname(dir), path.resolve(os.tmpdir()));
    assert.match(path.basename(dir), /^tide-check-[A-Za-z0-9_-]+$/);
    fs.rmSync(dir, {recursive:true});
  });
  if (!server.listening) await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const get = route => fetch(url + route, {headers:{'X-Tide':'local'}});
  const post = (route, body) => fetch(url + route, {
    method:'POST', headers:{'X-Tide':'local'},
    body:Buffer.isBuffer(body) ? body : JSON.stringify(body)
  });
  const state = vm.runInNewContext(fs.readFileSync('public/content.js','utf8') + '\ninitial()');

  await t.test('首页、脚本、样式与图像', async () => {
    const homepage = await (await get('/')).text();
    assert.match(homepage, /Tide/);
    const scripts = new vm.Script((await Promise.all(
      Array.from(homepage.matchAll(/src="([^"]+)"/g), async ([,file]) => {
        const r = await get(file);
        assert.equal(r.status, 200, file);
        return r.text();
      })
    )).join('\n;\n'));
    assert.ok(scripts);
    for (const name of ['logo.svg','coast.png','objects.png','shell.css','pages.css']) {
      const r = await get('/'+name);
      assert.equal(r.status,200,name);
      assert.ok((await r.arrayBuffer()).byteLength > 0);
    }
    assert.equal(state.items[0].kind, 'note');
    assert.ok(state.projects.some(x => x.id === state.items[0].project));
  });

  await t.test('新建、过期版本冲突、历史快照与重读', async () => {
    assert.deepEqual(await (await get('/workspace')).json(), {rev:0});
    assert.equal((await post('/workspace',state)).status,200);
    assert.equal((await post('/workspace',state)).status,409);
    state.rev=1;
    state.items[0].title='阅读清单';
    assert.deepEqual(await (await post('/workspace',state)).json(), {rev:2});
    assert.equal((await (await get('/workspace')).json()).items[0].title,'阅读清单');
    const history=path.join(dir,'history');
    const [snapshot]=fs.readdirSync(history);
    const previous=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(history,snapshot))));
    assert.equal(previous.rev,1);
    assert.notEqual(previous.items[0].title,'阅读清单');
  });

  await t.test('本地模型缺失时返回可理解的提示', async () => {
    assert.equal((await (await get('/status')).json()).installed,false);
    const r=await post('/chat',{messages:[{role:'user',content:'你好'}]});
    assert.equal(r.status,400);
    assert.match((await r.json()).error,/Ollama/);
  });

  await t.test('纯文本、DOCX、PDF 和空文件', async () => {
    const venv=path.join(__dirname,'.venv','Scripts','python.exe');
    const python=process.env.TIDE_PYTHON || (fs.existsSync(venv)?venv:'python');
    const docx=execFileSync(python,['-B','-c',[
      'import io,sys,zipfile',
      'b=io.BytesIO()',
      'with zipfile.ZipFile(b,"w") as z:',
      ' z.writestr("word/document.xml",\'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>春潮</w:t></w:r></w:p></w:body></w:document>\')',
      'sys.stdout.buffer.write(b.getvalue())'
    ].join('\n')],{windowsHide:true});
    const extract=async (ext,b) => (await post('/extract?type='+ext,b)).json();
    assert.equal((await extract('docx',docx)).text,'春潮');
    assert.equal((await extract('txt',Buffer.from('潮汐'))).text,'潮汐');
    assert.match((await extract('pdf',pdfFixture())).text,/Tide 317/);
    assert.ok((await extract('txt',Buffer.alloc(0))).error);
  });
});

function pdfFixture() {
  const stream='BT /F1 12 Tf 50 90 Td (Tide 317) Tj ET\n';
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'
  ];
  let pdf='%PDF-1.4\n', xref='xref\n0 6\n0000000000 65535 f \n';
  for (const [i,body] of objects.entries()) {
    xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';
    pdf+=(i+1)+' 0 obj\n'+body+'\nendobj\n';
  }
  return Buffer.from(pdf+xref+'trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n'+pdf.length+'\n%%EOF\n');
}
