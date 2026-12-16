'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)],main=$('#main'),modal=$('#modal'),menu=$('#menu');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico=(n,size=18,cls='')=>'<svg aria-hidden="true" class="ico '+cls+'" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(glyphs[n]||glyphs.FileText)+'</svg>';
const button=(a,inside,cls='',title='')=>`<button type="button" class="${cls}" data-act="${esc(a)}" ${title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':''}>${inside}</button>`;
const ib=(act,icon,label,cls='',s=18)=>button(act,ico(icon,s),'ib '+cls,label);
const uid=()=>crypto.randomUUID();
const get=(arr,id)=>arr.find(x=>x.id===id),item=id=>get(db.items,id),project=id=>get(db.projects,id),tool=id=>get(db.tools,id);
const baseHeaders={'X-Tide':'local'};
const system=matchMedia('(prefers-color-scheme:dark)'),mobile=matchMedia('(max-width: 790px)');
const model='Qwen 2.5 3B';
let db,page='home',target='',theme=localStorage.tideSkin||'system',filter='all',query='',draft='',agent='',group='',refs=[],active=null,readMode='',dialogCtx=null,searchIdx=0,progress=0,errorSaving='',focusOrigin,uploadMode;
function dark(){return theme==='dark'||theme==='system'&&system.matches}
function skin(){document.documentElement.dataset.skin=dark()?'dark':'light';localStorage.tideSkin=theme;$$('[data-act="theme"]').forEach(b=>b.innerHTML=ico(dark()?'Moon':'Sun',19))}
skin();system.onchange=skin;
if(localStorage.tideCompact==='yes')document.body.classList.add('compact');
let toastTimer;
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('visible'),3000)}
async function api(url,body){
 const r=await fetch(url,{headers:baseHeaders,...(body===undefined?{}:{method:'POST',body:body instanceof File?body:JSON.stringify(body)})});
 const j=await r.json();if(!r.ok||j.error)throw Error(j.error||'服务暂不可用');return j
}
let queue=Promise.resolve();
function save(){
 progress++;
 const data=JSON.stringify(db);
 queue=queue.then(async()=>{
  const state=JSON.parse(data);state.rev=db.rev;
  try{
   const r=await api('/workspace',state);if(r.rev!==state.rev+1)throw Error('保存失败');
   db.rev=r.rev;errorSaving='';$('#warn')?.remove()
  }catch(e){errorSaving=e.message;warn()}finally{progress--}
 });return queue
}
function warn(){
 if(!$('#warn'))document.body.insertAdjacentHTML('beforeend','<div id="warn"></div>');
 $('#warn').innerHTML='更改未保存。'+esc(errorSaving)+' '+button('retrySave','重试')+button('backup','导出备份')
}
function exportFile(name,content,type='text/plain'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}));a.download=name.replace(/[\\/:*?"<>|]/g,'-');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function md(s){
 return DOMPurify.sanitize(marked.parse(s||'',{breaks:true}),{ALLOWED_TAGS:['p','br','strong','b','em','del','code','pre','table','tbody','thead','td','th','tr','ul','ol','li','blockquote','h1','h2','h3','h4','hr','sup','sub','i'],ALLOW_DATA_ATTR:false,ALLOW_ARIA_ATTR:false,ALLOWED_ATTR:[]})
}
function closeMenu(){menu.hidden=true;menu.innerHTML=''}
function openMenu(b,content){
 const same=!menu.hidden&&menu.anchor===b;closeMenu();if(same)return;
 menu.anchor=b;menu.innerHTML=content;menu.hidden=false;
 const r=b.getBoundingClientRect(),w=menu.offsetWidth,h=menu.offsetHeight;
 menu.style.left=Math.max(10,Math.min(innerWidth-w-10,r.left+w<=innerWidth-8?r.left:r.right-w))+'px';
 menu.style.top=Math.max(10,r.bottom+h+10>innerHeight?r.top-6-h:r.bottom+6)+'px';
 if(b.matches(':focus-visible'))menu.querySelector('button')?.focus()
}
function menuBtn(a,i,t,end='',cls=''){return button(a,ico(i,17)+'<span>'+esc(t)+'</span>'+end,'mi '+cls)}
function popup(title,body,foot='',size=''){
 closeMenu();modal.className=size;
 modal.innerHTML=`<div class="dh"><h2 id="dialogTitle">${esc(title)}</h2>${ib('cancel','X','关闭')}</div><div class="db">${body}</div>${foot?'<footer>'+foot+'</footer>':''}`;
 modal.setAttribute('aria-labelledby','dialogTitle');
 if(!modal.open)modal.showModal();
 const el=modal.querySelector('[autofocus]')||modal.querySelector('input:not([type=hidden]),textarea');if(el)el.focus()
}
function dismiss(){closeMenu();modal.close();modal.innerHTML='';dialogCtx=null}
function route(){const [to,id='']=location.hash.slice(1).split('/');page=to||'home';target=id;
 if(!Object.hasOwn(pages,page)&&!(page==='thread'&&item(id)?.kind==='chat')&&!(page==='project'&&project(id)))page='home';
 if(page==='search')page='home';
 filter='all';query='';draft='';refs=[];agent='';group='';
 if(page==='thread'){group=item(id).project;agent=item(id).agent||'';const p=item(id).pending;if(p&&localStorage.getItem(draftKey())===null){draft=p.draft;refs=p.refs}}
 if(page==='project')group=id;
 try{const d=JSON.parse(localStorage.getItem(draftKey()));if(d){draft=d.draft||'';if(page!=='thread'){agent=tool(d.agent)?.id||'';group=project(d.group)?.id||group}refs=d.refs||[]}}catch{}
 document.body.classList.remove('sidebar','focus');main.inert=false;dismiss();render();main.scrollTop=0
}
function go(page,id=''){const hash='#'+page+(id?'/'+id:'');if(location.hash===hash)route();else{history.pushState(null,'',hash);route()}}
function draftKey(){return 'tide-draft-'+page+'-'+target}
function remember(){
 try{if(!draft&&!agent&&!group&&!refs.length)localStorage.removeItem(draftKey());else localStorage.setItem(draftKey(),JSON.stringify({draft,agent,group,refs}))}
 catch{toast('草稿过大，请先保存到知识库。')}
}
function focusInput(){const t=$('#ask');if(t){t.focus();t.setSelectionRange(t.value.length,t.value.length)}}
function newChat(projectId='',agentId=''){
 go('home');if(draft.trim()||refs.length){const old=draft||'请阅读附件。';const now=Date.now();
 db.items.unshift({kind:'chat',id:uid(),agent,project:group,title:'草稿 · '+old.slice(0,24),messages:[],pending:{draft,refs},updated:now});save();toast('原草稿已保留在对话记录中')}
 refs=[];group=projectId;draft='';agent=agentId;remember();render();focusInput()
}
function selectTool(id){
 if(page!=='home')go('home');dismiss();agent=id;remember();refreshComposer();focusInput()
}
window.onhashchange=()=>{if(db)route()};
window.addEventListener('focus',async()=>{
 if(!db||active||modal.open||progress||errorSaving||readMode||document.activeElement===$('#ask'))return;
 try{
  const fresh=await api('/workspace');
  if(fresh.rev>db.rev&&!active&&!progress&&!modal.open&&!errorSaving){
   db=fresh;if(page==='thread'&&!item(target)||page==='project'&&!project(target))go('home');else render()
  }
 }catch{}
});
