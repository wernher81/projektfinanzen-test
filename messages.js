(()=>{
 const {version,channel}=APP_RELEASE;
 const key=(channel==='test'?'pftest':'projektfinanzen')+'-messages-v1'+(demoMode?'-demo':'');
 const endpoint=channel==='test'?'./messages.json':'./messages-live.json';
 const el=id=>document.getElementById(id);
 const compare=(a,b)=>{
  const left=a.split('.').map(Number),right=b.split('.').map(Number);
  return left[0]-right[0]||left[1]-right[1]||left[2]-right[2];
 };
 function load(){
  try{
   const value=JSON.parse(localStorage.getItem(key));
   if(Array.isArray(value?.items)&&Array.isArray(value.read)){
    return {items:value.items,legacy:value.legacy||[],read:value.read,email:value.email||''};
   }
  }catch{}
  return {items:[],legacy:[],read:[],email:''};
 }
 const state=load();
 let busy=false;
 function persist(){
  state.read=[...new Set([...load().read,...state.read])];
  try{localStorage.setItem(key,JSON.stringify(state))}
  catch{el('messagesStatus').textContent='Lokale Nachrichtenspeicherung nicht verfügbar.'}
 }
 function node(tag,text,className){
  const element=document.createElement(tag);
  if(text!==undefined)element.textContent=text;
  if(className)element.className=className;
  return element;
 }
 function isUnread(message){return !state.read.includes(message.id)}
 function markRead(ids){
  state.read.push(...ids);
  persist();
  render();
 }
 function content(parent,message){
  const date=new Intl.DateTimeFormat('de-AT',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(message.date+'T12:00:00Z'));
  const detail=node('div',undefined,'message-content');
  detail.append(node('small',date+(isUnread(message)?' · Neu':' · Gelesen')),node('p',message.text));
  if(isUnread(message)){
   const button=node('button','Als gelesen markieren','compact');
   button.type='button';
   button.onclick=()=>{
    markRead([message.id]);
    el('messagesList').querySelector('[data-message-id="'+CSS.escape(message.id)+'"]')?.focus({preventScroll:true});
   };
   detail.append(button);
  }
  parent.append(detail);
 }
 function visibleMessages(){
  // Older binaries retain their read IDs, even if a newer catalog is fetched.
  const entries=state.items.filter(m=>m.version&&compare(m.version,version)<=0);
  const old=channel==='test'?state.legacy:[];
  return {entries,old};
 }
 function render(){
  const {entries,old}=visibleMessages();
  const unread=[...entries,...old].filter(isUnread).length;
  el('messageCount').textContent=unread?String(unread):'';
  el('navMessageCount').hidden=!unread;
  el('navMessageCount').textContent=unread;
  el('messagesReadAll').disabled=!unread;
  const list=el('messagesList');
  const opened=new Set([...list.querySelectorAll('details[open]')].map(d=>d.dataset.disclosure));
  list.replaceChildren();
  if(!entries.length&&!old.length){list.textContent='Keine Nachrichten vorhanden.';return}
  const [current,...older]=entries;
  if(current){
   const card=node('article',undefined,'message-current');
   const label=node('h3',current.title);
   label.dataset.messageId=current.id;
   label.tabIndex=-1;
   card.append(label);
   content(card,current);
   list.append(card);
  }
  if(older.length||old.length){
   const history=node('details',undefined,'message-history');
   history.dataset.disclosure='history';
   history.open=opened.has('history');
   history.append(node('summary','Versionshistorie'));
   const archived=node('div',undefined,'message-archive');
   function appendNotice(parent,message){
    const row=node('details',undefined,'message-version');
    row.dataset.disclosure=message.id;
    row.open=opened.has(message.id);
    row.dataset.version=message.version||'';
    const title=node('summary',message.title);
    title.dataset.messageId=message.id;
    row.append(title);
    content(row,message);
    parent.append(row);
   }
   for(const message of older)appendNotice(archived,message);
   if(old.length){
    const archive=node('details',undefined,'message-version');
    archive.dataset.disclosure='legacy';
    archive.open=opened.has('legacy');
    archive.append(node('summary','Frühere Hinweise'));
    for(const message of old)appendNotice(archive,message);
    archived.append(archive);
   }
   history.append(archived);
   list.append(history);
  }
 }
 function parse(catalog){
  if(catalog.channel!==channel||!Array.isArray(catalog.messages)||catalog.messages.length>500)throw Error('Ungültiger Nachrichtenkanal');
  const ids=new Set(),versions=new Set();
  function record(m,release){
   const validDate=typeof m?.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(m.date)&&Number.isFinite(Date.parse(m.date));
   if(!m||typeof m.id!=='string'||!m.id||ids.has(m.id)||!validDate||
      !['title','text','type'].every(k=>typeof m[k]==='string'&&m[k].trim())||m.text.length>20000){
    throw Error('Ungültige Versionsnachricht');
   }
   ids.add(m.id);
   if(release){
    if(!/^\d+\.\d+\.\d+$/.test(m.version)||versions.has(m.version))throw Error('Ungültige Version');
    versions.add(m.version);
   }
   return {id:m.id,version:release?m.version:undefined,date:m.date,title:m.title,text:m.text};
  }
  const entries=catalog.messages.map(m=>record(m,true)).filter(m=>compare(m.version,version)<=0)
   .sort((a,b)=>compare(b.version,a.version));
  const legacy=channel==='test'?(catalog.legacyMessages||[]).map(m=>record(m,false)):[];
  return {entries,legacy,email:typeof catalog.feedbackEmail==='string'&&/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(catalog.feedbackEmail)?catalog.feedbackEmail:''};
 }
 async function refresh(){
  if(busy)return;
  busy=true;
  const status=el('messagesStatus');
  status.textContent='Nachrichten werden geladen …';
  try{
   const response=await fetch(endpoint,{cache:'no-store',credentials:'omit'});
   if(!response.ok)throw Error('Nachrichten nicht verfügbar');
   const {entries,legacy,email}=parse(await response.json());
   const previous=new Set([...state.items,...state.legacy,...load().items,...load().legacy].map(m=>m.id));
   for(const message of [...entries,...legacy]){
    if(message.version!==version&&!previous.has(message.id))state.read.push(message.id);
   }
   Object.assign(state,{items:entries,legacy,email});
   status.textContent=navigator.onLine?'Nachrichten verfügbar.':'Offline · gespeicherte Nachrichten.';
   persist();
   render();
  }catch{
   status.textContent='Abruf nicht möglich. Gespeicherte Nachrichten bleiben verfügbar.';
  }finally{busy=false;showUnreadNotice()}
 }
 const notice=el('unreadNotice');
 let noticeId=null,noticeRequested=false;
 function showUnreadNotice(){
  if(!noticeRequested||busy||el('settings').hidden||document.querySelector('dialog[open]'))return;
  noticeRequested=false;
  const {entries,old}=visibleMessages();
  const unread=[...entries,...old].find(isUnread);
  if(!unread)return;
  noticeId=unread.id;
  el('unreadNoticeTitle').textContent=unread.title;
  el('unreadNoticeText').textContent=unread.text;
  openDialog(notice);
 }
 document.addEventListener('pf-more-open',()=>{
  noticeRequested=true;
  showUnreadNotice();
 });
 el('unreadLater').onclick=()=>notice.close();
 el('unreadRead').onclick=()=>{
  if(noticeId)markRead([noticeId]);
  notice.close();
 };
 notice.addEventListener('close',()=>{noticeId=null});
 function open(){
  showPage('messagesPage');
  refresh();
 }
 function feedback(){openDialog(el('feedbackDialog'))}
 el('openMessages').onclick=open;
 el('messagesBack').onclick=()=>showPage('settings');
 el('messagesRefresh').onclick=refresh;
 el('messagesReadAll').onclick=()=>{
  const {entries,old}=visibleMessages();
  markRead([...entries,...old].map(m=>m.id));
 };
 el('openFeedback').onclick=feedback;
 el('messagesFeedback').onclick=feedback;
 el('feedbackClose').onclick=()=>el('feedbackDialog').close();
 el('feedbackSend').onclick=()=>{
  const text=el('feedbackText').value.trim();
  if(!text)return pfAlert('Bitte Nachricht eingeben.');
  if(!state.email)pfAlert('Die Entwickleradresse ist noch nicht hinterlegt. Bitte Empfänger in der E-Mail ergänzen.');
  location.href='mailto:'+state.email+'?subject='+encodeURIComponent('ProjektFinanzen – '+el('feedbackKind').value)
   +'&body='+encodeURIComponent(text+'\n\nApp-Version: '+version+(channel==='test'?' TEST':''));
 };
 window.addEventListener('storage',event=>{
  if(event.key!==key)return;
  state.read=[...new Set([...state.read,...load().read])];
  render();
 });
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 window.addEventListener('online',refresh);
 render();
 refresh();
})();
