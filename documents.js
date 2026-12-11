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
  if (!s) return;
  const query = $('documentSearch').value.trim().toLocaleLowerCase('de-AT');
  const company = $('documentCompany').value;
  const type = $('documentType').value;
  const status = $('documentStatus').value;
  const rows = attachmentRows().filter(doc=>
    (!company||catKey(company)===catKey(doc.company||''))&&(!type||doc.type===type)&&(!status||doc.status===status)&&
    [doc.title,doc.company,doc.category,path(doc.project)].join(' ').toLocaleLowerCase('de-AT').includes(query)
  );
  $('documentRows').replaceChildren(...(rows.length?rows.map(doc=>{
    const row=el('div',undefined,'project-card');
    const files=documentReceipts(doc);
    row.append(el('strong',doc.title),el('p',[doc.company,doc.type,doc.status,files.length+' Anhänge'].filter(Boolean).join(' · ')));
    if (files.length) row.append(action('Belege öffnen',()=>receiptList(files)));
    row.append(action('Beleg bearbeiten',()=>editDocument(doc)));
    for (const rule of doc.rules) row.append(deadlineRow(doc,rule));
    return row;
  }):[el('p','Keine passenden Belege.')]));
  renderDeadlines();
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
  dialog.append(el('h2',title),form);
  addFields(form);
  const submit=el('button','Speichern');
  submit.type='submit';
  form.append(submit,action('Abbrechen',()=>dialog.close()));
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
    company=formInput(form,'Geschäft / Firma',{value:existing.company});
    company.setAttribute('list','companyNames');
    project=formSelect(form,'Projekt',[['','Nicht zugeordnet'],...s.projects.map(p=>[p.id,path(p.id)])],existing.project||'');
    category=formInput(form,'Kategorie',{value:existing.category});
    category.setAttribute('list','categories');
    booking=formSelect(form,'Mit Buchung verknüpfen',[['','Keine'],...s.entries.map(entry=>[entry.id,entry.date+' · '+entry.desc])],existing.bookingId||'');
    type=formSelect(form,'Belegart',['Rechnung','Kassenbon','Vertrag','Sonstiges'].map(x=>[x,x]),existing.type||'Rechnung');
    status=formSelect(form,'Status',['Offen','Erledigt'].map(x=>[x,x]),existing.status||'Offen');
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
    const attachments=await Promise.all([...files.files].map(file=>new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve({name:file.name,data:reader.result});
      reader.onerror=()=>reject(Error('Anhang konnte nicht gelesen werden.'));
      reader.readAsDataURL(file);
    })));
    const value={id:existing.id||uid(),title:title.value.trim(),company:canonicalCompany(company.value),
      project:project.value,category:category.value.trim(),bookingId:booking.value,
      type:type.value,status:status.value,receipts:[...(existing.receipts||[]),...attachments],rules:existing.rules||[]};
    if (!value.title) throw Error('Eine Bezeichnung fehlt.');
    const list=s.documents||=[];
    if(expected&&JSON.stringify(list.find(doc=>doc.id===value.id))!==expected)throw Error('Dieser Beleg wurde inzwischen geändert. Bitte öffne ihn erneut.');
    if(value.bookingId&&!s.entries.some(entry=>entry.id===value.bookingId))throw Error('Die verknüpfte Buchung fehlt.');
    const position=list.findIndex(doc=>doc.id===value.id);
    if(position<0)list.push(value);else list[position]=value;
    if(!await save())return false;
    renderDocuments();
    return true;
  });
}

function editDeadline(doc,rule={},draft) {
  let kind,start,end,months,extension,reminder,amount,done,notes;
  formDialog('Frist bearbeiten',form=>{
    kind=formSelect(form,'Art',Object.entries(deadlineNames).filter(([key])=>!draft||draft.kinds.includes(key)),rule.kind||draft?.kinds[0]||'warranty');
    if(rule.id)kind.disabled=true;
    start=formInput(form,'Beginn',{type:'date',value:rule.start||''});
    months=formInput(form,'Laufzeit ab Beginn in Monaten',{type:'number',value:rule.months||''});
    months.min='1';months.max='1200';
    extension=formInput(form,'Verlängerung in Monaten',{type:'number',value:rule.extension||''});
    extension.min='0';extension.max='1200';
    end=formInput(form,'Ablauf oder Rückgabefrist',{type:'date',value:rule.end||''});
    function calculate() {
      const total=Number(months.value)+Number(extension.value);
      if(start.value&&total>0)end.value=recDate(start.value,'1',total);
    }
    start.onchange=months.onchange=extension.onchange=calculate;
    reminder=formInput(form,'Erinnerung in Tagen',{type:'number',value:rule.reminder??30});
    reminder.min='0';reminder.max='3650';
    amount=formInput(form,'Pfand / Kaution in Euro',{value:rule.amount?decimalMoney(rule.amount):''});
    amount.inputMode='decimal';
    notes=field(form,'Notizen (optional)',el('textarea'));
    notes.value=rule.notes||'';
    notes.maxLength=2000;
    done=formInput(form,'Erledigt',{type:'checkbox'});
    done.checked=rule.done||false;
    kind.onchange=()=>{
      const deposit=['deposit','bond'].includes(kind.value);
      for(const field of [start,months,extension])field.parentElement.hidden=deposit;
      amount.parentElement.hidden=!deposit;
    };
    kind.onchange();
  },async()=>{
    const deposit=['deposit','bond'].includes(kind.value);
    const cents=splitCents(amount.value);
    if(deposit&&(!cents||cents<(rule.refunds||[]).reduce((sum,item)=>sum+item.amount,0)))throw Error('Der hinterlegte Betrag muss mindestens den bisherigen Rückerstattungen entsprechen.');
    if(start.value&&end.value&&start.value>end.value)throw Error('Das Ablaufdatum liegt vor dem Beginn.');
    const next={id:rule.id||uid(),kind:kind.value,start:start.value,end:end.value,
      months:Number(months.value)||0,extension:Number(extension.value)||0,reminder:Number(reminder.value)||0,done:done.checked,...(notes.value.trim()?{notes:notes.value.trim()}:{}),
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
function applyBookingDeadlines(entry){
  if(!bookingDeadlineDraft)return;
  const current=linkedBookingDocument();
  if(current){current.rules=bookingDeadlineDraft.rules;return;}
  (s.documents||=[]).push({id:uid(),title:entry.desc,company:entry.company||'',project:entry.project||'',
    category:entry.cat||'',bookingId:entry.id,type:'Rechnung',status:'Offen',receipts:[],rules:bookingDeadlineDraft.rules});
}

function openBookingDeadlines(title,kinds){
  const existing=linkedBookingDocument();
  const baseline=bookingDeadlineDraft||{source:JSON.stringify(existing||null),rules:structuredClone(existing?.rules||[])};
  const dialog=el('dialog'),content=el('div');
  dialog.append(el('h2',title),content,action('Schließen',()=>dialog.close()));
  const update=rule=>{
    const rules=(bookingDeadlineDraft||baseline).rules.filter(existing=>existing.id!==rule.id);
    bookingDeadlineDraft={source:baseline.source,rules:[...rules,rule]};
    syncBookingDeadlineControls();
    draw();
  };
  function draw(){
    const rules=(bookingDeadlineDraft||baseline).rules;
    content.replaceChildren(...kinds.flatMap(kind=>{
      const matches=rules.filter(rule=>rule.kind===kind);
      if(!matches.length)return [action(deadlineNames[kind]+' erfassen',()=>editDeadline(null,{kind},{kinds:[kind],update}))];
      return matches.map(rule=>action(deadlineNames[kind]+' bearbeiten'+(rule.end?' · '+rule.end:''),()=>editDeadline(null,rule,{kinds:[kind],update})));
    }));
  }
  draw();
  document.body.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  openDialog(dialog);
}
$('bookingWarranty').onclick=()=>openBookingDeadlines('Garantie und Gewährleistung',bookingDeadlineGroups.bookingWarranty);
$('bookingDeposit').onclick=()=>openBookingDeadlines('Pfand und Kaution',bookingDeadlineGroups.bookingDeposit);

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
