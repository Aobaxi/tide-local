'use strict';
const fs=require('fs'), http=require('http'), path=require('path'),os=require('os'),zlib=require('zlib'),{spawn}=require('child_process');
const engine=require('./engine.cjs');
const testPort=process.env.TIDE_TEST_PORT;
const port=testPort?Number(testPort):18436;
const icons=require('./icons.cjs');
const root=__dirname,dir=testPort?fs.mkdtempSync(path.join(os.tmpdir(),'tide-check-')):path.join(root,'data');
fs.mkdirSync(dir,{recursive:true});
const file=path.join(dir,'workspace.json');
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'};
const assets={'/':'public/index.html','/marked.js':'node_modules/marked/marked.min.js','/clean.js':'node_modules/dompurify/dist/purify.min.js'};
for (const f of ['coast.png','objects.png','shell.css','pages.css','app.js','logo.svg','render.js','events.js','chat.js','content.js'])assets['/'+f]='public/'+f;
function send(res,obj,status=200){
  if(res.destroyed)return;
  if(!res.headersSent)res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(obj));
}
async function body(req,max){
  let size=0,parts=[];
  for await(const part of req){size+=part.length;if(size>max)throw Error('内容太大，请拆分后重试。');parts.push(part)}
  return Buffer.concat(parts);
}
function extract(ext,buf){
  return new Promise((resolve,reject)=>{
    if(!['txt','docx','pdf','csv','md','js','py','json','log','ts','css','html','tex'].includes(ext))return reject(Error('不支持这个文件格式。'));
    const venv=path.join(root,'.venv','Scripts','python.exe');
    const python=process.env.TIDE_PYTHON||(fs.existsSync(venv)?venv:'python');
    const proc=spawn(python,['-B',path.join(root,'read.py'),ext],{windowsHide:true,timeout:24000,stdio:['pipe','pipe','ignore']});
    proc.stdin.on('error',()=>{});proc.on('error',()=>reject(Error('文档读取工具不可用。')));
    let out='';proc.stdout.setEncoding('utf8').on('data',v=>out+=v);
    proc.on('close',()=>{try{const r=JSON.parse(out);if(r.text)return resolve(r);reject(Error(r.error))}catch{reject(Error('文件无法解析或处理超时，请导入较小的文件。'))}});
    proc.stdin.end(buf);
  })
}
function read(){return fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{rev:0}}
function save(data,res){
  const prev=read();
  if(data.rev!==prev.rev)return send(res,{error:'另一页面已经修改了内容。请刷新后再试。'},409);
  if(!data.prefs||!Array.isArray(data.items)||!Array.isArray(data.projects)||!Array.isArray(data.tools))throw Error('无效的工作区。');
  const str=JSON.stringify({...data,rev:prev.rev+1}),tmp=file+'.'+Date.now()+'.tmp';
  if(prev.rev>0){
    const copy=path.join(dir,'history');fs.mkdirSync(copy,{recursive:true});
    const old=fs.readFileSync(file),bak=path.join(copy,Date.now()+'-'+prev.rev+'.json.gz');
    fs.writeFileSync(bak,zlib.gzipSync(old,{level:1}),{flag:'wx'});
    if(!zlib.gunzipSync(fs.readFileSync(bak)).equals(old))throw Error('备份校验失败');
  }
  fs.writeFileSync(tmp,str,{flag:'wx',flush:true});
  if(fs.readFileSync(tmp,'utf8')!==str)throw Error('写入校验失败');
  fs.renameSync(tmp,file);
  if(fs.readFileSync(file,'utf8')!==str)throw Error('保存校验失败');
  send(res,{rev:prev.rev+1});
}
const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  const host='127.0.0.1:'+server.address().port;
  if(req.headers.host!==host||(req.headers.origin&&req.headers.origin!=='http://'+host))return send(res,{},403);
  try{
    const u=new URL(req.url,'http://'+host),route=u.pathname;
    if(req.method==='GET'&&route==='/icons.js'){
      res.writeHead(200,{'Content-Type':'text/javascript','Content-Length':icons.length});return res.end(icons);
    }
    if(req.method==='GET'&&Object.hasOwn(assets,route)){
      const name=assets[route];
      const asset=route==='/marked.js'?path.resolve(path.dirname(require.resolve('marked')),'../marked.min.js'):
                  route==='/clean.js'?path.join(path.dirname(require.resolve('dompurify')),'purify.min.js'):path.join(root,name);
      const data=fs.readFileSync(asset);
      res.writeHead(200,{'Content-Type':types[name.split('.').pop()],'Content-Length':data.length});return res.end(data)
    }
    if(req.method==='GET'&&route==='/status')return send(res,{app:'tide-workspace',...engine.status()});
    if(req.headers['x-tide']!=='local')return send(res,{},403);
    if(req.method==='GET'&&route==='/workspace')return send(res,read());
    if(req.method==='POST'){
      if(route==='/workspace')return save(JSON.parse(await body(req,36*1024*1024)),res);
      if(route==='/extract')return send(res,await extract(u.searchParams.get('type'),await body(req,16*1024*1024)));
      if(route==='/chat')return await engine.chat(req,res,JSON.parse(await body(req,100000)));
    }
    send(res,{},404)
  }catch(e){send(res,{error:e.message||'服务异常，请稍后再试。'},400)}
});
server.on('error',e=>{console.error(e.message);process.exitCode=1});
server.listen(port,'127.0.0.1',()=>{if(!testPort)console.log('Tide http://127.0.0.1:'+port)});
module.exports={server,dir};
process.on('exit',engine.shutdown);
process.once('SIGINT',()=>process.exit(0));
