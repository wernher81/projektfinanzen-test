/* 0.8.36 Gemeinsame Filter: Projekt, Kategorie, Firma und Zeitraum gelten auf Projekte, Buchungen und Auswertungen gleich.
   Die Seiten behalten ihre eigenen Felder; Änderungen werden zwischen ihnen abgeglichen. Gespeicherte Daten bleiben unberührt. */
(()=>{
 const KEY='pfSharedFilters';
 let on=true;try{on=localStorage.getItem(KEY)!=='off'}catch{}
 const shared={project:'',cat:'',company:''};
 const GROUPS={
  project:{ids:['filter','bookingProject','reportProject'],page:{filter:'overview',bookingProject:'bookings',reportProject:'reports'}},
  cat:{ids:['catfilter','bookingCategory','reportCategory'],page:{catfilter:'overview',bookingCategory:'bookings',reportCategory:'reports'}},
  company:{ids:['bookingCompany','reportCompany'],page:{bookingCompany:'bookings',reportCompany:'reports'}}
 };
 const toCanon=(id,v)=>id==='reportCategory'?(v.startsWith('cat:')?v.slice(4):null):v;
 const fromCanon=(id,v)=>id==='reportCategory'?(v?'cat:'+v:''):v;
 const setSelect=(id,canon)=>{
  const control=$(id);if(!control)return false;
  const v=fromCanon(id,canon);
  if(control.value===v)return false;
  if(![...control.options].some(o=>o.value===v))return false;
  control.value=v;return true;
 };
 const dirty=(pages,source)=>{
  filteredEntries=null;
  for(const p of pages)if(p!==source)viewDirty.add(p);
  if(pages.has('overview')&&source!=='overview')viewDirty.add('projectDetail');
 };
 const syncSelect=id=>{
  if(!on||typeof s==='undefined'||!s)return;
  const key=Object.keys(GROUPS).find(k=>GROUPS[k].ids.includes(id));
  if(!key)return;
  const canon=toCanon(id,$(id).value);
  if(canon===null)return; /* „Ohne Kategorie“ gibt es nur in der Auswertung */
  shared[key]=canon;
  const touched=new Set();
  for(const other of GROUPS[key].ids)if(other!==id&&setSelect(other,canon))touched.add(GROUPS[key].page[other]);
  dirty(touched,GROUPS[key].page[id]);
  note();
 };
 const DATE_OF={period:'overview',from:'overview',to:'overview',bookingPeriod:'bookings',bookingFrom:'bookings',bookingTo:'bookings'};
 const syncDates=id=>{
  if(!on||typeof s==='undefined'||!s)return;
  const proj=DATE_OF[id]==='overview';
  const [pId,fId,tId,oP,oF,oT]=proj?['period','from','to','bookingPeriod','bookingFrom','bookingTo']:['bookingPeriod','bookingFrom','bookingTo','period','from','to'];
  const period=$(pId).value,from=$(fId).value,to=$(tId).value;
  $(oF).value=from;$(oT).value=to;
  $(oP).value=[...$(oP).options].some(o=>o.value===period)?period:'custom';
  $('bookingDates').hidden=$('bookingPeriod').value!=='custom';
  dirty(new Set([proj?'bookings':'overview']),DATE_OF[id]);
  note();
 };
 /* Auswertungslisten werden erst beim Öffnen gefüllt: danach die gemeinsamen Werte eintragen. */
 const baseSetup=typeof reportSetup==='function'?reportSetup:null;
 if(baseSetup)reportSetup=function(){
  const r=baseSetup.apply(this,arguments);
  if(on){for(const [k,g] of Object.entries(GROUPS))for(const id of g.ids)if(id.startsWith('report')&&(k!=='cat'||!$(id).value.startsWith('none')))setSelect(id,shared[k])}
  return r;
 };
 const names=()=>{
  const parts=[];
  const p=$('bookingProject');if(shared.project)parts.push('Projekt '+(p.selectedOptions[0]?.textContent||''));
  if(shared.cat)parts.push('Kategorie '+shared.cat);
  if(shared.company)parts.push('Firma '+shared.company);
  const f=$('bookingFrom').value,t=$('bookingTo').value;if(f||t)parts.push('Zeitraum '+(f||'…')+' bis '+(t||'…'));
  return parts;
 };
 function note(){
  for(const n of document.querySelectorAll('.pf-shared-note')){
   const parts=on?names():[];
   n.textContent=on?(parts.length?'Gemeinsamer Filter aktiv: '+parts.join(' · '):'Filter gelten auf Projekte, Buchungen und Auswertungen.'):'Jede Seite hat ihre eigenen Filter.';
  }
 }
 function toggle(value){
  on=value;try{localStorage.setItem(KEY,on?'on':'off')}catch{}
  for(const c of document.querySelectorAll('.pf-shared-toggle'))c.checked=on;
  if(on){ /* Stand der Buchungsseite für alle übernehmen */
   for(const id of ['bookingProject','bookingCategory','bookingCompany']){const key=Object.keys(GROUPS).find(k=>GROUPS[k].ids.includes(id));shared[key]=$(id).value;syncSelect(id)}
   syncDates('bookingPeriod');
   for(const p of ['overview','bookings','reports'])viewDirty.add(p);
   if(typeof renderVisibleView==='function')renderVisibleView();
  }
  note();
 }
 for(const [detailsId,anchorId] of [['projectFilterDetails','projectFilterDetails'],['bookingFilterDetails','bookingFilterDetails'],['reportMoreFilters','reportMoreFilters']]){
  const details=$(detailsId);if(!details)continue;
  const wrap=document.createElement('div');wrap.className='pf-shared-bar';
  const label=document.createElement('label');label.className='pf-shared-label';
  const box=document.createElement('input');box.type='checkbox';box.className='pf-shared-toggle';box.checked=on;
  label.append(box,document.createTextNode(' Filter auf allen Seiten gleich halten'));
  const p=document.createElement('p');p.className='pf-shared-note';p.setAttribute('role','status');
  wrap.append(label,p);details.append(wrap);
  box.onchange=()=>toggle(box.checked);
 }
 for(const g of Object.values(GROUPS))for(const id of g.ids)$(id)?.addEventListener('change',()=>syncSelect(id));
 for(const id of Object.keys(DATE_OF))$(id)?.addEventListener('change',()=>syncDates(id));
 $('clearFilters')?.addEventListener('click',()=>{
  shared.project=shared.cat=shared.company='';
  for(const id of ['reportProject','reportCategory','reportCompany'])if($(id))$(id).value='';
  viewDirty.add('reports');note();
 });
 window.pfShareSync=id=>{syncSelect(id)};

 /* 0.8.37 Aktuelle Filter für Export und Datenaustausch (Quelle: Filter der Buchungsseite, die bei Gleichhalten allen Seiten entsprechen) */
 const current=()=>({project:$('bookingProject').value,cat:$('bookingCategory').value,company:$('bookingCompany').value,from:$('bookingFrom').value,to:$('bookingTo').value});
 const currentParts=()=>{
  const c=current(),parts=[];
  if(c.project)parts.push('Projekt '+($('bookingProject').selectedOptions[0]?.textContent||''));
  if(c.cat)parts.push('Kategorie '+c.cat);
  if(c.company)parts.push('Firma '+c.company);
  if(c.from||c.to)parts.push('Zeitraum '+(c.from||'…')+' bis '+(c.to||'…'));
  return parts;
 };
 const currentRows=()=>{
  const c=current();
  const ids=c.project?new Set(s.projects.filter(p=>within(p.id,c.project)).map(p=>p.id)):null;
  return s.entries.filter(x=>(!c.from||x.date>=c.from)&&(!c.to||x.date<=c.to)&&(!c.cat||x.cat===c.cat)
   &&(!c.company||catKey(x.company||'')===catKey(c.company))
   &&(!c.project||(c.project===UNASSIGNED?!x.project:x.project===c.project||ids.has(x.project))));
 };
 window.pfCurrentFilter={parts:currentParts,rows:currentRows};
 let exSig=null;
 const exNote=(()=>{
  const anchor=$('exchangePreview');if(!anchor)return null;
  const wrap=document.createElement('div');wrap.id='exchangeSharedBox';wrap.hidden=true;
  const p=document.createElement('p');p.id='exchangeSharedNote';p.className='pf-shared-note';p.setAttribute('role','status');
  const b=document.createElement('button');b.type='button';b.id='exchangeSharedReset';b.className='compact';b.textContent='Übernommene Filter entfernen';
  wrap.append(p,b);anchor.before(wrap);
  b.onclick=()=>{$('exchangeReset').click();wrap.hidden=true};
  return {wrap,p};
 })();
 function applyToExchange(){
  if(!exNote||!on||typeof s==='undefined'||!s||!$('exchangeOpen').open)return;
  const c=current(),sig=JSON.stringify(c);
  if(sig===exSig)return;
  exSig=sig;
  const parts=[];
  const tick=(id,value)=>{for(const i of $(id).querySelectorAll('input'))i.checked=i.value===value};
  if(c.project){tick('exchangeProjects',c.project===UNASSIGNED?'':c.project);parts.push('Projekt '+($('bookingProject').selectedOptions[0]?.textContent||''))}
  if(c.cat){tick('exchangeCats',c.cat);parts.push('Kategorie '+c.cat)}
  if(c.from||c.to){$('exchangeFrom').value=c.from;$('exchangeTo').value=c.to;parts.push('Zeitraum '+(c.from||'…')+' bis '+(c.to||'…'))}
  exNote.wrap.hidden=!parts.length&&!c.company;
  exNote.p.textContent=parts.length||c.company?'Aus den gemeinsamen Filtern übernommen: '+parts.join(' · ')+(parts.length?'. ':'')+(c.company?'Der Filter Firma ('+c.company+') kann hier nicht angewendet werden. ':'')+'Die Vorschau unten zeigt, was gesendet wird.':'';
  exRefresh();
 }
 $('exchangeOpen')?.addEventListener('toggle',applyToExchange);
 const baseShow=typeof showPage==='function'?showPage:null;
 if(baseShow)showPage=function(){const r=baseShow.apply(this,arguments);try{applyToExchange()}catch{}return r};
 note();
})();
