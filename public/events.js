const okButtons=(title='保存',action='submit',extra='')=>extra+'<div class="push"></div>'+button('cancel','取消','secondary')+button(action,title,'primary');
const label=(t,el)=>'<label class="field"><span>'+esc(t)+'</span>'+el+'</label>';
const input=(id,value='',ph='',limit=100)=>`<input id="${id}" value="${esc(value)}" maxlength="${limit}" placeholder="${esc(ph)}">`;
const area=(id,value='',ph='',len=180000,rows=7)=>`<textarea id="${id}" maxlength="${len}" rows="${rows}" placeholder="${esc(ph)}">${esc(value)}</textarea>`;
const projectsSelect=p=>'<select id="parent"><option value="">未归类</option>'+db.projects.map(x=>'<option value="'+x.id+'" '+(p===x.id?'selected':'')+'>'+esc(x.title)+'</option>').join('')+'</select>';
const value=id=>$('#'+id)?.value?.trim()||'';
function form(type,id='',body='',initialTitle=''){
 const p=project(id),x=item(id),t=tool(id);dialogCtx={type,id};
 const d=dialogCtx;let fields='',title='',foot=okButtons();
 if(type==='project'){
  title=p?'编辑项目':'新建项目';d.color=p?.color??(db.projects.length%colors.length);
  fields=label('项目名称',input('title',p?.title,'例如，毕业设计',30))+'<div class="swatches">'+colors.map((c,i)=>button('color:'+i,ico('Check',16),'swatch '+(i===d.color?'chosen':''),'颜色 '+(i+1)).replace('<button','<button style="background:'+c+'"')).join('')+'</div>';
  if(p)foot=okButtons('保存','submit',button('removeProject:'+id,'删除项目','dangerText'))
 }else if(type==='tool'){
  title=t?'编辑助手':'创建助手';
  fields=label('名称',input('title',t?.title,'助手名称',12))+label('简介',input('desc',t?.desc,'一句话概括用途',20))+label('工作方式',area('body',t?.sys,'说明角色、要求和输出格式',500,5));
  if(t)foot=okButtons('保存','submit',t.pic<6?button('restore:'+id,'还原默认','secondary'):button('removeTool:'+id,'删除助手','dangerText'))
 }else if(type==='settings'){
  title='个人设置';
  fields=label('称呼',input('title',db.prefs.name,'输入称呼',16))+label('外观','<select id="skin"><option value="system">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select>')+
  '<div class="modelState"><b>'+model+'</b><small id="health">检查本地模型…</small></div>'+label('自定义指令',area('instruction',db.prefs.instruction,'例如，先说结论，保留公式里的单位。',300,3))+
  '<label class="check"><input type="checkbox" id="brief" '+(db.prefs.brief?'checked':'')+'> 优先简短回答</label>';
  foot=okButtons('保存','submit',button('backup',ico('Download',16)+'备份','secondary'))
 }else{
  title=type==='chat'?'编辑对话':(x?'编辑':'新建')+kinds[type];
  fields=label('标题',input('title',x?.title||initialTitle,'输入标题',110))+label('所属项目',projectsSelect(x?.project??(page==='project'?target:group)))+
  (type==='chat'?'':label(type==='prompt'?'提示词':'正文',area('body',x?.text||body,type==='note'?'写下要引用的内容，支持 Markdown':'描述希望 AI 完成的任务',type==='prompt'?1600:180000,10)));
 }
 popup(title,fields+'<small id="formerror" role="alert"></small>',foot,type==='note'?'wide':'');
 if(type==='settings'){
 $('#skin').value=theme;
 api('/status').then(j=>{if($('#health'))$('#health').textContent=j.installed?'本地推理 · 按需启动 · 对话和文件保存在本机':'未检测到模型，请检查 Ollama。'}).catch(()=>{if($('#health'))$('#health').textContent='无法连接本机服务。'})
 }
}
async function submit(){
 if(!dialogCtx)return;const {type,id,color}=dialogCtx,title=value('title'),text=value('body'),parent=value('parent'),desc=value('desc');
 const bad=t=>$('#formerror').textContent=t;
 if(!title)return bad('请填写名称或标题。');
 if(['note','prompt','tool'].includes(type)&&!text)return bad('内容不能为空。');
 if(type==='project'){
  if(db.projects.some(x=>x.title===title&&x.id!==id))return bad('此项目名称已存在。');
  if(id)Object.assign(project(id),{title,color});else db.projects.push({id:uid(),title,color})
 }else if(type==='tool'){
  if(!desc)return bad('请填写简介。');
  if(id)Object.assign(tool(id),{title,desc,sys:text});else db.tools.push({id:uid(),title,desc,sys:text,pic:6,hint:'描述你想完成的任务…'})
 }else if(type==='settings'){
  db.prefs={name:title,instruction:value('instruction'),brief:$('#brief').checked};theme=value('skin');skin()
 }else{
  const data={title,project:parent,kind:type,updated:Date.now(),seed:false};if(type!=='chat')data.text=text;
  if(id)Object.assign(item(id),data);else db.items.unshift({id:uid(),...data});
  if(page==='thread'&&target===id)group=parent
 }
 dismiss();render();await save();if(!errorSaving)toast('已保存')
}
function confirmRemove(type,id){
 const x=type==='delete'?item(id):type==='removeProject'?project(id):tool(id);
 if(active?.id===id)return toast('停止生成后再删除对话。');
 popup('确认删除','<p>删除「'+esc(x.title)+'」？'+(type==='removeProject'?'项目里的内容会留在原来的列表中，改为未归类。':'')+'</p>',okButtons('删除','confirm:'+type+'/'+id),'compactDialog')
}
function removeConfirmed(info){
 const [kind,id]=info.split('/');
 if(kind==='removeProject'){
  db.projects=db.projects.filter(p=>p.id!==id);db.items.filter(x=>x.project===id).forEach(x=>x.project='');if(group===id)group=''
 }else if(kind==='removeTool'){
  db.tools=db.tools.filter(t=>t.id!==id);if(agent===id)agent=''
 }else db.items=db.items.filter(x=>x.id!==id);
 dismiss();save();if(target===id)go('home');else render()
}
function openItem(id){
 const x=item(id);if(!x)return;
 if(x.kind==='chat'){go('thread',id);return}
 popup(x.title,'<div class="meta">'+badge(x.kind)+kinds[x.kind]+' · '+esc(project(x.project)?.title||'未归类')+(x.seed?' · 预置示例':'')+'</div><div class="md paper">'+(x.kind==='note'?md(x.text):'<p class="question">'+esc(x.text)+'</p>')+'</div>',
 ib('copyItem:'+id,'Copy','复制')+ib('download:'+id,'Download','导出')+'<div class="push"></div>'+button('edit:'+id,'编辑','secondary')+button('use:'+id,x.kind==='note'?'引用到对话':'使用提示词','primary'),'wide')
}
function useItem(id){
 const x=item(id);dismiss();if(!['thread','home'].includes(page))go('home');
 if(!group&&page==='home')group=x.project;
 if(x.kind==='prompt'){
  draft=(draft.trimEnd()?draft.trimEnd()+'\n':'')+x.text;remember();refreshComposer();focusInput()
 }else addRef(x)
}
function search(type='all'){
 dialogCtx={type:'search',scope:type};searchIdx=0;
 popup(type==='note'?'引用知识库':type==='prompt'?'使用提示词':'搜索工作台',
 '<div class="findbox">'+ico('Search',20)+input('find','','搜索标题、正文或项目名')+'</div><div id="results"></div>',
 '<small>↑ ↓ 选择　 Enter 打开　 Esc 关闭</small>','finder');
 results()
}
function results(){
 const s=value('find'),scope=dialogCtx.scope;
 const list=all().filter(x=>(scope==='all'||x.kind===scope)&&matches(x,s)).map(x=>({title:x.title,a:(scope==='all'?'open:':'use:')+x.id,icon:badge(x.kind),info:kinds[x.kind]}));
 if(scope==='all'){
  db.projects.filter(p=>matches(p,s)).forEach(p=>list.push({title:p.title,a:'go:project/'+p.id,icon:folder(p,20),info:'项目'}));
  db.tools.filter(t=>matches(t,s)).forEach(t=>list.push({title:t.title,a:'assistant:'+t.id,icon:art(t),info:'助手'}))
 }
 $('#results').innerHTML=list.map((r,i)=>button(r.a,r.icon+'<b>'+esc(r.title)+'</b><small>'+r.info+'</small>','searchResult '+(i===0?'picked':''))).join('')||'<p class="empty">没有匹配的内容</p>';searchIdx=0
}
function download(x){
 exportFile(x.title+'.md','# '+x.title+'\n\n'+(x.kind==='chat'?x.messages.map(m=>'## '+(m.role==='user'?db.prefs.name:model)+'\n\n'+m.text+(m.refs?.length?'\n\n资料：'+m.refs.map(r=>r.title).join('、'):'')).join('\n\n')+(x.pending?.draft||''):x.text))
}
async function copy(s){try{await navigator.clipboard.writeText(s);toast('已复制')}catch{popup('复制文本',area('copytext',s));$('#copytext').select()}}
function action(a,b){
 const [op,id]=a.split(':'),x=item(id),th=page==='thread'?item(target):null;
 if(!['theme','actions','group','model'].includes(op))closeMenu();
 const choose=(mode)=>{uploadMode=mode;$('#upload').value='';$('#upload').click()};
 switch(op){
 case 'go':document.body.classList.remove('focus');go(...id.split('/'));break;
 case 'toggle':
 if(mobile.matches){document.body.classList.toggle('sidebar');main.inert=document.body.classList.contains('sidebar')}
 else localStorage.tideCompact=document.body.classList.toggle('compact')?'yes':'no';break;
 case 'focus':{const f=document.body.classList.toggle('focus');b.innerHTML=ico(f?'Minimize2':'Maximize2');b.title=f?'退出专注模式':'专注模式';b.setAttribute('aria-label',b.title);main.scrollTop=0;focusInput();break}
 case 'theme':openMenu(b,[['system','Monitor','跟随系统'],['light','Sun','浅色'],['dark','Moon','深色']].map(([v,i,t])=>menuBtn('skin:'+v,i,t,theme===v?ico('Check',16):'')).join(''));break;
 case 'skin':theme=id;skin();break;
 case 'new':newChat(id);break;
 case 'settings':form('settings');break;
 case 'newProject':form('project');break;
 case 'editProject':form('project',id);break;
 case 'color':dialogCtx.color=+id;$$('.swatch').forEach((el,i)=>el.classList.toggle('chosen',i===+id));break;
 case 'assistant':selectTool(id);break;
 case 'newTool':form('tool');break;
 case 'editTool':form('tool',id);break;
 case 'restore':{const t=tool(id),[title,desc,sys]=toolSet[t.pic];$('#title').value=title;$('#desc').value=desc;$('#body').value=sys;break}
 case 'noTool':if(!th)selectTool('');else toast('助手在本次对话中固定。');break;
 case 'model':openMenu(b,'<div class="currentModel">'+qwen+'<div><b>'+model+'</b><small>本机 · Ollama</small></div>'+ico('Check',16)+'</div>'+menuBtn('settings','Settings2','回复偏好'));break;
 case 'group':openMenu(b,menuBtn('assign:none','Folder','未归类',group?'':ico('Check',16))+db.projects.map(p=>menuBtn('assign:'+p.id,'Folder',p.title,group===p.id?ico('Check',16):'')).join('')+menuBtn('newProject','Plus','新建项目'));break;
 case 'assign':group=id==='none'?'':id;if(th){th.project=group;save()}remember();refreshComposer();break;
 case 'send':generate();break;
 case 'retry':generate(true);break;
 case 'stop':active?.ctrl.abort();break;
 case 'attach':choose('attach');break;
 case 'import':choose('library');break;
 case 'remove':refs.splice(+id,1);remember();refreshComposer();break;
 case 'copy':copy(th.messages[id].text);break;
 case 'cited':popup('本次送入模型的资料',th.messages[id].used.map(r=>'<h3>'+esc(r.title)+'</h3><div class="paper question">'+esc(r.text)+'</div>').join(''),'','wide');break;
 case 'source':{const [i,j]=id.split('/'),r=th.messages[i].refs[j];popup(r.title,'<div class="paper question">'+esc(r.text)+'</div>');break}
 case 'repeat':draft=th.messages[id].text;refs=th.messages[id].refs||[];remember();refreshComposer();focusInput();break;
 case 'keep':form('note','',th.messages[id].text,th.title);break;
 case 'linkNotes':search('note');break;
 case 'linkPrompts':search('prompt');break;
 case 'search':search();break;
 case 'add':form(id);break;
 case 'edit':form(x.kind,id);break;
 case 'open':openItem(id);break;
 case 'use':useItem(id);break;
 case 'copyItem':copy(x.text);break;
 case 'download':download(x);break;
 case 'actions':openMenu(b,menuBtn('edit:'+id,'Pencil',x.kind==='chat'?'编辑标题和项目':'编辑')+menuBtn('star:'+id,'Star',x.star?'取消收藏':'收藏')+menuBtn('download:'+id,'Download','导出为 Markdown')+menuBtn('delete:'+id,'Trash2','删除','','dangerText'));break;
 case 'star':x.star=!x.star;save();if(th){const z=$('.subhead .star');z.classList.toggle('on',x.star);z.title=x.star?'取消收藏':'收藏';z.setAttribute('aria-label',z.title)}else $('#listing').innerHTML=list();toast(x.star?'已收藏':'已取消收藏');break;
 case 'delete':case 'removeProject':case 'removeTool':confirmRemove(op,id);break;
 case 'confirm':removeConfirmed(id);break;
 case 'cancel':dismiss();break;
 case 'submit':submit();break;
 case 'filter':filter=id;$$('.tabs button').forEach(el=>el.classList.toggle('on',el===b));$('#listing').innerHTML=list();break;
 case 'retrySave':save();break;
 case 'backup':exportFile('Tide-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(db,null,2),'application/json');break;
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');
 if(!b){if(!menu.contains(e.target))closeMenu();return}
 if(b.closest('#side')&&!['toggle'].includes(b.dataset.act)){document.body.classList.remove('sidebar');main.inert=false}
 action(b.dataset.act,b)
});
window.addEventListener('resize',()=>{closeMenu();fit();if(!mobile.matches){document.body.classList.remove('sidebar');main.inert=false}});
main.addEventListener('scroll',closeMenu);
document.addEventListener('input',e=>{
 const t=e.target;
 if(t.id==='ask'){draft=t.value;fit();remember()}
 if(t.id==='find')results();
 if(t.id==='filter'){query=t.value;$('#listing').innerHTML=list()}
});
$('#upload').onchange=e=>upload([...e.target.files],uploadMode);
for(const kind of ['dragover','drop','dragleave'])window.addEventListener(kind,e=>{
 if(!e.dataTransfer.types.includes('Files'))return;e.preventDefault();
 document.body.classList.toggle('dragging',kind==='dragover');
 if(kind==='drop'&&!modal.open)upload([...e.dataTransfer.files],$('#ask')?'attach':'library')
});
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.keyCode===229)return;
 const key=e.key,ctrl=e.ctrlKey||e.metaKey;
 if(key==='Escape'){
  e.preventDefault();
  if(!menu.hidden){closeMenu();menu.anchor?.focus()}
  else if(modal.open)dismiss();
  else if(document.body.classList.contains('sidebar')){main.inert=false;document.body.classList.remove('sidebar')}
  else if(document.body.classList.contains('focus'))$('[data-act=focus]')?.click();
  else if(active&&active.id===target)active.ctrl.abort();
  return
 }
 if(!menu.hidden&&['ArrowDown','ArrowUp'].includes(key)){
 e.preventDefault();const btns=$$('#menu button');btns[(btns.indexOf(document.activeElement)+(key==='ArrowDown'?1:-1)+btns.length)%btns.length]?.focus();return
 }
 if(modal.open){
  if(e.target.id==='find'&&['ArrowDown','ArrowUp','Enter'].includes(key)){
   e.preventDefault();const rs=$$('.searchResult');if(!rs.length)return;
   if(key==='Enter')rs[searchIdx].click();
   else{rs[searchIdx].classList.remove('picked');searchIdx=(searchIdx+rs.length+(key==='ArrowDown'?1:-1))%rs.length;const r=rs[searchIdx];r.classList.add('picked');r.scrollIntoView({block:'nearest'})}
  }else if(key==='Enter'&&(ctrl||e.target.matches('input:not([type])')))modal.querySelector('[data-act=submit]')?.click();
  return
 }
 if(ctrl&&key.toLowerCase()==='k'){e.preventDefault();search()}
 else if(e.altKey&&key.toLowerCase()==='n'){e.preventDefault();newChat()}
 else if(e.target.id==='ask'){
 if(key==='/'&&!draft.trim()){e.preventDefault();search('prompt')}
 else if(key==='Enter'&&!e.shiftKey&&!mobile.matches){e.preventDefault();generate()}
 }else if(key==='/'&&!e.target.matches('input,textarea,select')){e.preventDefault();focusInput()}
});
modal.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
modal.addEventListener('click',e=>{if(e.target===modal&&dialogCtx?.type==='search'){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss()}});
(async()=>{
 try{
  const data=await api('/workspace');
  if(!data.rev){db=initial();await save();if(errorSaving)db=await api('/workspace')}
  else db=data;
  route();
  setInterval(()=>{if($('.greet')){$('.greet h1').textContent=new DOMParser().parseFromString(greeting(),'text/html').body.textContent;$('.greet div').innerHTML=ico('CalendarDays',16)+dateText()}},60000)
 }catch{main.innerHTML='<div class="empty"><h2>无法读取工作台</h2><p>请用 Tide 启动器重新打开。</p></div>'}
})();
