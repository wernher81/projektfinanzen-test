'use strict';
const backupKey=demoMode?(RELEASE_PROFILE.settingsPrefix+'demo-backup-settings'):(RELEASE_PROFILE.settingsPrefix+'backup-settings');
function backupSettings(){try{return JSON.parse(localStorage.getItem(backupKey))||{days:7}}catch{return {days:7}}}
function backupSet(v){localStorage.setItem(backupKey,JSON.stringify(v))}
async function backupHash(text){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('')}
function backupValidate(v){
 const fail=()=>{throw Error('Ungültige Datenstruktur')};
 assertStateContext(v);
 if(!v||v.version!==1||!Array.isArray(v.projects)||!Array.isArray(v.entries))fail();
 const ids=new Set(v.projects.map(p=>p?.id));
 if(ids.size!==v.projects.length||v.projects.some(p=>!p||typeof p.id!=='string'||!p.id||typeof p.name!=='string'||(p.parent&&!ids.has(p.parent))))fail();
 const map=new Map(v.projects.map(p=>[p.id,p]));
 for(let p of v.projects){const seen=new Set();while(p){if(seen.has(p.id))fail();seen.add(p.id);p=map.get(p.parent)}}
 const part=x=>x&&(!x.project||ids.has(x.project))&&Number.isSafeInteger(x.cents)&&x.cents>0&&['Ausgabe','Ertrag'].includes(x.kind)&&['desc','cat'].every(k=>typeof x[k]==='string');
 const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
 const receipt=r=>r&&typeof r.name==='string'&&typeof r.data==='string'&&/^data:[^,]*;base64,[A-Za-z0-9+/]*={0,2}$/.test(r.data);
 if(new Set(v.entries.map(x=>x?.id)).size!==v.entries.length||v.entries.some(x=>!part(x)||typeof x.id!=='string'||!x.id||!date(x.date)||(x.receipts!=null&&(!Array.isArray(x.receipts)||!x.receipts.every(receipt)))||(x.receipt&&!receipt(x.receipt))))fail();
 if(v.categories!=null&&(!Array.isArray(v.categories)||v.categories.some(c=>!c||typeof c.name!=='string')))fail();
 if(v.series!=null&&(!Array.isArray(v.series)||new Set(v.series.map(r=>r?.id)).size!==v.series.length||v.series.some(r=>!r||typeof r.id!=='string'||!date(r.anchor)||(r.end&&!date(r.end))||!['7d','1','2','3','6','12'].includes(r.interval)||!['active','paused','ended'].includes(r.status)||!['auto','manual'].includes(r.mode)||!Number.isSafeInteger(r.cursor)||r.cursor<0||!Array.isArray(r.parts)||!r.parts.length||!r.parts.every(part))))fail();
 const names=x=>typeof x==='string'&&x.length<=160;
 if(v.companies!=null&&(!Array.isArray(v.companies)||!v.companies.every(names)))fail();
 if([...v.entries,...(v.series||[]).flatMap(series=>series.parts)].some(x=>x.company!=null&&!names(x.company)))fail();
 const unique=(items)=>Array.isArray(items)&&items.every(item=>item&&typeof item.id==='string'&&item.id)&&new Set(items.map(item=>item.id)).size===items.length;
 const positive=x=>Number.isSafeInteger(x)&&x>0;
 if(v.documents!=null&&(!unique(v.documents)||v.documents.some(doc=>
  !['title','company','project','category','bookingId','type','status'].every(key=>typeof doc[key]==='string')||!doc.title||!names(doc.company)
  ||!['Rechnung','Kassenbon','Vertrag','Sonstiges'].includes(doc.type)||!['Offen','Erledigt'].includes(doc.status)
  ||!Array.isArray(doc.receipts)||!doc.receipts.every(receipt)||!unique(doc.rules)||doc.rules.some(rule=>{
   const deposit=['deposit','bond'].includes(rule.kind);
   if(!deposit&&!['warranty','legal'].includes(rule.kind))return true;
   if(![rule.start,rule.end].every(value=>value===''||date(value))||typeof rule.done!=='boolean'||!Number.isInteger(rule.reminder)||rule.reminder<0||rule.reminder>3650)return true;
   if(rule.notes!=null&&(typeof rule.notes!=='string'||rule.notes.length>2000))return true;
   if(!deposit)return Object.hasOwn(rule,'amount');
   return !positive(rule.amount)||!unique(rule.refunds)||rule.refunds.some(refund=>!positive(refund.amount)||!date(refund.date)||typeof refund.bookingId!=='string')||
    rule.refunds.reduce((sum,refund)=>sum+BigInt(refund.amount),0n)>BigInt(rule.amount);
  }))))fail();
 const groups=new Map();for(const x of v.entries){if(x.splitId!=null&&x.splitId!==''&&typeof x.splitId!=='string')fail();if(x.splitId){const a=groups.get(x.splitId)||[];a.push(x);groups.set(x.splitId,a)}}
 for(const a of groups.values()){if(a.some(x=>x.date!==a[0].date||x.kind!==a[0].kind))throw Error('Inkonsistente Splittbuchung');}
 return v;
}
async function backupPack(v,preferences){const payload=JSON.stringify(preferences?{data:v,preferences}:v);return JSON.stringify({format:exportFormat('ProjektFinanzen-backup'),formatVersion:preferences?2:1,appVersion:APP_RELEASE.version,createdAt:new Date().toISOString(),sha256:await backupHash(payload),payload})}
const pfDataAppVersion=APP_RELEASE.version;
function pfVersionError(e){return Object.assign(Error('Aktualisierung erforderlich'),{code:'PF_VERSION',required:typeof e.minAppVersion==='string'?e.minAppVersion:'unbekannt'})}
async function pfImportError(e,prefix){
 if(e.code==='PF_VERSION'){
  if(await pfConfirm('Aktualisierung erforderlich\nInstallierte Version: '+pfDataAppVersion+'\nErforderliche Version: '+e.required+'\nDie Datei benötigt ein neueres Datenformat oder eine neuere App. Vorhandene Daten wurden nicht verändert. Zur Aktualisierung wechseln?')){
   window.pfOpenUpdate();
   $('checkStatus').textContent='Bitte nach Updates suchen. Falls keine kompatible Version verfügbar ist, warte auf eine Aktualisierung.';
   sessionStorage.setItem(RELEASE_PROFILE.importRetry,pfDataAppVersion);$('checkUpdate').click();
  }
 }else if(e instanceof SyntaxError||e.code==='PF_DAMAGE')pfAlert('Datei beschädigt oder nicht lesbar. Bitte erneut zusenden lassen oder neu exportieren. Keine Daten übernommen.');
 else pfAlert(prefix+e.message);
}
function pfCompatibility(e,expected){
 if(e?.format===expected||e?.format===expected+'-demo')assertDataContext(e.format.endsWith('-demo'));
 if(!e||e.format!==exportFormat(expected))throw Error('Falscher Dateityp. Bitte passende Backup- oder Austauschdatei auswählen.');
 if(e.formatVersion!==1&&!(e.formatVersion===2&&(expected==='ProjektFinanzen-exchange'||expected==='ProjektFinanzen-backup'))){if(Number.isInteger(e.formatVersion)&&e.formatVersion> (expected==='ProjektFinanzen-exchange'?2:1))throw pfVersionError(e);throw Error('Nicht unterstütztes Datenformat. Bitte passende Datei verwenden.')};
 if(e.appVersion!=null&&(typeof e.appVersion!=='string'||!/^\d+\.\d+\.\d+$/.test(e.appVersion)))throw Error('Ungültige Absenderversion.');
 if((e.formatVersion===2&&expected==='ProjektFinanzen-exchange')||e.minAppVersion!=null){if(typeof e.minAppVersion!=='string'||!/^\d+\.\d+\.\d+$/.test(e.minAppVersion))throw Error('Ungültige Mindestversion');const a=pfDataAppVersion.split('.').map(Number),m=e.minAppVersion.split('.').map(Number);const i=a.findIndex((x,k)=>x!==m[k]);if(i>=0&&a[i]<m[i])throw pfVersionError(e);}
 return 'Absenderversion: '+(e.appVersion||'unbekannt (ältere Datei)')+'\nEigene Version: '+pfDataAppVersion+'\nDatenformat: '+e.formatVersion+' · kompatibel'+(e.minAppVersion?' · Mindestversion '+e.minAppVersion:'');
}
async function pfReadEnvelope(e,expected){
 const info=pfCompatibility(e,expected);
 if(typeof e.payload!=='string'||await backupHash(e.payload)!==e.sha256)throw Object.assign(Error('Prüfsumme falsch'),{code:'PF_DAMAGE'});
 const parsed=JSON.parse(e.payload);
 if(expected==='ProjektFinanzen-backup'&&e.formatVersion===2){
  if(!parsed.preferences||typeof parsed.preferences!=='object'||Array.isArray(parsed.preferences)||
    Object.values(parsed.preferences).some(value=>typeof value!=='string'))throw Error('Ungültige Einstellungen in der Sicherung.');
  return {v:backupValidate(parsed.data),preferences:parsed.preferences,verified:true,info};
 }
 return {v:backupValidate(parsed),verified:true,info};
}
async function backupRead(text){const e=JSON.parse(text);if(e&&e.format!==undefined)return pfReadEnvelope(e,'ProjektFinanzen-backup');return {v:backupValidate(e),verified:false,info:'Absenderversion: unbekannt\nEigene Version: '+pfDataAppVersion+'\nÄlteres Rohformat 1 · Struktur kompatibel, keine Prüfsumme'};}
function backupSummary(v){return `${v.projects.length} Projekte, ${v.entries.length} Buchungen, ${[...v.entries,...(v.documents||[])].reduce((n,x)=>n+receiptsOf(x).length,0)} Belege, ${(v.series||[]).length} Buchungsserien`}
let backupPending=null;
function backupStatus(){if(!s)return;const b=backupSettings(),days=b.days??7;const overdue=days>0&&(!b.confirmed||Date.now()-Date.parse(b.confirmed)>=days*86400000);$('backupStatus').textContent=(b.confirmed?'Letzte bestätigte Sicherung: '+new Date(b.confirmed).toLocaleString('de-AT'):'Noch keine bestätigte Sicherung')+(overdue?' · Backup empfohlen':'')+(b.exported?' · Letzter Export: '+new Date(b.exported).toLocaleString('de-AT'):'');$('backupDays').value=String(days);$('backupConfirm').hidden=!backupPending;}
$('backupDays').onchange=()=>{backupSet({...backupSettings(),days:Number($('backupDays').value)});backupStatus()};
function backupFilename(prefix='Backup'){return demoExportName(`ProjektFinanzen-${prefix}-${new Date().toISOString().replace(/[:.]/g,'-')}-v${APP_RELEASE.version}.json`)}
$('backup').onclick=async()=>{try{if(!s)return;const snapshot=JSON.parse(JSON.stringify(s));backupValidate(snapshot);const text=await backupPack(snapshot,snapshotPreferences());await backupRead(text);const name=backupFilename();const file=new File([text],name,{type:'application/json'});if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:"ProjektFinanzen – Datensicherung"})}catch(e){if(e.name==='AbortError')return;download(name,text,'application/json')}}else download(name,text,'application/json');backupSet({...backupSettings(),exported:new Date().toISOString()});backupPending={date:new Date().toISOString(),hash:await backupHash(JSON.stringify(snapshot))};backupStatus();if(await pfConfirm('Wurde die Backup-Datei erfolgreich in Dateien / iCloud oder an einem anderen sicheren Ort gespeichert?'))$('backupConfirm').click()}catch(e){pfAlert('Backup fehlgeschlagen: '+e.message)}};
$('backupConfirm').onclick=()=>{if(!backupPending)return;backupSet({...backupSettings(),confirmed:backupPending.date,hash:backupPending.hash,remindAfter:0});backupPending=null;backupStatus()};
$('backupVerify').onchange=async()=>{try{const f=$('backupVerify').files[0];if(!f)return;const {v,verified,info}=await backupRead(await f.text());pfAlert(info+'\n'+backupSummary(v)+'\n'+(verified?'Prüfsumme korrekt.':'Älteres Backup ohne Prüfsumme; Struktur geprüft.'))}catch(e){await pfImportError(e,'Backup nicht gültig: ')}finally{$('backupVerify').value=''}};
$('restore').onchange=async()=>{try{const f=$('restore').files[0];if(!f||!s)return;const {v,verified,info,preferences}=await backupRead(await f.text()),old=structuredClone(s);if(!await pfConfirm(info+'\nWiederherstellung: '+backupSummary(v)+'\n'+(verified?'Prüfsumme korrekt.':'Älteres Backup ohne Prüfsumme.')+'\nAlle aktuellen Daten werden ersetzt. Fortfahren?'))return;const safety=await backupPack(old);await backupRead(safety);download(backupFilename('Vor-Wiederherstellung'),safety,'application/json');if(!await pfConfirm('Sicherheitskopie wurde zum Download angeboten. Erst nach Speicherung in Dateien/iCloud bestätigen. Aktuelle Daten jetzt ersetzen?'))return;if(JSON.stringify(s)!==JSON.stringify(old))throw Error('Daten wurden inzwischen geändert. Bitte erneut beginnen.');await replaceState(v,old,'beforeRestore',preferences);await finishRestoredPreferences();backupPending=null;backupSet({...backupSettings(),confirmed:null,hash:null,remindAfter:0});render();backupStatus();pfAlert('Backup wiederhergestellt.');}catch(e){await pfImportError(e,'Wiederherstellung fehlgeschlagen: ')}finally{$('restore').value=''}};

$('integrityCheck').onclick=()=>{try{backupValidate(s);const groups=new Map();for(const x of s.entries)if(x.splitId)groups.set(x.splitId,(groups.get(x.splitId)||0)+1);const singles=[...groups.values()].filter(n=>n===1).length;$('integrityResult').textContent=backupSummary(s)+' · Struktur gültig.'+(singles?' Hinweis: '+singles+' einzelne Split-Teilbuchungen.':'');}catch(e){$('integrityResult').textContent='Prüfung fehlgeschlagen: '+e.message+' — keine Daten geändert.'}};

function backupHasData(){return Boolean(s&&hasLocalRecords(s))}
function backupOpen(){window.pfOpenBackup();$('backup').scrollIntoView({block:'center'})}
async function backupStartup(){
 if(!s)return;
 if(!backupHasData()){
  if(await pfConfirm('Keine Projekte oder Buchungen vorhanden. Wenn du bereits ProjektFinanzen verwendet hast, kannst du jetzt ein Backup wiederherstellen. Zur Datensicherung wechseln?')){backupOpen();$('restore').scrollIntoView({block:'center'})}
  return;
 }
 const b=backupSettings(),days=b.days??7;
 if(Date.now()<(b.remindAfter||0))return;
 if(days>0&&(!b.confirmed||Date.now()-Date.parse(b.confirmed)>=days*86400000)&&!await backupCurrent()){
  const d=document.createElement('dialog');d.className='pf-dialog';const actions=document.createElement('div');actions.className='pf-dialog-actions';let proceed=false;const add=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;actions.append(b)};add('Backup erstellen',()=>{proceed=true;d.close()});add('Ohne Sicherung fortfahren',()=>d.close());actions.lastElementChild.className='secondary pf-cancel';d.append(el('h2','Datensicherung empfohlen'),el('p','Eine externe Datensicherung ist fällig.'),actions);d.addEventListener('close',()=>{d.remove();backupSet({...backupSettings(),remindAfter:Date.now()+86400000});if(proceed)backupOpen()},{once:true});document.body.append(d);openDialog(d);
 }
}
async function backupCurrent(){try{const b=backupSettings();return !!b.confirmed&&!!b.hash&&b.hash===await backupHash(JSON.stringify(s))}catch{return false}}
async function backupBeforeUpdate(){
 const current=!backupHasData()||await backupCurrent();
 const draft=hasBookingDraft();

 return new Promise(resolve=>{
 const d=document.createElement('dialog');d.className='pf-dialog';
 const title=document.createElement('h2');title.textContent='Neue Version verfügbar';
 const p=document.createElement('p');p.textContent=(current?'Datensicherung ist aktuell oder es sind keine Buchungsdaten vorhanden. Möchtest du die Aktualisierung jetzt starten?':'Kein bestätigtes Backup des aktuellen Datenbestands.')+(draft?' Achtung: Nicht gespeicherte Buchungseingaben können verloren gehen.':'');
 const actions=document.createElement('div');actions.className='pf-dialog-actions';let result=false;
 function add(label,fn,secondary=false){const b=document.createElement('button');b.type='button';b.textContent=label;if(secondary)b.className='secondary';b.onclick=fn;actions.append(b)}
 if(!current)add('Backup vor Update erstellen',()=>{d.close();backupOpen()});
 add(current?'Aktualisieren':'Ohne Backup aktualisieren',()=>{if(!current)backupSet({...backupSettings(),remindAfter:Date.now()+86400000});result=true;d.close()},!current);
 add('Später aktualisieren',()=>d.close(),true);actions.lastElementChild.classList.add('pf-cancel');
 d.append(title,p,actions);d.addEventListener('close',()=>{d.remove();resolve(result)},{once:true});document.body.append(d);openDialog(d);
 });
}
