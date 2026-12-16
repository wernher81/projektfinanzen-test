function openDialog(dialog){
 for(const button of dialog.querySelectorAll(':scope > button')){
  if(button.textContent.trim()==='Schließen'){
   button.textContent='×';
   button.setAttribute('aria-label','Schließen');
   button.classList.add('pf-close-x');
   dialog.prepend(button);
  }
 }
 dialog.classList.add('pf-modal');
 const target=dialog.querySelector('h2,h3,p');
 if(!target){dialog.showModal();return;}
 target.tabIndex=-1;
 target.classList.add('pf-initial-focus');
 target.setAttribute('autofocus','');
 dialog.showModal();
 if(document.activeElement!==target)target.focus({preventScroll:true});
}

function pfDialog(message,kind='alert',initial=''){return new Promise(resolve=>{const d=document.createElement('dialog');d.className='pf-dialog';const title=document.createElement('h2');title.textContent=kind==='alert'?'Hinweis':kind==='prompt'?'Eingabe':String(message).includes('laufenden Eingaben')?'App aktualisieren':'Bestätigung';const p=document.createElement('p');p.textContent=String(message);d.append(title,p);let input;if(kind==='prompt'){input=document.createElement('input');input.value=initial;d.append(input)}const actions=document.createElement('div');actions.className='pf-dialog-actions';let result=kind==='prompt'?null:false;const button=(label,fn,secondary=false)=>{const b=document.createElement('button');b.type='button';b.textContent=label;if(secondary)b.className='pf-cancel';if(label==='Löschen'||label==='Daten ersetzen')b.classList.add('pf-danger');b.onclick=fn;actions.append(b)};const msg=String(message);const label=kind==='alert'?'OK':kind==='prompt'?'Übernehmen':/endgültig löschen|Beleg entfernen|Buchung löschen/i.test(msg)?'Löschen':/Daten.*ersetzen/i.test(msg)?'Daten ersetzen':/Import|Buchungen übernehmen/i.test(msg)?'Importieren':/teilen\?/i.test(msg)?'Teilen':/Aktualisierung|aktualisieren/i.test(msg)?'Aktualisieren':/verschieben/i.test(msg)?'Zuordnen':'Bestätigen';if(kind!=='alert')button('Abbrechen',()=>d.close(),true);button(label,()=>{result=kind==='prompt'?input.value:true;d.close()});d.append(actions);d.addEventListener('close',()=>{d.remove();resolve(result)},{once:true});document.body.append(d);openDialog(d);if(input)input.focus()})}
function pfConfirm(m){return pfDialog(m,'confirm')}function pfPrompt(m,v=''){return pfDialog(m,'prompt',v)}function pfAlert(m){pfDialog(m)}
function dialogCloseX(dialog,handler=()=>dialog.close()){
 const button=action('×',handler,'Schließen');
 button.className='pf-close-x';
 dialog.prepend(button);
}
function openActionMenu(dialog){
 dialog.classList.add('project-menu-dialog','action-menu-dialog');
 const heading=dialog.querySelector('h2,h3');
 if(heading)dialog.setAttribute('aria-label',heading.textContent);
 const icons=[
  [/Löschen/, 'M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 3v7m4-7v7'],
  [/Bearbeiten|Umbenennen/, 'm4 16 11-11 4 4L8 20H4zm9-9 4 4'],
  [/Duplizieren/, 'M8 8h12v12H8zM4 16V4h12'],
  [/Beleg|Budget/, 'M6 3h8l4 4v14H6zm3 8h6m-6 4h6'],
  [/Wiederherstellen|Aktivieren/, 'M4 10a8 8 0 1 1 2 7M4 4v6h6'],
  [/Archivieren/, 'M4 4h16v5H4zm2 5v11h12V9m-8 4h4'],
  [/Neu|anlegen/, 'M12 5v14M5 12h14'],
  [/Zusammenführen/, 'M5 5l7 7h7m-14 7 7-7m3-4 4 4-4 4']
 ];
 for(const button of dialog.querySelectorAll(':scope > button')){
  const text=button.textContent.trim();
  if(text==='Schließen'){button.remove();continue;}
  button.classList.add('pf-action-row');
  if(/Löschen/.test(text))button.classList.add('pf-danger');
  if(button.classList.contains('pf-danger'))dialog.append(button);
  const path=icons.find(([name])=>name.test(text))?.[1]||'M12 11v6m0-10v1M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0';
  button.prepend(documentIcon('',path,()=>{}).firstElementChild);
 }
 dialogCloseX(dialog);
 document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const {left,right,top,bottom}=dialog.getBoundingClientRect();
  if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)dialog.close();
 });
 openDialog(dialog);
}
const menuIcon=document.createElement('template');
menuIcon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h5m4 0h7M4 17h9m4 0h3"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="17" r="2"/></svg>';
function menuAction(fn,label){
 const b=action('',fn,label);
 b.classList.add('action-menu-trigger');
 b.append(menuIcon.content.cloneNode(true));
 return b;
}
const $=id=>document.getElementById(id), uid=()=>crypto.randomUUID();
const euroFormat=new Intl.NumberFormat('de-AT',{style:'currency',currency:'EUR'});
// Individual values stay numeric in IndexedDB and JSON. Calculations may exceed
// that range, so convert to exact integers before adding or scaling money.
// Even the longest possible JS array of safe cent values sums to at most 26 digits.
function parseExactCents(value,maxDigits=26){
 const match=/^([+-]?)(\d+)(?:\.(\d{1,2}))?$/.exec(value);
 if(!match)return null;
 const digits=(match[2]+(match[3]||'').padEnd(2,'0')).replace(/^0+(?=\d)/,'');
 if(digits.length>maxDigits)return null;
 const amount=BigInt(digits);
 return match[1]==='-'?-amount:amount;
}
function parseDecimalCents(value){
 const exact=parseExactCents(value,16);
 if(exact===null)return null;
 const amount=Number(exact);
 return Number.isSafeInteger(amount)?amount:null;
}
function absCents(cents){return cents<0n?-cents:cents}
function decimalComponents(cents){
 const value=absCents(BigInt(cents));
 return [value/100n,String(value%100n).padStart(2,'0')];
}
function decimalMoney(cents){
 const [units,fraction]=decimalComponents(cents);
 return (cents<0?'-':'')+units+'.'+fraction;
}
function netMoney(cents){return (cents>0?'+':'')+money(cents)}
function money(cents){
 const [units,fraction]=decimalComponents(cents);
 // BigInt has no negative zero. Preserve the sign for values below one euro.
 const signed=cents<0?(units===0n?-0:-units):units;
 return euroFormat.formatToParts(signed).map(part=>part.type==='fraction'?fraction:part.value).join('');
}
function sumCents(entries){return entries.reduce((sum,entry)=>sum+BigInt(entry.cents),0n)}
function roundRatio(numerator,denominator){
 const quotient=numerator/denominator,remainder=numerator%denominator;
 // Round to the nearest integer, with ties toward positive infinity.
 return quotient+(2n*remainder>=denominator?1n:2n*remainder< -denominator?-1n:0n);
}
function maxAbsCents(values){return values.reduce((max,value)=>absCents(value)>max?absCents(value):max,1n)}

function path(id){let p=s.projects.find(x=>x.id===id);return p?(p.parent?path(p.parent)+' / ':'')+p.name:!id?'Nicht zugeordnet':'Unbekannt'}function within(id,root){if(root===UNASSIGNED)return !id;while(id){if(id===root)return true;id=s.projects.find(p=>p.id===id)?.parent}return false}function projectCompare(a,b){return a.name.localeCompare(b.name,'de-AT',{sensitivity:'base',numeric:true})||a.id.localeCompare(b.id)}
function projectTree(){const result=[],seen=new Set();function visit(p,depth){if(seen.has(p.id))return;seen.add(p.id);result.push({p,depth});s.projects.filter(q=>q.parent===p.id).sort(projectCompare).forEach(q=>visit(q,depth+1))}s.projects.filter(p=>!p.parent||!s.projects.some(q=>q.id===p.parent)).sort(projectCompare).forEach(p=>visit(p,0));s.projects.slice().sort(projectCompare).forEach(p=>visit(p,0));return result}
const projectListCollapsed=new Set();
function projectVisible(p){let parent=p.parent;while(parent){if(projectListCollapsed.has(parent))return false;parent=s.projects.find(q=>q.id===parent)?.parent}return true}
const NEW_BOOKING_PROJECT='__new_booking_project__';
function options(el,first){let old=el.value;el.replaceChildren();if(el.id==='project')el.add(new Option('＋ Neues Projekt anlegen',NEW_BOOKING_PROJECT));if(first!==null)el.add(new Option(first,''));if(['filter','bookingProject'].includes(el.id))el.add(new Option('Nicht zugeordnet',UNASSIGNED));projectTree().map(x=>x.p).filter(p=>el.id!=='project'||!p.archived||p.id===old).forEach(p=>el.add(new Option(path(p.id),p.id)));if([...el.options].some(o=>o.value===old))el.value=old;else if(el.id==='project')el.value=''}function row(el,left,right){let d=document.createElement('div');d.className='row';let a=document.createElement('span');a.textContent=left;d.append(a,right);el.append(d)}function totals(entries){
 let expenses=0n,income=0n;
 for(const entry of entries){
  if(entry.kind==='Ausgabe')expenses+=BigInt(entry.cents);
  else income+=BigInt(entry.cents);
 }
 return [expenses,income];
}const viewDirty=new Set();
let projectOptionsKey, categoryOptionsKey, filteredEntries;
function render(scope='all'){
 if(!s)return;
 if(scope==='all'){
  const key=JSON.stringify(s.projects.map(({id,name,parent,archived})=>[id,name,parent,archived]));
  if(key!==projectOptionsKey){
   projectOptionsKey=key;
   for(const [id,label] of [['filter','Alle Projekte'],['bookingProject','Alle Projekte'],['project','Nicht zugeordnet'],['parent','Keines']])options($(id),label);
  }
  refreshCategories();
 }
 if(scope==='all'||scope==='filter'){
  filteredEntries=null;
  for(const id of ['overview','bookings','projectDetail'])viewDirty.add(id);
  if(scope==='all')viewDirty.add('reports');
 }else{
  viewDirty.add(scope);
 }
 renderVisibleView();
}
function overviewEntries(){
 if(filteredEntries)return filteredEntries;
 const project=$('filter').value,cat=$('catfilter').value,from=$('from').value,to=$('to').value;
 const projects=project?new Set(s.projects.filter(p=>within(p.id,project)).map(p=>p.id)):null;
 return filteredEntries=s.entries.filter(x=>(!project||(project===UNASSIGNED?!x.project:x.project===project||projects.has(x.project)))&&(!cat||x.cat===cat)&&(!from||x.date>=from)&&(!to||x.date<=to));
}
function renderVisibleView(keepScroll=true){
 if(typeof s==='undefined'||!s)return;
 const page=document.querySelector('.page:not([hidden])')?.id;
 if(!viewDirty.delete(page))return;
 const position=keepScroll&&scrollY>0&&isListPage(page)?listPosition():null;
 if(page==='overview'){
  const datesEdited=$('period').value==='custom'&&Boolean($('from').value||$('to').value);
  updateFilterCount('projectFilterCount',[Boolean($('catfilter').value),datesEdited]);
  const entries=overviewEntries(),[a,e]=totals(entries);
  setText($('out'),money(a));setText($('inc'),money(e));setText($('net'),netMoney(e-a));$('net').dataset.amountTone=e>a?'income':e<a?'expense':'neutral';
  refreshDashboard(entries);
 }else if(page==='bookings'){
  updateFilterCount('bookingFilterCount',[Boolean($('bookingCategory').value),Boolean($('bookingCompany').value),receiptOnly]);
  const project=$('bookingProject').value,cat=$('bookingCategory').value,company=$('bookingCompany').value,search=$('search').value.trim().replace(/\s+/g,' ').toLowerCase(),paths=new Map();
  const projects=project?new Set(s.projects.filter(p=>within(p.id,project)).map(p=>p.id)):null;
  const from=$('bookingFrom').value,to=$('bookingTo').value;const entries=s.entries.filter(x=>{
   if((from&&x.date<from)||(to&&x.date>to))return false;
   if(cat&&x.cat!==cat)return false;
   if(company&&catKey(x.company||'')!==catKey(company))return false;
   if(project&&(project===UNASSIGNED?x.project:x.project!==project&&!projects.has(x.project)))return false;
   if(receiptOnly&&!bookingReceipts(x).length)return false;
   if(!search)return true;
   if(!paths.has(x.project))paths.set(x.project,path(x.project));
   return [x.desc,x.cat,x.company,paths.get(x.project)].join(' ').toLowerCase().includes(search);
  });
  renderEntries($('entries'),entries,$('grouping').value);
 }else if(page==='projectDetail'){
  renderProjectDetail(overviewEntries());
 }else if(page==='reports'){
  reportSetup();renderReports();
 }
 if(position)restoreListPosition(position);
}
function updateFilterCount(id, flags){
 const count=flags.filter(Boolean).length;
 const indicator=$(id);
 indicator.hidden=!count;
 setText(indicator,count?count+' aktiv':'');
}

function setText(node,text){if(node.textContent!==text)node.textContent=text}
let bookingDefaultDate=recToday();
$('filter').onchange=()=>render('filter');$('date').value=bookingDefaultDate;$('booking').onsubmit=async ev=>{ev.preventDefault();const button=ev.currentTarget.querySelector('[type=submit]');if(button.disabled)return;button.disabled=true;try{const cents=splitActive?splitTotalInput():splitCents($('amount').value);if(cents<=0)return pfAlert(amountProblem($('amount').value));if(receiptBusy)return pfAlert('Belege werden noch geladen.');if(splitActive)return await saveSplit(cents);const old=s.entries.find(y=>y.id===editing);if(editing && !bookingSourceMatches())return pfAlert('Die bearbeitete Buchung wurde inzwischen geändert. Der Entwurf bleibt offen.');let x={...bookingProvenance(old),...bookingCompanyFields(),receipt:null,receipts:[...(attachment||[])],id:editing||uid(),cents};for(let k of ['kind','project','date','desc','cat'])x[k]=$(k).value;x.cat=x.cat.trim();const known=categoryList().find(c=>catKey(c.name)===catKey(x.cat));if(known){if(known.archived&&old?.cat!==known.name)return pfAlert('Kategorie ist archiviert.');x.cat=known.name}if(!bookingDeadlinesCurrent())return;if(!await recApply([x],old))return;Object.assign(x,pfStamp(old,x,bookingDeadlineChanged()));applyBookingDeadlines(x);if(old)s.entries[s.entries.indexOf(old)]=x;else s.entries.push(x);if(await save()){resetBooking();showPage('bookings')}}finally{button.disabled=false}};let projectForBooking=false, bookingProjectSelection='';
const bookingProjectField=$('project');
bookingProjectField.onfocus=()=>{bookingProjectSelection=bookingProjectField.value;};
bookingProjectField.onchange=()=>{
 if(bookingProjectField.value!==NEW_BOOKING_PROJECT){bookingProjectSelection=bookingProjectField.value;return;}
 bookingProjectField.blur();
 bookingProjectField.value=bookingProjectSelection;
 createProject('',true);
};
function createProject(parent='',forBooking=false){
 if(!s)return;
 projectForBooking=forBooking;
 $('newproject').reset();
 $('parent').value=parent;
 openDialog($('projectCreateDialog'));
}
$('addProject').onclick=()=>createProject();
$('cancelProject').onclick=()=>$('projectCreateDialog').close();
$('newproject').onsubmit=async ev=>{
 ev.preventDefault();const name=$('pname').value.trim(),parent=$('parent').value||null;
 if(!name||parent&&!s.projects.some(p=>p.id===parent))return pfAlert('Bitte einen Namen und ein vorhandenes übergeordnetes Projekt wählen.');
 const button=ev.currentTarget.querySelector('[type=submit]');
 if(button.disabled)return;
 button.disabled=true;
 try{
  const id=uid();
  s.projects.push({id,name,parent,color:$('pcolor').value});
  if(await save()){
   if(projectForBooking){bookingProjectField.value=id;bookingProjectSelection=id;}
   $('projectCreateDialog').close();
  }
 }finally{button.disabled=false}
};
/* 0.8.39 iPhone/iPad: Dateien über das Teilen-Menü anbieten (Speichern in Dateien/iCloud) statt über die Dateivorschau.
   Rückgabe: false, wenn das Teilen-Menü abgebrochen wurde; sonst true. Ohne Teilen-Menü oder bei Fehlern wie bisher als Download. */
const pfIsIOS=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
/* 0.8.43 Gemeinsamer Baustein für Dateiausgabe: Teilen-Menü und Download */
function pfCount(n,one,many){return n+' '+(n===1?one:many)}
async function pfShareFile(file,data={},before){
 if(!navigator.canShare?.({files:[file]}))return 'none';
 try{if(before)before();await navigator.share({files:[file],...data});return 'shared'}
 catch(error){return error?.name==='AbortError'?'abort':'error'}
}
function pfSaveAnchor(fileName,content,type){
 const blob=content instanceof Blob?content:new Blob([content],{type});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fileName;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
async function download(name,content,type){
 const fileName=demoExportName(name);
 if(pfIsIOS()){
  const result=await pfShareFile(new File([content],fileName,{type}),{title:'ProjektFinanzen'});
  if(result==='shared')return true;
  if(result==='abort')return false;
 }
 pfSaveAnchor(fileName,content,type);
 return true;
}
function exportBookingsCsv(entries,name){let q=x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';download(name,exportCsv('Datum;Projekt;Kategorie;Bezeichnung;Art;Betrag;Geschäft / Firma\n'+entries.map(x=>[x.date,path(x.project),x.cat,x.desc,x.kind,decimalMoney(x.cents).replace('.',','),x.company||''].map(q).join(';')).join('\n')),'text/csv')}

function receiptsOf(x){return Array.isArray(x.receipts)?x.receipts:x.receipt?[x.receipt]:[]}
function bookingReceipts(x){return [...receiptsOf(x),...(s.documents||[]).filter(d=>d.bookingId===x.id).flatMap(d=>Array.isArray(d.receipts)?d.receipts:[])]}
let receiptBusy=false,receiptSession=0;
function receiptStatus(){ $('receiptstatus').textContent=attachment?.length?`${attachment.length} Beleg(e)`:'';$('receipt').value='';$('removeReceipt').hidden=!attachment?.length; }
$('receipt').onchange=async()=>{const files=[...$('receipt').files],session=receiptSession;if(!files.length||receiptBusy)return;if(files.some(f=>f.size>10000000)){receiptStatus();return pfAlert('Maximal 10 MB pro Beleg')}receiptBusy=true;$('receipt').disabled=true;try{const added=[];for(const f of files){added.push(await readReceiptFile(f))}let notice='';if(session===receiptSession){const m=mergeNewReceipts(attachment||[],added);attachment=m.list;notice=duplicateReceiptNotice(m.skipped)}if(notice)pfAlert(notice)}catch{pfAlert('Belege konnten nicht gelesen werden')}finally{receiptBusy=false;$('receipt').disabled=false;receiptStatus()}};
function receiptList(items,editable=false){const d=document.createElement('dialog');d.className='receipt-dialog';const draw=()=>{d.replaceChildren();const h=document.createElement('h2');h.textContent='Belege';d.append(h);items.forEach((r,i)=>{const line=document.createElement('div');line.className='receipt-item';const name=document.createElement('span');name.textContent=r.name;const open=document.createElement('button');open.textContent='Öffnen';open.onclick=()=>{d.close();showReceipt(r,()=>receiptList(items,editable))};line.append(name,open);if(editable){const del=document.createElement('button');del.className='compact';del.textContent='×';del.setAttribute('aria-label','Beleg entfernen');del.onclick=async()=>{if(await pfConfirm('Diesen Beleg entfernen?')){items.splice(i,1);receiptStatus();draw()}};line.append(del)}d.append(line)});dialogCloseX(d)};draw();d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);openDialog(d)}
let bookingSource=null;
function bookingSourceMatches(){return bookingSource===JSON.stringify(s.entries.filter(x=>splitEditing?x.splitId===splitEditing:x.id===editing))}
function bookingCompanyFields(){const company=canonicalCompany($('company').value);return company?{company}:{}}
function hasBookingDraft(){return Boolean(hasBookingDeadlineDraft()||$('company').value||editing||attachment?.length||receiptBusy||splitActive||$('recActive').checked||$('desc').value||$('amount').value||$('cat').value||$('project').value||$('kind').value!=='Ausgabe'||$('date').value!==bookingDefaultDate)}
function pfUpdateBlock(){
 // Gibt den konkreten Grund zurück, warum eine Aktualisierung gerade nicht startet (oder null).
 if(!s)return {text:'Die App ist noch nicht bereit. Bitte warte kurz und versuche es erneut.'};
 if(document.body.hasAttribute('data-storage-pending'))return {text:'Die App speichert gerade. Bitte warte kurz und versuche es erneut.'};
 if(hasBookingDraft()){
  if(editing)return {text:'Eine Buchung wird gerade bearbeitet. Bitte speichere oder verwirf die Änderung.',goto:'new',label:'Zur Buchung'};
  const bits=[$('desc').value.trim(),$('amount').value.trim()?'€ '+$('amount').value.trim():''].filter(Boolean);
  return {text:'Im Formular „Neue Buchung“ ist noch ein Entwurf offen'+(bits.length?' ('+bits.join(', ')+')':'')+'. Bitte speichere oder verwirf ihn.',goto:'new',label:'Zum Entwurf'};
 }
 if(document.querySelector('dialog[open]'))return {text:'Ein Fenster ist noch geöffnet. Bitte schließe es und versuche es erneut.'};
 if(['receipt','ocrFile'].some(id=>$(id)?.files?.length))return {text:'Im Formular ist noch eine Datei ausgewählt. Bitte speichere oder entferne sie.',goto:'new',label:'Zum Formular'};
 return null;
}
function resetBooking(){resetBookingDeadlines();bookingSource=null;$('kind').value='Ausgabe';recReset();clearSplit();receiptSession++;editing=null;attachment=null;$('project').value=bookingProjectSelection='';$('company').value='';$('amount').value=$('desc').value=$('cat').value=$('pickcat').value='';bookingDefaultDate=recToday();$('date').value=bookingDefaultDate;receiptStatus();if(typeof refreshSuggestions==='function')refreshSuggestions()}
$('cancel').onclick=()=>{resetBooking();showPage('bookings')};$('removeReceipt').onclick=()=>{if(attachment?.length)receiptList(attachment,true)};for(let k of ['catfilter','from','to'])$(k).onchange=()=>render('filter');


function showReceipt(receipt,returnToList){try{const m=/^data:([^;,]*);base64,(.*)$/s.exec(receipt.data);if(!m)throw Error();const bytes=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0));let type=m[1].toLowerCase();if(!type||type==='application/octet-stream'){const ext=receipt.name.split('.').pop().toLowerCase();type=({pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',heic:'image/heic',heif:'image/heif',webp:'image/webp'})[ext]||'application/octet-stream'}const blob=new Blob([bytes],{type});const url=URL.createObjectURL(blob);const d=el('dialog'),actions=el('div',undefined,'pf-preview-actions');d.className='pf-receipt-preview';const title=el('h2',receipt.name);const a=el('a','Datei sichern');a.href=url;a.download=demoExportName(receipt.name);a.className='pf-file-action';actions.append(a);d.append(title,actions);dialogCloseX(d);if(/^image\/(jpeg|png|gif|webp|heic|heif|avif)$/.test(type)){const img=document.createElement('img');img.src=url;img.alt=receipt.name;d.append(img)}else if(type==='application/pdf'){const box=el('div',undefined,'pf-pdf-pages');box.setAttribute('role','document');box.setAttribute('aria-label','PDF-Beleg');d.append(box);const fallback=()=>{box.remove();const frame=document.createElement('iframe');frame.src=url;frame.title='PDF-Beleg';d.append(frame)};let stop=()=>{};d.addEventListener('close',()=>stop(),{once:true});renderPdfPages(bytes,box).then(s=>{stop=s},fallback)}const share=document.createElement('button');share.textContent='Teilen / Öffnen';const file=new File([blob],demoExportName(receipt.name),{type});if(navigator.canShare?.({files:[file]})){share.onclick=async()=>{if(await pfShareFile(file)==='error')pfAlert('Teilen fehlgeschlagen')};actions.append(share)}d.addEventListener('close',()=>{d.remove();returnToList?.();setTimeout(()=>URL.revokeObjectURL(url),60000)},{once:true});document.body.append(d);openDialog(d)}catch(e){pfAlert('Belegdatei konnte nicht gelesen werden')}}

let receiptOnly=false;
const listScroll=new Map();
function isListPage(id){return id==='bookings'||id==='projectDetail'}
function listPosition(){
 const row=scrollY>0?document.elementFromPoint(innerWidth/2,innerHeight/2)?.closest('.entry-line'):null;
 return {y:scrollY,row,top:row?.getBoundingClientRect().top};
}
function restoreListPosition(position){
 const row=position?.row;
 const y=row?.isConnected&&row.getClientRects().length
  ?scrollY+row.getBoundingClientRect().top-position.top:position?.y??0;
 if(y!==scrollY)window.scrollTo(0,y);
}
function showPage(id){
 const previous=document.querySelector('.page:not([hidden])')?.id;
 if(previous!==id&&isListPage(previous))listScroll.set(previous,listPosition());
 document.body.classList.toggle('booking-active',id==='new');
 document.querySelectorAll('.page').forEach(p=>p.hidden=p.id!==id);
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===id));
 renderVisibleView(false);
 if(previous!==id||!isListPage(id))restoreListPosition(listScroll.get(id));
 if(typeof refreshSuggestions==='function')refreshSuggestions();
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{showPage(b.dataset.page);if(b.dataset.page==='settings')document.dispatchEvent(new Event('pf-more-open'))});showPage('overview');function catKey(n){return n.trim().toLocaleLowerCase('de-AT')}
function categoryParts(){return [...s.entries,...(s.series||[]).flatMap(r=>r.parts)]}
function categoryList(){const map=new Map();for(const c of (Array.isArray(s.categories)?s.categories:[])){if(c&&typeof c.name==='string'&&c.name.trim())map.set(c.name,{name:c.name,archived:!!c.archived})}for(const x of categoryParts())if(x.cat&&!map.has(x.cat))map.set(x.cat,{name:x.cat,archived:false});return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name,'de-AT',{sensitivity:'base'}))}
function refreshCategories(){const all=categoryList(),key=JSON.stringify(all);
 if(key!==categoryOptionsKey){categoryOptionsKey=key;const active=all.filter(c=>!c.archived),old=$('pickcat').value;$('pickcat').replaceChildren(new Option('Kategorie auswählen',''),...active.map(c=>new Option(c.name,c.name)));if(active.some(c=>c.name===old))$('pickcat').value=old;$('categories').replaceChildren(...active.map(c=>new Option(c.name)));for(const id of ['catfilter','bookingCategory']){const el=$(id),previous=el.value;el.replaceChildren(new Option('Alle Kategorien',''),...all.map(c=>new Option(c.name,c.name)));if(all.some(c=>c.name===previous))el.value=previous;}}if($('categoryDialog').open)renderCategoryManager(all)}
async function categoryChange(name,target,merge=false){const all=categoryList();const c=all.find(c=>c.name===name);if(!c)return;target=target.trim();if(!target)return pfAlert('Name erforderlich');const existing=all.find(q=>q.name!==name&&catKey(q.name)===catKey(target));if(existing&&!merge)return pfAlert('Kategorie existiert bereits. Bitte zusammenführen.');if(merge&&!existing)return pfAlert('Zielkategorie fehlt');if(existing)target=existing.name;for(const x of categoryParts())if(x.cat===name)x.cat=target;for(const doc of s.documents||[])if(doc.category===name)doc.category=target;for(const input of $('splitRows').querySelectorAll('input[list=categories]'))if(input.value===name)input.value=target;for(const id of ['catfilter','bookingCategory'])if($(id).value===name){if(![...$(id).options].some(o=>o.value===target))$(id).add(new Option(target,target));$(id).value=target;}if($('cat').value===name)$('cat').value=target;s.categories=all.filter(q=>q.name!==name);if(!existing)s.categories.push({name:target,archived:c.archived});if(await save()&&bookingSource){const source=JSON.parse(bookingSource);for(const x of source)if(x.cat===name)x.cat=target;bookingSource=JSON.stringify(source)}}
let categoryManagerKey;
function renderCategoryManager(all){
 const root=$('categoryRows'),counts=new Map(),used=new Set();
 for(const x of s.entries)counts.set(x.cat,(counts.get(x.cat)||0)+1);
 for(const series of s.series||[])for(const x of series.parts)used.add(x.cat);
 for(const doc of s.documents||[])used.add(doc.category);
 const query=catKey($('categoryManagerSearch').value);
 const key=JSON.stringify([query,all.map(c=>[c,counts.get(c.name)||0,used.has(c.name)])]);
 if(key===categoryManagerKey)return;
 categoryManagerKey=key;
 root.replaceChildren();
 for(const c of all.filter(entry=>catKey(entry.name).includes(query))){const line=el('div');line.className='row category-manager-row';const count=counts.get(c.name)||0;const info=el('span',c.name+(c.archived?' (archiviert)':'')+' · '+count+(count===1?' Buchung':' Buchungen'));line.append(info,menuAction(()=>{const d=el('dialog');d.append(el('h3',c.name),action('Umbenennen',async()=>{const n=await pfPrompt('Neuer Name',c.name);if(n!==null)categoryChange(c.name,n);d.close()}));const targets=all.filter(q=>q.name!==c.name&&!q.archived);if(targets.length){const select=el('select');targets.forEach(q=>select.add(new Option(q.name,q.name)));d.append(select,action('Zusammenführen',async()=>{if(await pfConfirm('Alle zugeordneten Buchungen in '+select.value+' verschieben?')){categoryChange(c.name,select.value,true);d.close()}}))}if(!count&&!used.has(c.name))d.append(action('Löschen',async()=>{if(categoryParts().some(x=>x.cat===c.name)||(s.documents||[]).some(doc=>doc.category===c.name))return pfAlert('Kategorie wird verwendet.');if(!await pfConfirm('Kategorie „'+c.name+'“ endgültig löschen?'))return;s.categories=categoryList().filter(q=>q.name!==c.name);for(const id of ['catfilter','bookingCategory'])if($(id).value===c.name)$(id).value='';if($('cat').value===c.name)$('cat').value='';save();d.close()}));d.append(action(c.archived?'Aktivieren':'Archivieren',()=>{s.categories=all.map(q=>q.name===c.name?{...q,archived:!q.archived}:q);save();d.close()}));openActionMenu(d)},'Kategorieaktionen'));info.onclick=()=>line.querySelector('button').click();root.append(line)}}
$('categoryManagerSearch').oninput=()=>renderCategoryManager(categoryList());
$('addCategory').onclick=async()=>{const n=await pfPrompt('Neue Kategorie');if(!n?.trim())return;const all=categoryList();if(all.some(c=>catKey(c.name)===catKey(n)))return pfAlert('Kategorie existiert bereits');s.categories=[...all,{name:n.trim(),archived:false}];save()};$('manageCategories').onclick=()=>{openDialog($('categoryDialog'));refreshCategories()};$('closeCategories').onclick=()=>$('categoryDialog').close();
$('pickcat').onchange=()=>{if($('pickcat').value)$('cat').value=$('pickcat').value;$('pickcat').value=''};const expandedProjects=new Set();
let dashboardCards=new Map();
const dashboardTotals={};
const budgetTotals={};

// Build direct totals in one pass. Only changed direct amounts are propagated
// through the project hierarchy, unless parent assignments themselves changed.
function projectNet(entries,projects,cache,prefix=''){
 const direct=new Map();
 for(const x of entries){
  if(!x.project||(prefix&&!x.date.startsWith(prefix)))continue;
  const amount=BigInt(x.cents)*(x.kind==='Ausgabe'?1n:-1n);
  direct.set(x.project,(direct.get(x.project)||0n)+amount);
 }
 const hierarchy=JSON.stringify([...projects.values()].map(p=>[p.id,p.parent]));
 if(hierarchy!==cache.hierarchy)Object.assign(cache,{hierarchy,direct:new Map(),net:new Map()});
 for(const id of new Set([...direct.keys(),...cache.direct.keys()])){
  const delta=(direct.get(id)||0n)-(cache.direct.get(id)||0n);
  if(!delta)continue;
  const seen=new Set();
  for(let parent=id;parent&&!seen.has(parent);parent=projects.get(parent)?.parent){
   seen.add(parent);
   cache.net.set(parent,(cache.net.get(parent)||0n)+delta);
  }
 }
 cache.direct=direct;
 return cache.net;
}

function refreshDashboard(entries){
 const dashboard=$('dashboard'),selected=$('filter').value;
 const projects=new Map(s.projects.map(p=>[p.id,p]));
 const net=projectNet(entries,projects,dashboardTotals);
 const max=maxAbsCents(s.projects.map(p=>net.get(p.id)||0n));
 const showBudget=budgetToggle.checked, date=new Date().toLocaleDateString('sv-SE');
 const nextCards=new Map(),nodes=[],allAmounts=new Map();
 const cached=(key,signature,create)=>{
  let card=dashboardCards.get(key);
  if(card?.signature!==signature)card={node:create(),signature};
  nextCards.set(key,card);nodes.push(card.node);
 };
 function budgetNet(period){
  if(!allAmounts.has(period)){
   const prefix=period==='month'?date.slice(0,7):period==='year'?date.slice(0,4):'';
   allAmounts.set(period,projectNet(s.entries,projects,budgetTotals[period]??={},prefix));
  }
  return allAmounts.get(period);
 }
 if(selected)cached('reset','',()=>{
  const reset=el('button','← Alle Projekte');
  reset.onclick=()=>{$('filter').value='';render('filter');window.pfShareSync?.('filter')};
  return reset;
 });
 const filterActive=Boolean($('catfilter').value||$('from').value||$('to').value);
 const hideEmpty=filterActive&&hideEmptyToggle.checked&&!showHiddenProjects;
 const matching=new Set();
 if(hideEmpty)for(const x of entries){for(let id=x.project,seen=new Set();id&&!seen.has(id);id=projects.get(id)?.parent){seen.add(id);matching.add(id)}}
 let hiddenCount=0;
 function add(p,depth){
  if(hideEmpty&&!matching.has(p.id)&&!(selected&&depth===0&&p.id===selected)){hiddenCount++;return}
  const children=s.projects.filter(q=>q.parent===p.id).sort(projectCompare);
  const expanded=expandedProjects.has(p.id),color=projectColor(p.id),value=net.get(p.id)||0n;
  const period=p.budget?.period, annual=period==='month'&&p.budget.repeat==='year';
  const limit=showBudget&&period?budgetLimit(p,period,new Set(),date):null;
  const spent=limit===null?0n:budgetNet(period).get(p.id)||0n;
  const yearLimit=showBudget&&annual?budgetLimit(p,'year',new Set(),date):null;
  const yearSpent=yearLimit===null?0n:budgetNet('year').get(p.id)||0n;
  const budgetKey=showBudget&&period?[p.budget.mode,period,annual,date.slice(0,7),limit?.toString(),String(spent),yearLimit?.toString(),String(yearSpent)]:null;
  const signature=JSON.stringify([p.name,p.archived,selected===p.id,color,depth,!!children.length,expanded,String(value),budgetKey]);
  cached(p,signature,()=>{
   const line=el('div',undefined,'tree-line');
   line.style.marginLeft=Math.min(depth,5)*10+'px';line.dataset.depth=String(Math.min(depth,3));
   const b=el('button',undefined,'tree-project'),wrap=el('div',undefined,'tree-card'),head=el('div',undefined,'tree-head');
   markColor(wrap,p.id);
   b.append(el('span',p.name+(p.archived?' (archiviert)':'')),value<0n?el('span','+'+money(-value),'tree-cost tree-gain'):el('span',money(value),'tree-cost'));
   if(selected===p.id)b.setAttribute('aria-current','true');
   const bar=el('progress');
   bar.style.accentColor=color;bar.style.setProperty('--bar-color',color);
   bar.max=Number(max);bar.value=Number(absCents(value));
   b.append(bar);b.onclick=()=>openProject(p.id);head.append(b);
   if(children.length){
    const toggle=el('button',undefined,'tree-toggle');toggle.type='button';
    toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
    toggle.setAttribute('aria-label',(expanded?'Einklappen: ':'Ausklappen: ')+p.name);
    toggle.setAttribute('aria-expanded',String(expanded));
    toggle.onclick=()=>{
     if(expandedProjects.has(p.id))expandedProjects.delete(p.id);else expandedProjects.add(p.id);
     refreshDashboard(overviewEntries());
    };
    head.append(toggle);
   }
   const menu=action('⋯',()=>projectMenu(p),'Projektaktionen: '+p.name);
   menu.classList.add('tree-menu');
   menu.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h5m4 0h7M4 17h9m4 0h3"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="17" r="2"/></svg>';
   head.append(menu);wrap.append(head);
   const budget=budgetView(p,period=>budgetNet(period).get(p.id)||0n);
   if(budget)wrap.append(budget);
   line.append(wrap);
   return line;
  });
  const bar=nodes.at(-1).querySelector('progress');
  if(bar.max!==Number(max)){
   bar.max=Number(max);bar.value=Number(absCents(value));
  }
  if(expanded)children.forEach(child=>add(child,depth+1));
 }
 s.projects.filter(p=>selected?p.id===selected:!p.parent).sort(projectCompare).forEach(p=>add(p,0));
 if(filterActive&&hideEmptyToggle.checked&&(hiddenCount||showHiddenProjects)){
  const label=showHiddenProjects?'Leere Projekte wieder ausblenden':hiddenCount+(hiddenCount===1?' Projekt':' Projekte')+' ausgeblendet · anzeigen';
  cached('hidden-hint',label,()=>{const hint=action(label,()=>{showHiddenProjects=!showHiddenProjects;refreshDashboard(overviewEntries())});hint.classList.add('hidden-projects-hint');return hint});
 }
 const unassigned=entries.filter(x=>!x.project);
 if(unassigned.length){
  const [a,e]=totals(unassigned),label='Nicht zugeordnet · '+money(a-e);
  cached('unassigned',label,()=>action(label,()=>{$('bookingProject').value=UNASSIGNED;window.pfShareSync?.('bookingProject');viewDirty.add('bookings');showPage('bookings')}));
 }
 dashboardCards=nextCards;
 syncChildren(dashboard,nodes);
}
$('search').oninput=()=>render('bookings');$('onlyReceipts').onclick=()=>{receiptOnly=!receiptOnly;$('onlyReceipts').textContent=receiptOnly?'Alle Buchungen anzeigen':'Nur Belege anzeigen';render('bookings')};$('clearFilters').onclick=()=>{for(let k of ['filter','catfilter','from','to','search','bookingProject','bookingCategory','bookingCompany'])$(k).value='';$('period').value='all';$('bookingPeriod').value='all';$('bookingFrom').value='';$('bookingTo').value='';$('bookingDates').hidden=true;receiptOnly=false;$('onlyReceipts').textContent='Nur Belege anzeigen';render('filter')};$('period').onchange=()=>{let p=$('period').value,n=new Date(),fmt=d=>d.toLocaleDateString('sv-SE');if(p==='custom'){$('projectFilterDetails').open=true;render('filter');return} $('from').value=p==='all'?'':fmt(new Date(n.getFullYear(),p==='year'?0:n.getMonth(),1));$('to').value=p==='all'?'':fmt(new Date(n.getFullYear(),p==='year'?12:n.getMonth()+1,0));render('filter')};

function allowedParent(id,parent){return !parent||s.projects.some(p=>p.id===parent)&&!within(parent,id)}
function editProject(id){
 const p=s.projects.find(x=>x.id===id);if(!p)return;const original=JSON.stringify(p);
 const d=document.createElement('dialog');d.className='pf-form-dialog';
 const f=document.createElement('form'),h=document.createElement('h2');h.textContent='Projekt bearbeiten';
 const nl=document.createElement('label'),n=document.createElement('input');nl.textContent='Projektname';n.value=p.name;n.required=true;nl.append(n);
 const pl=document.createElement('label'),sel=document.createElement('select');pl.textContent='Übergeordnetes Projekt';sel.add(new Option('Keines (Hauptprojekt)',''));
 for(const {p:q} of projectTree()){if(allowedParent(id,q.id)&&(!q.archived||q.id===p.parent))sel.add(new Option(path(q.id)+(q.archived?' (archiviert)':''),q.id))}sel.value=p.parent||'';pl.append(sel);
 const info=document.createElement('p');info.textContent='Buchungen, Belege und Unterprojekte bleiben erhalten. Projektkosten werden neu zugeordnet.';
 const ok=document.createElement('button');ok.textContent='Speichern';const cancel=document.createElement('button');cancel.type='button';cancel.className='pf-cancel';cancel.textContent='Abbrechen';cancel.onclick=()=>d.close();
 const controls=el('div',undefined,'pf-dialog-actions');controls.append(cancel,ok);
 const cl=el('label','Projektfarbe'), cs=colorSelect(p.color);cl.append(cs);f.append(h,nl,pl,cl,info,controls);d.append(f);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});
 f.onsubmit=async e=>{e.preventDefault();if(ok.disabled)return;const name=n.value.trim(),parent=sel.value||null,current=s.projects.find(x=>x.id===id);if(!name||!allowedParent(id,parent))return pfAlert('Ungültiger Projektname oder übergeordnetes Projekt.');if(JSON.stringify(current)!==original)return pfAlert('Dieses Projekt wurde inzwischen geändert. Bitte den Projekteditor erneut öffnen.');ok.disabled=true;Object.assign(current,{name,parent,color:cs.value});if(await save())d.close();ok.disabled=false};openDialog(d);
}

// Update discovery is independent of installing or activating application code.
(()=>{
 const status=$('checkStatus');
 const retry=sessionStorage.getItem(RELEASE_PROFILE.importRetry);
 if(retry&&retry!==APP_RELEASE.version){
  sessionStorage.removeItem(RELEASE_PROFILE.importRetry);
  status.textContent='Aktualisierung abgeschlossen. Bitte den Dateiimport erneut durchführen.';
 }
 if(!('serviceWorker' in navigator)){
  status.textContent='Updates werden in diesem Browser nicht unterstützt.';
  return;
 }
 let checking=false;
 async function check(manual=false){
  if(!manual&&(!navigator.onLine||!$('autoUpdateCheck').checked))return;
  if(checking)return;
  checking=true;
  try{
   const response=await fetch('./sw.js?pfcheck='+Date.now(),{cache:'no-store'});
   if(!response.ok)throw Error();
   const cache=(await response.text()).match(/const CACHE='([^']+)';/)?.[1];
   const version=cache?.startsWith(RELEASE_PROFILE.cache)?cache.slice(RELEASE_PROFILE.cache.length):'';
   if(!/^\d+\.\d+\.\d+$/.test(version))throw Error();
   const newer=version.localeCompare(APP_RELEASE.version,undefined,{numeric:true})>0;
   $('availableVersion').textContent=version+RELEASE_PROFILE.suffix;
   $('lastUpdateCheck').textContent='Zuletzt geprüft: '+new Date().toLocaleString('de-AT');
   const note=$('moreUpdateNote');
   if(note)note.textContent=newer?'Version '+version+' verfügbar':'';
   if(manual||newer)status.textContent=newer?'Eine neuere Version ist verfügbar. Der sichere Wechsel ist in dieser Vorabfassung gesperrt.':'Keine weitere Version gefunden.';
  }catch{if(manual)status.textContent='Updateprüfung nicht möglich. Bitte Internetverbindung prüfen.';}
  finally{checking=false;}
 }
 $('updateMessages').onclick=()=>$('openMessages').click();
 const autoUpdateKey=RELEASE_PROFILE.autoUpdate;
 const savedAutoUpdate=localStorage.getItem(autoUpdateKey);
 const legacyAutoUpdate=RELEASE_PROFILE.legacyAutoUpdate?localStorage.getItem(RELEASE_PROFILE.legacyAutoUpdate):null;
 if(savedAutoUpdate===null&&legacyAutoUpdate!==null)localStorage.setItem(autoUpdateKey,legacyAutoUpdate);
 $('autoUpdateCheck').checked=(savedAutoUpdate??legacyAutoUpdate)!=='off';$('autoUpdateCheck').onchange=()=>{localStorage.setItem(autoUpdateKey,$('autoUpdateCheck').checked?'on':'off');if($('autoUpdateCheck').checked)check();}; $('checkUpdate').onclick=()=>check(true);
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(()=>{
  check();
  document.addEventListener('pf-state-ready',()=>check());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
  window.addEventListener('online',()=>check());
  setInterval(()=>{if(!document.hidden)check();},60000);
 }).catch(()=>{status.textContent='Update-Dienst konnte nicht gestartet werden.';});
})();

let detailProject=null;
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function action(text,fn,label){const b=el('button',text,'compact');b.type='button';b.onclick=fn;if(/^Löschen$/.test(text))b.classList.add('pf-danger');if(/^(Abbrechen|Schließen)$/.test(text))b.classList.add('pf-cancel');if(label)b.setAttribute('aria-label',label);return b}
async function editEntry(x,duplicate=false){if(hasBookingDraft()&&!await pfConfirm('Den aktuellen Buchungsentwurf verwerfen?'))return;recReset();clearSplit();receiptSession++;editing=duplicate?null:x.id;bookingSource=duplicate?null:JSON.stringify(s.entries.filter(y=>x.splitId?y.splitId===x.splitId:y.id===x.id));attachment=[...receiptsOf(x)];receiptStatus();for(const k of ['kind','project','date','desc','cat'])$(k).value=x[k];bookingProjectSelection=$('project').value;$('company').value=x.company||'';$('amount').value=decimalMoney(x.cents);if(x.splitId)loadSplit(x,duplicate);if(!duplicate)recLoad(x);resetBookingDeadlines();syncBookingDeadlineControls();showPage('new')}
function splitBranchButton(x){
 const b=action('',()=>showSplitGroup(x),'Teilbuchungen anzeigen');b.className='split-branch';b.title='Teilbuchungen anzeigen';
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'2','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
 const shape=(tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);svg.append(n)};
 shape('path',{d:'M6 6v12 M18 6a9 9 0 0 1-9 9H6'});for(const [cx,cy] of [[6,3],[18,3],[6,21]])shape('circle',{cx,cy,r:3});b.append(svg);return b;
}
function showSplitGroup(x){
 const parts=s.entries.filter(y=>y.splitId===x.splitId),d=el('dialog');d.className='split-group-dialog';
 d.append(el('h3',x.desc),el('p',x.date.split('-').reverse().join('.')+' · '+parts.length+' Teilbuchungen'));
 const [expenses,income]=totals(parts),total=income-expenses;d.append(el('strong','Gesamtbetrag: '+(total<0?'−':'+')+money(absCents(total))));
 for(const y of parts){const line=el('div',undefined,'split-group-line'),info=el('div');info.append(el('b',path(y.project)),el('small',y.cat||'Ohne Kategorie'));markColor(info,y.project);line.append(info,el('span',(y.kind==='Ausgabe'?'−':'+')+money(y.cents),y.kind==='Ausgabe'?'expense':'income'));d.append(line)}
 d.append(action('Schließen',()=>d.close()));document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});openDialog(d);
}
function entryCheckbox(x){
 const box=el('input');box.type='checkbox';box.style.width='22px';box.style.flexShrink='0';
 box.setAttribute('aria-label',x.desc+' auswählen');
 box.onchange=()=>{if(box.checked)chosen.add(x.id);else chosen.delete(x.id);updateMulti()};
 return box;
}
function entryLine(x,projectName,color){const r=el('div',undefined,'entry-line'), info=el('div',undefined,'entry-info');const heading=el('b',x.desc);if(x.splitId)heading.append(splitBranchButton(x));if(x.recId){const repeat=action('↻',()=>recManager(),'Buchungsserie');repeat.classList.add('entry-repeat');heading.append(repeat)}const project=el('small',projectName,'entry-project'),meta=el('small',x.date.split('-').reverse().join('.')+(x.cat?' · '+x.cat:'')+(x.company?' · '+x.company:''),'entry-meta');info.append(heading,project,meta);const amount=el('span',(x.kind==='Ausgabe'?'−':'+')+money(x.cents),x.kind==='Ausgabe'?'expense':'income');r.classList.add('project-mark');r.style.setProperty('--project-color',color);r.append(info,amount);const receiptSlot=el('div',undefined,'entry-receipt-slot');const lineReceipts=bookingReceipts(x);if(lineReceipts.length)receiptSlot.append(action('📎 '+lineReceipts.length,()=>receiptList(lineReceipts),'Belege öffnen'));r.append(receiptSlot);r.append(menuAction(()=>{const d=el('dialog');d.append(el('h3',x.desc),action('Bearbeiten',()=>{d.close();editEntry(x)}),action('Duplizieren',()=>{d.close();editEntry(x,true)}),action('Beleg / Fristen',()=>{d.close();openBookingDocument(x)}),action('Erstellungsdetails',()=>{d.close();showBookingDetails(x)}),action('Löschen',async()=>{d.close();if(await pfConfirm(x.splitId?'Gesamte Splittbuchung löschen?':'Buchung löschen?')){s.entries=s.entries.filter(y=>x.splitId?y.splitId!==x.splitId:y.id!==x.id);save()}}));openActionMenu(d)},'Buchungsaktionen'));return r}
const closedGroups=new Set();
const entryListViews=new WeakMap();

// Remove obsolete nodes before moving survivors so a deletion does not detach
// every following row. Existing nodes retain focus and the browser's scroll anchor.
function syncChildren(parent,nodes,after=null){
 const wanted=new Set(nodes);
 for(let node=after?after.nextSibling:parent.firstChild;node;){
  const next=node.nextSibling;
  if(!wanted.has(node))node.remove();
  node=next;
 }
 const pending=document.createDocumentFragment();
 let cursor=after?after.nextSibling:parent.firstChild;
 for(const node of nodes){
  if(node!==cursor){pending.append(node);continue}
  if(pending.childNodes.length)parent.insertBefore(pending,cursor);
  cursor=cursor.nextSibling;
 }
 if(pending.childNodes.length)parent.append(pending);
}

function renderEntries(target,entries,mode){
 const selectable=target.id==='entries';
 if(selectable){
  visibleEntries=entries;
  if(chosen.size){
   const ids=new Set(entries.map(x=>x.id));
   for(const id of chosen)if(!ids.has(id))chosen.delete(id);
  }
  updateMulti();
 }
 const asc=$('sortDate').value==='asc';
 const sorted=sortEntries(entries,asc),projects=new Map();
 const project=id=>{
  if(!projects.has(id))projects.set(id,{name:path(id),color:projectColor(id)});
  return projects.get(id);
 };
 const levels=mode==='both'?['project','month']:mode==='project'?['project']:mode==='month'?['month']:[];
 let view=entryListViews.get(target);
 if(view?.mode!==mode){
  view={mode,children:new Map()};
  entryListViews.set(target,view);
 }
 const withCheckbox=selectable&&multiMode;

 function draw(parent,view,items,depth,prefix,after=null){
  const next=new Map(),nodes=[];
  if(depth===levels.length){
   for(const x of items){
    const {name,color}=project(x.project);
    const old=view.children.get(x.id);
    // Bulk moves and category renames can update an entry object in place.
    const same=old?.entry===x&&old.name===name&&old.color===color&&old.cat===x.cat;
    const node=same?old.node:entryLine(x,name,color);
    const hadCheckbox=same&&old.checkbox;
    if(withCheckbox){
     if(!hadCheckbox)node.prepend(entryCheckbox(x));
     const box=node.firstChild,checked=chosen.has(x.id);
     if(box.checked!==checked)box.checked=checked;
    }else if(hadCheckbox){
     node.firstChild.remove();
    }
    next.set(x.id,{entry:x,node,name,color,cat:x.cat,checkbox:withCheckbox});
    nodes.push(node);
   }
  }else{
   const level=levels[depth],groups=new Map();
   for(const x of items){
    const key=level==='month'?x.date.slice(0,7):x.project;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(x);
   }
   const keys=[...groups.keys()].sort((a,b)=>level==='month'?(asc?1:-1)*a.localeCompare(b):project(a).name.localeCompare(project(b).name,'de'));
   for(const key of keys){
    const list=groups.get(key),id=prefix+'/'+key;
    let group=view.children.get(key);
    if(!group){
     const node=el('details',undefined,'entry-group');
     node.open=!closedGroups.has(id);
     group={node,children:new Map()};
    }
    const {node}=group;
    const name=level==='month'?new Date(key+'-15T12:00:00').toLocaleDateString('de-AT',{month:'long',year:'numeric'}):project(key).name;
    const color=level==='project'?project(key).color:'';
    const [a,e]=totals(list),label=name+' · '+pfCount(list.length,'Buchung','Buchungen');
    if(group.label!==label||group.color!==color||group.a!==a||group.e!==e){
     const summary=el('summary',label),subtotal=el('small',undefined,'group-totals');
     if(color){summary.classList.add('project-mark');summary.style.setProperty('--project-color',color)}
     for(const [text,value,cls] of [['Ausgaben',a,'expense'],['Erträge',e,'income'],['Netto',e-a,e>a?'income':e<a?'expense':'']]){
      const item=el('span',text+' ');item.append(el('b',text==='Netto'?netMoney(value):money(value),cls));subtotal.append(item);
     }
     summary.append(subtotal);
     if(group.summary)group.summary.replaceWith(summary);else node.append(summary);
     Object.assign(group,{summary,label,color,a,e});
    }
    let drawn=false;
    const drawGroup=()=>{if(!drawn){drawn=true;draw(node,group,list,depth+1,id,group.summary)}};
    node.ontoggle=()=>{
     if(node.open){closedGroups.delete(id);drawGroup()}else closedGroups.add(id);
    };
    if(node.open)drawGroup();
    next.set(key,group);nodes.push(node);
   }
  }
  view.children=next;
  if(!depth&&!nodes.length){
   view.empty??=el('p','Keine Buchungen.');
   nodes.push(view.empty);
  }
  syncChildren(parent,nodes,after);
 }
 draw(target,view,sorted,0,target.id);
}
function openProject(id){if(detailProject!==id)listScroll.delete('projectDetail');detailProject=id;viewDirty.add('projectDetail');showPage('projectDetail')}
function renderProjectDetail(filtered=s.entries){if(!detailProject)return;const p=s.projects.find(x=>x.id===detailProject);if(!p){detailProject=null;return} $('detailTitle').textContent=path(p.id);markColor($('detailTitle'),p.id);const entries=filtered.filter(x=>$('detailChildren').checked?within(x.project,p.id):x.project===p.id);const [a,e]=totals(entries);$('detailTotals').textContent='Ausgaben '+money(a)+' · Erträge '+money(e)+' · Netto '+netMoney(e-a);$('detailBudget').replaceChildren();const budget=budgetView(p);if(budget)$('detailBudget').append(budget);renderEntries($('detailEntries'),entries,$('detailGrouping').value)}
for(const k of ['sortDate','grouping','detailGrouping']){try{const v=localStorage.getItem(RELEASE_PROFILE.settingsPrefix+k);if(v&&[...$(k).options].some(o=>o.value===v))$(k).value=v}catch{}$(k).onchange=()=>{try{localStorage.setItem(RELEASE_PROFILE.settingsPrefix+k,$(k).value)}catch{}if(k==='sortDate'){viewDirty.add('bookings');render('projectDetail')}else render(k==='grouping'?'bookings':'projectDetail')}}
$('bookingPeriod').onchange=()=>{const p=$('bookingPeriod').value,n=new Date(),y=n.getFullYear(),m=n.getMonth(),fmt=d=>d.toLocaleDateString('sv-SE');$('bookingDates').hidden=p!=='custom';if(p!=='custom'){const start=p==='year'?new Date(y,0,1):p==='lastYear'?new Date(y-1,0,1):new Date(y,m-(p==='lastMonth'?1:0),1);const end=p==='year'?new Date(y,12,0):p==='lastYear'?new Date(y,0,0):new Date(y,m+(p==='lastMonth'?0:1),0);$('bookingFrom').value=p==='all'?'':fmt(start);$('bookingTo').value=p==='all'?'':fmt(end)}render('bookings')};$('bookingFrom').onchange=$('bookingTo').onchange=()=>render('bookings');$('bookingProject').onchange=()=>render('bookings');$('bookingCategory').onchange=()=>render('bookings');$('detailChildren').onchange=()=>render('projectDetail');$('detailBack').onclick=()=>showPage('overview');

const palette=[['','Standard / übergeordnet'],['#2563eb','Blau'],['#0f766e','Türkis'],['#15803d','Grün'],['#a16207','Ocker'],['#c2410c','Orange'],['#be123c','Rot'],['#9333ea','Violett'],['#be185d','Pink'],['#64748b','Grau']];
function colorSelect(value){const n=el('select');for(const [v,label] of palette)n.add(new Option(label,v));n.value=palette.some(([v])=>v===value)?value:'';return n}
function projectColor(id){const seen=new Set();while(id&&!seen.has(id)){seen.add(id);const p=s.projects.find(q=>q.id===id);if(!p)break;if(p.color&&/^#[0-9a-f]{6}$/i.test(p.color))return p.color;id=p.parent}return '#183c36'}
function markColor(node,id){node.classList.add('project-mark');node.style.setProperty('--project-color',projectColor(id))}
function projectMenu(p){const d=el('dialog');d.className='project-menu-dialog';d.append(el('h3',path(p.id)),action('Details',()=>{d.close();openProject(p.id)}),action('Neue Buchung',async()=>{d.close();if(p.archived)return pfAlert('Bitte Projekt zuerst aktivieren.');if(hasBookingDraft()&&!await pfConfirm('Den aktuellen Buchungsentwurf verwerfen?'))return;resetBooking();$('project').value=p.id;showPage('new')}),action('Unterprojekt anlegen',()=>{d.close();createProject(p.id)}),action('Budget bearbeiten',()=>{d.close();editBudget(p)}),action('Bearbeiten / Farbe',()=>{d.close();editProject(p.id)}),action(p.archived?'Aktivieren':'Archivieren',()=>{d.close();p.archived=!p.archived;save()}),action('Löschen',async()=>{d.close();deleteProject(p)}));openActionMenu(d)}
$('pcolor').replaceChildren(...colorSelect('').options);

function sortEntries(entries,asc){
 const positions=new Map(s.entries.map((x,i)=>[x.id,i])),stamps=new Map(),direction=asc?1:-1;
 for(const x of entries)stamps.set(x,Date.parse(Object.hasOwn(x,'createdAt')?x.createdAt:x.updatedAt));
 return [...entries].sort((a,b)=>{
  const date=a.date.localeCompare(b.date);
  if(date)return direction*date;
  const ta=stamps.get(a),tb=stamps.get(b);
  const tie=Number.isFinite(ta)&&Number.isFinite(tb)?ta-tb:Number.isFinite(ta)?1:Number.isFinite(tb)?-1:0;
  return direction*(tie||positions.get(a.id)-positions.get(b.id));
 });
}

const UNASSIGNED='__pf_unassigned__';let multiMode=false,chosen=new Set(),visibleEntries=[];
async function deleteProject(p){if(s.projects.some(q=>q.parent===p.id)||categoryParts().some(x=>x.project===p.id))return pfAlert('Projekt enthält Buchungen, Serien oder Unterprojekte. Bitte zuerst umzuordnen.');if(!await pfConfirm('Projekt „'+path(p.id)+'“ endgültig löschen?'))return;s.projects=s.projects.filter(q=>q.id!==p.id);if(detailProject===p.id){detailProject=null;showPage('overview')}save()}
function selectedBookings(){return s.entries.filter(entry=>chosen.has(entry.id))}
function updateMulti(){
 const entries=multiMode?selectedBookings():[];
 $('multiTools').hidden=!multiMode;
 $('multiToggle').textContent=multiMode?'Auswahl beenden':'Auswählen';
 const [out,income]=totals(entries);
 $('multiCount').textContent=entries.length
  ?entries.length+' ausgewählt · Ausgaben '+money(out)+' · Erträge '+money(income)+' · Netto '+netMoney(income-out)
  :'Keine Buchungen ausgewählt';
 for(const id of ['multiMove','multiReport','multiExport'])$(id).disabled=!entries.length;
}
$('multiReport').onclick=()=>{
 const entries=selectedBookings();
 if(!entries.length)return;
 reportSelectionIds=new Set(entries.map(entry=>entry.id));
 setupReportScope();
 viewDirty.add('reports');
 showPage('reports');
};
$('multiToggle').onclick=()=>{multiMode=!multiMode;chosen.clear();render('bookings')};$('multiAll').onclick=()=>{chosen=new Set(visibleEntries.map(x=>x.id));render('bookings')};$('multiNone').onclick=()=>{chosen.clear();render('bookings')};
let bulkUndo=null;
function bulkClearUndo(){bulkUndo?.bar.remove();bulkUndo=null}
function bulkPlan(entries,input){
 // Berechnet pro Buchung die Zielwerte; nur geänderte Felder erscheinen im Plan.
 const plan=[];
 for(const entry of entries){
  const next={};
  if(input.project!==null&&(entry.project||'')!==input.project)next.project=input.project;
  if(input.cat&&(!input.onlyEmpty||!entry.cat)&&(entry.cat||'')!==input.cat)next.cat=input.cat;
  if(input.company&&(!input.onlyEmpty||!entry.company)&&(entry.company||'')!==input.company)next.company=input.company;
  if(Object.keys(next).length)plan.push({entry,next});
 }
 return plan;
}
function bulkSummary(total,plan){
 const count=key=>plan.filter(item=>Object.hasOwn(item.next,key)).length;
 const parts=[];
 if(count('project'))parts.push('Projekt: '+count('project'));
 if(count('cat'))parts.push('Kategorie: '+count('cat'));
 if(count('company'))parts.push('Firma: '+count('company'));
 return plan.length
  ?plan.length+' von '+total+' Buchungen werden geändert ('+parts.join(' · ')+').'
  :'Keine Änderung: Alle Buchungen haben die Werte bereits oder die Felder bleiben unverändert.';
}
$('multiMove').onclick=()=>{
 const entries=selectedBookings();
 if(!entries.length)return;
 const source=new Map(entries.map(entry=>[entry.id,JSON.stringify(entry)]));
 const dialog=el('dialog');dialog.className='pf-form-dialog';
 const form=el('form');
 const field=(label,control)=>{const wrap=el('label',label);wrap.append(control);return wrap};
 const project=el('select');project.id='bulkProject';
 project.add(new Option('Nicht ändern','__keep'));
 project.add(new Option('Nicht zugeordnet',''));
 for(const {p} of projectTree())if(!p.archived)project.add(new Option(path(p.id),p.id));
 const cat=el('input');cat.id='bulkCat';cat.placeholder='Nicht ändern';cat.autocomplete='off';
 const company=el('input');company.id='bulkCompany';company.placeholder='Nicht ändern';company.maxLength=160;company.autocomplete='off';
 const suggest=(input,names,key,id,plural,single)=>{
  // Sichtbare Vorschlagsliste unter dem Feld: vorhandene Werte nach Häufigkeit, gefiltert nach Eingabe, antippen übernimmt.
  const used=new Map();for(const x of s.entries)if(x[key]){const k=catKey(x[key]);used.set(k,(used.get(k)||0)+1)}
  const box=el('div',undefined,'pf-suggest');box.id=id;
  const note=el('small',undefined,'pf-suggest-note');note.setAttribute('role','status');
  const chips=el('div',undefined,'pf-suggest-chips');chips.setAttribute('role','group');chips.setAttribute('aria-label','Vorhandene '+plural);
  box.append(note,chips);
  const ranked=[...new Map(names.map(n=>[catKey(n),n])).values()].sort((a,b)=>(used.get(catKey(b))||0)-(used.get(catKey(a))||0)||a.localeCompare(b,'de'));
  const draw=()=>{
   const typed=input.value.trim(),k=catKey(typed);
   const list=ranked.filter(n=>!k||catKey(n).includes(k));
   const exact=k&&ranked.some(n=>catKey(n)===k);
   chips.replaceChildren();box.hidden=!typed&&document.activeElement!==input;
   for(const name of list.slice(0,8)){
    const b=el('button',name);b.type='button';b.className='pf-chip';b.setAttribute('aria-pressed',String(catKey(name)===k));
    b.onclick=()=>{input.value=name;input.dispatchEvent(new Event('input',{bubbles:true}));input.blur()};
    chips.append(b);
   }
   note.textContent=!ranked.length?'Noch keine '+plural+' vorhanden.'
    :!typed?'Vorhandene '+plural+' ('+ranked.length+'), antippen zum Übernehmen:'
    :exact?'Vorhandene '+single+'.'
    :list.length?list.length+' passende '+(list.length===1?single:plural)+', antippen zum Übernehmen:'
    :'Neue '+single+' „'+typed+'“ wird beim Übernehmen angelegt.';
   if(list.length>8&&!exact)note.textContent+=' (erste 8 von '+list.length+')';
  };
  input.addEventListener('input',draw);input.addEventListener('focus',draw);input.addEventListener('blur',()=>setTimeout(draw,250));draw();
  return box;
 };
 const catBox=suggest(cat,categoryList().filter(c=>!c.archived).map(c=>c.name),'cat','bulkCatSuggest','Kategorien','Kategorie');
 const companyBox=suggest(company,companyOptions(),'company','bulkCompanySuggest','Firmen','Firma');
 const only=el('input');only.type='checkbox';only.id='bulkOnlyEmpty';only.checked=true;only.style.width='auto';
 const onlyLabel=el('label');onlyLabel.className='budget-switch';onlyLabel.append(only,' Vorhandene Kategorie und Firma nicht überschreiben');
 const summary=el('p',undefined,'pf-bulk-summary');summary.setAttribute('role','status');summary.setAttribute('aria-live','polite');
 const seriesCount=entries.filter(entry=>entry.recId).length;
 const note=seriesCount?el('p',seriesCount+' Buchung'+(seriesCount===1?'':'en')+' stammen aus einer Serie. Geändert werden nur die ausgewählten Buchungen, nicht die Serie.'):null;
 const apply=el('button','Übernehmen');apply.type='submit';
 const cancel=action('Abbrechen',()=>dialog.close());
 const actions=el('div',undefined,'pf-dialog-actions');actions.append(cancel,apply);
 const read=()=>{
  const typedCat=cat.value.trim(),known=categoryList().find(c=>catKey(c.name)===catKey(typedCat));
  return {project:project.value==='__keep'?null:project.value,
   cat:known?known.name:typedCat,knownCat:known,
   company:company.value.trim()?canonicalCompany(company.value):'',onlyEmpty:only.checked};
 };
 const refresh=()=>{
  const plan=bulkPlan(selectedBookings().filter(entry=>source.has(entry.id)),read());
  summary.textContent=bulkSummary(source.size,plan);
  apply.disabled=!plan.length;
 };
 for(const control of [project,cat,company,only]){control.oninput=refresh;control.onchange=refresh}
 form.append(el('h2','Auswahl bearbeiten'),el('p',pfCount(source.size,'Buchung','Buchungen')+' ausgewählt. Leere Felder bleiben unverändert.'),
  field('Projekt',project),field('Kategorie',cat),catBox,field('Geschäft / Firma',company),companyBox,onlyLabel,...(note?[note]:[]),summary,actions);
 dialog.append(form);document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 form.onsubmit=async event=>{
  event.preventDefault();
  if(apply.disabled)return;
  apply.disabled=true;
  try{
   const input=read();
   if(input.knownCat?.archived)return pfAlert('Kategorie ist archiviert.');
   if(input.project&&!s.projects.some(item=>item.id===input.project&&!item.archived))return pfAlert('Zielprojekt nicht gefunden.');
   const current=selectedBookings().filter(entry=>source.has(entry.id));
   if(current.length!==source.size||current.some(entry=>JSON.stringify(entry)!==source.get(entry.id))){
    await pfAlert('Buchungen wurden inzwischen geändert. Bitte Auswahl erneut öffnen.');
    return;
   }
   const plan=bulkPlan(current,input);
   if(!plan.length)return;
   const text=bulkSummary(source.size,plan);
   const targets=[];
   if(input.project!==null)targets.push('Projekt „'+path(input.project)+'“');
   if(input.cat)targets.push('Kategorie „'+input.cat+'“');
   if(input.company)targets.push('Firma „'+input.company+'“');
   if(!await pfConfirm(text+'\n'+targets.join(' · ')+'\nDas lässt sich direkt danach rückgängig machen.'))return;
   const fields=['project','cat','company'],undo=[];
   for(const {entry,next} of plan){
    const before={};
    for(const key of fields)before[key]=Object.hasOwn(entry,key)?{value:entry[key]}:null;
    const meta={};
    for(const key of ['updatedAt','updatedBy'])meta[key]=Object.hasOwn(entry,key)?{value:entry[key]}:null;
    const merged={...entry,...next};
    Object.assign(entry,merged,pfStamp(entry,merged));
    undo.push({id:entry.id,before,meta,after:JSON.stringify(entry)});
   }
   if(!await save())return;
   chosen.clear();multiMode=false;
   dialog.close();
   render('bookings');
   bulkShowUndo(undo,plan.length);
  }finally{apply.disabled=false}
 };
 refresh();
 openDialog(dialog);
};
function bulkShowUndo(undo,count){
 bulkClearUndo();
 const bar=el('div',undefined,'pf-bulk-undo');bar.setAttribute('role','status');
 const message=el('span',count+(count===1?' Buchung':' Buchungen')+' geändert.');
 const undoButton=action('Rückgängig',async()=>{
  undoButton.disabled=true;
  let restored=0,skipped=0;
  for(const item of undo){
   const entry=s.entries.find(candidate=>candidate.id===item.id);
   if(!entry||JSON.stringify(entry)!==item.after){skipped++;continue}
   for(const [key,saved] of Object.entries({...item.before,...item.meta})){
    if(saved)entry[key]=saved.value;else delete entry[key];
   }
   restored++;
  }
  if(restored&&!await save()){undoButton.disabled=false;return}
  bulkClearUndo();
  render('bookings');
  if(skipped)pfAlert(pfCount(restored,'Buchung','Buchungen')+' zurückgesetzt. '+skipped+' wurden inzwischen geändert und blieben unverändert.');
 });
 const close=action('Schließen',bulkClearUndo);close.textContent='×';close.setAttribute('aria-label','Hinweis schließen');
 bar.append(message,undoButton,close);
 $('multiTools').before(bar);
 bulkUndo={bar,undo};
}

const budgetToggle=$('showBudgets');
try{budgetToggle.checked=localStorage.getItem((RELEASE_PROFILE.settingsPrefix+'show-budgets'))!=='false'}catch(e){}
const hideEmptyToggle=$('hideEmptyProjects');let showHiddenProjects=false;
try{hideEmptyToggle.checked=localStorage.getItem((RELEASE_PROFILE.settingsPrefix+'hide-empty-projects'))!=='false'}catch(e){}
hideEmptyToggle.onchange=()=>{try{localStorage.setItem((RELEASE_PROFILE.settingsPrefix+'hide-empty-projects'),String(hideEmptyToggle.checked))}catch(e){}showHiddenProjects=false;refreshDashboard(overviewEntries())};
budgetToggle.onchange=()=>{try{localStorage.setItem((RELEASE_PROFILE.settingsPrefix+'show-budgets'),String(budgetToggle.checked))}catch(e){}viewDirty.add('projectDetail');render('overview')};
function budgetLimit(p,period,seen=new Set(),date=new Date().toLocaleDateString('sv-SE')){
 if(seen.has(p.id))return null;seen=new Set(seen);seen.add(p.id);
 const b=p.budget;if(!b)return null;
 const month=b.period==='month', recurring=b.repeat==='year';
 if(b.period!==period&&!(month&&period==='year'))return null;
 if(month&&b.month){if(b.month.slice(0,4)!==date.slice(0,4))return null;if(period==='month'&&!recurring&&b.month!==date.slice(0,7))return null;}
 if(b.mode==='own')return Number.isSafeInteger(b.cents)&&b.cents>0?BigInt(b.cents)*(month&&period==='year'&&recurring?12n:1n):null;
 if(b.mode!=='auto')return null;
 const values=s.projects.filter(q=>q.parent===p.id).map(q=>budgetLimit(q,period,seen,date)).filter(v=>v!==null);
 return values.length?values.reduce((a,b)=>a+b,0n):null;
}
function budgetView(p,netForPeriod){
 const b=p.budget;if(!b||!budgetToggle.checked)return null;
 const box=el('div',undefined,'budget-box'),limit=budgetLimit(p,b.period);box.style.setProperty('--project-color',projectColor(p.id));
 const now=new Date(),date=now.toLocaleDateString('sv-SE'),prefix=b.period==='month'?date.slice(0,7):b.period==='year'?date.slice(0,4):'';
 const periodLabel=b.period==='month'?date.slice(0,7):b.period==='year'?date.slice(0,4):'Gesamte Laufzeit';
 const period=el('small','Budget · '+periodLabel+(b.mode==='auto'?' · automatisch':''));
 if(limit===null){box.append(period,el('small',b.mode==='auto'?'Keine passenden Unterprojektbudgets':'Kein Budget im aktuellen Zeitraum'));return box;}
 const spent=prefix=>{const [a,e]=totals(s.entries.filter(x=>within(x.project,p.id)&&(!prefix||x.date.startsWith(prefix))));return a-e};
 const net=netForPeriod?netForPeriod(b.period):spent(prefix);
 const head=el('div',undefined,'budget-head');head.append(el('strong','Budget '+money(limit)),el('strong',(net<0n?'0':roundRatio(net*100n,limit))+' %'));box.append(head);box.append(el('small','Verbraucht '+money(net)+(net<0n?' · Mehr Erträge als Ausgaben':'')));
 const bar=el('progress');bar.max=Number(limit);bar.value=Number(net<0n?0n:net>limit?limit:net);const budgetColor=net>=limit?'var(--budget-bad)':5n*net>=4n*limit?'var(--budget-warn)':'var(--budget-ok)';bar.style.accentColor=budgetColor;bar.style.setProperty('--bar-color',budgetColor);head.lastChild.style.color=budgetColor;box.append(bar);
 const values=el('div',undefined,'budget-values'), remaining=el('div');remaining.append(el('small',net>limit?'Überschritten':'Verfügbar'));const status=el('strong',money(absCents(limit-net)));remaining.append(status);values.append(period,remaining);status.style.color=budgetColor;box.append(values);if(b.period==='month'&&b.repeat==='year'){const annual=budgetLimit(p,'year');const yearNet=netForPeriod?netForPeriod('year'):spent(date.slice(0,4));if(annual!==null)box.append(el('small','Jahr '+date.slice(0,4)+' · verbraucht '+money(yearNet)+' von '+money(annual)));}return box;
}
function editBudget(p){
 const d=el('dialog'),f=el('form');d.className='budget-dialog';f.append(el('h2','Projektbudget'),el('p',path(p.id)));
 const mode=el('select');[['off','Kein Budget'],['own','Eigenes Budget'],['auto','Summe der Unterprojektbudgets']].forEach(([v,t])=>mode.add(new Option(t,v)));mode.value=p.budget?.mode||'off';
 const period=el('select');[['total','Gesamte Projektlaufzeit'],['year','Jährlich'],['month','Monatlich']].forEach(([v,t])=>period.add(new Option(t,v)));period.value=p.budget?.period||'total';
 const amount=el('input');amount.inputMode='decimal';amount.value=p.budget?.cents?decimalMoney(p.budget.cents).replace('.',','):'';
 const ml=el('label','Budgetart'),pl=el('label','Zeitraum'),al=el('label','Budget (€)');ml.append(mode);pl.append(period);al.append(amount);f.append(ml,pl,al,el('small','Automatisch: nur direkte Unterprojekte mit gleichem Budgetzeitraum; deren automatische Budgets werden rekursiv berechnet. Kosten umfassen alle Unterprojekte.'));
 const repeat=el('select');repeat.add(new Option('Einmalig','once'));repeat.add(new Option('12× pro Jahr','year'));repeat.value=p.budget?.repeat||'once';
 const month=el('input');month.type='month';month.value=p.budget?.month||new Date().toLocaleDateString('sv-SE').slice(0,7);
 const rl=el('label','Monatliches Budget'),dl=el('label','Monat / Jahr');rl.append(repeat);dl.append(month);f.append(rl,dl);
 const sync=()=>{const monthly=mode.value!=='off'&&period.value==='month';rl.hidden=dl.hidden=!monthly;month.required=monthly;month.disabled=!monthly;dl.firstChild.textContent=repeat.value==='year'?'Jahr (Monat beliebig)':'Budgetmonat';pl.hidden=mode.value==='off';al.hidden=mode.value!=='own';amount.disabled=mode.value!=='own';};mode.onchange=period.onchange=repeat.onchange=sync;sync();
 const ok=el('button','Speichern');ok.type='submit';const controls=el('div',undefined,'pf-dialog-actions');controls.append(action('Abbrechen',()=>d.close()),ok);f.append(controls);d.append(f);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});
 f.onsubmit=ev=>{ev.preventDefault();const cents=splitCents(amount.value);if(mode.value==='own'&&cents<=0)return pfAlert('Bitte einen positiven Budgetbetrag eingeben.');if(mode.value==='off')delete p.budget;else p.budget={mode:mode.value,period:period.value,...(period.value==='month'?{repeat:repeat.value,month:month.value}:{}),...(mode.value==='own'?{cents}:{})};save();d.close()};openDialog(d);
}

// Independent reporting filters; no changes to stored bookings.
let reportSelectionIds=null;
function setupReportScope(){
 const scoped=Boolean(reportSelectionIds);
 for(const id of ['reportRange','reportProject'])$(id).closest('label').hidden=scoped;
 $('reportFilterCount').closest('details').hidden=scoped;
 $('reportCompareLabel').hidden=scoped;
 $('reportSelection').hidden=!scoped;
 $('reportBudgetsGroup').hidden=scoped;
 for(const group of $('reports').querySelectorAll('.pf-report-group'))group.open=false;
}
$('reportSelectionBack').onclick=()=>{reportSelectionIds=null;showPage('bookings')};
function reportComparison(){return !reportSelectionIds&&$('reportCompare').checked}
function reportMonthRows(data){
 if(reportSelectionIds){
  const months=[...new Set(data.current.map(entry=>entry.date.slice(0,7)))].sort();
  return months.map(month=>({name:reportMonthNames[Number(month.slice(5))-1]+' '+month.slice(0,4),
    es:data.current.filter(entry=>entry.date.startsWith(month)),prev:[]}));
 }
 const monthEntries=(entries,month)=>entries.filter(entry=>Number(entry.date.slice(5,7))===month+1);
 return data.months.map(month=>({name:reportMonthNames[month],es:monthEntries(data.current,month),prev:monthEntries(data.previous,month)}));
}
const reportMonthNames=['Jänner','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
function reportSetup(){if(!s)return;const now=new Date(), y=String(now.getFullYear());const years=[...new Set([y,...s.entries.map(x=>x.date.slice(0,4)).filter(x=>/^\d{4}$/.test(x))])].sort().reverse();const old=$('reportYear').value;$('reportYear').replaceChildren(...years.map(x=>new Option(x,x)));$('reportYear').value=years.includes(old)?old:y;options($('reportProject'),'Alle Projekte');$('reportProject').add(new Option('Nicht zugeordnet',UNASSIGNED));const c=$('reportCategory').value;$('reportCategory').replaceChildren(new Option('Alle Kategorien',''),new Option('Ohne Kategorie','none'),...categoryList().map(x=>new Option(x.name,'cat:'+x.name)));if([...$('reportCategory').options].some(o=>o.value===c))$('reportCategory').value=c;reportParts();}
function reportParts(){const p=$('reportPeriod').value,old=$('reportPart').value; $('reportPartLabel').hidden=p==='year';const names=p==='quarter'?['1. Quartal','2. Quartal','3. Quartal','4. Quartal']:reportMonthNames;$('reportPart').replaceChildren(...names.map((n,i)=>new Option(n,String(i))));$('reportPart').value=[...$('reportPart').options].some(o=>o.value===old)?old:String(p==='quarter'?Math.floor(new Date().getMonth()/3):new Date().getMonth());}
function reportData(){if(reportSelectionIds)return {current:s.entries.filter(entry=>reportSelectionIds.has(entry.id)),previous:[]};const year=Number($('reportYear').value),p=$('reportPeriod').value,i=Number($('reportPart').value),months=p==='year'?Array.from({length:12},(_,i)=>i):p==='quarter'?[i*3,i*3+1,i*3+2]:[i];const project=$('reportProject').value,cat=$('reportCategory').value,company=$('reportCompany').value;const select=y=>s.entries.filter(x=>x.date.slice(0,4)===String(y)&&months.includes(Number(x.date.slice(5,7))-1)&&(!project||within(x.project,project))&&(!company||catKey(company)===catKey(x.company||''))&&(!cat||(cat==='none'?!x.cat:x.cat===cat.slice(4))));return {year,months,current:select(year),previous:select(year-1),project,cat,company,p};}
function reportValue(es){const [a,e]=totals(es);return $('reportMetric').value==='out'?a:$('reportMetric').value==='inc'?e:e-a;}
const pfChevronClass='pf-chevron';
function reportDrillHome(){$('reportExport').after($('reportDrill'))}
function reportDrill(title,es,anchor){const d=$('reportDrill');d.hidden=false;$('reportDrillTitle').textContent=title;renderEntries($('reportDrillRows'),es,'none');if(anchor)anchor.after(d);d.scrollIntoView({block:'nearest'});}
function reportTone(value,metric){return value===0n?'neutral':metric==='inc'||(metric==='net'&&value>0n)?'income':'expense'}
function reportBars(root,rows){reportDrillHome();root.replaceChildren();const compare=reportComparison(),max=maxAbsCents(rows.flatMap(r=>[reportValue(r.es),compare?reportValue(r.prev):0n]));for(const r of rows){const v=reportValue(r.es),b=el('button',undefined,'report-bar');const head=el('div',undefined,'report-bar-head');head.append(el('span',r.name),el('strong',$('reportMetric').value==='net'?netMoney(v):money(v)),el('span','',pfChevronClass));b.append(head);b.setAttribute('aria-expanded','false');const bar=el('div',undefined,'report-bar-track'),fill=el('div',undefined,'report-bar-fill');fill.style.width=Number(absCents(v))/Number(max)*100+'%';b.dataset.amountTone=reportTone(v,$('reportMetric').value);bar.append(fill);b.append(bar);if(compare)b.append(el('small','Vorjahr: '+($('reportMetric').value==='net'?netMoney(reportValue(r.prev)):money(reportValue(r.prev)))));b.onclick=()=>{const was=b.getAttribute('aria-expanded')==='true'&&!$('reportDrill').hidden;document.querySelectorAll('.report-bar').forEach(q=>q.setAttribute('aria-expanded','false'));if(was){$('reportDrill').hidden=true;reportDrillHome();return}b.setAttribute('aria-expanded','true');reportDrill(r.name+' · '+pfCount(r.es.length,'Buchung','Buchungen'),r.es,b)};root.append(b);}}
function renderReports(){if(!s)return;syncReportRange();updateFilterCount('reportFilterCount',[Boolean($('reportCategory').value),Boolean($('reportCompany').value)]);const d=reportData();$('reportDrill').hidden=true;const [a,e]=totals(d.current),[pa,pe]=totals(d.previous);$('reportTotals').replaceChildren();for(const [n,v,p] of [['Ausgaben',a,pa],['Erträge',e,pe],['Netto',e-a,pe-pa]]){const b=el('div',n);const value=el('strong',n==='Netto'?netMoney(v):money(v));value.dataset.amountTone=reportTone(v,n==='Erträge'?'inc':n==='Netto'?'net':'out');b.append(value);if(reportComparison())b.append(el('small','Vorjahr: '+(n==='Netto'?netMoney(p):money(p))));$('reportTotals').append(b);}$('reportSelectionCount').textContent=reportSelectionIds?d.current.length+' ausgewählte Buchungen':'';
reportBars($('reportMonths'),reportMonthRows(d));const cats=[...new Set([...d.current,...d.previous].map(x=>x.cat||''))].sort();reportBars($('reportCats'),cats.map(c=>({name:c||'Ohne Kategorie',es:d.current.filter(x=>(x.cat||'')===c),prev:d.previous.filter(x=>(x.cat||'')===c)})));const companies=[...new Set([...d.current,...d.previous].map(x=>x.company||''))].sort();reportBars($('reportCompanies'),companies.map(name=>({name:name||'Ohne Firma',es:d.current.filter(x=>(x.company||'')===name),prev:d.previous.filter(x=>(x.company||'')===name)})));const root=$('reportBudgets');root.replaceChildren();if(reportSelectionIds)return;if(d.cat||d.company){root.append(el('small','Projektbudgets sind nach Projekten erfasst.'));return;}for(const {p} of projectTree()){if(!p.budget||(d.project&&!within(p.id,d.project)))continue;let limit=null;if(d.p==='year')limit=budgetLimit(p,'year',new Set(),d.year+'-01-01');else if(p.budget.period==='month') {const vals=d.months.map(m=>budgetLimit(p,'month',new Set(),d.year+'-'+String(m+1).padStart(2,'0')+'-01')).filter(v=>v!==null);if(vals.length)limit=vals.reduce((a,b)=>a+b,0n);}if(limit===null)continue;const es=d.current.filter(x=>within(x.project,p.id)),[a,e]=totals(es),net=a-e,b=el('div',undefined,'report-budget');b.append(el('b',path(p.id)),el('div',money(net)+' von '+money(limit)),el('small',(net<0n?'Mehr Erträge als Ausgaben · ':'')+money(absCents(limit-net))+(net>limit?' überschritten':' verfügbar')));root.append(b);}if(!root.children.length)root.append(el('small','Keine zum Zeitraum passenden Budgets.'));}
$('openReports').onclick=()=>{if(!s)return;reportSelectionIds=null;setupReportScope();viewDirty.add('reports');showPage('reports')};$('reportBack').onclick=()=>showPage('settings');const reportGroupIds=['reportMonthsGroup','reportCatsGroup','reportCompaniesGroup','reportBudgetsGroup'];
function reportGroups(){return reportGroupIds.map($).filter(g=>g&&!g.hidden)}
function reportGroupSync(){const g=reportGroups();$('reportExpandAll').setAttribute('aria-pressed',String(g.length>0&&g.every(x=>x.open)));$('reportCollapseAll').setAttribute('aria-pressed',String(g.every(x=>!x.open)))}
for(const id of reportGroupIds)$(id).addEventListener('toggle',reportGroupSync);
$('reportExpandAll').onclick=()=>{reportGroups().forEach(g=>g.open=true);reportGroupSync()};
$('reportCollapseAll').onclick=()=>{$('reportDrillClose').onclick();reportDrillHome();reportGroups().forEach(g=>g.open=false);reportGroupSync()};
$('reportDrillClose').onclick=()=>{$('reportDrill').hidden=true;document.querySelectorAll('.report-bar').forEach(q=>q.setAttribute('aria-expanded','false'))};for(const id of ['reportYear','reportPart','reportProject','reportCategory','reportMetric','reportCompare'])$(id).onchange=renderReports;$('reportPeriod').onchange=()=>{reportParts();renderReports()};$('reportExport').onclick=()=>{const d=reportData();if(reportSelectionIds)return exportBookingsCsv(d.current,'Buchungsauswahl.csv');const q=x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"',num=x=>decimalMoney(x).replace('.',',');const rows=[['Zeitraum','Ausgaben','Erträge','Netto']];for(const m of d.months){for(const [y,es] of [[d.year,d.current],...( $('reportCompare').checked?[[d.year-1,d.previous]]:[])]){const [a,e]=totals(es.filter(x=>Number(x.date.slice(5,7))===m+1));rows.push([y+'-'+String(m+1).padStart(2,'0'),num(a),num(e),num(e-a)]);}}rows.push([],['Datum','Projekt','Kategorie','Bezeichnung','Art','Betrag']);for(const x of d.current)rows.push([x.date,path(x.project),x.cat,x.desc,x.kind,num(x.cents)]);download('Auswertung-'+d.year+'.csv',exportCsv(rows.map(r=>r.map(q).join(';')).join('\n')),'text/csv');};

let splitActive=false, splitEditing=null;
function splitToggleLabel(active){const b=$('splitToggle');b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h6l10-8M10 12l10 8M14 4h6v6M14 20h6v-6"/></svg><span></span>';b.querySelector('span').textContent=active?'Aufheben':'Aufteilen';b.setAttribute('aria-pressed',String(active));}
function clearSplit(){splitActive=false;splitEditing=null;$('splitRows').replaceChildren();$('splitRows').hidden=true;splitToggleLabel(false);$('project').disabled=false;$('cat').disabled=false;$('pickcat').disabled=false;}
function amountNormalize(v){
 // Einheitliche Betragseingabe: 12,5 · 1234,56 · 1.234,56 · 12.50 · € 12,50. Gibt "1234.56" oder null zurück.
 let r=String(v??'').trim().replace(/EUR|€/gi,'').replace(/\s/g,'');
 if(r.includes(',')){if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,2}$/.test(r))return null;r=r.replaceAll('.','').replace(',','.')}
 return /^\d+(?:\.\d{1,2})?$/.test(r)?r:null;
}
function amountProblem(v){
 const text=String(v??'').trim();
 if(!text)return 'Bitte einen Betrag eingeben.';
 if(amountNormalize(text)===null){
  if(/^-/.test(text))return 'Der Betrag muss größer als 0 sein. Die Art (Ausgabe oder Ertrag) wählst du oben.';
  if(/[^\d.,\s€A-Za-z]/.test(text)||/[A-DF-Za-df-z]/.test(text.replace(/EUR/gi,'')))return 'Der Betrag darf nur Ziffern und ein Komma enthalten, zum Beispiel 1.234,56.';
  return 'Betrag bitte mit höchstens zwei Nachkommastellen und einem Komma eingeben, zum Beispiel 1.234,56.';
 }
 return 'Der Betrag muss größer als 0 sein.';
}
function splitCents(v){const r=amountNormalize(v);return r===null?0:parseDecimalCents(r)??0;}
function splitTotalInput(){const r=amountNormalize($('amount').value);return r===null?0n:parseExactCents(r)??0n;}
function splitStatus(){const total=splitTotalInput(),sum=[...$('splitRows').querySelectorAll('.split-row')].reduce((a,r)=>a+BigInt(splitCents(r.querySelector('.split-amount').value)),0n);$('splitBalance').textContent='Aufgeteilt: '+money(sum)+' · Rest: '+money(total-sum);}
function addSplitRow(data={}){const r=el('div',undefined,'split-row'),p=el('select'),c=el('input'),a=el('input');p.add(new Option('Nicht zugeordnet',''));for(const {p:q} of projectTree())if(!q.archived||q.id===data.project)p.add(new Option(path(q.id),q.id));p.value=data.project||'';c.placeholder='Optional';c.setAttribute('list','categories');c.value=data.cat||'';a.inputMode='decimal';a.className='split-amount';a.placeholder='0,00';a.value=data.cents?decimalMoney(data.cents):'';a.oninput=splitStatus;r.dataset.entryId=data.id||'';for(const [n,f] of [['Projekt',p],['Kategorie',c],['Teilbetrag (€)',a]]){const l=el('label',n);l.append(f);r.append(l)}r.append(action('Teilbetrag entfernen',()=>{r.remove();splitStatus()}));$('splitRows').insertBefore(r,$('splitAdd'));splitStatus();}
function startSplit(){splitActive=true;$('splitRows').hidden=false;splitToggleLabel(true);$('project').disabled=true;$('cat').disabled=true;$('pickcat').disabled=true;const add=action('+ Teilbetrag',()=>addSplitRow());add.id='splitAdd';const bal=el('p');bal.id='splitBalance';$('splitRows').replaceChildren(add,bal);}
$('splitToggle').onclick=async()=>{if(splitActive){if(splitEditing)return pfAlert('Bestehende Splittbuchung bitte über die Teilbeträge bearbeiten.');if(await pfConfirm('Aufteilung aufheben?')){const old=splitEditing;clearSplit();splitEditing=old; if(old){startSplit();splitEditing=old;addSplitRow({project:$('project').value,cat:$('cat').value,cents:splitCents($('amount').value)});addSplitRow();}}return;}startSplit();addSplitRow({project:$('project').value,cat:$('cat').value});addSplitRow();};
$('amount').addEventListener('input',()=>{if(splitActive)splitStatus()});
function loadSplit(x,duplicate){const parts=s.entries.filter(y=>y.splitId===x.splitId);startSplit();splitEditing=duplicate?null:x.splitId;$('amount').value=decimalMoney(sumCents(parts));for(const y of parts)addSplitRow({...y,id:duplicate?'':y.id});}
async function saveSplit(total){if(editing && !bookingSourceMatches())return pfAlert('Die bearbeitete Buchung wurde inzwischen geändert. Der Entwurf bleibt offen.');const rows=[...$('splitRows').querySelectorAll('.split-row')];const parts=rows.map(r=>{const [p,c,a]=r.querySelectorAll('select,input');return {project:p.value,cat:c.value.trim(),cents:splitCents(a.value),id:r.dataset.entryId}});if(parts.length<2||parts.some(p=>!p.cents)||sumCents(parts)!==total)return pfAlert('Mindestens zwei positive Teilbeträge erforderlich. Summe muss dem Gesamtbetrag entsprechen.');for(const p of parts){const known=categoryList().find(c=>catKey(c.name)===catKey(p.cat));if(known){if(known.archived&&!s.entries.some(x=>x.id===p.id&&x.cat===known.name))return pfAlert('Kategorie ist archiviert.');p.cat=known.name;}}const old=s.entries.find(y=>y.id===editing),group=splitEditing||uid();const next=parts.map(p=>({...bookingProvenance(s.entries.find(x=>x.id===p.id)),...p,id:p.id||uid(),splitId:group,kind:$('kind').value,date:$('date').value,desc:$('desc').value,...bookingCompanyFields(),receipt:null,receipts:[...(attachment||[])]}));if(!bookingDeadlinesCurrent())return;if(!await recApply(next,old))return;for(const entry of next)Object.assign(entry,pfStamp(s.entries.find(x=>x.id===entry.id),entry,bookingDeadlineChanged()));const anchor=next.find(entry=>entry.id===editing)||next[0],linked=linkedBookingDocument();applyBookingDeadlines(anchor);if(linked&&!next.some(entry=>entry.id===linked.bookingId))linked.bookingId=anchor.id;s.entries=s.entries.filter(y=>splitEditing?y.splitId!==splitEditing:y.id!==editing);s.entries.push(...next);if(await save()){resetBooking();showPage('bookings')}}

// Recurring bookings: series and occurrence cursor are persisted together.
function recList(){return s.series||(s.series=[])}
function recToday(){return new Date().toLocaleDateString('sv-SE')}
function recDate(anchor,interval,n){const [y,m,d]=anchor.split('-').map(Number);if(interval==='7d'){const t=new Date(Date.UTC(y,m-1,d+7*n));return t.toISOString().slice(0,10)}const t=new Date(Date.UTC(y,m-1+Number(interval)*n,1));const last=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate();t.setUTCDate(Math.min(d,last));return t.toISOString().slice(0,10)}
function recUI(){$('recFields').hidden=!$('recActive').checked;const i=$('recInterval').value,cents=splitActive?splitTotalInput():BigInt(splitCents($('amount').value));$('recAnnual').textContent='Jahresbetrag (Richtwert): '+money(i==='7d'?cents*52n:roundRatio(cents*12n,BigInt(i)));}
function recReset(){$('recActive').checked=false;$('recInterval').value='1';$('recStart').value='';$('recEnd').value='';$('recMode').value='auto';recUI()}
$('recActive').onchange=()=>{if($('recActive').checked&&!$('recStart').value)$('recStart').value=recDate($('date').value,$('recInterval').value,1);recUI()};$('recInterval').onchange=()=>{$('recStart').value=recDate($('date').value,$('recInterval').value,1);recUI()};$('amount').addEventListener('input',recUI);
function recLoad(x){const r=recList().find(r=>r.id===x.recId);if(!r)return;$('recActive').checked=r.status!=='ended';$('recInterval').value=r.interval;$('recStart').value=recDate(r.anchor,r.interval,r.cursor);$('recEnd').value=r.end;$('recMode').value=r.mode;recUI()}
async function recApply(parts,old){const existing=recList().find(r=>r.id===old?.recId);if(existing){for(const p of parts){p.recId=existing.id;p.recOccurrence=old.recOccurrence}if(!await pfConfirm('Auch die zukünftigen Buchungen dieser Serie ändern? (Abbrechen = nur diese Buchung)'))return true;if(!$('recActive').checked){existing.status='ended';return true}}else if(!$('recActive').checked)return true;const anchor=$('recStart').value,end=$('recEnd').value;if(!anchor||anchor<=parts[0].date||(end&&end<anchor)){pfAlert('Erste Wiederholung muss nach dem Belegdatum liegen; Enddatum darf nicht davor liegen.');return false}const r={id:existing?.id||uid(),anchor,end,interval:$('recInterval').value,mode:$('recMode').value,cursor:0,status:existing?.status==='paused'?'paused':'active',parts:parts.map(({kind,project,cat,cents,desc,company})=>({kind,project,cat,cents,desc,...(company?{company}:{})}))};if(existing)Object.assign(existing,r);else recList().push(r);for(const p of parts){p.recId=r.id;p.recOccurrence=old?.recOccurrence||p.date}return true}
function recProcess(){if(!s)return;let changed=false;for(const r of recList()){if(r.status!=='active'||!Array.isArray(r.parts)||!r.parts.length||!/^\d{4}-\d{2}-\d{2}$/.test(r.anchor)||!['7d','1','2','3','6','12'].includes(r.interval)||!Number.isSafeInteger(r.cursor)||r.cursor<0)continue;for(let j=0;j<1000;j++){const date=recDate(r.anchor,r.interval,r.cursor);if(r.end&&date>r.end){r.status='ended';changed=true;break}if(date>recToday()||r.mode==='manual')break;if(!recGenerate(r,date))break;changed=true}}if(changed)save()}
function recGenerate(r,date){if(r.parts.some(p=>p.project&&!s.projects.some(q=>q.id===p.project&&!q.archived)))return false;if(!s.entries.some(x=>x.recId===r.id&&x.recOccurrence===date)){const group=r.parts.length>1?uid():null,now=new Date().toISOString();for(const p of r.parts)s.entries.push({...p,id:uid(),date,recId:r.id,recOccurrence:date,...(group?{splitId:group}:{}),receipts:[],receipt:null,...pfStamp(null)})}r.cursor++;return true}
function recManager(){const d=el('dialog');d.style.maxHeight='80dvh';d.style.overflow='auto';const draw=()=>{d.replaceChildren(el('h2','Buchungsserien'));for(const r of recList()){const date=recDate(r.anchor,r.interval,r.cursor),b=el('div',undefined,'split-row');b.append(el('b',r.parts[0]?.desc||'Serie'),el('p',money(sumCents(r.parts))+' · '+({active:'Aktiv',paused:'Pausiert',ended:'Beendet'}[r.status])),el('p','Nächster Termin: '+date));if(r.status==='active'&&r.mode==='manual'&&date<=recToday()&&(!r.end||date<=r.end))b.append(action('Buchung bestätigen',()=>{if(recGenerate(r,date)){save();draw()}else pfAlert('Projekt fehlt oder ist archiviert.')}),action('Termin überspringen',async()=>{if(await pfConfirm('Diesen Termin überspringen?')){r.cursor++;save();draw()}}));if(r.status!=='ended')b.append(action(r.status==='paused'?'Fortsetzen':'Pausieren',()=>{r.status=r.status==='paused'?'active':'paused';save();recProcess();draw()}),action('Beenden',async()=>{if(await pfConfirm('Serie beenden? Bestehende Buchungen bleiben erhalten.')){r.status='ended';save();draw()}}));d.append(b)}d.append(action('Schließen',()=>d.close()))};draw();document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});openDialog(d)}
$('recManage').onclick=recManager;document.addEventListener('visibilitychange',()=>{if(!document.hidden)recProcess()});

function pfAuthor(){if(demoMode)return {id:'demo-autor',name:'Demo-Haushalt'};let id=localStorage.getItem(RELEASE_PROFILE.authorId);if(!id){id=uid();localStorage.setItem(RELEASE_PROFILE.authorId,id)}return {id,name:localStorage.getItem(RELEASE_PROFILE.authorName)||'Unbekannt'}}
function bookingProvenance(old){
 return Object.fromEntries(['importedAt','sourceEntryId','documentRefundId','sourceCreator']
   .filter(key=>old&&Object.hasOwn(old,key)).map(key=>[key,old[key]]));
}
function pfStamp(old,next,relatedChange=false){
 if(!old)return {createdAt:new Date().toISOString(),creator:pfAuthor()};
 const fields=['date','kind','cents','desc','project','cat','company','splitId','recId','recOccurrence'];
 const changed=relatedChange||fields.some(key=>(old[key]??'')!==(next[key]??''))||
   JSON.stringify(receiptsOf(old))!==JSON.stringify(receiptsOf(next));
 const metadata=Object.fromEntries(['createdAt','creator','updatedAt','updatedBy']
   .filter(key=>Object.hasOwn(old,key)).map(key=>[key,old[key]]));
 if(changed)Object.assign(metadata,{updatedAt:new Date().toISOString(),updatedBy:pfAuthor()});
 return metadata;
}
function bookingDetails(x){
 const date=value=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('de-AT'):'Unbekannt';
 return [['Erstellt am',date(x.createdAt)],['Erstellt von',x.creator?.name||(x.importedAt||x.sourceEntryId?'Unbekannt (importiert)':'Unbekannt')],
  ['Zuletzt geändert am',x.updatedAt?date(x.updatedAt):x.creator&&x.createdAt?'Noch nicht geändert':'Unbekannt'],
  ['Zuletzt geändert von',x.updatedBy?.name||'Unbekannt']];
}
function pfMeta(x){return bookingDetails(x).map(([label,value])=>label+': '+value).join(' · ')}
function showBookingDetails(x){
 const dialog=el('dialog'),details=el('dl');
 for(const [label,value] of bookingDetails(x))details.append(el('dt',label),el('dd',value));
 dialog.className='pf-information-dialog';
 dialog.append(el('h2','Erstellungsdetails'),details);
 dialogCloseX(dialog);
 document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 openDialog(dialog);
}
$('pfAuthorName').value=demoMode?'Demo-Haushalt':localStorage.getItem(RELEASE_PROFILE.authorName)||'';$('pfAuthorName').disabled=demoMode;$('pfAuthorName').onchange=()=>{if(!demoMode)localStorage.setItem(RELEASE_PROFILE.authorName,$('pfAuthorName').value.trim())};$('pfShowMeta').checked=localStorage.getItem(RELEASE_PROFILE.showMeta)==='1';$('pfShowMeta').onchange=()=>{localStorage.setItem(RELEASE_PROFILE.showMeta,$('pfShowMeta').checked?'1':'0');render()};

(function(){const root=$('settings'),home=$('moreHome'),menu=$('moreMenu'),back=$('moreBack'),cards=[...root.querySelectorAll(':scope > .settings-card')];
cards.forEach(card=>{
 const heading=card.querySelector('h2');
 if(heading.parentElement.matches('.pf-page-toolbar')){
  heading.parentElement.classList.replace('pf-page-toolbar','pf-screen-heading');
  heading.parentElement.dataset.actions='';
 }else{
  const header=el('header',undefined,'pf-screen-heading');
  heading.before(header);
  header.append(heading);
 }
});let saved=0;const icons=['✉','↓','▤','◉','▥','↻','↻','◇','♙','✓','⇄','▦'];function open(card){if(['Belegverwaltung','Fristen'].includes(card.querySelector('h2').textContent))renderDocuments();saved=window.scrollY;home.hidden=true;back.hidden=false;cards.forEach(c=>c.hidden=c!==card);window.scrollTo(0,0)}function reset(){home.hidden=false;back.hidden=true;cards.forEach(c=>c.hidden=true);window.scrollTo(0,saved)}cards.forEach((card,i)=>{const title=card.querySelector('h2').textContent,b=document.createElement('button');b.type='button';const icon=document.createElement('span');icon.className='moreIcon';icon.textContent=icons[i]||'◇';icon.setAttribute('aria-hidden','true');const label=document.createElement('span');label.className='moreText';label.textContent=title;if(title==='App-Aktualisierung'){const note=document.createElement('small');note.id='moreUpdateNote';label.append(note)}const arrow=document.createElement('span');arrow.className='moreArrow';arrow.textContent='›';arrow.setAttribute('aria-hidden','true');b.append(icon,label,arrow);b.onclick=()=>{const direct={'Auswertungen':'openReports','Buchungsserien':'recManage','Kategorien':'manageCategories','Firmen':'manageCompanies'}[title];if(direct)$(direct).click();else open(card)};menu.append(b)});const groups=[['Finanzen',['Auswertungen','Buchungsserien','Kategorien','Firmen']],['Daten',['Datei einlesen','Datensicherung','Datenaustausch','Excel / CSV','Belegverwaltung','Fristen']],['Einstellungen',['Darstellung','Benutzerprofil','App-Aktualisierung']],['Information & Service',['Nachrichten','Hilfe und Start','Information & Rechtliches']]];const rows=new Map([...menu.querySelectorAll(':scope > button')].map(b=>[b.querySelector('.moreText').childNodes[0].textContent.trim(),b]));const paths=['M3 19h18M5 16v-5m7 5V5m7 11V8','M4 7h16v13H4zM3 4h18M9 11h6','M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6','M12 11v6m0-10h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18'];
const menuGlyphs={
  "Auswertungen": "M4 20V4m0 16h16M8 16v-4m5 4V8m5 8v-6",
  "Buchungsserien": "M5 8a7 7 0 0 1 11-2l3 3m0-5v5h-5M19 16a7 7 0 0 1-11 2l-3-3m0 5v-5h5",
  "Kategorien": "M3 4h9l9 9-8 8-10-10V4m4 3h.01",
  "Firmen": "M4 21V7l8-4v18m0-14h8v14M2 21h20M8 9v1m0 3v1m0 3v1m8-5h1m-1 4h1",
  "Datensicherung": "M12 3 4 6v5c0 4 3 7 8 10 5-3 8-6 8-10V6l-8-3Zm-3 9 2 2 4-5",
  "Datenaustausch": "M3 8h18m-4-4 4 4-4 4M21 16H3m4-4-4 4 4 4",
  "Excel / CSV": "M4 4h16v16H4zm0 5h16M10 9v11m5-11v11M4 14h16",
  "Belegverwaltung": "M7 3h10l4 4v14H7zM17 3v5h4M3 7v14m7-8h8m-8 4h8",
  "Fristen": "M3 6h18v14H3zm0 5h18M7 3v5m10-5v5m-5 5v2l2 1",
  "Darstellung": "M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-4c-1-1 0-2 2-2h1a4 4 0 0 0 4-4c0-4-4-8-9-8ZM7 10h.01m3-3h.01m5 0h.01m3 3h.01",
  "Benutzerprofil": "M8 8a4 4 0 1 0 8 0 4 4 0 0 0-8 0ZM4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2",
  "App-Aktualisierung": "M4 10a8 8 0 0 1 14-4l2 3m0-5v5h-5M20 14a8 8 0 0 1-14 4l-2-3m0 5v-5h5",
  "Nachrichten": "M3 4h18v13H9l-6 4V4Z",
  "Installation": "M7 3h10v18H7zm4 15h2",
  "Datei einlesen": "M12 16V4m0 0 4 4m-4-4-4 4M4 20h16",
  "Hilfe und Start": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9 9a3 3 0 1 1 4 3c-1 0-1 1-1 2m0 3h.01",
  "Hilfe": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9 9a3 3 0 1 1 4 3c-1 0-1 1-1 2m0 3h.01",
  "App kennenlernen": "M8 5v14l11-7z",
  "Begrüßungsseite": "M3 11 12 3l9 8M6 10v11h12V10m-8 11v-6h4v6",
  "Information & Rechtliches": "M12 3v18M6 21h12M4 7h16M6 7l-4 7h8L6 7Zm12 0-4 7h8l-4-7Z"
};
function glyph(i,t){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',menuGlyphs[t]||paths[i]);svg.append(p);return svg}const quick=document.createElement('div');quick.className='moreQuick';const head=document.createElement('div');head.className='moreQuickHead';const heading=document.createElement('h3');heading.textContent='Schnellzugriff';const edit=document.createElement('button');edit.type='button';edit.textContent='Bearbeiten';head.append(heading,edit);const tiles=document.createElement('div');tiles.className='moreTiles';quick.append(head,tiles);menu.prepend(quick);const defaults=['Auswertungen','Datensicherung','Datenaustausch','Darstellung'];let fav=defaults.slice();const key=demoMode?RELEASE_PROFILE.favorites+'Demo':RELEASE_PROFILE.favorites;try{const v=JSON.parse(localStorage.getItem(key));if(Array.isArray(v))fav=[...new Set(v)].filter(t=>rows.has(t)).slice(0,4)}catch{}function groupIndex(t){return Math.max(0,groups.findIndex(g=>g[1].includes(t)))}function renderFav(){tiles.replaceChildren();fav.forEach(t=>{const b=document.createElement('button');b.type='button';b.append(glyph(groupIndex(t),t),document.createTextNode(t));b.onclick=()=>rows.get(t)?.click();tiles.append(b)});if(!fav.length){const p=document.createElement('small');p.textContent='Über Bearbeiten Favoriten auswählen.';tiles.append(p)}syncRows()}edit.onclick=()=>{const d=document.createElement('dialog');d.className='moreFavDialog';const h=document.createElement('h2');h.textContent='Schnellzugriff bearbeiten';const p=document.createElement('p');p.textContent='Bis zu vier Funktionen auswählen.';d.append(h,p);let draft=fav.slice();const checks=[];for(const t of rows.keys()){const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=draft.includes(t);l.append(c,document.createTextNode(t));d.append(l);checks.push(c);c.onchange=()=>{draft=c.checked?[...draft,t]:draft.filter(x=>x!==t);checks.forEach(x=>x.disabled=!x.checked&&draft.length>=4)};}checks.forEach(x=>x.disabled=!x.checked&&draft.length>=4);const cancel=document.createElement('button'),save=document.createElement('button');cancel.type=save.type='button';cancel.textContent='Abbrechen';cancel.className='pf-cancel';save.textContent='Speichern';cancel.onclick=()=>d.close();save.onclick=()=>{try{localStorage.setItem(key,JSON.stringify(draft));fav=draft;renderFav();d.close()}catch{p.textContent='Favoriten konnten nicht gespeichert werden.'}};const controls=el('div',undefined,'pf-dialog-actions');controls.append(cancel,save);d.append(controls);d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);openDialog(d)};let syncRows=()=>{};const groupViews=[];groups.forEach(([name,names],i)=>{const d=document.createElement('details');d.className='moreGroup';const summary=document.createElement('summary');summary.append(glyph(i),document.createTextNode(name));const count=document.createElement('small');count.className='moreGroupPreview';count.textContent=names.filter(t=>rows.has(t)).join(' · ');summary.append(count);d.append(summary);for(const t of names){const b=rows.get(t);if(!b)continue;const icon=b.querySelector('.moreIcon');if(icon)icon.replaceChildren(glyph(i,t));d.append(b)}groupViews.push([d,names,count]);menu.append(d)});syncRows=()=>{for(const [d,names,count] of groupViews){const shown=names.filter(t=>rows.has(t)&&!fav.includes(t));for(const t of names){const b=rows.get(t);if(b)b.hidden=fav.includes(t)}count.textContent=shown.join(' · ');d.hidden=!shown.length}};renderFav();const moreHeading=home.querySelector('h2'),headingRow=document.createElement('header'),controls=document.createElement('div');headingRow.className='pf-screen-heading';headingRow.dataset.actions='';controls.className='moreGroupControls';controls.setAttribute('role','group');controls.setAttribute('aria-label','Untermenüs');moreHeading.before(headingRow);headingRow.append(moreHeading,controls);const groupDetails=[...menu.querySelectorAll('.moreGroup')];const buttons=[true,false].map(open=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',open?'Alle ausklappen':'Alle einklappen');b.title=b.getAttribute('aria-label');const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',open?'m6 5 6 6 6-6m-12 8 6 6 6-6':'m6 11 6-6 6 6m-12 8 6-6 6 6');svg.append(p);b.append(svg);b.onclick=()=>{groupDetails.forEach(d=>d.open=open);syncAll()};controls.append(b);return b});function syncAll(){buttons[0].setAttribute('aria-pressed',String(groupDetails.every(d=>d.open)));buttons[1].setAttribute('aria-pressed',String(groupDetails.every(d=>!d.open)))}groupDetails.forEach(d=>d.addEventListener('toggle',syncAll));syncAll();back.onclick=reset;document.querySelector('nav button[data-page="settings"]').addEventListener('click',()=>{saved=0;reset()});window.pfOpenBackup=()=>{showPage('settings');open($('backup').closest('.settings-card'))};window.pfOpenUpdate=()=>{showPage('settings');open($('checkUpdate').closest('.settings-card'))};reset();})();

for(const element of document.querySelectorAll('[data-app-version]')){
 element.textContent=APP_RELEASE.version+(element.hasAttribute('data-channel-suffix')?RELEASE_PROFILE.suffix:'');
}
