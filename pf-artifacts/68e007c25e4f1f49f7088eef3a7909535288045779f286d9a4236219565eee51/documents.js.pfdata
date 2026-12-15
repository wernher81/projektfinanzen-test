'use strict';

const deadlineNames = {
  warranty:'Garantie', legal:'Gewährleistung', deposit:'Pfand', bond:'Kaution'
};

function documentList() {
  return s.documents||[];
}

function attachmentRows() {
  const seen = new Set(),linked = new Set(documentList().map(doc=>doc.bookingId));
  return [...documentList(),...s.entries.filter(entry=>{
    if (!receiptsOf(entry).length || linked.has(entry.id)) return false;
    if (entry.splitId && seen.has(entry.splitId)) return false;
    if (entry.splitId) seen.add(entry.splitId);
    return true;
  }).map(entry=>({
    bookingId:entry.id, title:entry.desc, company:entry.company, project:entry.project,
    category:entry.cat, type:'Rechnung', status:'Offen', receipts:[], rules:[]
  }))];
}

function retainLinkedReceipts(state, previous) {
  if(!state.documents?.length||!previous?.entries?.length)return;
  const present=new Set(state.entries.map(entry=>entry.id));
  const detached=new Map(previous.entries.filter(entry=>!present.has(entry.id)).map(entry=>[entry.id,entry]));
  for(const doc of state.documents){
    const removed=detached.get(doc.bookingId);
    if(!removed)continue;
    const known=new Set(doc.receipts.map(file=>file.name+'\0'+file.data));
    for(const file of receiptsOf(removed)){
      const key=file.name+'\0'+file.data;
      if(!known.has(key)){doc.receipts.push(file);known.add(key);}
    }
    doc.bookingId='';
  }
}

function documentReceipts(doc) {
  return [...doc.receipts,...receiptsOf(s.entries.find(entry=>entry.id===doc.bookingId)||{})];
}

function remainingDeposit(rule) {
  return BigInt(rule.amount)-(rule.refunds||[]).reduce((sum,item)=>sum+BigInt(item.amount),0n);
}

function deadlineStatus(rule) {
  if (rule.done) return 'Erledigt';
  if ('amount' in rule) {
    if (!remainingDeposit(rule)) return 'Vollständig erstattet';
    return rule.refunds?.length?'Teilweise erstattet':'Offen';
  }
  if (!rule.end) return 'Aktiv';
  if (rule.end<recToday()) return 'Abgelaufen';
  const days=(Date.parse(rule.end)-Date.parse(recToday()))/86400000;
  return days<=rule.reminder?'Bald ablaufend':'Aktiv';
}

function renderDocuments() {
  if (typeof refreshStorageInfo === 'function') refreshStorageInfo();
  if (!s) return;
  const query = $('documentSearch').value.trim().toLocaleLowerCase('de-AT');
  const company = $('documentCompany').value;
  updateFilterCount('documentFilterCount',[Boolean(company)]);
  const type = $('documentType').value;
  const status = $('documentStatus').value;
  const rows = attachmentRows().filter(doc=>
    (!company||catKey(company)===catKey(doc.company||''))&&(!type||doc.type===type)&&(!status||doc.status===status)&&
    [doc.title,doc.company,doc.category,path(doc.project)].join(' ').toLocaleLowerCase('de-AT').includes(query)
  );
  $('documentRows').replaceChildren(...(rows.length?rows.map(doc=>{
    const row=el('article',undefined,'pf-document-row');
    const files=documentReceipts(doc);
    row.append(el('strong',doc.title),el('p',[doc.company,doc.type,doc.status,files.length===1?'1 Anhang':files.length+' Anhänge'].filter(Boolean).join(' · ')));
    const controls=el('div',undefined,'pf-document-controls');
    if(files.length)controls.append(documentIcon('Belege öffnen','M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Zm7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0',()=>receiptList(files)));
    controls.append(menuAction(()=>{
      const dialog=el('dialog');
      dialog.append(el('h2',doc.title),action('Bearbeiten',()=>{dialog.close();editDocument(doc)}));
      if(files.length)dialog.append(action('Belege öffnen',()=>{dialog.close();receiptList(files)}));
      openActionMenu(dialog);
    },'Belegaktionen'));
    row.append(controls);
    if(doc.rules.length){
      const section=el('details'), summary=el('summary','Fristen und Aktionen');
      for(const rule of doc.rules){
        row.append(el('small',[deadlineNames[rule.kind],rule.end||'Ohne Frist',deadlineStatus(rule)].join(' · ')));
        section.append(deadlineRow(doc,rule));
      }
      section.prepend(summary);
      row.append(section);
    }
    return row;
  }):[el('p','Keine passenden Belege.')]));
  renderDeadlines();
}

function documentIcon(label,path,handler){
  const button=action('',handler,label);
  button.title=label;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const line=document.createElementNS(svg.namespaceURI,'path');
  line.setAttribute('d',path);
  svg.append(line);
  button.append(svg);
  return button;
}

function field(parent,text,input) {
  const label=el('label',text);
  label.append(input);
  parent.append(label);
  return input;
}

function formInput(parent,text,{value='',type='text',required=false}={}) {
  const input=el('input');
  input.type=type;
  input.value=value;
  input.required=required;
  return field(parent,text,input);
}

function formSelect(parent,text,choices,value='') {
  const input=el('select');
  for(const [key,label] of choices) input.add(new Option(label,key));
  input.value=value;
  return field(parent,text,input);
}

function formDialog(title,addFields,onSave) {
  const dialog=el('dialog'),form=el('form');
  dialog.classList.add('pf-form-dialog');
  dialog.append(el('h2',title),form);
  addFields(form);
  const submit=el('button','Speichern');
  submit.type='submit';
  const controls=el('div',undefined,'pf-dialog-actions');
  const cancel=action('Abbrechen',()=>dialog.close());
  controls.append(cancel,submit);
  form.append(controls);
  form.onsubmit=async event=>{
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled=true;
    try{if(await onSave())dialog.close();}
    catch(error){pfAlert(error.message);}
    finally{submit.disabled=false;}
  };
  document.body.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  openDialog(dialog);
}

function openBookingDocument(entry) {
  const doc=documentList().find(record=>record.bookingId===entry.id);
  editDocument(doc||{bookingId:entry.id,title:entry.desc,company:entry.company,project:entry.project,category:entry.cat});
}

function editDocument(existing={}) {
  const expected=existing.id?JSON.stringify(existing):null;
  let title,company,project,category,booking,type,status,files;
  formDialog('Beleg bearbeiten',form=>{
    title=formInput(form,'Bezeichnung',{value:existing.title,required:true});
    company=companyPicker(form,existing.company);
    project=formSelect(form,'Projekt',[['','Nicht zugeordnet'],...s.projects.map(p=>[p.id,path(p.id)])],existing.project||'');
    category=formInput(form,'Kategorie',{value:existing.category});
    category.setAttribute('list','categories');
    booking=formSelect(form,'Mit Buchung verknüpfen',[['','Keine'],...s.entries.map(entry=>[entry.id,entry.date+' · '+entry.desc])],existing.bookingId||'');
    type=formSelect(form,'Belegart',['Rechnung','Kassenbon','Vertrag','Sonstiges'].map(x=>[x,x]),existing.type||'Rechnung');
    status=formSelect(form,'Status',['Offen','Erledigt'].map(x=>[x,x]),existing.status||'Offen');
    type.closest('label')?.classList.add('pf-half');status.closest('label')?.classList.add('pf-half');
    booking.onchange=()=>{
      const entry=s.entries.find(record=>record.id===booking.value);
      if(!entry)return;
      if(!title.value)title.value=entry.desc;
      if(!company.value)company.value=entry.company||'';
      if(!project.value)project.value=entry.project||'';
      if(!category.value)category.value=entry.cat||'';
    };
    files=formInput(form,'Anhänge hinzufügen',{type:'file'});
    files.multiple=true;
    if(existing.id)form.append(action('Frist hinzufügen',()=>editDeadline(existing)));
  },async()=>{
    if ([...files.files].some(file=>file.size>10000000)) throw Error('Maximal 10 MB je Anhang.');
    const attachments=await Promise.all([...files.files].map(file=>readReceiptFile(file).catch(()=>{throw Error('Anhang konnte nicht gelesen werden.')})));
    const linkedEntry=s.entries.find(entry=>entry.id===booking.value);
    const merged=mergeNewReceipts([...(existing.receipts||[]),...(linkedEntry?receiptsOf(linkedEntry):[])],attachments);
    const addedReceipts=merged.list.slice((existing.receipts||[]).length+(linkedEntry?receiptsOf(linkedEntry).length:0));
    const value={id:existing.id||uid(),title:title.value.trim(),company:canonicalCompany(company.value),
      project:project.value,category:category.value.trim(),bookingId:booking.value,
      type:type.value,status:status.value,receipts:[...(existing.receipts||[]),...addedReceipts],rules:existing.rules||[]};
    if (!value.title) throw Error('Eine Bezeichnung fehlt.');
    const list=s.documents||=[];
    if(expected&&JSON.stringify(list.find(doc=>doc.id===value.id))!==expected)throw Error('Dieser Beleg wurde inzwischen geändert. Bitte öffne ihn erneut.');
    if(value.bookingId&&!s.entries.some(entry=>entry.id===value.bookingId))throw Error('Die verknüpfte Buchung fehlt.');
    const position=list.findIndex(doc=>doc.id===value.id);
    if(position<0)list.push(value);else list[position]=value;
    if(!await save())return false;
    renderDocuments();
    if(merged.skipped.length)pfAlert(duplicateReceiptNotice(merged.skipped));
    return true;
  });
}

function editDeadline(doc,rule={},draft) {
  let kind,start,end,months,extension,reminder,amount,done,notes;
  const kinds=draft?.kinds||Object.keys(deadlineNames);
  const title=draft ? (kinds.includes('deposit')?'Pfand / Kaution':'Garantie / Gewährleistung') : 'Frist bearbeiten';
  const isDeposit=()=>['deposit','bond'].includes(kind.value);
  formDialog(title,form=>{
    const existing=draft?.existing||[];
    let selector;
    if(existing.length){
      selector=formSelect(form,'Vorhandener Eintrag',[['','Neuer Eintrag'],...existing.map(item=>[
        item.id,deadlineNames[item.kind]+' · '+(item.end||item.notes||'Ohne Frist')
      ])],rule.id||'');
    }
    kind=formSelect(form,'Art',kinds.map(key=>[key,deadlineNames[key]]));
    start=formInput(form,'Beginn',{type:'date'});
    months=formInput(form,'Laufzeit ab Beginn in Monaten',{type:'number'});
    months.min='1';months.max='1200';
    extension=formInput(form,'Verlängerung in Monaten',{type:'number'});
    extension.min='0';extension.max='1200';
    amount=formInput(form,'Betrag in Euro');
    amount.inputMode='decimal';
    end=formInput(form,draft?(kinds.includes('deposit')?'Rückgabefrist (optional)':'Ablaufdatum'):'Ablauf oder Rückgabefrist',{type:'date'});
    reminder=formInput(form,'Erinnerung in Tagen',{type:'number'});
    reminder.min='0';reminder.max='3650';
    notes=field(form,'Notizen (optional)',el('textarea'));
    notes.maxLength=2000;
    done=formInput(form,'Erledigt',{type:'checkbox'});
    const sync=()=>{
      for(const field of [start,months,extension])field.parentElement.hidden=isDeposit();
      amount.parentElement.hidden=!isDeposit();
      reminder.parentElement.hidden=isDeposit()&&!end.value;
      done.parentElement.hidden=Boolean(draft&&!rule.id);
    };
    const load=()=>{
      kind.value=rule.kind||kinds[0];
      kind.disabled=Boolean(rule.id);
      start.value=rule.start||(draft&&!isDeposit()?$('date').value:'');
      months.value=rule.months||'';
      extension.value=rule.extension||'';
      end.value=rule.end||'';
      reminder.value=rule.reminder??30;
      amount.value=rule.amount?decimalMoney(rule.amount):'';
      notes.value=rule.notes||'';
      done.checked=rule.done||false;
      sync();
    };
    const calculate=()=>{
      const total=Number(months.value)+Number(extension.value);
      if(start.value&&total>0)end.value=recDate(start.value,'1',total);
    };
    start.onchange=months.onchange=extension.onchange=calculate;
    kind.onchange=end.oninput=sync;
    if(selector)selector.onchange=()=>{rule=existing.find(item=>item.id===selector.value)||{};load();};
    load();
  },async()=>{
    const deposit=isDeposit(),cents=splitCents(amount.value);
    if(deposit&&(!cents||cents<(rule.refunds||[]).reduce((sum,item)=>sum+item.amount,0)))throw Error('Der hinterlegte Betrag muss mindestens den bisherigen Rückerstattungen entsprechen.');
    const from=deposit?(rule.start||''):start.value;
    if(from&&end.value&&from>end.value)throw Error('Das Ablaufdatum liegt vor dem Beginn.');
    const next={id:rule.id||uid(),kind:kind.value,start:from,end:end.value,
      months:deposit?(rule.months||0):Number(months.value)||0,extension:deposit?(rule.extension||0):Number(extension.value)||0,
      reminder:Number(reminder.value)||0,done:done.checked,...(notes.value.trim()?{notes:notes.value.trim()}:{}),
      ...(deposit?{amount:cents,refunds:rule.refunds||[]}:{})};
    if(draft){draft.update(next);return true;}
    const current=documentList().find(record=>record.id===doc.id);
    if(!current)throw Error('Der Beleg ist nicht mehr verfügbar.');
    current.rules=[...current.rules.filter(item=>item.id!==next.id),next];
    if(!await save())return false;
    renderDocuments();
    return true;
  });
}

const bookingDeadlineGroups={bookingWarranty:['warranty','legal'],bookingDeposit:['deposit','bond']};
let bookingDeadlineDraft=null;

function linkedBookingDocument() {
  const entry=s?.entries.find(row=>row.id===editing);
  if(!entry)return;
  const ids=new Set(s.entries.filter(row=>row.id===entry.id||(entry.splitId&&row.splitId===entry.splitId)).map(row=>row.id));
  return documentList().find(doc=>ids.has(doc.bookingId));
}

function syncBookingDeadlineControls(){
  const rules=bookingDeadlineDraft?.rules||linkedBookingDocument()?.rules||[];
  for(const [id,kinds] of Object.entries(bookingDeadlineGroups)){
    $(id).dataset.active=String(rules.some(rule=>kinds.includes(rule.kind)&&!rule.done));
  }
}

function resetBookingDeadlines(){
  bookingDeadlineDraft=null;
  // Clearing an edited booking also clears its marker; the next view refresh reads its own data.
  for(const id of Object.keys(bookingDeadlineGroups))$(id).dataset.active='false';
}
function hasBookingDeadlineDraft(){return Boolean(bookingDeadlineDraft);}
function bookingDeadlinesCurrent(){
  if(!bookingDeadlineDraft||JSON.stringify(linkedBookingDocument()||null)===bookingDeadlineDraft.source)return true;
  pfAlert('Die zugehörigen Fristen wurden inzwischen geändert. Bitte öffne die Buchung erneut.');
  return false;
}
function bookingDeadlineChanged(){
 return Boolean(bookingDeadlineDraft&&
   JSON.stringify(linkedBookingDocument()?.rules||[])!==JSON.stringify(bookingDeadlineDraft.rules));
}
function applyBookingDeadlines(entry){
  if(!bookingDeadlineDraft)return;
  const current=linkedBookingDocument();
  if(current){current.rules=bookingDeadlineDraft.rules;return;}
  (s.documents||=[]).push({id:uid(),title:entry.desc,company:entry.company||'',project:entry.project||'',
    category:entry.cat||'',bookingId:entry.id,type:'Rechnung',status:'Offen',receipts:[],rules:bookingDeadlineDraft.rules});
}

function openBookingDeadlines(kinds){
  const existing=linkedBookingDocument();
  const baseline=bookingDeadlineDraft||{source:JSON.stringify(existing||null),rules:structuredClone(existing?.rules||[])};
  const matches=baseline.rules.filter(rule=>kinds.includes(rule.kind));
  editDeadline(null,matches[0]||{},{
    kinds,existing:matches,
    update(rule){
      const rules=(bookingDeadlineDraft||baseline).rules.filter(item=>item.id!==rule.id);
      bookingDeadlineDraft={source:baseline.source,rules:[...rules,rule]};
      syncBookingDeadlineControls();
    }
  });
}
$('bookingWarranty').onclick=()=>openBookingDeadlines(bookingDeadlineGroups.bookingWarranty);
$('bookingDeposit').onclick=()=>openBookingDeadlines(bookingDeadlineGroups.bookingDeposit);

function refundDeposit(doc,rule) {
  let amount,date,booking;
  const expected=JSON.stringify(rule);
  formDialog('Rückerstattung erfassen',form=>{
    amount=formInput(form,'Teilbetrag in Euro',{required:true});
    amount.inputMode='decimal';
    date=formInput(form,'Erstattungsdatum',{type:'date',value:recToday(),required:true});
    booking=formInput(form,'Verknüpften Ertrag buchen',{type:'checkbox'});
  },async()=>{
    const current=documentList().find(record=>record.id===doc.id)?.rules.find(x=>x.id===rule.id);
    if(JSON.stringify(current)!==expected)throw Error('Die Rückerstattungen wurden zwischenzeitlich geändert.');
    const cents=splitCents(amount.value);
    if(!cents||BigInt(cents)>remainingDeposit(current))throw Error('Betrag übersteigt den noch offenen Betrag.');
    const id=uid();
    if(booking.checked){
      const inherited=s.entries.find(entry=>entry.id===doc.bookingId);
      s.entries.push({id,kind:'Ertrag',date:date.value,desc:deadlineNames[rule.kind]+' – Rückerstattung: '+doc.title,
        project:s.projects.some(p=>p.id===(doc.project||inherited?.project))?(doc.project||inherited?.project):'',cat:doc.category||inherited?.cat||'',
        ...(doc.company?{company:doc.company}:{}),cents,receipt:null,documentRefundId:id,...pfStamp(null)});
    }
    (current.refunds||=[]).push({id,bookingId:booking.checked?id:'',amount:cents,date:date.value});
    if(!await save())return false;
    renderDocuments();
    return true;
  });
}

function downloadDeadline(doc,rule) {
  const quote=value=>value.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/([,;])/g,'\\$1');
  const date=rule.end.replaceAll('-','');
  const stamp=new Date().toISOString().replace(/[-:]|\.\d{3}/g,'');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ProjektFinanzen//Fristen//DE','BEGIN:VEVENT',
    'UID:'+rule.id+'@projektfinanzen','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+date,
    'SUMMARY:'+quote(deadlineNames[rule.kind]+' – '+doc.title),'END:VEVENT','END:VCALENDAR',''];
  download('ProjektFinanzen-Frist.ics',lines.join('\r\n'),'text/calendar');
}

function deadlineRow(doc,rule) {
  const label=deadlineNames[rule.kind]+' · '+deadlineStatus(rule)+(rule.end?' · '+rule.end:'');
  const row=el('div',undefined,'row');
  if(rule.notes)row.append(el('p',rule.notes));
  row.append(el('span',label+('amount' in rule?' · Offen: '+money(remainingDeposit(rule)):'')));
  row.append(action('Frist bearbeiten',()=>editDeadline(doc,rule)));
  if('amount' in rule&&remainingDeposit(rule)>0n&&!rule.done)row.append(action('Rückerstattung',()=>refundDeposit(doc,rule)));
  if(rule.end)row.append(action('Kalenderdatei',()=>downloadDeadline(doc,rule)));
  return row;
}

function renderDeadlines() {
  if(!s)return;
  const pending=documentList().flatMap(doc=>doc.rules.filter(rule=>!rule.done&&(!('amount' in rule)||remainingDeposit(rule)>0n)).map(rule=>({doc,rule})));
  pending.sort((a,b)=>(a.rule.end||'9999').localeCompare(b.rule.end||'9999'));
  const amount=pending.reduce((sum,{rule})=>sum+('amount' in rule?remainingDeposit(rule):0n),0n);
  $('deadlineTotal').textContent='Offene Pfand- und Kautionsbeträge: '+money(amount);
  $('deadlineRows').replaceChildren(...pending.map(({doc,rule})=>{
    const section=el('section');section.append(el('strong',doc.title),deadlineRow(doc,rule));return section;
  }));
  $('deadlineMessages').replaceChildren(...pending.filter(({rule})=>{
    const days=(Date.parse(rule.end)-Date.parse(recToday()))/86400000;
    return Number.isFinite(days)&&days<=rule.reminder;
  }).map(({doc,rule})=>el('li',doc.title+' · '+deadlineNames[rule.kind]+' · '+rule.end)));
  $('deadlineMessageSection').hidden=!$('deadlineMessages').children.length;
}

$('documentAdd').onclick=()=>editDocument();
$('documentSearch').oninput=renderDocuments;
for(const id of ['documentCompany','documentType','documentStatus'])$(id).onchange=renderDocuments;
