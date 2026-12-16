'use strict';
function csvRows(t,sep){let rows=[],r=[],v='',q=false;for(let i=0;i<t.length;i++){let c=t[i];if(c==='"'){if(q&&t[i+1]==='"'){v+='"';i++}else q=!q}else if(!q&&(c===sep||c==='\n'||c==='\r')){r.push(v);v='';if(c!==sep){if(c==='\r'&&t[i+1]==='\n')i++;rows.push(r);r=[]}}else v+=c}if(q)throw Error('Offene Anführungszeichen');if(v||r.length)rows.push([...r,v]);return rows.filter(r=>r.some(x=>String(x).trim()))}
function readCSV(t){
 t=t.replace(/^\uFEFF/,'');
 const headerIndex=t.split(/\r?\n/,1)[0]===demoTableMarker?1:0;
 return [';',',','\t'].map(x=>csvRows(t,x)).sort((a,b)=>(b[headerIndex]?.length||0)-(a[headerIndex]?.length||0))[0];
}
async function unzipXlsx(buf){const d=new DataView(buf),bytes=new Uint8Array(buf),files=new Map();let e=buf.byteLength-22;while(e>=Math.max(0,buf.byteLength-65557)&&d.getUint32(e,true)!==0x06054b50)e--;if(e<0||d.getUint32(e,true)!==0x06054b50)throw Error('Ungültige Excel-Datei');let p=d.getUint32(e+16,true),n=d.getUint16(e+10,true),total=0;for(let i=0;i<n;i++){if(d.getUint32(p,true)!==0x02014b50)throw Error('ZIP ungültig');let method=d.getUint16(p+10,true),size=d.getUint32(p+20,true),raw=d.getUint32(p+24,true),nl=d.getUint16(p+28,true),el=d.getUint16(p+30,true),cl=d.getUint16(p+32,true),off=d.getUint32(p+42,true),name=new TextDecoder().decode(bytes.slice(p+46,p+46+nl));p+=46+nl+el+cl;if(!name.endsWith('.xml')&&!name.endsWith('.rels'))continue;total+=raw;if(total>40000000)throw Error('Excel-Datei zu groß');let start=off+30+d.getUint16(off+26,true)+d.getUint16(off+28,true),data=bytes.slice(start,start+size);if(method===8)data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());else if(method!==0)throw Error('ZIP-Kompression nicht unterstützt');if(data.length!==raw)throw Error('ZIP beschädigt');files.set(name,new TextDecoder().decode(data))}return files}
const xlsxSpreadsheetNS = [
 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
 'http://purl.oclc.org/ooxml/spreadsheetml/main'
];
const xlsxDocumentRelsNS = [
 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
 'http://purl.oclc.org/ooxml/officeDocument/relationships'
];
const xlsxPackageRelsNS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const xlsxChildren = (parent,name) => [...(parent?.children || [])].filter(
 node => node.namespaceURI === parent.namespaceURI && node.localName === name);
const xlsxChild = (parent,name) => xlsxChildren(parent,name)[0];

function xlsxPart(source,target) {
 if (!target || /^(?:[a-z][a-z0-9+.-]*:|\/\/)|[?#\\]/i.test(target)) throw Error('Ungültiger interner Excel-Dateipfad');
 const parts = target.startsWith('/') ? [] : source.split('/').slice(0,-1);
 for (const encoded of target.split('/')) {
  const part = decodeURIComponent(encoded);
  if (!part || part === '.') continue;
  if (part === '..') {
   if (!parts.length) throw Error('Ungültiger interner Excel-Dateipfad');
   parts.pop();
  } else {
   if (/[\/\\\u0000-\u001f]/.test(part)) throw Error('Ungültiger interner Excel-Dateipfad');
   parts.push(part);
  }
 }
 if (!parts.length) throw Error('Ungültiger interner Excel-Dateipfad');
 return parts.join('/');
}

function xlsxXml(files,path,localName,namespaces) {
 if (!files.has(path)) throw Error('Excel-Struktur fehlt: '+path);
 const xml = new DOMParser().parseFromString(files.get(path),'application/xml').documentElement;
 if (!xml || xml.localName !== localName || !namespaces.includes(xml.namespaceURI) ||
     xml.getElementsByTagNameNS('http://www.mozilla.org/newlayout/xml/parsererror.xml','parsererror').length) {
  throw Error('Excel-Struktur ungültig: '+path);
 }
 return xml;
}

function xlsxText(parent) {
 return [...parent.children].filter(node=>node.namespaceURI===parent.namespaceURI)
  .map(node=>node.localName==='t' ? node.textContent : node.localName==='r' ? xlsxChild(node,'t')?.textContent || '' : '').join('');
}

async function readXlsx(buf) {
 const files = new Map([...await unzipXlsx(buf)].map(([path,value])=>[xlsxPart('',path),value]));
 const links = path => xlsxChildren(xlsxXml(files,path,'Relationships',[xlsxPackageRelsNS]),'Relationship');
 const hasType = (node,type) => xlsxDocumentRelsNS.some(ns=>node?.getAttribute('Type')===ns+'/'+type);
 const target = (source,relation) => {
  if (!relation || relation.getAttribute('TargetMode')?.toLowerCase()==='external') {
   throw Error('Interne Excel-Referenz fehlt');
  }
  return xlsxPart(source,relation.getAttribute('Target'));
 };
 const office = files.has('_rels/.rels') ? links('_rels/.rels').find(node=>hasType(node,'officeDocument')) : null;
 const workbookPath = office ? target('',office) : 'xl/workbook.xml';
 const slash = workbookPath.lastIndexOf('/')+1;
 const workbook = xlsxXml(files,workbookPath,'workbook',xlsxSpreadsheetNS);
 const relationships = links(workbookPath.slice(0,slash)+'_rels/'+workbookPath.slice(slash)+'.rels');
 const strings = relationships.find(node=>hasType(node,'sharedStrings'));
 const stringsPath = strings ? target(workbookPath,strings) : workbookPath.slice(0,slash)+'sharedStrings.xml';
 const shared = files.has(stringsPath)
  ? xlsxChildren(xlsxXml(files,stringsPath,'sst',xlsxSpreadsheetNS),'si').map(xlsxText) : [];
 const date1904 = ['1','true'].includes(xlsxChild(workbook,'workbookPr')?.getAttribute('date1904'));
 const sheets = [];
 for (const sheet of xlsxChildren(xlsxChild(workbook,'sheets'),'sheet')) {
  const relationshipId = xlsxDocumentRelsNS.map(ns=>sheet.getAttributeNS(ns,'id')).find(Boolean);
  const relation = relationships.find(node=>node.getAttribute('Id')===relationshipId);
  if (!relation) throw Error('Referenz für Tabellenblatt fehlt: '+sheet.getAttribute('name'));
  if (!hasType(relation,'worksheet')) continue;
  const path = target(workbookPath,relation);
  const sheetData = xlsxChild(xlsxXml(files,path,'worksheet',xlsxSpreadsheetNS),'sheetData');
  const rows = [], rowNumbers = [], numeric = [];
  let rowNumber = 0;
  for (const row of xlsxChildren(sheetData,'row')) {
   rowNumber = Number(row.getAttribute('r')) || rowNumber+1;
   let column = 0;
   const values = [], numbers = new Set();
   for (const cell of xlsxChildren(row,'c')) {
    const address = cell.getAttribute('r');
    if (address) {
     const letter = /^([a-z]+)[1-9]\d{0,6}$/i.exec(address)?.[1]?.toUpperCase();
     if (!letter || letter.length>3) continue;
     column = [...letter].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0);
    } else column++;
    if (column>16384) continue;
    const type = cell.getAttribute('t') || 'n';
    const raw = xlsxChild(cell,'v')?.textContent ?? '';
    const inline = xlsxChild(cell,'is');
    const value = type==='s' ? (/^\d+$/.test(raw) ? shared[Number(raw)] ?? '' : '') :
     type==='inlineStr' ? (inline ? xlsxText(inline) : '') : type==='e' ? '' : raw;
    values[column-1] = value;
    if (type==='n' && value.trim()) numbers.add(column-1);
   }
   if (values.some(value=>value.trim())) {
    rows.push(Array.from(values,v=>v ?? ''));
    rowNumbers.push(rowNumber);
    numeric.push(numbers);
   }
  }
  sheets.push({name:sheet.getAttribute('name') || 'Tabellenblatt',rows,rowNumbers,numeric,date1904});
 }
 return sheets;
}
function importDate(value,excel,epoch,numeric=false) {
 let v=String(value).trim();
 if (excel&&(/^\d+(?:\.\d+)?$/.test(v) || numeric && /^\d+(?:\.\d+)?e[+-]?\d+$/i.test(v))) {
  const day=Math.floor(Number(v));
  if (!Number.isFinite(day)||day<(epoch?0:1)||day>2958465||(!epoch&&day===60)) throw Error('Datum ungültig');
  v=new Date(Date.UTC(epoch?1904:1899,epoch?0:11,epoch?1:31)+(day-(!epoch&&day>60?1:0))*86400000).toISOString().slice(0,10);
 } else if (excel) {
  v=v.replace(/^(\d{4}-\d{2}-\d{2}|\d{1,2}[./]\d{1,2}[./]\d{4})(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)$/i,'$1');
 }
 const match=v.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
 if (match) v=match[3]+'-'+match[2].padStart(2,'0')+'-'+match[1].padStart(2,'0');
 if (!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v) throw Error('Datum ungültig');
 return v;
}

function numericXlsxCents(value) {
 const match=/^([+-]?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(value);
 if (!match) throw Error('Betrag ungültig');
 const [,sign,whole,frac='',exp='0']=match;
 const digits=(whole+frac).replace(/^0+/,'');
 if (!digits || digits.length>100) throw Error('Betrag ungültig');
 const scale=frac.length-Number(exp)-2;
 if (!Number.isSafeInteger(scale) || scale < -16 || scale > digits.length || digits.length-scale>16) throw Error('Betrag ungültig');
 const raw=BigInt(digits);
 const cents=scale>0 ? (raw+10n**BigInt(scale)/2n)/10n**BigInt(scale) : raw*10n**BigInt(-scale);
 if (!cents || cents>BigInt(Number.MAX_SAFE_INTEGER)) throw Error('Betrag ungültig');
 return Number(cents)*(sign==='-'?-1:1);
}

function importAmount(value,numeric=false) {
 let v=String(value).trim().replace(/EUR|€/gi,'').replace(/\s/g,'').replace(/−/g,'-');
 if (numeric) return numericXlsxCents(v);
 if (v.includes(',')) {
  if (!/^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,2}$/.test(v)) throw Error('Betrag ungültig');
  v=v.replaceAll('.','').replace(',','.');
 }
 const cents=parseDecimalCents(v);
 if (!cents) throw Error('Betrag ungültig');
 return cents;
}

const importFields=[
 ['date','Belegdatum',['datum','belegdatum','date','buchungsdatum','rechnungsdatum','zahlungsdatum','ladedatum','ladebeginn','startzeit','beginn','startdatum','zeitpunkt','start']],
 ['amount','Betrag',['betrag','amount','summe','zahlbetrag','preis','kosten','ladekosten','gesamtbetrag','gesamtpreis','gesamt','brutto','bruttobetrag','belastung','kosten gesamt','gesamtpreis inkl mwst']],
 ['kind','Art',['art','buchungsart','typ','kind']],
 ['desc','Bezeichnung',['bezeichnung','beschreibung','text','verwendungszweck','description','buchungstext','ladestation','ladestandort','ladepunkt','ladestation adresse','standort','adresse','ort']],
 ['project','Projekt',['projekt','kostenstelle','project']],
 ['cat','Kategorie',['kategorie','category']],
 ['company','Geschäft / Firma',['geschäft firma','firma','geschäft','company','anbieter','betreiber']]
];
const expenseHeaders=new Set(['zahlbetrag','preis','kosten','ladekosten','gesamtpreis','belastung','kosten gesamt','gesamtpreis inkl mwst']);
let importSheets=[],importExcel=false,importPlan=null,importBusy=false,importLoad=0;
const importHeader=value=>String(value).normalize('NFKC').toLowerCase().replace(/€|\beur\b/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const currentSheet=()=>importSheets[Number($('importSheetSelect')?.value)];
const rowNumber=(sheet,index)=>sheet.rowNumbers?.[index] ?? index+1;

function excelHeaderIndex(rows) {
 const date=importFields[0][2], amount=importFields[1][2], desc=importFields[3][2];
 let firstPartial=-1;
 for (const [index,row] of rows.entries()) {
  const labels=row.map(importHeader);
  if (!labels.some(value=>date.includes(value))||!labels.some(value=>amount.includes(value))) continue;
  if (labels.some(value=>desc.includes(value))) return index;
  if (firstPartial===-1) firstPartial=index;
 }
 return Math.max(0,firstPartial);
}

function importMapping(resetKind=false) {
 const sheet=currentSheet();
 const headers=sheet.rows[sheet.headerIndex]||[];
 const columns=new Set();
 for (const row of sheet.rows.slice(sheet.headerIndex,sheet.headerIndex+41)) {
  row.forEach((value,i)=>{if(String(value).trim())columns.add(i)});
 }
 const ordered=[...columns].sort((a,b)=>a-b);
 $('importMapping').replaceChildren();
 for (const [key,label,aliases] of importFields) {
  const field=document.createElement('label'), select=document.createElement('select');
  field.textContent=label;
  select.id='map_'+key;
  select.add(new Option('Nicht zugeordnet',''));
  for (const i of ordered) select.add(new Option(headers[i] ? 'Spalte '+(i+1)+' · '+headers[i] : 'Spalte '+(i+1),i));
  const index=headers.findIndex(value=>aliases.includes(importHeader(value)));
  if (index>=0) select.value=String(index);
  select.onchange=previewImport;
  field.append(select);
  $('importMapping').append(field);
 }
 if (resetKind) {
  const amount=$('map_amount').value, kind=$('map_kind').value;
  $('importDefaultKind').value=importExcel&&kind===''&&amount!==''&&expenseHeaders.has(importHeader(headers[Number(amount)]))
   ? 'Ausgabe' : '';
 }
 previewImport();
}

function importExclusions(value) {
 return value.trim().split(/[;,]/).filter(Boolean).map(part=>{
  const match=part.trim().match(/^(\d{1,7})(?:\s*[-–]\s*(\d{1,7}))?$/);
  const from=Number(match?.[1]), to=Number(match?.[2]||match?.[1]);
  if (!match || from<1 || to<from || to>1048576) throw Error('Bitte Zeilen wie 8, 12–15 angeben.');
  return [from,to];
 });
}

function importProjectForRow(projects,value,defaultProject) {
 if ($('importAssignProject').checked) return defaultProject;
 if (!value) return defaultProject;
 if (value==='Nicht zugeordnet') return '';
 let parent=null;
 for (const name of value.split(/\s+\/\s+/)) {
  const matches=projects.filter(project=>project.name===name&&(project.parent||null)===parent);
  if (matches.length>1) throw Error('Projekt mehrdeutig');
  let project=matches[0];
  if (!project) {
   if (!$('importCreate').checked) throw Error('Projekt fehlt: '+name);
   project={id:uid(),name,parent};
   projects.push(project);
  }
  if (project.archived) throw Error('Projekt archiviert');
  parent=project.id;
 }
 return parent;
}

function previewImport() {
 const sheet=currentSheet();
 if (!s || !sheet) return;
 const out=$('importPreview');
 out.replaceChildren();
 const text=(message,tag='p')=>{
  const node=document.createElement(tag);
  node.textContent=message;
  out.append(node);
 };
 $('importConfirm').disabled=true;
 importPlan=null;
 if (sheet.headerIndex<0) {text('Bitte eine vorhandene Zeile mit Spaltenüberschriften angeben.');return}
 let exclusions;
 try {exclusions=importExcel?importExclusions($('importExcluded').value):[]}
 catch (error) {text(error.message);return}
 const map=Object.fromEntries(importFields.map(([key])=>[key,$('map_'+key).value]));
 const commonDesc=$('importDescription').value.trim();
 if (sheet.rows.length>sheet.headerIndex+1&&(map.date===''||map.amount===''||(map.desc===''&&!commonDesc))) {
  text('Bitte Datum und Betrag zuordnen und eine Bezeichnung zuordnen oder vorgeben.');return;
 }
 const next=structuredClone(s), added=[], errors=[], keys=new Set(s.entries.map(importKey));
 const get=(row,key)=>map[key]===''?'':String(row[Number(map[key])]??'').trim();
 const knownCategories=new Map(categoryList().map(item=>[catKey(item.name),item]));
 const commonProject=$('importProject').value, commonKind=$('importDefaultKind').value;
 const commonCategory=$('importCategory').value.trim(), commonCompany=$('importCompany').value.trim();
 let dupes=0, skipped=0;
 for (let i=sheet.headerIndex+1;i<sheet.rows.length;i++) {
  const row=sheet.rows[i], line=rowNumber(sheet,i);
  const dateValue=get(row,'date'), amountValue=get(row,'amount'), desc=get(row,'desc')||commonDesc;
  const rawLabels=[dateValue,get(row,'desc'),String(row.find(value=>String(value).trim())||'').trim()];
  const labels=rawLabels.map(importHeader);
  const section=labels.some(value=>/^(?:gesamt(?:summe|betrag)?|summe|insgesamt|total|subtotal|zwischensumme)(?: |$)/.test(value));
  const namedTotal=get(row,'desc').trim()&&/^(?:gesamtsumme|summe|insgesamt|total|subtotal|zwischensumme)$/.test(importHeader(get(row,'desc')));
  const note=labels.some(value=>/^(?:hinweis(?:e)?|anmerkung(?:en)?|stand|erstellt am)(?: |$)/.test(value));
  const markedNote=rawLabels.some(value=>/^(?:hinweise?|anmerkung(?:en)?|erstellt am)(?:\s*:|$)/i.test(value));
  const repeated=importExcel&&importHeader(dateValue)===importHeader(sheet.rows[sheet.headerIndex]?.[Number(map.date)])&&
   importHeader(amountValue)===importHeader(sheet.rows[sheet.headerIndex]?.[Number(map.amount)]);
  if (exclusions.some(([from,to])=>line>=from&&line<=to)||importExcel&&
      (repeated||namedTotal||section&&!/^\d/.test(dateValue)||markedNote||note&&!amountValue||!dateValue&&!amountValue)) {skipped++;continue}
  const before=next.projects.length;
  try {
   const date=importDate(dateValue,importExcel,sheet.date1904,sheet.numeric?.[i].has(Number(map.date)));
   const cents=importAmount(amountValue,sheet.numeric?.[i].has(Number(map.amount)));
   const rawKind=commonKind||get(row,'kind')||(cents<0?'Ausgabe':'Ertrag');
   const kind=['ausgabe','expense','soll'].includes(rawKind.toLowerCase())?'Ausgabe':
    ['ertrag','einnahme','income','haben'].includes(rawKind.toLowerCase())?'Ertrag':'';
   if (!kind) throw Error('Art unbekannt');
   if (!desc) throw Error('Bezeichnung fehlt');
   const cat=commonCategory||get(row,'cat'), known=knownCategories.get(catKey(cat));
   if (known?.archived) throw Error('Kategorie archiviert');
   const company=commonCompany||get(row,'company');
   const project=importProjectForRow(next.projects,get(row,'project'),commonProject);
   const item={id:uid(),date,cents:Math.abs(cents),kind,desc,cat:known?.name??cat,project,
    ...(company?{company:canonicalCompany(company)}:{}),importedAt:new Date().toISOString(),receipt:null};
   const key=importKey(item);
   if (keys.has(key)) {
    dupes++;
    if ($('importDuplicates').checked) {next.projects.length=before;continue}
   }
   keys.add(key);
   added.push(item);
  } catch (error) {next.projects.length=before;errors.push('Zeile '+line+': '+error.message)}
 }
 next.entries.push(...added);
 importPlan={next,added,errors,dupes,skipped};
 text(added.length+' importierbar · '+dupes+' mögliche Dubletten · '+errors.length+' Fehler · '+(next.projects.length-s.projects.length)+' neue Projekte');
 const [expenses,income]=totals(added);
 text('Ausgaben '+money(expenses)+' · Erträge '+money(income)+(skipped?' · '+skipped+' Zeilen ausgeschlossen':''));
 for (const message of [...errors.slice(0,20),...added.slice(0,20).map(item=>item.date+' · '+item.desc+' · '+item.kind+' '+money(item.cents))]) text(message,'div');
 $('importConfirm').disabled=importBusy||!added.length;
}
function importKey(x){return JSON.stringify([x.date,x.project,x.kind,x.cents,x.desc.trim().toLowerCase(),(x.cat||'').trim().toLowerCase(),catKey(x.company||'')])}
function updateImportSheet() {
 const sheet=currentSheet();
 const header=$('importHeaderRow');
 header.value=String(rowNumber(sheet,sheet.headerIndex));
 importMapping(true);
}

$('importcsv').onchange=async()=>{
 if (importBusy) return;
 const file=$('importcsv').files[0];
 if (!file||!s) return;
 const load=++importLoad;
 try {
  if (file.size>15000000) throw Error('Maximal 15 MB');
  const excel=/\.xlsx$/i.test(file.name);
  const sheets=excel?await readXlsx(await file.arrayBuffer()):[{name:'CSV',rows:readCSV(await file.text())}];
  if(load!==importLoad||importBusy||!s)return;
  if (!sheets.length) throw Error('Keine importierbaren Tabellenblätter');
  const demoMarked=sheets.some(sheet=>sheet.rows.some(row=>row[0]===demoTableMarker||row[0]?.startsWith(demoTableMarker+' · ')));
  assertDataContext(demoMarked);
  importExcel=excel;
  importSheets=sheets;
  for (const sheet of importSheets) {
   if (importExcel&&demoMarked) {
    const header=sheet.rows.find(row=>row[0]==='DEMO Datum');
    if (header) header.forEach((value,i)=>header[i]=value.replace(/^DEMO /,''));
   }
   sheet.headerIndex=importExcel?excelHeaderIndex(sheet.rows):demoMarked?1:0;
  }
  const select=document.createElement('select');
  select.id='importSheetSelect';
  importSheets.forEach((sheet,i)=>select.add(new Option(sheet.name,i)));
  select.onchange=updateImportSheet;
  $('importSheet').replaceChildren(select);
  $('importExcelRows').hidden=!importExcel;
  options($('importProject'),'Nicht zugeordnet');
  for (const option of [...$('importProject').options]) if (s.projects.find(project=>project.id===option.value)?.archived) option.remove();
  for (const id of ['importProject','importCategory','importCompany','importDescription','importExcluded']) $(id).value='';
  $('importCategories').replaceChildren(...categoryList().filter(item=>!item.archived).map(item=>new Option(item.name)));
  $('importCreate').checked=false;
  $('importAssignProject').checked=false;
  $('importDuplicates').checked=true;
  updateImportSheet();
  openDialog($('importDialog'));
 } catch (error) {if(load===importLoad)pfAlert('Import nicht möglich: '+error.message)}
 finally {if(load===importLoad)$('importcsv').value=''}
};

$('importHeaderRow').onchange=()=>{
 const sheet=currentSheet();
 if (!sheet) return;
 const number=Number($('importHeaderRow').value);
 sheet.headerIndex=sheet.rows.findIndex((_,index)=>rowNumber(sheet,index)===number);
 importMapping(true);
};
for (const id of ['importProject','importAssignProject','importCreate','importDuplicates','importDefaultKind','importExcluded']) $(id).onchange=previewImport;
for (const id of ['importCategory','importCompany','importDescription']) $(id).oninput=previewImport;
$('importCancel').onclick=()=>$('importDialog').close();
$('importConfirm').onclick=async()=>{
 if (importBusy||$('importConfirm').disabled) return;
 previewImport();
 if (!importPlan?.added.length) return;
 const plan=importPlan, old=structuredClone(s);
 importBusy=true;
 $('importConfirm').disabled=true;
 try {
  const covered=await backupCurrent();
  if (!await pfConfirm(pfCount(plan.added.length,'Buchung','Buchungen')+' übernehmen? '+pfCount(plan.errors.length,'fehlerhafte Zeile wird','fehlerhafte Zeilen werden')+' ausgelassen.'+(covered?' Die bestätigte externe Sicherung entspricht dem aktuellen Bestand; keine weitere Sicherheitskopie nötig.':''))) return;
  backupValidate(plan.next);
  if (!covered) {
   const safety=await backupPack(old);
   await backupRead(safety);
   await download(backupFilename('Vor-Tabellenimport'),safety,'application/json');
   if (!await pfConfirm('Sicherheitskopie in Dateien/iCloud speichern. Danach Import bestätigen.')) return;
  }
  if (JSON.stringify(s)!==JSON.stringify(old)) throw Error('Daten inzwischen geändert. Bitte Import erneut starten.');
  await replaceState(plan.next,old,'beforeTableImport');
  $('importDialog').close();
  render();
  backupStatus();
  pfAlert(pfCount(plan.added.length,'Buchung','Buchungen')+' importiert. '+plan.errors.length+' Fehler. '+plan.dupes+' mögliche Dubletten.');
 } catch (error) {pfAlert('Import fehlgeschlagen: '+error.message)}
 finally {
  importBusy=false;
  if ($('importDialog').open) previewImport();
 }
};
