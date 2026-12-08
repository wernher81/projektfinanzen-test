'use strict';
const backupKey='pftest-backup-settings';
function backupSettings(){try{return JSON.parse(localStorage.getItem(backupKey))||{days:7}}catch{return {days:7}}}
function backupSet(v){localStorage.setItem(backupKey,JSON.stringify(v))}
async function backupHash(text){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('')}
function backupValidate(v){
 const fail=()=>{throw Error('Ungültige Datenstruktur')};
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
 const groups=new Map();for(const x of v.entries){if(x.splitId!=null&&x.splitId!==''&&typeof x.splitId!=='string')fail();if(x.splitId){const a=groups.get(x.splitId)||[];a.push(x);groups.set(x.splitId,a)}}
 for(const a of groups.values()){if(a.some(x=>x.date!==a[0].date||x.kind!==a[0].kind))throw Error('Inkonsistente Splittbuchung');}
 return v;
}
async function backupPack(v){const payload=JSON.stringify(v);return JSON.stringify({format:'ProjektFinanzen-backup',formatVersion:1,appVersion:'0.6.27',createdAt:new Date().toISOString(),sha256:await backupHash(payload),payload})}
async function backupRead(text){let v=JSON.parse(text),verified=false;if(v.format==='ProjektFinanzen-backup'){if(v.formatVersion!==1||typeof v.payload!=='string'||await backupHash(v.payload)!==v.sha256)throw Error('Prüfsumme falsch oder Dateiformat unbekannt');v=JSON.parse(v.payload);verified=true}return {v:backupValidate(v),verified}}
function backupSummary(v){return `${v.projects.length} Projekte, ${v.entries.length} Buchungen, ${v.entries.reduce((n,x)=>n+receiptsOf(x).length,0)} Belege, ${(v.series||[]).length} Buchungsserien`}
let backupPending=null;
function backupStatus(){if(!s)return;const b=backupSettings(),days=b.days??7;const overdue=days>0&&(!b.confirmed||Date.now()-Date.parse(b.confirmed)>=days*86400000);$('backupStatus').textContent=(b.confirmed?'Letzte bestätigte Sicherung: '+new Date(b.confirmed).toLocaleString('de-AT'):'Noch keine bestätigte Sicherung')+(overdue?' · Backup empfohlen':'');$('backupDays').value=String(days);$('backupConfirm').hidden=!backupPending;}
$('backupDays').onchange=()=>{backupSet({...backupSettings(),days:Number($('backupDays').value)});backupStatus()};
function backupFilename(prefix='Backup'){return `ProjektFinanzen-${prefix}-${new Date().toISOString().replace(/[:.]/g,'-')}-v0.6.27.json`}
$('backup').onclick=async()=>{try{if(!s)return;const snapshot=JSON.parse(JSON.stringify(s));backupValidate(snapshot);const text=await backupPack(snapshot);await backupRead(text);download(backupFilename(),text,'application/json');backupPending=new Date().toISOString();backupStatus()}catch(e){pfAlert('Backup fehlgeschlagen: '+e.message)}};
$('backupConfirm').onclick=()=>{if(!backupPending)return;backupSet({...backupSettings(),confirmed:backupPending});backupPending=null;backupStatus()};
$('backupVerify').onchange=async()=>{try{const f=$('backupVerify').files[0];if(!f)return;const {v,verified}=await backupRead(await f.text());pfAlert(backupSummary(v)+'\n'+(verified?'Prüfsumme korrekt.':'Älteres Backup ohne Prüfsumme; Struktur geprüft.'))}catch(e){pfAlert('Backup nicht gültig: '+e.message)}finally{$('backupVerify').value=''}};
$('restore').onchange=async()=>{try{const f=$('restore').files[0];if(!f||!s)return;const {v,verified}=await backupRead(await f.text());if(!await pfConfirm('Wiederherstellung: '+backupSummary(v)+'\n'+(verified?'Prüfsumme korrekt.':'Älteres Backup ohne Prüfsumme.')+'\nAlle aktuellen Daten werden ersetzt. Fortfahren?'))return;const old=JSON.parse(JSON.stringify(s));const safety=await backupPack(old);await backupRead(safety);download(backupFilename('Vor-Wiederherstellung'),safety,'application/json');if(!await pfConfirm('Sicherheitskopie wurde zum Download angeboten. Erst nach Speicherung in Dateien/iCloud bestätigen. Aktuelle Daten jetzt ersetzen?'))return;if(JSON.stringify(s)!==JSON.stringify(old))throw Error('Daten wurden inzwischen geändert. Bitte erneut beginnen.');await new Promise((resolve,reject)=>{const t=db.transaction('state','readwrite');const store=t.objectStore('state');store.put(old,'beforeRestore');store.put(v,'main');t.oncomplete=resolve;t.onabort=()=>reject(t.error||Error('Speichern abgebrochen'));t.onerror=()=>reject(t.error||Error('Speichern fehlgeschlagen'))});s=v;editing=null;backupPending=null;backupSet({...backupSettings(),confirmed:null});resetBooking();render();backupStatus();pfAlert('Backup wiederhergestellt.');}catch(e){pfAlert('Wiederherstellung fehlgeschlagen: '+e.message)}finally{$('restore').value=''}};

$('integrityCheck').onclick=()=>{try{backupValidate(s);const groups=new Map();for(const x of s.entries)if(x.splitId)groups.set(x.splitId,(groups.get(x.splitId)||0)+1);const singles=[...groups.values()].filter(n=>n===1).length;$('integrityResult').textContent=backupSummary(s)+' · Struktur gültig.'+(singles?' Hinweis: '+singles+' einzelne Split-Teilbuchungen.':'');}catch(e){$('integrityResult').textContent='Prüfung fehlgeschlagen: '+e.message+' — keine Daten geändert.'}};

function backupHasData(){return !!s&&(s.projects.length>0||s.entries.length>0||(s.series||[]).length>0)}
function backupOpen(){showPage('settings');$('backup').scrollIntoView({block:'center'})}
async function backupStartup(){
 if(!s)return;
 if(!backupHasData()){
  if(await pfConfirm('Keine Projekte oder Buchungen vorhanden. Wenn du bereits ProjektFinanzen verwendet hast, kannst du jetzt ein Backup wiederherstellen. Zur Datensicherung wechseln?')){backupOpen();$('restore').scrollIntoView({block:'center'})}
  return;
 }
 const b=backupSettings(),days=b.days??7;
 if(days>0&&(!b.confirmed||Date.now()-Date.parse(b.confirmed)>=days*86400000)){
  if(await pfConfirm('Eine externe Datensicherung ist fällig. Jetzt zur Datensicherung wechseln?'))backupOpen();
 }
}
async function backupBeforeUpdate(){
 if(!backupHasData())return true;
 const b=backupSettings();
 const recent=b.confirmed&&Date.now()-Date.parse(b.confirmed)<86400000;
 if(recent)return true;
 if(await pfConfirm('Vor dem Update wird ein aktuelles Backup in Dateien/iCloud empfohlen. Jetzt zur Datensicherung wechseln?')){backupOpen();return false}
 return await pfConfirm('Ohne heute bestätigtes externes Backup aktualisieren?');
}
