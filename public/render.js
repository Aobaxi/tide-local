const fold=()=>ib('toggle','PanelLeft','切换侧栏','fold',19);
function folder(p,s=18){return p?'<span class="folder" style="color:'+colors[p.color]+'">'+ico('Folder',s)+'</span>':''}
function side(){
 const nav=Object.keys(navIcons).map(k=>button(k==='search'?'search':'go:'+k,ico(navIcons[k],19)+'<span>'+pages[k]+'</span>'+(k==='search'?'<kbd>Ctrl K</kbd>':''),'nav '+(page===k||k==='chat'&&page==='thread'?'selected':''),pages[k])).join('');
 const projects=db.projects.map(p=>button('go:project/'+p.id,folder(p,18)+'<span>'+esc(p.title)+'</span>','nav proj '+(page==='project'&&target===p.id?'selected':''),p.title)).join('');
 $('#side').innerHTML=`<div class="brand">${button('go:home','<img src="/logo.svg" alt=""><strong>Tide</strong>','logotype','Tide 工作台')}${fold()}</div>
 ${button('new',ico('Plus',19)+'<span>新建对话</span><kbd>Alt N</kbd>','new nav','新建对话')}
 <div class="navarea"><nav>${nav}</nav>
 <div class="projectTitle"><span>我的项目</span>${ib('newProject','Plus','新建项目','',17)}</div><div class="projects">${projects}</div>
 ${active?button('go:thread/'+active.id,'<i class="dot"></i><span>正在生成回复</span>','nav running','回到对话'):''}</div>
 <div class="me">${button('settings','<div class="avatar"></div><div><b>'+esc(db.prefs.name)+'</b><small>个人空间</small></div>','identity','个人设置')}${ib('settings','Settings','设置','',19)}</div>`;
}
function art(t){return t.pic<4?`<span aria-hidden="true" class="object obj${t.pic}"></span>`:ico(t.pic===4?'NotebookText':t.pic===5?'Image':'Bot',32,'toolIcon')}
function assistant(t){return button('assistant:'+t.id,art(t)+'<span><b>'+esc(t.title)+'</b><small>'+esc(t.desc)+'</small></span>','assistant bg'+(t.pic%4),t.title)}
function dateText(){
 const dt=new Date();return dt.getFullYear()+' 年 '+(dt.getMonth()+1)+' 月 '+dt.getDate()+' 日 <span>·</span>  星期'+'日一二三四五六'[dt.getDay()]
}
function greeting(){
 let h=new Date().getHours();return (h<5?'晚上好':h<11?'早上好':h<14?'中午好':h<18?'下午好':'晚上好')+'，'+esc(db.prefs.name)
}
function home(){
 return `<div class="sky" aria-hidden="true"></div><div class="homebar">${ib('toggle','Menu','导航','mob')}
 <div class="toolbar">${ib('theme',dark()?'Moon':'Sun','切换外观','glass',19)}${ib('focus','Maximize2','专注模式','glass',18)}</div></div>
 <div class="wrap landing"><header class="greet"><h1>${greeting()}</h1><div>${ico('CalendarDays',16)}${dateText()}</div></header>
 <section id="composer">${composer()}</section>
 <div class="assistBlock"><div class="sectionHd"><h2>常用助手</h2>${button('go:tools','全部助手 '+ico('ChevronRight',15),'more')}</div>
 <div class="assistants">${db.tools.slice(0,4).map(assistant).join('')}</div></div>
 <section class="recent"><div class="sectionHd"><h2>最近内容</h2>${button('go:all','查看全部 '+ico('ChevronRight',15),'more')}</div>
 <div id="listing">${list()}</div></section></div>`
}
function composer(){
 const t=tool(agent),p=project(group),gen=active?.id===target&&page==='thread';
 return `<div class="composeBox">
 <div class="chips">${t?button('noTool',art(t)+esc(t.title)+(page!=='thread'?ico('X',14):''),'chip'):''}
 ${p?button('group',folder(p,16)+esc(p.title)+ico('ChevronDown',13),'chip'):''}
 ${refs.map((r,i)=>button('remove:'+i,ico('FileText',15)+'<span>'+esc(r.title)+'</span>'+ico('X',13),'chip','移除 '+r.title)).join('')}</div>
 <textarea id="ask" aria-label="输入问题" rows="2" placeholder="${esc(page==='thread'?'继续提问…':t?.hint||'有什么想法？输入问题，或按 / 调用提示词…')}">${esc(draft)}</textarea>
 <div class="composeTools">${button('model','<span class="qLogo">'+qwen+'</span><span>'+model+'</span>'+ico('ChevronDown',14),'model','当前模型与回复偏好')}
 <i class="sep"></i>${ib('attach','Paperclip','添加附件','',19)}
 ${button('linkNotes',ico('BookOpen',18)+'<span>知识库</span>','minor','引用知识库')}${button('linkPrompts',ico('WandSparkles',18)+'<span>提示词</span>','minor','使用提示词')}
 ${!p?ib('group','Folder','选择所属项目','assign',18):''}
 ${ib(gen?'stop':'send',gen?'Square':'ArrowUp',gen?'停止生成':'发送','send '+(gen?'stop':''),gen?17:22)}</div></div>`
}
const qwen=ico('Sparkles',20);
function fit(){
 const a=$('#ask');if(!a)return;a.style.height='auto';a.style.height=Math.min(220,a.scrollHeight+2)+'px';
 $('.send')?.classList.toggle('ready',!!a.value.trim()||!!refs.length)
}
function refreshComposer(){if($('#composer')){$('#composer').innerHTML=composer();fit()}}
function formatTime(cur){
 const dt=new Date(cur),now=new Date(),m=String(dt.getMinutes()).padStart(2,'0'),time=String(dt.getHours()).padStart(2,'0')+':'+m;
 return now.toDateString()===dt.toDateString()?'今天 '+time:new Date(now.getFullYear(),now.getMonth(),now.getDate()-1).toDateString()===dt.toDateString()?'昨天 '+time:(dt.getMonth()+1)+' 月 '+dt.getDate()+' 日'
}
function badge(k){
 return '<span class="type '+k+'">'+ico(k==='chat'?'MessageSquare':k==='note'?'FileText':'SquareTerminal',18)+'</span>'
}
function row(x){
 const p=project(x.project);
 return `<div class="row">
 ${button('open:'+x.id,badge(x.kind)+'<span class="rowTitle">'+esc(x.title)+'</span><span class="tag">'+kinds[x.kind]+'</span><span class="projectName">'+(p?folder(p,16)+esc(p.title):'未归类')+'</span><time>'+(x.seed?x.text.replace(/\s/g,'').length+' 字':formatTime(x.updated))+'</time>','data',x.title)}
 ${ib('star:'+x.id,'Star',x.star?'取消收藏':'收藏','star '+(x.star?'on':''),16)}
 ${ib('actions:'+x.id,'Ellipsis','更多操作','dots',18)}</div>`
}
function searchable(x){
 return [x.title,x.desc,x.text,project(x.project)?.title,...(x.messages||[]).map(m=>m.text)].filter(Boolean).join(' ').toLowerCase()
}
function matches(x,s){return s.toLowerCase().trim().split(/\s+/).every(k=>searchable(x).includes(k))}
function all(){return db.items.slice().sort((a,b)=>b.updated-a.updated)}
function list(){
 let items=all().filter(x=>page==='fav'?x.star:page==='project'?x.project===target:page in kinds?x.kind===page:true).filter(x=>matches(x,query)&&(filter==='all'||filter===x.kind));
 if(page==='home')items=items.slice(0,5);
 if(items.length)return items.map(row).join('');
 const title=query?'没有匹配的内容':page==='fav'?'点内容旁的星标，收在这里':page==='chat'?'还没有对话，和本地模型聊点什么吧':page==='project'?'新建对话或笔记，把相关材料收进这个项目':'这里还没有内容';
 return '<div class="empty">'+ico(query?'Search':navIcons[page]||'FolderOpen',32)+'<p>'+title+'</p>'+(page==='chat'?button('new','开始对话','primary'):'')+'</div>'
}
function subHead(title,buttons=''){
 return `<div class="subhead">${ib('toggle','Menu','导航','mob')}${ib('go:home','ArrowLeft','回到工作台','back')}<strong>${esc(title)}</strong><div class="push"></div>${buttons}</div>`
}
function collection(){
 const p=project(target),title=p?.title||pages[page],tools=page==='tools',k=page==='prompt'?'prompt':'note';
 const create=tools?button('newTool',ico('Plus',16)+'创建助手','primary'):page==='chat'?button('new',ico('Plus',16)+'新建对话','primary'):page==='fav'||page==='all'?'':(page==='note'?button('import',ico('Upload',16)+'导入文件','secondary'):'')+(p?button('new:'+p.id,ico('Plus',16)+'新对话','secondary'):'')+button('add:'+k,ico('Plus',16)+'新建'+kinds[k],'primary');
 return subHead('个人空间',ib('theme',dark()?'Moon':'Sun','切换外观'))+`<div class="wrap collection"><div class="collectionHd"><h1>${folder(p,28)}${esc(title)}${p?ib('editProject:'+p.id,'Ellipsis','项目设置'):''}</h1><div>${create}</div></div>
 ${tools?'<div class="tiles">'+db.tools.map(t=>'<div>'+assistant(t)+ib('editTool:'+t.id,'Pencil','编辑助手')+'</div>').join('')+'</div>':
 `<div class="filterbar">${page in kinds?'<span>'+ (page==='note'?'导入文档、写笔记，在对话里引用。':page==='prompt'?'在输入框按 / 可快速调用。':'最近更新的对话排在最前。')+'</span>':'<div class="tabs">'+Object.entries({all:'全部',...kinds}).map(([id,t])=>button('filter:'+id,t,id===filter?'on':'')).join('')+'</div>'}
 <label class="searchbox">${ico('Search',16)}<input type="search" id="filter" placeholder="搜索当前列表" aria-label="搜索当前列表"></label></div>
 <section id="listing">${list()}</section>`}</div>`
}
function render(){
 side();closeMenu();main.className=page;
 document.title=(page==='thread'?item(target).title:page==='project'?project(target).title:pages[page])+' · Tide';
 main.innerHTML=page==='home'?home():page==='thread'?thread():collection();fit();
 if(page==='thread')toEnd();
}
