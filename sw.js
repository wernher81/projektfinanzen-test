self.PF_ROUTER={"channel":"test","database":"ProjektFinanzen_TEST","baseline":"3843a3c884802956c97d127741b85a7affeeb873fc6cd05bd8d41bee3c78e0ac","firstRelease":"ba473436ac010da2a76a1d90856f838f4efe51e0d4f6a698c5636fd5168d5ab5","legacyVersion":"0.8.11","bridge":[["aktualisieren.html","7593b804f58b46bf1150ee60850a2d38c1bd352e5a5df199b13353c03b5a1975",1801,"text/html"],["pf-transition.js","4923e06e29894aac166b035309bd5d2e9ce056cd7df8325a9e83ecdd32eeba30",15378,"text/javascript"],["pf-transition.css","c4dcaddc5770b582ab6a358ff3eb6c1e42b8a5e83c1f44b497991604ccc4a467",205,"text/css"]],"publicNotices":["COPYRIGHT.md","vendor/pdfjs/LICENSE","vendor/tesseract/LICENSE","vendor/tesseract/core/LICENSE","vendor/tesseract/lang/LICENSE","vendor/tesseract/tesseract.min.js.LICENSE.txt","vendor/tesseract/worker.min.js.LICENSE.txt"],"legacyCacheFamily":"pftest-","legacyCache":"pftest-v0.8.11","legacyReleaseHash":"50b325ce2b2cda5ff34f68d8560d696ec2776a13c927a29877235d1d2261c777"};
'use strict';

// The generated entry gives the router one immutable baseline and one channel.
const config = self.PF_ROUTER;
const scope = new URL(self.registration.scope);
const url = path => new URL(path, scope);
const namespace = 'pf-release:' + scope.pathname + ':';
const dataDB = config.database;
const managedCache = namespace+'managed';
const recoveryNeeded = 'Die bisherige App-Freigabe ist nicht eindeutig. Vorhandene Daten bleiben unverändert. Nutze die Datensicherung im Fehlerfall.';
const missing = 'Die freigegebene App-Fassung ist in diesem Browser nicht vollständig verfügbar.';
let queue = Promise.resolve();
const serial = fn => {
 const result = queue.then(fn);
 queue = result.catch(() => {});
 return result;
};
const hash = async bytes =>
 Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), n => n.toString(16).padStart(2, '0')).join('');
const textHash = text => hash(new TextEncoder().encode(text));
const version = value => /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(value || '');
const id = value => /^[a-f0-9]{64}$/.test(value || '');
const asset = value => typeof value === 'string' && value.split('/').every(part =>
 /^[a-zA-Z0-9_.-]+$/.test(part) && part !== '.' && part !== '..');
const newer = (a, b) => a.split('.').map((n, i) => Number(n) - Number(b.split('.')[i])).find(Boolean) > 0;
const core = release => ({version:release.version, channel:release.channel, schema:release.schema, files:release.files});
const releasePath = (release, file = 'index.html') => 'pf-app/' + release.id + '/' + file;
const cacheName = release => namespace + release.id;

async function download(path, read) {
 const controller = new AbortController();
 const deadline = setTimeout(()=>controller.abort(),20_000);
 try {
  const response = await fetch(path,{cache:'no-store',credentials:'same-origin',redirect:'error',signal:controller.signal});
  return await read(response);
 } catch (error) {
  if (controller.signal.aborted) throw Error('Der Download wurde unterbrochen. Bitte versuche es erneut.');
  throw error;
 } finally { clearTimeout(deadline); }
}

async function getRelease(target) {
 if (!id(target)) throw Error('Ungültige Programmfassung.');
 const release = await download(url('pf-artifacts/' + target + '/release.json'), response => {
  if (!response.ok) throw Error('Die Programmfassung ist derzeit nicht abrufbar.');
  return response.json();
 });
 if (!await validRelease(release,target)) throw Error('Die Programmfassung konnte nicht eindeutig geprüft werden.');
 return release;
}
async function validRelease(release,target) {
 if (!release || !id(target) || release.id !== target || !version(release.version) || release.channel !== config.channel ||
     release.schema !== 2 || !Array.isArray(release.files) || release.files.length < 3 || release.files.length > 200 ||
     !release.files.every(file => Array.isArray(file) && file.length === 4 && asset(file[0]) &&
       id(file[1]) && Number.isSafeInteger(file[2]) && file[2] > 0 && file[2] < 30_000_000 &&
       ['text/html','text/css','text/javascript','application/json','application/manifest+json','image/png','image/svg+xml','application/octet-stream','application/wasm'].includes(file[3])) ||
     new Set(release.files.map(file => file[0])).size !== release.files.length ||
     !['index.html','update-client.js','update-start.js','release.js','state.js'].every(name => release.files.some(file => file[0] === name)) ||
     typeof release.notes !== 'string' || release.notes.length > 800 || await textHash(JSON.stringify(core(release))) !== target) {
  return false;
 }
 return true;
}

async function verifiedFile(response, file) {
 if (!response?.ok) throw Error('Programmdatei fehlt: ' + file[0]);
 const bytes = await response.arrayBuffer();
 if (bytes.byteLength !== file[2] || await hash(bytes) !== file[1]) throw Error('Programmdatei beschädigt: ' + file[0]);
 return new Response(bytes, {headers:{'Content-Type':file[3], 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'}});
}
const programDatabase = namespace+'program';
const iconPart = name => /^ProjektFinanzen_(?:TEST|LIVE)_.*\.png$/.test(name);
const programKey = (release,name) => release.id+'/'+name;
async function programStore(work,mode='readonly') {
 const db=await openDB(programDatabase,connection=>connection.createObjectStore('files'));
 try {return await storeRequest(db,'files',work,mode)}
 finally {db.close()}
}
async function loadProgram(key) {
 return programStore(store=>{
  const request=store.get(key);
  return ()=>request.result;
 });
}
async function saveProgram(key,bytes) {
 return programStore(store=>{store.put(bytes,key);},'readwrite');
}
async function programExists() {
 return programStore(store=>{
  const request=store.getAllKeys();
  return ()=>request.result.some(key=>typeof key==='string'&&id(key.split('/')[0]));
 });
}
async function removeTentativePrograms(keys) {
 await programStore(store=>{for(const key of keys)store.delete(key);},'readwrite');
}
async function storedFile(release,name) {
 const bytes=await loadProgram(programKey(release,name));
 // Read a verified older lab cache if a previous router kept this exact release there.
 return bytes ? new Response(bytes) : caches.match(url(releasePath(release,name)),{cacheName:cacheName(release)});
}
async function stage(release,attempted) {
 for (const file of release.files) {
  const name=file[0], key=programKey(release,name);
  const remote=url('pf-artifacts/'+release.id+'/'+name+'.pfdata');
  try {
   const checked=await download(remote,response=>verifiedFile(response,file));
   await saveProgram(key,await checked.arrayBuffer());
   attempted?.push(key);
  } catch (error) {
   if (!iconPart(name)) throw error;
  }
 }
}
async function complete(release) {
 for (const file of release.files) {
  const response=await storedFile(release,file[0]);
  if (!response&&iconPart(file[0])) continue;
  try {await verifiedFile(response,file)}
  catch(error) {
   if (!iconPart(file[0])) throw error;
  }
 }
}
async function serve(release,name) {
 const file=release?.files.find(entry=>entry[0]===name);
 if (!file) return new Response(null,{status:404});
 try {return await verifiedFile(await storedFile(release,name),file)}
 catch(error) {
  if (!iconPart(name)) throw error;
  return new Response(null,{status:404});
 }
}

async function prepareBridge(keys) {
 for (const file of config.bridge) {
  const key='bridge/'+file[0];
  const checked=await download(url(file[0]),response=>verifiedFile(response,file));
  const bytes=await checked.arrayBuffer();
  await saveProgram(key,bytes);
  keys.push(key);
  const persisted=await loadProgram(key);
  await verifiedFile(persisted?new Response(persisted):undefined,file);
 }
}
async function serveBridge(file) {
 const stored=await loadProgram('bridge/'+file[0]);
 if(stored){
  try {return await verifiedFile(new Response(stored),file);}
  catch { /* Recheck server bytes. */ }
 }
 return download(url(file[0]),response=>verifiedFile(response,file));
}

function openDB(name, initialize = null) {
 return new Promise((resolve, reject) => {
  const request = indexedDB.open(name);
  request.onupgradeneeded = () => {
   if (initialize) initialize(request.result);
   else request.transaction.abort();
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(Error('Lokaler Speicher ist nicht verfügbar.'));
  request.onblocked = () => reject(Error('Ein anderes App-Fenster verwendet den lokalen Speicher.'));
 });
}
function storeRequest(db, store, work, mode = 'readonly') {
 return new Promise((resolve, reject) => {
  const tx = db.transaction(store, mode);
  let collect;
  try { collect = work(tx.objectStore(store)); }
  catch (error) { tx.abort(); reject(error); }
  tx.oncomplete = () => resolve(collect?.());
  tx.onabort = () => reject(tx.error || Error('Lokaler Schreibvorgang abgebrochen.'));
 });
}
async function journal(next) {
 const db = await openDB(namespace + 'journal', current => current.createObjectStore('journal'));
 try {
  return await storeRequest(db, 'journal', store => {
   const read = store.get('pin');
   if (next) read.onsuccess = () => store.put(next(read.result), 'pin');
   return () => read.result;
  }, next ? 'readwrite' : 'readonly');
 } finally { db.close(); }
}
async function bootstrapRecord(value) {
 const db=await openDB(namespace+'journal',current=>current.createObjectStore('journal'));
 try {
  return await storeRequest(db,'journal',store=>{
   if(value){store.put(value,'bootstrap');return;}
   const request=store.get('bootstrap');
   return ()=>request.result;
  },value?'readwrite':'readonly');
 } finally {db.close()}
}
function databaseExists(name) {
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(name);
  let absent=false, expired=false;
  const timer=setTimeout(()=>{expired=true;reject(Error(recoveryNeeded));},4000);
  request.onupgradeneeded=event=>{
   absent=event.oldVersion===0;
   request.transaction.abort();
  };
  request.onsuccess=()=>{
   request.result.close();
   clearTimeout(timer);
   if(!expired)resolve(true);
  };
  request.onerror=()=>{
   clearTimeout(timer);
   if(!expired){if(absent&&request.error?.name==='AbortError')resolve(false);else reject(Error(recoveryNeeded));}
  };
 });
}
async function hasFinanceDatabases() {
 return await databaseExists(dataDB)||await databaseExists(dataDB+'_DEMO');
}
async function legacyCacheEvidence() {
 const names=(await caches.keys()).filter(name=>name.startsWith(config.legacyCacheFamily));
 if(!names.includes(config.legacyCache))return {exists:names.length>0,verified:false};
 const release=await (await caches.open(config.legacyCache)).match(url('release.js'));
 return {exists:true,verified:Boolean(release?.ok&&await hash(await release.arrayBuffer())===config.legacyReleaseHash)};
}
function probeLegacyWorker(worker) {
 if(!worker||worker.scriptURL!==url('sw.js').href)return Promise.resolve(false);
 return new Promise(resolve=>{
  const link=new MessageChannel();
  const finish=verified=>{clearTimeout(timer);link.port1.close();resolve(verified);};
  const timer=setTimeout(()=>finish(false),2500);
  link.port1.onmessage=event=>finish(event.data?.version===config.legacyVersion&&event.data?.schema===2);
  try {worker.postMessage({type:'UPDATE_INFO'},[link.port2]);}
  catch {finish(false);}
 });
}
async function updateJournal(check, next) {
 const before = await journal();
 if (!check(before)) throw Error('Der Aktualisierungsstand hat sich geändert. Bitte erneut prüfen.');
 const epoch = crypto.randomUUID();
 await journal(current => current?.epoch === before.epoch ? {...next(current), epoch} : current);
 const after = await journal();
 if (after?.epoch !== epoch) throw Error('Der Aktualisierungsstand hat sich geändert. Bitte erneut prüfen.');
 return after;
}
function recovery(reason = missing, status = 503) {
 return new Response('<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ProjektFinanzen</title><h1>ProjektFinanzen</h1><p>' + reason + '</p><p><a href="' + url('aktualisieren.html').pathname + '">Aktualisierung und Wiederherstellung öffnen</a></p>', {
  status, headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}
 });
}
const maintenance = () => recovery('Die Aktualisierung läuft in einem anderen Fenster. Bitte öffne ProjektFinanzen anschließend erneut.', 409);

self.addEventListener('install', event => event.waitUntil(serial(async () => {
 const existing = await journal();
 if (!existing) {
  // Retained artifacts prove prior activity but cannot prove which release was approved.
  if ((await caches.keys()).some(name=>name.startsWith(namespace))||await programExists()) {
   throw Error('Freigabejournal fehlt. Die vorhandenen Programmstände bleiben unverändert.');
  }
  const previous=await bootstrapRecord();
  const evidence=await legacyCacheEvidence();
  const previousWorker=self.registration.active;
  const verifiedLegacyWorker=await probeLegacyWorker(previousWorker);
  const keys=[];
  try {
   await prepareBridge(keys);
   await bootstrapRecord({previousWorker:!!previousWorker||!!previous?.previousWorker,
    legacyCache:evidence.exists||!!previous?.legacyCache,
    verifiedLegacyWorker:verifiedLegacyWorker?config.legacyVersion:previous?.verifiedLegacyWorker});
  } catch (error) {
   await removeTentativePrograms(keys).catch(()=>{});
   throw error;
  }
 }
 // This changes infrastructure only. It never advances the pinned app release.
 await self.skipWaiting();
})));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

async function currentPin() {
 let state = await journal();
 if (!state?.active) throw Error(missing);
 if(typeof state.epoch!=='string'||state.active.id!==state.lastGood?.id||
    !await validRelease(state.active,state.active.id)||!await validRelease(state.baseline,state.baseline?.id)){
  throw Error(recoveryNeeded);
 }
 const pending = state.pending;
 if (pending && Date.now() > pending.expires) {
  state = await updateJournal(current => current.pending?.token === pending.token, current => ({...current, pending:null}));
 }
 return state;
}
async function initializePin(source, data) {
 const path=new URL(source.url).pathname;
 if(!['','index.html','aktualisieren.html'].some(name=>url(name).pathname===path))throw Error(recoveryNeeded);
 const previous=await journal();
 if(previous){return info((await currentPin()).active);}
 const origin=await bootstrapRecord();
 if(!origin||typeof data.hasPreferences!=='boolean'||typeof data.previouslyManaged!=='boolean'||
    data.previouslyManaged||(await caches.keys()).includes(managedCache)||await programExists())throw Error(recoveryNeeded);
 const evidence=await legacyCacheEvidence();
 // Only the router can record a response from the browser's preceding worker.
 // This never authorizes installing any version other than the confirmed historical one.
 const runningLegacy=origin.previousWorker&&origin.verifiedLegacyWorker===config.legacyVersion;
 const legacy=evidence.verified||runningLegacy;
 if(!legacy&&(origin.previousWorker||origin.legacyCache||evidence.exists||data.hasPreferences||await hasFinanceDatabases())){
  throw Error(recoveryNeeded);
 }
 const release=await getRelease(legacy?config.baseline:config.firstRelease), keys=[];
 try {
  await stage(release,keys);
  await complete(release);
  if(legacy?!runningLegacy&&!(await legacyCacheEvidence()).verified:await hasFinanceDatabases()||(await legacyCacheEvidence()).exists){
   throw Error(recoveryNeeded);
  }
  await caches.open(managedCache);
  await journal(current=>current||{epoch:crypto.randomUUID(),active:release,baseline:release,
   lastGood:release,prepared:null,pending:null});
 } catch(error) {
  await removeTentativePrograms(keys).catch(()=>{});
  throw error;
 }
 return info(release);
}
async function permittedTrial(pending, target, requestURL, event) {
 return pending?.phase === 'boot' && pending.target.id === target &&
  requestURL.searchParams.get('pf-update') === pending.token && Boolean(event.resultingClientId);
}

async function navigate(event, requestURL, relative) {
 return serial(async () => {
  if((relative===''||relative==='index.html')&&!(await journal())&&await bootstrapRecord()&&!(await programExists())){
   return serveBridge(config.bridge.find(file=>file[0]==='aktualisieren.html'));
  }
  const state = await currentPin();
  const match = relative.match(/^pf-app\/([a-f0-9]{64})\/index\.html$/);
  if (match && await permittedTrial(state.pending, match[1], requestURL, event)) {
   if (state.pending.trialClient && state.pending.trialClient !== event.resultingClientId) return maintenance();
   await complete(state.pending.target);
   await updateJournal(x => x.pending?.token === state.pending.token, x =>
    ({...x, pending:{...x.pending, trialClient:event.resultingClientId}}));
   return serve(state.pending.target, 'index.html');
  }
  if (state.pending) {
   const owner = await self.clients.get(state.pending.trialClient || state.pending.owner);
   if (owner) return maintenance();
   await updateJournal(x => x.pending?.token === state.pending.token, x => ({...x, pending:null}));
  }
  const link = url(releasePath(state.active));
  for (const [key, val] of requestURL.searchParams) if (key !== 'pf-update') link.searchParams.append(key, val);
  if (!match || match[1] !== state.active.id || requestURL.searchParams.has('pf-update')) return Response.redirect(link);
  await complete(state.active);
  return serve(state.active, 'index.html');
 });
}

self.addEventListener('fetch', event => {
 const requestURL = new URL(event.request.url);
 if (requestURL.origin !== scope.origin || !requestURL.pathname.startsWith(scope.pathname) || event.request.method !== 'GET') return;
 const relative = requestURL.pathname.slice(scope.pathname.length);
 if(config.publicNotices.includes(relative))return;
 if (event.request.mode === 'navigate' && (relative === '' || relative === 'index.html' || relative.startsWith('pf-app/'))) {
  event.respondWith(navigate(event, requestURL, relative).catch(() => recovery()));
  return;
 }
 const bridge=config.bridge.find(file=>file[0]===relative);
 if (bridge) {
  event.respondWith(serveBridge(bridge).catch(()=>new Response(null,{status:503})));
  return;
 }
 if (relative === 'manifest.json') {
  event.respondWith(journal().then(state => serve(state.active,'manifest.json')).catch(() => new Response(null,{status:503})));
  return;
 }
 if (relative.startsWith('pf-app/')) {
  event.respondWith((async () => {
   const [, target, ...segments] = relative.split('/');
   const name = segments.join('/');
   if (!id(target) || !asset(name) || name === 'index.html') return new Response(null, {status:404});
   const state = await journal();
   const trial = state?.pending;
   const descriptor = [state?.active, state?.lastGood, state?.previous].find(release => release?.id === target) ||
    (trial?.target?.id === target && event.clientId === trial.trialClient ? trial.target : null);
   return descriptor ? serve(descriptor, name) : new Response(null, {status:404});
  })().catch(() => new Response(null, {status:503})));
  return;
 }
 // Already open legacy root clients still ask for resources such as PDF/OCR workers.
 // Serve their baseline only. A candidate file is never a fallback for those requests.
 if (asset(relative) && !relative.startsWith('pf-artifacts/') &&
     relative !== 'sw.js' && relative !== 'pf-available.json' && relative !== 'lab-versions.json') {
  event.respondWith((async () => {
   const state = await journal();
   const icon = state.active.files.find(item => item[0] === relative && relative.endsWith('.png'));
   return serve(icon ? state.active : state.baseline, relative);
  })().catch(() => new Response(null,{status:503})));
 }
});

async function listWindows() {
 const windows = await self.clients.matchAll({type:'window', includeUncontrolled:true});
 return windows.filter(client => client.url.startsWith(scope.href));
}
function sourceRelease(source) {
 return new URL(source.url).pathname.slice(scope.pathname.length).match(/^pf-app\/([a-f0-9]{64})\/index\.html$/)?.[1];
}
async function assertSingle(source) {
 const windows = await listWindows();
 if (windows.length !== 1 || windows[0].id !== source.id) throw Error('Bitte schließe die weiteren ProjektFinanzen-Fenster.');
}
async function readVerifiedBackup(proof) {
 if (!proof || !/^internal-backups:[a-zA-Z0-9-]+$/.test(proof.backup || '') || !id(proof.preferences)) {
  throw Error('Nachweis der Datensicherung fehlt.');
 }
 const db = await openDB(dataDB);
 let result;
 try {
  if (db.version !== 2 || !db.objectStoreNames.contains('state')) throw Error('Eine gesondert abgesicherte Datenbankmigration ist erforderlich.');
  result = await storeRequest(db, 'state', store => {
   const requests = [proof.backup,'main','revision','internal-backups:index'].map(key => store.get(key));
   return () => requests.map(request => request.result);
  });
 } finally { db.close(); }
 const [backup, current, revision, index] = result;
 if (!backup || backup.meta?.reason !== 'update' || backup.meta?.revision !== revision ||
     !index?.some(meta => meta.id === proof.backup && meta.revision === revision) ||
     backup.compression || typeof backup.payload !== 'string') throw Error('Der Wiederherstellungspunkt ist nicht lesbar oder nicht mehr aktuell.');
 const envelope = JSON.parse(backup.payload);
 if (envelope.format !== 'ProjektFinanzen-backup' || envelope.formatVersion !== 2 ||
     await textHash(envelope.payload) !== envelope.sha256) throw Error('Die Datensicherung konnte nicht verifiziert werden.');
 const restored = JSON.parse(envelope.payload);
 if (JSON.stringify(restored.data) !== JSON.stringify(current ?? {version:1,projects:[],entries:[]}) ||
     await textHash(JSON.stringify(restored.preferences)) !== proof.preferences) throw Error('Der gesicherte Datenbestand oder die Einstellungen haben sich geändert.');
}
const info = release => ({id:release.id, version:release.version, notes:release.notes});
async function handle(source, data) {
 if(data.type==='PF_BOOTSTRAP')return {scope:scope.href,active:await initializePin(source,data)};
 const state = await currentPin();
 if (data.type === 'PF_ROUTER') return {scope:scope.href, active:info(state.active)};
 if (data.type === 'PF_REPAIR' && new URL(source.url).pathname === url('aktualisieren.html').pathname) {
  await stage(state.active);
  await complete(state.active);
  return {};
 }
 if (data.type === 'PF_MIGRATE' && new URL(source.url).pathname === url('aktualisieren.html').pathname) {
  if (state.pending) throw Error('Ein anderer Wechsel wird vorbereitet.');
  if (typeof data.archive!=='string') throw Error('Geprüfte externe Sicherung fehlt.');
  await assertSingle(source);
  const backup=await legacyUnpack(data.archive,dataDB);
  const original=await legacyRead(dataDB);
  if(original.schema!==1||JSON.stringify(original.rows)!==JSON.stringify(backup.rows))throw Error('Die externe Sicherung stimmt nicht mehr mit dem Altbestand überein.');
  const token=crypto.randomUUID();
  await updateJournal(x=>!x.pending&&x.active.id===state.active.id,x=>({...x,pending:{
   phase:'migration',token,owner:source.id,expires:Date.now()+180_000}}));
  try {
   const prepared=await legacyPrepare(backup);
   await legacyRehearse(backup);
   await complete(state.active);
   await assertSingle(source);
   return await legacyUpgrade(dataDB,backup,prepared);
  } finally {
   await updateJournal(x=>x.pending?.token===token,x=>({...x,pending:null})).catch(()=>{});
  }
 }
 const build = sourceRelease(source);
 if (data.type === 'PF_FINISH') {
  const pending = state.pending;
  if (pending?.phase !== 'boot' || pending.target.id !== build || pending.trialClient !== source.id ||
      pending.token !== data.token || data.preferences !== pending.proof.preferences) throw Error('Freigabe für diese App-Fassung fehlt.');
  await complete(pending.target);
  await assertSingle(source);
  await readVerifiedBackup(pending.proof);
  await updateJournal(x => x.pending?.token === pending.token && x.active.id === state.active.id, x =>
    ({...x, previous:x.active, active:pending.target, lastGood:pending.target, prepared:null, pending:null,
      lastApproval:{source:x.active.id, target:pending.target.id, agreedAt:pending.agreedAt, completedAt:Date.now(), backup:pending.proof.backup}}));
  return {installed:pending.target.version};
 }
 if (data.type === 'PF_CANCEL' && state.pending?.token === data.token &&
     (state.pending.owner === source.id || state.pending.trialClient === source.id)) {
  await updateJournal(x => x.pending?.token === data.token, x => ({...x, pending:null}));
  return {};
 }
 if (build !== state.active.id) throw Error('Diese App-Fassung ist nicht freigegeben.');
 if (data.type === 'PF_CHECK') {
  if (state.pending) throw Error('Aktualisierung läuft bereits.');
  const {target} = await download(url('pf-available.json'),response => {
   if (!response.ok) throw Error('Updatesuche derzeit nicht möglich.');
   return response.json();
  });
  if (!target || target === state.active.id) return {available:null};
  const candidate = await getRelease(target);
  if (!newer(candidate.version, state.active.version)) return {available:null};
  if (state.prepared?.id !== candidate.id) {
   await stage(candidate);
   await complete(candidate);
   await updateJournal(x => !x.pending && x.active.id === state.active.id, x => ({...x, prepared:candidate}));
  } else {
   try { await complete(candidate); }
   catch { await stage(candidate); await complete(candidate); }
  }
  return {available:info(candidate)};
 }
 if (data.type === 'PF_AGREE') {
  if (state.pending || !state.prepared || data.id !== state.prepared.id) throw Error('Die geprüfte Zielversion ist nicht mehr verfügbar.');
  if (new URL(source.url).searchParams.has('demo')) throw Error('Updates bitte aus der persönlichen App starten.');
  await assertSingle(source);
  await complete(state.prepared);
  const token = crypto.randomUUID();
  await updateJournal(x => !x.pending && x.prepared?.id === data.id && x.active.id === state.active.id, x =>
   ({...x, pending:{phase:'backup', token, owner:source.id, target:x.prepared, agreedAt:Date.now(), expires:Date.now()+180_000}}));
  return {token};
 }
 if (state.pending?.owner !== source.id || state.pending.token !== data.token) throw Error('Die Zustimmung zur Aktualisierung ist nicht mehr gültig.');
 if (data.type === 'PF_BACKUP' && state.pending.phase === 'backup') {
  await complete(state.pending.target);
  await assertSingle(source);
  await readVerifiedBackup(data.proof);
  await updateJournal(x => x.pending?.token === data.token && x.active.id === state.active.id, x =>
   ({...x, pending:{...x.pending, phase:'boot', proof:data.proof}}));
  const next = url(releasePath(state.pending.target));
  next.searchParams.set('pf-update', data.token);
  return {url:next.href};
 }
 throw Error('Unbekannter Aktualisierungsschritt.');
}

self.addEventListener('message', event => {
 const {source, data} = event;
 const port = event.ports[0];
 if (!port || !source?.url?.startsWith(scope.href) || typeof data?.type !== 'string' || !data.type.startsWith('PF_')) return;
 event.waitUntil(serial(() => handle(source, data)).then(value => port.postMessage({ok:true, value}),
  error => port.postMessage({ok:false, error:error.message})));
});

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

async function legacyRehearse(backup) {
 const db=await openDB(namespace+'legacy-rehearsal',db=>db.createObjectStore('state'));
 try {
  await storeRequest(db,'state',store=>{
   store.clear();
   for(const [key,value] of backup.restored)store.put(value,key);
  },'readwrite');
  const rows=await storeRequest(db,'state',store=>legacyCollect(store).rows);
  if(JSON.stringify(rows)!==JSON.stringify(backup.rows))throw Error('Die externe Sicherung ließ sich nicht vollständig wiederherstellen.');
 } finally {
  try {await storeRequest(db,'state',store=>{store.clear();},'readwrite')} catch { /* The original store still has not been opened for writing. */ }
  db.close();
 }
}

async function legacyPrepare(backup) {
 validateLegacyFinances(backup.main);
 // The financial snapshot uses the app's established format and stays directly restorable.
 const payload=JSON.stringify({data:backup.main,preferences:backup.preferences});
 const pack=JSON.stringify({format:'ProjektFinanzen-backup',formatVersion:2,payload,sha256:await legacyHash(payload)});
 const index=backup.restored.get('internal-backups:index');
 if(index!==undefined&&!Array.isArray(index))throw Error('Der bisherige Sicherungsindex ist unbekannt.');
 const revision=typeof backup.restored.get('revision')==='string' ? backup.restored.get('revision') : crypto.randomUUID();
 const id='internal-backups:'+crypto.randomUUID();
 return {index:index||[],id,revision,record:{meta:{id,revision,reason:'migration',createdAt:new Date().toISOString(),
  appVersion:config.legacyVersion,dbVersion:1,bytes:new Blob([pack]).size},payload:pack,compression:false}};
}
function legacyUpgrade(database,backup,prepared) {
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(database,2);
  let cancelled=false, approved=false, failure;
  const blocked=()=>{
   cancelled=true;
   clearTimeout(deadline);
   reject(Error('Eine andere App-Instanz hält den Altbestand geöffnet. Schliesse sie und versuche es erneut.'));
  };
  const deadline=setTimeout(blocked,15000);
  request.onblocked=blocked;
  request.onupgradeneeded=event=>{
   clearTimeout(deadline);
   const tx=request.transaction;
   if(cancelled||event.oldVersion!==1){tx.abort();return}
   const store=tx.objectStore('state'), current=legacyCollect(store);
   current.records.onsuccess=()=>{
    try {
     if(JSON.stringify(current.rows())!==JSON.stringify(backup.rows)) throw Error('Die Altdaten wurden nach der Prüfung geändert.');
     store.add(prepared.record,prepared.id);
     store.put([prepared.record.meta,...prepared.index],'internal-backups:index');
     if(!backup.restored.has('revision'))store.add(prepared.revision,'revision');
     if(!backup.restored.has('continuity'))store.add({revision:prepared.revision,
      hasRecords:['projects','entries','categories','companies','series','documents'].some(key=>backup.main[key]?.length)},'continuity');
     const marker={schema:2,sourceDigest:backup.sha256,backup:prepared.id};
     store.add(marker,'legacy-migration');
     const verified=legacyCollect(store);
     verified.records.onsuccess=()=>{
      try{
       const seen=new Map(verified.rows());
       for(const [key,value] of backup.rows){
        if(key==='internal-backups:index')continue;
        if(JSON.stringify(seen.get(key))!==JSON.stringify(value))throw Error('Ein Altdatensatz hat sich während der Übernahme geändert.');
       }
       if(JSON.stringify(seen.get(prepared.id))!==JSON.stringify(legacyEncode(prepared.record))||
          JSON.stringify(seen.get('internal-backups:index'))!==JSON.stringify(legacyEncode([prepared.record.meta,...prepared.index]))||
          JSON.stringify(seen.get('legacy-migration'))!==JSON.stringify(legacyEncode(marker)))throw Error('Wiederherstellungspunkt vom Altbestand nicht lesbar.');
       approved=true;
      }catch(error){failure=error;tx.abort()}
     };
    }catch(error){failure=error;tx.abort()}
   };
  };
  request.onsuccess=()=>{
   clearTimeout(deadline);
   request.result.close();
   if(!approved)reject(Error('Der Datenbankstand hat sich geändert. Bitte öffne die App erneut.'));
   else resolve({backup:prepared.id});
  };
  request.onerror=()=>{clearTimeout(deadline);reject(failure||request.error||Error('Die Übernahme wurde abgebrochen. Der Altbestand ist unverändert.'));};
 });
}

function assertStateContext(value){if(value?.dataContext!==undefined)throw Error('Unbekannter Datenkontext.');}
function validateLegacyFinances(v){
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
 if([...v.entries,...(v.series||[]).flatMap(series=>series.parts)].some(x=>x.pay!=null&&(typeof x.pay!=='string'||x.pay.length>60)))fail();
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
