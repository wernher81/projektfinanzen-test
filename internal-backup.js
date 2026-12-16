'use strict';

const internalIndexKey = 'internal-backups:index';
const internalLabels = {
  migration: 'Vor Schemawechsel',
  manual: 'Manuell', automatic: 'Automatisch', update: 'Vor Update',
  beforeRestore: 'Vor Wiederherstellung', beforeTableImport: 'Vor Tabellenimport',
  beforeExchange: 'Vor Datenaustausch', beforeReceiptShrink: 'Vor Beleg-Verkleinerung'
};
let internalBackupBusy = false;
let internalListRequest = 0;

function internalOptions() {
  const b = backupSettings();
  return {
    enabled: b.internalEnabled !== false,
    interval: ['change','daily','weekly'].includes(b.internalInterval) ? b.internalInterval : 'daily',
    limit: [5,10,30].includes(b.internalLimit) ? b.internalLimit : 10,
    protection: b.internalProtection !== false
  };
}

function backupPreferences() {
  const {settingsPrefix:prefix,favorites,messageKey,theme,autoUpdate,authorId,authorName,showMeta}=RELEASE_PROFILE;
  const keys=demoMode?[favorites+'Demo',messageKey+'-demo']:[
    theme,
    ...['palette','font-size','sortDate','grouping','detailGrouping','show-budgets',
      'install-guide-seen','quick-guide-seen','welcome-seen'].map(key=>prefix+key),
    autoUpdate,messageKey,authorId,authorName,showMeta,favorites
  ];
  return [...keys,backupKey];
}

function snapshotPreferences() {
  return Object.fromEntries(backupPreferences().flatMap(key => {
    const value = localStorage.getItem(key);
    return value === null ? [] : [[key,value]];
  }));
}

function applyBackupPreferences(preferences) {
  if (!preferences) return;
  for (const key of backupPreferences()) {
    if (Object.hasOwn(preferences,key)) localStorage.setItem(key,preferences[key]);
  }
}

async function finishRestoredPreferences() {
  const preferences = await readInternal('restore-preferences');
  if (!preferences) return;
  applyBackupPreferences(preferences);
  await new Promise((resolve,reject)=>{
    const tx=db.transaction('state','readwrite'), store=tx.objectStore('state');
    const pending=store.get('restore-preferences');
    pending.onsuccess=()=>{if(JSON.stringify(pending.result)===JSON.stringify(preferences))store.delete('restore-preferences');};
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(tx.error||Error('Einstellungen konnten nicht bestätigt werden.'));
  });
}

async function prepareInternalBackup(state, revision, reason) {
  const text = await backupPack(state, snapshotPreferences());
  await backupRead(text);
  let payload = text;
  if (typeof CompressionStream === 'function' && typeof DecompressionStream === 'function') {
    try {
      const transfer = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
      const compressed = await new Response(transfer).arrayBuffer();
      if(compressed.byteLength<new Blob([text]).size)payload=compressed;
    } catch { /* An uncompressed backup still protects the current data. */ }
  }
  const compression = typeof payload !== 'string';
  const id = 'internal-backups:' + uid();
  return {
    meta:{id, revision, reason, createdAt:new Date().toISOString(),
      appVersion:APP_RELEASE.version, dbVersion:db.version, ...(reason==='beforeReceiptShrink'?{pinned:true}:{}), bytes:compression?payload.byteLength:new Blob([text]).size},
    payload, compression
  };
}

function writeInternalBackup(store, record, {automatic = false, force = false} = {}) {
  const config = internalOptions();
  const index = store.get(internalIndexKey);
  index.onsuccess = () => {
    const rows = index.result || [];
    if (!force && automatic && !internalDue(rows, record.meta.revision, config)) return;
    const {keep,drop} = splitPinned([record.meta,...rows],config.limit);
    try{
      for (const row of drop) store.delete(row.id);
      store.put(record,record.meta.id);
      store.put(keep,internalIndexKey);
    }catch(error){
      store.transaction.abort();
      $('internalBackupError').textContent='Interne Sicherung fehlgeschlagen: '+error.message;
    }
  };
}

// Geschützte Sicherungen (Vor Beleg-Verkleinerung) zählen nicht zum Limit und werden nie automatisch entfernt.
function splitPinned(rows, limit) {
  let n = 0;
  const keep = [], drop = [];
  for (const row of rows) (row.pinned || n++ < limit ? keep : drop).push(row);
  return {keep, drop};
}

function internalDue(rows, revision, config) {
  if (!config.enabled) return false;
  const last = rows.find(row=>row.reason==='automatic');
  if (!last) return true;
  if (config.interval==='change') return revision!==last.revision;
  return Date.now()-Date.parse(last.createdAt)>=(config.interval==='weekly'?7:1)*86400000;
}

function trimInternalBackups() {
  if (!db || !s) return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('state','readwrite'), store=tx.objectStore('state');
    const req=store.get(internalIndexKey);
    req.onsuccess=()=>{
      const rows=req.result||[];
      const {keep,drop}=splitPinned(rows,internalOptions().limit);
      if(!drop.length)return;
      for(const row of drop)store.delete(row.id);
      store.put(keep,internalIndexKey);
    };
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(tx.error||Error('Alte Sicherungen konnten nicht entfernt werden.'));
  });
}

function readInternal(key) {
  return new Promise((resolve,reject) => {
    const tx = db.transaction('state');
    const req = tx.objectStore('state').get(key);
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error || Error('Interne Sicherung ist nicht lesbar.'));
  });
}

function runInternalBackup(reason) {
  const run=()=>createInternalBackup(reason);
  if(reason==='automatic'&&!internalOptions().enabled)return Promise.resolve();
  return navigator.locks?.request(databaseName+':internal-backup',run) ?? run();
}

async function createInternalBackup(reason) {
  if (!db || !s || document.body.hasAttribute('data-storage-pending')) return;
  if (internalBackupBusy) {
    if (reason==='automatic') return;
    throw Error('Eine Sicherung wird bereits erstellt.');
  }
  internalBackupBusy = true;
  try {
    const rows=reason==='automatic'?await readInternal(internalIndexKey)||[]:null;
    if(rows&&!internalDue(rows,storedRevision,internalOptions()))return;
    const baseline = await readState();
    if (!await canOpenState(baseline)) throw Error('Der Bestand ist gesperrt.');
    if (reason==='automatic' && (!baseline.data || !internalDue(rows,baseline.revision,internalOptions()))) return;
    const record = await prepareInternalBackup(baseline.data ?? emptyState(),baseline.revision,reason);
    await new Promise((resolve,reject) => {
      const tx = db.transaction('state','readwrite');
      const store = tx.objectStore('state');
      const main = store.get('main'), rev = store.get('revision');
      let failure;
      rev.onsuccess = () => {
        if (rev.result!==baseline.revision || JSON.stringify(main.result)!==JSON.stringify(baseline.data)) {
          failure = stateConflict();
          tx.abort();
          return;
        }
        writeInternalBackup(store,record,{automatic:reason==='automatic'});
      };
      tx.oncomplete = resolve;
      tx.onabort = () => reject(failure || tx.error || Error('Sicherung abgebrochen.'));
    });
    $('internalBackupError').textContent = '';
    await refreshInternalBackups();
  } finally {internalBackupBusy = false;}
}

function checkInternalBackups() {
  runInternalBackup('automatic').catch(error => {
    $('internalBackupError').textContent = 'Interne Sicherung fehlgeschlagen. '+
      (error.name==='QuotaExceededError'?'Der lokale Speicherplatz reicht nicht aus.':error.message);
  });
}

let showBackupHistory=false;
$('backupHistory').onclick=()=>{
  showBackupHistory=!showBackupHistory;
  refreshInternalBackups().catch(error=>{$('internalBackupError').textContent=error.message;});
};

async function refreshInternalBackups() {
  if (!db || !s) return;
  const request = ++internalListRequest;
  const rows = await readInternal(internalIndexKey)||[];
  if (request!==internalListRequest) return;
  const config = internalOptions();
  const automatic = rows.find(row=>row.reason==='automatic');
  const date = value=>new Date(value).toLocaleString('de-AT');
  const size = value=>value>0&&value<1000?'unter 0,001 MB':new Intl.NumberFormat('de-AT',{maximumFractionDigits:3}).format(value/1000000)+' MB';
  const due = !config.enabled?'deaktiviert':config.interval==='change'?'bei der nächsten Änderung':
    automatic?date(Date.parse(automatic.createdAt)+(config.interval==='weekly'?7:1)*86400000):'bei der nächsten Nutzung mit Daten';
  $('internalBackupStatus').textContent =
    'Letzte automatische Sicherung: '+(automatic?date(automatic.createdAt):'keine')+
    '\nNächste automatische Sicherung: '+due+'\n'+pfCount(rows.length,'Sicherung','Sicherungen')+' · '+size(rows.reduce((n,row)=>n+row.bytes,0));
  $('backupHistory').hidden=rows.length<=3;
  $('backupHistory').textContent=showBackupHistory?'Weniger anzeigen':'Alle anzeigen';
  $('backupHistory').setAttribute('aria-expanded',String(showBackupHistory));
  const visible=showBackupHistory?rows:rows.slice(0,3);
  $('internalBackupList').replaceChildren(...visible.map(row=>{
    const item = el('div',undefined,'pf-backup-row');
    item.append(el('p',date(row.createdAt)+' · '+internalLabels[row.reason]+' · App '+row.appVersion+' · Datenbank '+row.dbVersion+' · '+size(row.bytes)));
    item.append(menuAction(()=>{
      const dialog=el('dialog');
      dialog.append(el('h2','Sicherung · '+date(row.createdAt)),
       action('Wiederherstellen',()=>{dialog.close();restoreInternalBackup(row.id)}),
       action('Sicherung löschen',()=>{dialog.close();deleteInternalBackup(row.id)}));
      openActionMenu(dialog);
    },'Sicherungsaktionen'));
    return item;
  }));
}

async function restoreInternalBackup(id) {
  try {
    const record = await readInternal(id);
    if (!record) throw Error('Diese Sicherung ist nicht mehr verfügbar.');
    const text = record.compression
      ? await new Response(new Blob([record.payload]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
      : record.payload;
    const snapshot = await backupRead(text);
    const previous = structuredClone(s);
    if (!await pfConfirm('Wiederherstellung: '+backupSummary(snapshot.v)+'\nAktuelle Daten ersetzen?')) return;
    await replaceState(snapshot.v,previous,'beforeRestore',snapshot.preferences);
    await finishRestoredPreferences();
    backupStatus();
    await refreshInternalBackups();
    pfAlert('Interne Sicherung wiederhergestellt.');
  } catch(error) {pfAlert('Wiederherstellung fehlgeschlagen. '+error.message);}
}

async function deleteInternalBackup(id) {
  if (!await pfConfirm('Interne Sicherung endgültig löschen?')) return;
  try {
    await new Promise((resolve,reject) => {
      const tx = db.transaction('state','readwrite'), store = tx.objectStore('state');
      const read = store.get(internalIndexKey);
      read.onsuccess = () => {
        store.delete(id);
        store.put((read.result||[]).filter(row=>row.id!==id),internalIndexKey);
      };
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || Error('Löschen fehlgeschlagen.'));
    });
    await refreshInternalBackups();
  } catch(error) {pfAlert(error.message);}
}

$('internalBackupNow').onclick = () => runInternalBackup('manual').catch(error=>{$('internalBackupError').textContent=error.message;pfAlert('Interne Sicherung fehlgeschlagen. '+error.message);});
for (const [id,key,read] of [
  ['internalEnabled','internalEnabled',input=>input.checked],
  ['internalInterval','internalInterval',input=>input.value],
  ['internalLimit','internalLimit',input=>Number(input.value)],
  ['internalProtection','internalProtection',input=>input.checked]
]) $(id).onchange = () => {
  backupSet({...backupSettings(),[key]:read($(id))});
  (key==='internalLimit'?trimInternalBackups():Promise.resolve()).then(refreshInternalBackups).catch(error=>{$('internalBackupError').textContent=error.message;});
  checkInternalBackups();
};
$('internalEnabled').checked=internalOptions().enabled;
$('internalInterval').value=internalOptions().interval;
$('internalLimit').value=String(internalOptions().limit);
$('internalProtection').checked=internalOptions().protection;
document.addEventListener('pf-state-ready',()=>{
  refreshInternalBackups().catch(error=>{$('internalBackupError').textContent=error.message;});
  checkInternalBackups();
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkInternalBackups();});
