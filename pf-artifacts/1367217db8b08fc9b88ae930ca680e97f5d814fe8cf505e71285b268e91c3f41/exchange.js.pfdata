'use strict';
const exNorm=x=>String(x??'').trim().toLowerCase().replace(/\s+/g,' ');
const exCopy=x=>JSON.parse(JSON.stringify(x));
function exFingerprint(x){return JSON.stringify([x.date,x.kind,x.cents,exNorm(x.desc)])}
function exComparable(x){return JSON.stringify([x.date,x.kind,x.cents,x.desc,x.cat,x.project||'',x.splitId||'',receiptsOf(x).map(r=>[r.name,r.data])])}
function exPlan(local,incoming){
 const next=exCopy(local), map=new Map(), conflicts=[], stats={added:0,identical:0,skipped:0};
 const source=new Map(incoming.projects.map(p=>[p.id,p]));
 function project(id){if(!id)return '';if(map.has(id))return map.get(id);const p=source.get(id),parent=project(p.parent);let q=next.projects.find(a=>a.id===id);if(q&&(q.name!==p.name||(q.parent||'')!==parent))q=null;if(!q)q=next.projects.find(a=>exNorm(a.name)===exNorm(p.name)&&(a.parent||'')===parent);if(!q){q={...p,id:next.projects.some(a=>a.id===id)?uid():id,parent:parent||null};delete q.budget;delete q.budgets;next.projects.push(q)}map.set(id,q.id);return q.id}
 for(const p of incoming.projects)project(p.id);
 const groups=new Map();for(const x of incoming.entries){const key=x.splitId?'s:'+x.splitId:'e:'+x.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(x)}
 for(const group of groups.values()){
  const rows=group.map(x=>{const y={...x,project:project(x.project)};delete y.recId;delete y.recOccurrence;return y});
  const matches=rows.map(x=>next.entries.find(y=>y.id===x.id));
  if(matches.every((y,i)=>y&&exComparable(y)===exComparable(rows[i]))){stats.identical+=rows.length;continue}
  const suspect=rows.some((x,i)=>matches[i]||next.entries.some(y=>exFingerprint(y)===exFingerprint(x)))||!!(rows[0].splitId&&next.entries.some(y=>y.splitId===rows[0].splitId));
  if(suspect){conflicts.push({rows,matches,suspect:true});continue}
  conflicts.push({rows,matches,suspect:false});
 }
 return {next,stats,conflicts};
}
let exBusy=false;
function exChecks(id,items){const el=$(id);const prior=new Map([...el.querySelectorAll('input')].map(x=>[x.value,x.checked]));el.replaceChildren();for(const [value,name] of items){const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=value;input.checked=prior.get(value)??false;label.append(input,document.createTextNode(' '+name));el.append(label)}}
function exSelected(id){return new Set([...$(id).querySelectorAll('input:checked')].map(x=>x.value))}
function exKey(x){return x.splitId?'s:'+x.splitId:'e:'+x.id}
function exFiltered(){const from=$('exchangeFrom').value,to=$('exchangeTo').value,ps=exSelected('exchangeProjects'),cs=exSelected('exchangeCats'),kind=$('exchangeKind').value,q=$('exchangeSearch').value.trim().replace(/\s+/g,' ').toLowerCase(),ro=$('exchangeReceiptOnly').checked;if(from&&to&&from>to)throw Error('Ungültiger Zeitraum');function projectOK(id){if(ps.has(id||''))return true;if(!$('exchangeChildren').checked)return false;const seen=new Set();while(id&&!seen.has(id)){seen.add(id);id=s.projects.find(p=>p.id===id)?.parent;if(id&&ps.has(id))return true}return false}return s.entries.filter(x=>(!from||x.date>=from)&&(!to||x.date<=to)&&(!kind||x.kind===kind)&&(!ps.size||projectOK(x.project))&&(!cs.size||cs.has(x.cat||''))&&(!ro||bookingReceipts(x).length)&&(!q||[x.desc,x.cat,x.company,path(x.project)].join(' ').toLowerCase().includes(q)))}
function exRefresh(){if(!s)return;try{const filtered=exFiltered(),manual=$('exchangeManual').checked,keys=new Set(filtered.map(exKey));$('exchangeRows').hidden=!manual;exChecks('exchangeRows',[...keys].map(k=>{const x=filtered.find(y=>exKey(y)===k);return [k,x.date.split('-').reverse().join('.')+' · '+x.desc+' · '+money(x.cents)]}));const chosen=exSelected('exchangeRows');const p=exSelected('exchangeProjects').size,c=exSelected('exchangeCats').size,from=$('exchangeFrom').value,to=$('exchangeTo').value;const short=d=>d?d.slice(8,10)+'.'+d.slice(5,7)+'.'+d.slice(2,4):'…';$('exProjectStatus').textContent=p?p+' ausgewählt':'Alle';$('exCatStatus').textContent=c?c+' ausgewählt':'Alle';$('exBookingStatus').textContent=manual?chosen.size+' ausgewählt':($('exchangeKind').value||'Alle');{const q=$('exchangeSearch').value.trim(),ro=$('exchangeReceiptOnly').checked;$('exSearchStatus').textContent=q||ro?[q?'„'+q+'“':'',ro?'mit Beleg':''].filter(Boolean).join(' · '):'Alle'}$('exDateStatus').textContent=from||to?short(from)+' – '+short(to):'Gesamt';const rows=s.entries.filter(x=>keys.has(exKey(x))&&(!manual||chosen.has(exKey(x))));$('exchangePreview').textContent=manual&&!rows.length?'Keine Buchungen ausgewählt. Markiere die Buchungen, die du teilen oder speichern möchtest.':($('exchangeSearch').value.trim()?'Suche „'+$('exchangeSearch').value.trim()+'“ · ':'')+($('exchangeReceiptOnly').checked?'Nur mit Beleg · ':'')+(exSelected('exchangeProjects').size?'Projektfilter: '+exSelected('exchangeProjects').size+' · ':'')+(exSelected('exchangeCats').size?'Kategoriefilter: '+exSelected('exchangeCats').size+' · ':'')+pfCount(rows.length,'Buchung','Buchungen')+' · Einnahmen '+money(rows.filter(x=>x.kind==='Ertrag').reduce((n,x)=>n+x.cents,0))+' · Ausgaben '+money(rows.filter(x=>x.kind==='Ausgabe').reduce((n,x)=>n+x.cents,0))+(rows.some(x=>!filtered.includes(x))?' · Splittbuchungen vollständig enthalten':'');return rows}catch(e){$('exchangePreview').textContent=e.message;return null}}
$('exchangeOpen').ontoggle=()=>{if(!s)return;if($('exchangeOpen').open){exChecks('exchangeProjects',[['','Nicht zugeordnet'],...s.projects.map(p=>[p.id,path(p.id)]).sort((a,b)=>a[1].localeCompare(b[1],'de'))]);exChecks('exchangeCats',[...new Set(s.entries.map(x=>x.cat||''))].sort().map(c=>[c,c||'Nicht zugeordnet']));exRefresh()}};
$('exchangeFilters').addEventListener('change',exRefresh);$('exchangeSearch').oninput=exRefresh;$('exchangeFrom').onchange=exRefresh;$('exchangeTo').onchange=exRefresh;
async function exShare(name,text){const file=new File([text],name,{type:'application/json'});const result=await pfShareFile(file,{title:"ProjektFinanzen – Datenaustausch"});if(result==='shared'||result==='abort')return;pfSaveAnchor(demoExportName(name),text,'application/json')}
$('exchangeExport').onclick=async()=>{try{if(!s)return;const rows=exRefresh();if(!rows)throw Error('Ungültige Filter');const entries=exCopy(rows),needed=new Set();for(const x of entries){if(!$('exchangeReceipts').checked){delete x.receipts;delete x.receipt}let id=x.project;while(id&&!needed.has(id)){needed.add(id);id=s.projects.find(p=>p.id===id)?.parent}}if(exSelected('exchangeProjects').size){const chosen=exSelected('exchangeProjects');for(const p of s.projects){let id=p.id,include=chosen.has(id);while(!include&&id&&$('exchangeChildren').checked){id=s.projects.find(q=>q.id===id)?.parent;include=!!id&&chosen.has(id)}if(include){id=p.id;while(id&&!needed.has(id)){needed.add(id);id=s.projects.find(q=>q.id===id)?.parent}}}}const projects=exCopy(s.projects.filter(p=>needed.has(p.id)));for(const p of projects){delete p.budget;delete p.budgets}if(!entries.length&&!projects.length)throw Error('Keine Daten ausgewählt');const data={version:1,...dataContextFields(),projects,entries};backupValidate(data);const payload=JSON.stringify(data);if(!await pfConfirm(pfCount(projects.length,'Projekt','Projekte')+' und '+pfCount(rows.length,'Buchung','Buchungen')+' teilen? Splittbuchungen werden vollständig exportiert.'))return;await exShare(backupFilename('Austausch'),JSON.stringify({format:exportFormat('ProjektFinanzen-exchange'),formatVersion:2,minAppVersion:'0.6.38',appVersion:pfDataAppVersion,createdAt:new Date().toISOString(),sha256:await backupHash(payload),payload}))}catch(e){pfAlert(e.message)}};
$('exchangeImport').onchange=async()=>{if(exBusy)return;exBusy=true;try{const f=$('exchangeImport').files[0];if(!f||!s)return;const envelope=JSON.parse(await f.text());const {v:incoming,info}=await pfReadEnvelope(envelope,'ProjektFinanzen-exchange');const old=exCopy(s), plan=exPlan(old,incoming);if(!await exChoose(plan))return;
 const st=plan.stats,newProjects=plan.next.projects.length-old.projects.length;if(!await pfConfirm(`${info}\n${pfCount(newProjects,'neues Projekt','neue Projekte')}, ${pfCount(st.added,'neue Buchung','neue Buchungen')}, ${st.identical} identisch, ${st.skipped} übersprungen, ${st.replaced||0} ersetzt. Import durchführen?`))return;if(!st.added&&!newProjects&&!st.replaced)return;backupValidate(plan.next);if(backupHasData()){const safety=await backupPack(old);await download(backupFilename('Vor-Import'),safety,'application/json');if(!await pfConfirm('Sicherheitskopie in Dateien/iCloud speichern. Danach Import bestätigen.'))return}if(JSON.stringify(s)!==JSON.stringify(old))throw Error('Daten inzwischen geändert');await replaceState(plan.next,old,'beforeExchange');pfAlert('Import abgeschlossen: '+newProjects+' neue Projekte, '+st.added+' neue Buchungen.');}catch(e){await pfImportError(e,'Import fehlgeschlagen: ')}finally{exBusy=false;$('exchangeImport').value=''}};

$('exchangeReset').onclick=()=>{for(const id of ['exchangeProjects','exchangeCats','exchangeRows'])for(const x of $(id).querySelectorAll('input'))x.checked=false;for(const id of ['exchangeFrom','exchangeTo','exchangeKind','exchangeSearch'])$(id).value='';$('exchangeReceiptOnly').checked=false;$('exchangeManual').checked=false;$('exchangeChildren').checked=true;exRefresh()};

async function exChoose(plan){if(!plan.conflicts.length)return true;return new Promise(resolve=>{const d=el('dialog');d.style.cssText='width:min(90vw,600px);max-height:80dvh;overflow:auto';d.append(el('h2','Buchungen zum Import auswählen'));const choices=[];for(const c of plan.conflicts){const box=el('div');box.style.cssText='border-bottom:1px solid var(--line);padding:12px 0';const describe=x=>x.date.split('-').reverse().join('.')+' · '+x.desc+' · '+money(x.cents)+' · '+x.kind;box.append(el('b',c.suspect?'Möglicher Konflikt':'Neue Buchung'));for(const x of c.rows)box.append(el('p',describe(x)),el('small',pfMeta(x)));const existing=plan.next.entries.filter(y=>c.rows.some(x=>x.id===y.id||(x.splitId&&x.splitId===y.splitId)||exFingerprint(x)===exFingerprint(y)));if(existing.length){box.append(el('b','Vorhanden:'));for(const x of existing)box.append(el('p',describe(x)),el('small',pfMeta(x)))}const select=el('select');select.add(new Option('Überspringen','skip'));select.add(new Option('Als zusätzliche Buchung übernehmen','add'));const exact=existing.filter(y=>c.rows.some(x=>x.id===y.id||(x.splitId&&x.splitId===y.splitId)));if(exact.length)select.add(new Option('Vorhandene Buchungsgruppe ersetzen','replace'));select.value=c.suspect?'skip':'add';choices.push({c,select,exact});box.append(select);d.append(box)}let accepted=false;const actions=el('div',undefined,'pf-dialog-actions');actions.append(action('Abbrechen',()=>d.close()),action('Auswahl übernehmen',()=>{for(const {c,select,exact} of choices){if(select.value==='skip'){plan.stats.skipped+=c.rows.length;continue}let rows=c.rows.map(x=>({...x,importedAt:new Date().toISOString()}));if(select.value==='replace'){const ids=new Set(exact.map(x=>x.id));plan.next.entries=plan.next.entries.filter(x=>!ids.has(x.id));plan.stats.replaced=(plan.stats.replaced||0)+exact.length}else if(rows.some(x=>plan.next.entries.some(y=>y.id===x.id||(x.splitId&&x.splitId===y.splitId)))){const group=rows[0].splitId?uid():null;rows=rows.map(x=>({...x,sourceEntryId:x.id,id:uid(),...(group?{splitId:group}:{})}))}plan.next.entries.push(...rows);plan.stats.added+=rows.length}accepted=true;d.close()}));d.append(actions);d.addEventListener('close',()=>{d.remove();resolve(accepted)},{once:true});document.body.append(d);openDialog(d)})}

/* Offline OOXML export: uncompressed ZIP, UTF-8 XML, numeric amounts. */
function pfExcelZip(parts){
 const enc=new TextEncoder(), chunks=[], central=[];let offset=0;
 const crc=bytes=>{let c=-1;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^-1)>>>0};
 for(const [name,value] of Object.entries(parts)){const n=enc.encode(name),v=value instanceof Uint8Array?value:enc.encode(value),c=crc(v),l=new Uint8Array(30+n.length),d=new DataView(l.buffer);d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint16(6,0x800,true);d.setUint32(14,c,true);d.setUint32(18,v.length,true);d.setUint32(22,v.length,true);d.setUint16(26,n.length,true);l.set(n,30);chunks.push(l,v);const z=new Uint8Array(46+n.length),q=new DataView(z.buffer);q.setUint32(0,0x02014b50,true);q.setUint16(4,20,true);q.setUint16(6,20,true);q.setUint16(8,0x800,true);q.setUint32(16,c,true);q.setUint32(20,v.length,true);q.setUint32(24,v.length,true);q.setUint16(28,n.length,true);q.setUint32(42,offset,true);z.set(n,46);central.push(z);offset+=l.length+v.length}
 const end=new Uint8Array(22),d=new DataView(end.buffer);d.setUint32(0,0x06054b50,true);d.setUint16(8,central.length,true);d.setUint16(10,central.length,true);d.setUint32(12,central.reduce((a,x)=>a+x.length,0),true);d.setUint32(16,offset,true);return new Blob([...chunks,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function pfExcelBuild(entries,meta){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const esc=v=>String(v??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 // Excel preserves at most 15 significant decimal digits. Keep larger amounts as exact text.
 const amountCell=cents=>absCents(BigInt(cents))<10n**15n?Number(cents)/100:decimalMoney(cents);
 const head=['Datum','Projekt','Kategorie','Bezeichnung','Art','Betrag','Geschäft / Firma',...(meta?['Ersteller','Erstellt am','Uhrzeit']:[])];
 const rows=[demoMode?head.map(label=>'DEMO '+label):head,...sortEntries(entries,true).map(x=>[x.date,path(x.project),x.cat,x.desc,x.kind,amountCell(x.cents),x.company||'',...(meta?[x.creator?.name||'',x.createdAt?new Date(x.createdAt).toLocaleDateString('de-AT'):'',x.createdAt?new Date(x.createdAt).toLocaleTimeString('de-AT'):'']:[])])];
 const [a,i]=totals(entries),summary=[['Kennzahl','Betrag'],['Ausgaben',amountCell(a)],['Erträge',amountCell(i)],['Netto',amountCell(i-a)]];
 const canvas=document.createElement('canvas');canvas.width=600;canvas.height=100;const ctx=canvas.getContext('2d');ctx.strokeStyle='#202039';ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(5,5,85,85,18);ctx.stroke();ctx.strokeStyle='#92f51a';for(const [x,y,h] of [[20,55,23],[42,37,41],[64,19,59]]){ctx.beginPath();ctx.roundRect(x,y,13,h,3);ctx.stroke()}ctx.fillStyle='#202039';ctx.font='42px Arial';ctx.fillText('Projekt',105,62);const start=105+ctx.measureText('Projekt').width;ctx.font='bold 42px Arial';ctx.fillText('Finanzen',start,62);ctx.fillStyle='#92f51a';ctx.fillRect(start,66,ctx.measureText('Finanzen').width,1.5);const logo=Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]),c=>c.charCodeAt(0));
 const drawing='<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="'+rel+'"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="2857500" cy="476250"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="1" name="ProjektFinanzen"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="2857500" cy="476250"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>';
 const stamp=new Date().toLocaleString('de-AT');
 const sheet=(rs,main)=>'<worksheet xmlns="'+ns+'" xmlns:r="'+rel+'"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+rs[0].map((_,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+Math.min(65,Math.max(14,...rs.map(r=>String(r[j]??'').length+3)))+'" customWidth="1"/>').join('')+'</cols><sheetData><row r="1" ht="42" customHeight="1"/><row r="2"><c r="A2" t="inlineStr"><is><t>'+esc((demoMode?demoTableMarker+" · ":"")+"Export: "+stamp)+'</t></is></c></row><row r="3"/>'+rs.map((r,k)=>'<row r="'+(k+4)+'">'+r.map((v,j)=>{const ref=String.fromCharCode(65+j)+(k+4),style=k===0?(v==='Betrag'?6:1):typeof v==='number'?(main?(r[4]==='Ertrag'?3:2):(k===2?3:k===3?5:2)):0;return typeof v==='number'?'<c r="'+ref+'" s="'+style+'"><v>'+v+'</v></c>':'<c r="'+ref+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+esc(v)+'</t></is></c>'}).join('')+'</row>').join('')+'</sheetData>'+(main?'<autoFilter ref="A4:'+String.fromCharCode(64+rs[0].length)+(rs.length+3)+'"/>':'')+'<printOptions gridLines="0"/><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="'+(main?'landscape':'portrait')+'" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;LProjektFinanzen · Buchungsexport&amp;RSeite &amp;P von &amp;N</oddFooter></headerFooter><drawing r:id="rId1"/></worksheet>';
 const styles='<styleSheet xmlns="'+ns+'"><fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FF26243B"/><sz val="11"/><name val="Calibri"/></font><font><color rgb="FFC00000"/><sz val="11"/><name val="Calibri"/></font><font><color rgb="FF008000"/><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FF000000"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDEDEE1"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F3"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="medium"><color rgb="FF92F51A"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyBorder="1" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="4" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="4" fontId="3" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="4" fontId="4" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 return pfExcelZip({'[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/><Override PartName="/xl/drawings/drawing2.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+[1,2].map(n=>'<Override PartName="/xl/worksheets/sheet'+n+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>','_rels/.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>','xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Buchungen" sheetId="1" r:id="rId1"/><sheet name="Zusammenfassung" sheetId="2" r:id="rId2"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">Buchungen!$1:$4</definedName><definedName name="_xlnm.Print_Titles" localSheetId="1">Zusammenfassung!$1:$4</definedName></definedNames></workbook>','xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>','xl/styles.xml':styles,'xl/media/logo.png':logo,...Object.fromEntries([1,2].flatMap(n=>[['xl/drawings/drawing'+n+'.xml',drawing],['xl/drawings/_rels/drawing'+n+'.xml.rels','<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/image" Target="../media/logo.png"/></Relationships>'],['xl/worksheets/_rels/sheet'+n+'.xml.rels','<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/drawing" Target="../drawings/drawing'+n+'.xml"/></Relationships>']])),'xl/worksheets/sheet1.xml':sheet(rows,true),'xl/worksheets/sheet2.xml':sheet(summary,false)});
}
async function exportBookingsExcel(rows,filename,withMeta=false){
 try{
  if(!rows)throw Error('Ungültige Filter');
  const blob=pfExcelBuild(rows,withMeta);
  const name=demoExportName(filename);
  const subject='ProjektFinanzen – Excel-Export';
  const result=await pfShareFile(new File([blob],name,{type:blob.type}),{text:subject},()=>{try{navigator.clipboard?.writeText(subject).catch(()=>{})}catch{}});
  if(result==='shared'||result==='abort')return;
  pfSaveAnchor(name,blob,blob.type);
 }catch(error){pfAlert('Excel-Export fehlgeschlagen: '+error.message)}
}
/* 0.8.35 Gemeinsamer Export-Dialog */
const reportCsvRun=$('reportExport').onclick;
function openExportDialog(pre={}){
 if(!s)return;
 const picked=typeof multiMode!=='undefined'&&multiMode?selectedBookings():[];
 const dialog=el('dialog');dialog.className='pf-form-dialog';dialog.id='exportDialog';
 const form=el('form');
 const group=(title,name,items)=>{
  const set=el('fieldset');set.append(el('legend',title));
  for(const [value,label] of items){
   const row=el('label',undefined,'pf-radio-row');
   const input=el('input');input.type='radio';input.name=name;input.value=value;input.id='ex-'+name+'-'+value;
   row.append(input,document.createTextNode(' '+label));set.append(row);
  }
  return set;
 };
 const what=group('Was','exWhat',[['buchungen','Buchungen'],['auswertung','Auswertung (aktuell angezeigte Zahlen)']]);
 const format=group('Format','exFormat',[['xlsx','Excel (.xlsx)'],['csv','CSV (.csv)'],['austausch','Austauschdatei (.json)']]);
 const scope=group('Welche Buchungen','exScope',[['alle','Alle Buchungen'],['filter','Mit den aktuellen Filtern'],['auswahl','Nur die Auswahl ('+picked.length+')']]);
 const metaLabel=el('label',undefined,'pf-radio-row');
 const meta=el('input');meta.type='checkbox';meta.id='excelMeta';
 metaLabel.append(meta,document.createTextNode(' Erstellungsdetails exportieren'));
 const hint=el('p',undefined,'pf-suggest-note');hint.id='exportHint';hint.setAttribute('role','status');
 const cancel=el('button','Abbrechen');cancel.type='button';cancel.onclick=()=>dialog.close();
 const go=el('button','Exportieren','pf-primary');go.type='submit';go.id='exportGo';
 const actions=el('div',undefined,'pf-dialog-actions');actions.append(cancel,go);
 form.append(el('h2','Exportieren'),what,format,scope,metaLabel,hint,actions);
 dialog.append(form);document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 const radio=(n,v)=>form.querySelector('#ex-'+n+'-'+v);
 const val=n=>form.querySelector('input[name='+n+']:checked')?.value;
 radio('exScope','auswahl').disabled=!picked.length;
 radio('exWhat',pre.what||'buchungen').checked=true;
 radio('exFormat',pre.format||'xlsx').checked=true;
 radio('exScope',pre.scope&&(pre.scope!=='auswahl'||picked.length)?pre.scope:(picked.length&&pre.scope==='auswahl'?'auswahl':'alle')).checked=true;
 const refresh=()=>{
  const rep=val('exWhat')==='auswertung',ex=!rep&&val('exFormat')==='austausch';
  for(const r of form.querySelectorAll('input[name=exFormat]'))r.disabled=rep&&r.value!=='csv';
  if(rep)radio('exFormat','csv').checked=true;
  radio('exScope','alle').disabled=ex;
  radio('exScope','auswahl').disabled=ex||!picked.length;
  if(ex)radio('exScope','filter').checked=true;
  radio('exScope','filter').parentNode.lastChild.textContent=' '+(ex?'Mit den Filtern aus „Datenaustausch“':'Mit den aktuellen Filtern');
  scope.hidden=rep;meta.disabled=rep||val('exFormat')!=='xlsx';metaLabel.hidden=rep||val('exFormat')!=='xlsx';
  hint.textContent=rep?(reportSelectionIds?'Exportiert die Buchungen der Auswahl aus der Auswertung als CSV.':'Exportiert die aktuell angezeigte Auswertung als CSV.')
   :ex?'Die Austauschdatei verwendet die Filter und Belegoptionen im Bereich Datenaustausch.'
   :val('exScope')==='filter'?(()=>{const n=window.pfCurrentFilter?.parts()||[];return (n.length?'Es gelten: '+n.join(' · ')+'.':'Es sind keine Filter gesetzt, es werden alle Buchungen exportiert.')+' ('+(window.pfCurrentFilter?.rows().length??0)+' Buchungen)'})():picked.length?'':'Für „Nur die Auswahl“ zuerst unter Buchungen „Auswählen“ benutzen.';
 };
 form.addEventListener('change',refresh);refresh();
 form.onsubmit=async event=>{
  event.preventDefault();
  const w=val('exWhat'),f=val('exFormat'),sc=val('exScope'),withMeta=meta.checked&&!meta.disabled;
  dialog.close();
  if(w==='auswertung')return reportCsvRun();
  if(f==='austausch')return $('exchangeExport').click();
  const rows=sc==='filter'?window.pfCurrentFilter.rows():sc==='auswahl'?selectedBookings():s.entries;
  const name=sc==='auswahl'?'Buchungsauswahl':'Buchungen';
  if(!rows)return pfAlert('Ungültige Filter');
  if(!rows.length)return pfAlert('Keine Buchungen zum Exportieren.');
  if(f==='xlsx')return exportBookingsExcel(rows,name+'.xlsx',withMeta);
  return exportBookingsCsv(rows,name+'.csv');
 };
 dialog.showModal();
}
$('exportOpen').onclick=()=>openExportDialog();
$('multiExport').onclick=()=>openExportDialog({scope:'auswahl'});
$('reportExport').onclick=()=>openExportDialog({what:'auswertung'});
