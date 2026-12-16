const fs=require('fs'), os=require('os'),path=require('path'), net=require('net');
const {spawn,execFile}=require('child_process');
const home=os.homedir(), exe=process.env.TIDE_OLLAMA||path.join(process.env.LOCALAPPDATA||path.join(home,'AppData/Local'),'Programs/Ollama/ollama.exe');
const origin=process.env.OLLAMA_MODELS||path.join(home,'.ollama/models');
const models=fs.existsSync(origin)?fs.realpathSync(origin):origin;
const model='qwen2.5:3b';
let child,base,startup,idle,busy=false;
const sleep=t=>new Promise(r=>setTimeout(r,t));
function status(){
  return {model,installed:fs.existsSync(exe)&&fs.existsSync(path.join(models,'manifests/registry.ollama.ai/library/qwen2.5/3b')),busy,running:!!child};
}
async function checkGame(){
  const pause=(process.env.TIDE_PAUSE_APPS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  if(!pause.length)return;
  const processes=await new Promise(done=>execFile('tasklist.exe',['/FO','CSV','/NH'],{windowsHide:true,timeout:5000},(err,out)=>done(err?'':out)));
  if(processes.split(/\r?\n/).some(row=>pause.includes(row.split('"')[1]?.toLowerCase())))throw Error('已按设置暂停本地推理，请关闭指定程序后重试。');
}
function shutdown(){
  if(child){child.kill();child=null;base=null}
}
async function start(){
  if(base&&child) return base;
  if(startup)return startup;
  startup=(async()=>{
    if(!status().installed) throw Error('没找到本机的 Qwen 2.5 3B，请检查 Ollama 和模型文件。');
    const port=await new Promise((resolve,reject)=>{
      const s=net.createServer();s.on('error',reject).listen(0,'127.0.0.1',()=>{const port=s.address().port;s.close(()=>resolve(port))})
    });
    const target='http://127.0.0.1:'+port;
    const proc=spawn(exe,['serve'],{windowsHide:true,stdio:'ignore',env:{...process.env,OLLAMA_NOPRUNE:'1',OLLAMA_MODELS:models,OLLAMA_HOST:'127.0.0.1:'+port,OLLAMA_NO_CLOUD:'1',OLLAMA_NUM_PARALLEL:'1',OLLAMA_MAX_LOADED_MODELS:'1',OLLAMA_KEEP_ALIVE:'45s'}});
    child=proc;
    function clear(){if(child===proc){child=null;base=null}}
    proc.on('exit',clear);proc.on('error',clear);
    for(let i=0;i<70&&child===proc;i++){
      try{
        const m=await fetch(target+'/api/tags',{signal:AbortSignal.timeout(1500)}).then(r=>r.json());
        if(m.models?.some(x=>x.name===model)){base=target;return base}
      }catch{}
      await sleep(240);
    }
    if(child===proc){proc.kill();clear()}
    throw Error('本地模型暂时无法启动，请稍后重试。');
  })();
  try{return await startup}finally{startup=null}
}
async function chat(req,res,data){
  if(busy)throw Error('本地模型正在回复，请稍后再试。');
  if(!Array.isArray(data.messages)||data.messages.length<1||data.messages.length>32||data.messages.some(x=>!['system','user','assistant'].includes(x.role)||typeof x.content!=='string'||!x.content.trim()))throw Error('消息格式不正确');
  busy=true;clearTimeout(idle);
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),240000);
  res.on('close',()=>ctrl.abort());
  try{
    await checkGame();
    const url=await start();
    const r=await fetch(url+'/api/chat',{method:'POST',signal:ctrl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({
      model,stream:true,messages:data.messages.map(({role,content})=>({role,content})),keep_alive:'45s',
      options:{num_ctx:4096,num_predict:1000,num_thread:4,temperature:data.creative?0.76:0.35}
    })});
    if(!r.ok){
      const description=(await r.text()).slice(0,600);
      if(/memory|allocat/i.test(description))throw Error('本机可用内存不足，请释放约 3 GB 后重试。');
      throw Error('模型加载失败。请检查本机内存和 Ollama。'+description.slice(0,150));
    }
    res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8'});
    for await(const chunk of r.body){if(res.destroyed)break;res.write(chunk)}
    res.end();
  }catch(e){
    if(ctrl.signal.aborted)throw Error('回复超时，试着把问题分成两段。');
    throw e
  }finally{
    busy=false;clearTimeout(timer);idle=setTimeout(shutdown,90000);idle.unref();
  }
}
module.exports={chat,status,shutdown};
