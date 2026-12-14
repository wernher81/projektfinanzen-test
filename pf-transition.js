const PF_BRIDGE={"database":"ProjektFinanzen_TEST","preferences":["pftest-theme","pfMoreFavorites","pftest-auto-update-check","pftest-messages-v1","pfAuthorId","pfAuthorName","pfShowMeta","pfAutoUpdateCheck","pftest-palette","pftest-font-size","pftest-sortDate","pftest-grouping","pftest-detailGrouping","pftest-show-budgets","pftest-install-guide-seen","pftest-quick-guide-seen","pftest-welcome-seen","pftest-icon-confirmed","pftest-backup-settings"],"managedKey":"ProjektFinanzen_TEST:managed-releases","settingsPrefix":"pftest-"};
'use strict';

const legacyKinds = {Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array,DataView};

function legacyBytes(value) {
 const bytes=new Uint8Array(value);
 let text='';
 for(let i=0;i<bytes.length;i+=0x4000)text+=String.fromCharCode(...bytes.subarray(i,i+0x4000));
 return btoa(text);
}
const legacyUnbytes = value => Uint8Array.from(atob(value),char=>char.charCodeAt(0)).buffer;
function legacyEncode(value) {
 if (value===null||typeof value==='string'||typeof value==='boolean'||Number.isFinite(value)) return ['value',value];
 if (value===undefined) return ['undefined'];
 if (typeof value==='bigint') return ['bigint',String(value)];
 if (value instanceof ArrayBuffer) return ['buffer',legacyBytes(value)];
 if (ArrayBuffer.isView(value)&&Object.hasOwn(legacyKinds,value.constructor.name)) {
  return ['view',value.constructor.name,legacyBytes(value.buffer.slice(value.byteOffset,value.byteOffset+value.byteLength))];
 }
 if (value instanceof Date&&Number.isFinite(value.getTime())) return ['date',value.toISOString()];
 if (Array.isArray(value)) return ['array',Array.from(value,legacyEncode)];
 if (value&&Object.getPrototypeOf(value)===Object.prototype) {
  return ['object',Object.entries(value).map(([key,item])=>[key,legacyEncode(item)])];
 }
 throw Error('Ein alter Datensatz verwendet einen nicht unterstützten Datentyp.');
}
function legacyDecode(node) {
 if(!Array.isArray(node))throw Error('Ungültiger Archivdatensatz.');
 const [type,value,extra]=node;
 switch(type){
  case 'value': if(value===null||['string','boolean','number'].includes(typeof value))return value; break;
  case 'undefined': return undefined;
  case 'bigint': return BigInt(value);
  case 'buffer': return legacyUnbytes(value);
  case 'view': if(Object.hasOwn(legacyKinds,value))return new legacyKinds[value](legacyUnbytes(extra)); break;
  case 'date': {const date=new Date(value);if(!isNaN(date.getTime()))return date;break}
  case 'array': if(Array.isArray(value))return value.map(legacyDecode); break;
  case 'object': if(Array.isArray(value))return Object.fromEntries(value.map(([key,item])=>[String(key),legacyDecode(item)])); break;
 }
 throw Error('Ungültiger Archivdatensatz.');
}
async function legacyHash(text) {
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}
function legacyOpen(name) {
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(name);
  request.onupgradeneeded=()=>request.transaction.abort();
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(Error('Kein lesbarer lokaler Hauptbestand.'));
 });
}
function legacyCollect(store) {
 const keys=store.getAllKeys(), records=store.getAll();
 return {records,rows:()=>keys.result.map((key,i)=>{
  if(typeof key!=='string')throw Error('Unbekannter Schlüssel im Altbestand.');
  return [key,legacyEncode(records.result[i])];
 })};
}
async function legacyRead(name) {
 const db=await legacyOpen(name);
 try {
  if (db.objectStoreNames.length!==1||!db.objectStoreNames.contains('state')) throw Error('Unbekannte Datenbankstruktur.');
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('state'), collect=legacyCollect(tx.objectStore('state'));
   tx.oncomplete=()=>{try{resolve({schema:db.version,rows:collect.rows()})}catch(error){reject(error)}};
   tx.onabort=()=>reject(Error('Der Altbestand konnte nicht gelesen werden.'));
  });
 } finally {db.close()}
}
async function legacyPack(database,rows,preferences) {
 const payload=JSON.stringify({database,rows,preferences});
 return JSON.stringify({format:'ProjektFinanzen-Altarchiv',formatVersion:1,schema:1,payload,sha256:await legacyHash(payload)});
}
async function legacyUnpack(text,database) {
 const header=JSON.parse(text);
 if(header?.format!=='ProjektFinanzen-Altarchiv'||header.formatVersion!==1||header.schema!==1||
     typeof header.payload!=='string'||await legacyHash(header.payload)!==header.sha256)throw Error('Die externe Sicherung ist ungültig oder beschädigt.');
 const {database:source,rows,preferences}=JSON.parse(header.payload);
 if(source!==database||!Array.isArray(rows)||!preferences||typeof preferences!=='object'||Array.isArray(preferences)||
     Object.values(preferences).some(value=>typeof value!=='string'))throw Error('Die Sicherung gehört nicht zu diesem Altbestand.');
 const restored=new Map();
 for(const [key,value] of rows){
  if(typeof key!=='string'||restored.has(key))throw Error('Ungültige Archivschlüssel.');
  const decoded=legacyDecode(value);
  if(JSON.stringify(legacyEncode(decoded))!==JSON.stringify(value))throw Error('Der Archivdatensatz ist nicht vollständig wiederherstellbar.');
  restored.set(key,decoded);
 }
 const main=restored.get('main');
 if(main?.version!==1||!Array.isArray(main.projects)||!Array.isArray(main.entries)||main.dataContext)throw Error('Unbekannter Finanzdatenbestand.');
 return {rows,preferences,restored,main,sha256:header.sha256};
}

'use strict';

const info = document.getElementById('transitionStatus');
const launch = document.getElementById('transitionStart');
const repair = document.getElementById('transitionRepair');
let opening = false, statusInFlight = false, statusChanged = false, retryTimer, registration;
const retryButton = document.getElementById('transitionRetry');
let hasPinnedRelease = false;

function request(type, timeout = 2500, details = {}) {
 return new Promise((resolve, reject) => {
  const worker = registration?.active || navigator.serviceWorker?.controller;
  if (!worker) { reject(Error('Kein aktiver ProjektFinanzen-Dienst.')); return; }
  const link = new MessageChannel();
  const timer = setTimeout(() => { link.port1.close(); reject(Error('Der bisherige Dienst antwortet noch.')); }, timeout);
  link.port1.onmessage = event => {
   clearTimeout(timer);
   link.port1.close();
   if (event.data?.ok) resolve(event.data.value);
   else reject(Object.assign(Error(event.data?.error || 'Die App-Fassung ist derzeit nicht verfügbar.'),{routerReplied:true}));
  };
  worker.postMessage({type,...details}, [link.port2]);
 });
}
async function status() {
 if (opening) return;
 if (statusInFlight) { statusChanged = true; return; }
 statusInFlight = true;
 statusChanged = false;
 clearTimeout(retryTimer);
 try {
  let state;
  try {state=await request('PF_ROUTER');}
  catch(error) {
   // A previous worker may still control this document while the router starts.
   // It cannot handle PF_BOOTSTRAP and would leave the UI waiting for its full timeout.
   if(!error.routerReplied)throw error;
   const previouslyManaged=localStorage.getItem(PF_BRIDGE.managedKey)!==null;
   const hasPreferences=Object.keys(localStorage).some(key=>key.startsWith(PF_BRIDGE.settingsPrefix)||
    PF_BRIDGE.preferences.includes(key)||key.startsWith(PF_BRIDGE.database+':'));
   state=await request('PF_BOOTSTRAP',120_000,{hasPreferences,previouslyManaged});
  }
  const {active}=state;
  localStorage.setItem(PF_BRIDGE.managedKey,'1');
  hasPinnedRelease=true;
  info.textContent = 'Freigegebene App-Version: ' + active.version + '.';
  launch.hidden = false;
  repair.hidden = false;
  retryButton.hidden = true;
  const pinned = new URL('./pf-app/'+active.id+'/index.html',location.href);
  pinned.search = location.search;
  launch.href = pinned.href;
  if (!await showLegacyMigration() && !location.pathname.endsWith('/aktualisieren.html')) {
   opening = true;
   location.replace(pinned.href);
  }
 } catch (error) {
  hasPinnedRelease=false;
  info.textContent = error.message + ' Bitte bei bestehender Internetverbindung erneut prüfen.';
  retryButton.hidden = false;
  launch.hidden = true;
  repair.hidden = true;
  await showLegacyMigration();
 } finally {
  statusInFlight = false;
  if (statusChanged) retryStatus();
 }
}
const retryStatus = () => {
 clearTimeout(retryTimer);
 retryTimer = setTimeout(status,120);
};
retryButton.onclick = retryStatus;

repair.onclick = async () => {
 repair.disabled = true;
 try {
  await request('PF_REPAIR', 120_000);
  info.textContent = 'Die freigegebene App-Fassung ist wieder verfügbar.';
 } catch (error) { info.textContent = error.message; }
 finally { repair.disabled = false; }
};
async function readOriginal() {
 const db = await new Promise((resolve,reject) => {
  const request = indexedDB.open(PF_BRIDGE.database);
  request.onupgradeneeded = () => request.transaction.abort();
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(Error('Kein lesbarer lokaler Hauptbestand.'));
 });
 try {
  return await new Promise((resolve,reject) => {
   const tx = db.transaction('state', 'readonly');
   const main = tx.objectStore('state').get('main');
   tx.oncomplete = () => resolve(main.result);
   tx.onabort = () => reject(Error('Der lokale Hauptbestand konnte nicht gelesen werden.'));
  });
 } finally { db.close(); }
}

document.getElementById('transitionExport').onclick = async event => {
 const button = event.currentTarget;
 const feedback = document.getElementById('transitionExportStatus');
 button.disabled = true;
 try {
  const data = await readOriginal();
  if (data?.version !== 1 || data.dataContext || !Array.isArray(data.projects) || !Array.isArray(data.entries)) {
   throw Error('Der Datenbestand konnte nicht eindeutig zugeordnet werden.');
  }
  const preferences = {};
  for (const key of PF_BRIDGE.preferences) {
   const value = localStorage.getItem(key);
   if (value !== null) preferences[key] = value;
  }
  const payload = JSON.stringify({data,preferences});
  const proof = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload));
  const sha256 = Array.from(new Uint8Array(proof),n=>n.toString(16).padStart(2,'0')).join('');
  const blob = new Blob([JSON.stringify({format:'ProjektFinanzen-backup',formatVersion:2,
   createdAt:new Date().toISOString(),sha256,payload})],{type:'application/json'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'ProjektFinanzen-Notfallsicherung.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),60_000);
  feedback.textContent = 'Sicherungsdatei zum Speichern angeboten. Prüfe, ob sie am gewählten Speicherort vorhanden ist.';
 } catch (error) { feedback.textContent = error.message; }
 finally { button.disabled = false; }
};
let verifiedLegacy=null;
const legacyReport=document.getElementById('legacyStatus');
const migrateButton=document.getElementById('legacyMigrate');
const preferencesForArchive=()=>Object.fromEntries(PF_BRIDGE.preferences.flatMap(key=>{
 const value=localStorage.getItem(key);
 return value===null?[]:[[key,value]];
}));
async function showLegacyMigration() {
 try {
  const db=await legacyOpen(PF_BRIDGE.database);
  const needed=db.version===1;
  db.close();
  document.getElementById('legacyMigration').hidden=!needed;
  launch.hidden=needed||!hasPinnedRelease;
  if(needed&&verifiedLegacy)paintVerifiedArchive();
  return needed;
 }catch {return false}
}
function paintVerifiedArchive(){
 legacyReport.textContent=hasPinnedRelease
  ? 'Altarchiv geprüft. Mit „Geprüfte Altdaten übernehmen“ stimmst du dem Schemawechsel ausdrücklich zu.'
  : 'Altarchiv geprüft. Für die Übernahme fehlt eine eindeutig freigegebene App-Fassung.';
 migrateButton.disabled=!hasPinnedRelease;
}
document.getElementById('legacyExport').onclick=async()=>{
 verifiedLegacy=null;
 migrateButton.disabled=true;
 try {
  const source=await legacyRead(PF_BRIDGE.database);
  if(source.schema!==1)throw Error('Kein Schema-1-Altbestand vorhanden.');
  const text=await legacyPack(PF_BRIDGE.database,source.rows,preferencesForArchive());
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));
  link.download='ProjektFinanzen-Altarchiv.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),60_000);
  legacyReport.textContent='Altarchiv zum Speichern angeboten. Wähle die tatsächlich gespeicherte Datei zur Prüfung erneut aus.';
 }catch(error){legacyReport.textContent=error.message}
};
document.getElementById('legacyFile').onchange=async event=>{
 verifiedLegacy=null;
 migrateButton.disabled=true;
 try {
  const file=event.target.files[0];
  if(!file)return;
  const text=await file.text();
  const archived=await legacyUnpack(text,PF_BRIDGE.database);
  const current=await legacyRead(PF_BRIDGE.database);
  if(current.schema!==1||JSON.stringify(current.rows)!==JSON.stringify(archived.rows)||
     JSON.stringify(preferencesForArchive())!==JSON.stringify(archived.preferences))throw Error('Die externe Sicherung stimmt nicht mit Altbestand und Einstellungen überein.');
  verifiedLegacy=text;
  paintVerifiedArchive();
 }catch(error){legacyReport.textContent=error.message}
 finally {event.target.value=''}
};
migrateButton.onclick=async event=>{
 if(!event.isTrusted||!verifiedLegacy)return;
 const archive=verifiedLegacy;
 verifiedLegacy=null;
 migrateButton.disabled=true;
 const file=document.getElementById('legacyFile'), exportButton=document.getElementById('legacyExport');
 file.disabled=true;
 exportButton.disabled=true;
 try {
  const data=await legacyUnpack(archive,PF_BRIDGE.database);
  if(JSON.stringify(preferencesForArchive())!==JSON.stringify(data.preferences))throw Error('Die lokalen Einstellungen haben sich geändert. Bitte Altarchiv erneut erstellen.');
  await request('PF_MIGRATE',180_000,{archive});
  legacyReport.textContent='Die Übernahme wurde geprüft und abgeschlossen. Der interne Wiederherstellungspunkt ist vorhanden.';
  launch.hidden=false;
 }catch(error){legacyReport.textContent=error.message+' Die externe Sicherung bleibt zur Wiederholung verfügbar.'}
 finally {file.disabled=false;exportButton.disabled=false}
};
if ('serviceWorker' in navigator) {
 navigator.serviceWorker.addEventListener('controllerchange', retryStatus);
 navigator.serviceWorker.ready.then(retryStatus);
 window.addEventListener('online',retryStatus);
 const watch = worker => worker?.addEventListener('statechange',retryStatus);
 navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'}).then(async found => {
  registration = found;
  watch(found.installing || found.waiting || found.active);
  found.addEventListener('updatefound',()=>watch(found.installing));
  if (!found.installing) {
   try { await found.update(); } catch { /* The existing router can also run offline. */ }
  }
  retryStatus();
 }).catch(() => { info.textContent = 'Die App konnte derzeit nicht vorbereitet werden.'; });
} else info.textContent = 'Diese Browseransicht unterstützt die lokale App-Infrastruktur nicht.';
