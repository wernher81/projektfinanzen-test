'use strict';

const pfUpdateScope = new URL('../../', location.href);
const pfUpdateToken = new URL(location.href).searchParams.get('pf-update');
let pfWritesFrozen = false;

function pfUpdateRequest(type, fields = {}, limit = 120_000) {
 return new Promise((resolve, reject) => {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) { reject(Error('Der Aktualisierungsdienst ist nicht verfügbar.')); return; }
  const link = new MessageChannel();
  const timeout = setTimeout(() => {
   link.port1.close();
   reject(Error('Der Aktualisierungsdienst antwortet gerade nicht.'));
  }, limit);
  link.port1.onmessage = event => {
   clearTimeout(timeout);
   link.port1.close();
   if (event.data?.ok) resolve(event.data.value);
   else reject(Error(event.data?.error || 'Die Aktualisierung konnte nicht durchgeführt werden.'));
  };
  worker.postMessage({type, ...fields}, [link.port2]);
 });
}

const pfTransitionLink = document.createElement('a');
pfTransitionLink.href = new URL('aktualisieren.html',pfUpdateScope);
pfTransitionLink.textContent = 'Altdaten und Wiederherstellung öffnen';
document.getElementById('storageRetry').after(pfTransitionLink);

let pfBootValidated = false;

async function pfProbeRelease() {
 const connection = await new Promise((resolve, reject) => {
  const request = indexedDB.open(databaseName);
  request.onupgradeneeded = () => request.transaction.abort();
  request.onerror = () => reject(Error('Die vorhandene Datenbank konnte nicht geprüft werden.'));
  request.onsuccess = () => resolve(request.result);
 });
 document.body.inert = true;
 pfWritesFrozen = true;
 try {
  if (connection.version !== 2) throw Error('Eine gesonderte Datenbankmigration ist erforderlich.');
  db = connection;
  const initial = await readState();
  if (await readInternal('restore-preferences')) throw Error('Eine frühere Wiederherstellung ist noch nicht abgeschlossen.');
  if (!await canOpenState(initial)) throw Error('Der Bestand ist gesperrt.');
  s = structuredClone(initial.data ?? emptyState());
  backupValidate(s);
  // Exercise real rendering without enabling forms, recurring writes or startup preferences.
  updateStateView();
 } finally {
  s = undefined;
  db = undefined;
  connection.close();
  pfWritesFrozen = false;
  document.body.inert = false;
 }
}

async function pfOpenPinnedState(start) {
 if (pfUpdateToken) {
  try {
   if (pfBootErrors.length || [render,readState,backupRead,snapshotPreferences,replaceState,refreshInternalBackups]
      .some(fn => typeof fn !== 'function')) throw Error('Die neue App konnte nicht korrekt gestartet werden.');
   await pfProbeRelease();
   document.body.inert = true;
   const preferences = await backupHash(JSON.stringify(snapshotPreferences()));
   await pfUpdateRequest('PF_FINISH', {token:pfUpdateToken, preferences});
   document.body.inert = false;
   const locationWithoutToken = new URL(location.href);
   locationWithoutToken.searchParams.delete('pf-update');
   history.replaceState(null, '', locationWithoutToken);
   document.addEventListener('pf-state-ready', () => {
    $('checkStatus').textContent = 'Aktualisierung auf ' + APP_RELEASE.version + ' abgeschlossen.';
    // Erst nach erfolgreichem Start der neuen Fassung: interne Sicherungen auf die eingestellte Anzahl begrenzen.
    // Die Update-Sicherung ist die neueste und bleibt erhalten; entfernt werden nur die ältesten über dem Limit.
    if (typeof trimInternalBackups === 'function') trimInternalBackups().catch(() => {});
   }, {once:true});
  } catch (error) {
   await pfUpdateRequest('PF_CANCEL', {token:pfUpdateToken}, 4000).catch(() => {});
   document.body.inert = false;
   storageStatus('Die App wurde nicht aktiviert. Öffne den bisherigen App-Zugang erneut. ' + error.message);
   $('storageRetry').onclick = () => location.replace(pfUpdateScope.href);
   return;
  }
 }
 pfBootValidated = true;
 start();
}

async function pfCreateUpdateBackup() {
 const baseline = await readState();
 if (!await canOpenState(baseline)) throw Error('Der Bestand ist gesperrt.');
 const preferences = snapshotPreferences();
 const payload = await backupPack(baseline.data ?? emptyState(), preferences);
 const decoded = await backupRead(payload);
 if (!decoded.verified) throw Error('Die Datensicherung konnte nicht geprüft werden.');
 const backup = 'internal-backups:' + uid();
 const meta = {id:backup, revision:baseline.revision, reason:'update', createdAt:new Date().toISOString(),
  appVersion:APP_RELEASE.version, dbVersion:db.version, bytes:new Blob([payload]).size};
 const record = {meta, payload, compression:false};
 const write = change => new Promise((resolve, reject) => {
  const tx = db.transaction('state', 'readwrite'), store = tx.objectStore('state');
  let failure;
  const abort = error => { failure = error; tx.abort(); };
  try { change(store, abort); } catch (error) { abort(error); }
  tx.oncomplete = resolve;
  tx.onabort = () => reject(failure || tx.error || Error('Die interne Sicherung ist fehlgeschlagen.'));
 });
 await write(store => store.add(record, backup));
 try {
  await write((store, abort) => {
   const data = store.get('main'), rev = store.get('revision');
   const saved = store.get(backup), entries = store.get(internalIndexKey);
   entries.onsuccess = () => {
    try {
     if (rev.result !== baseline.revision || JSON.stringify(data.result) !== JSON.stringify(baseline.data)) {
      throw stateConflict();
     }
     if (saved.result?.payload !== payload) throw Error('Die interne Sicherung konnte nicht erneut gelesen werden.');
     // Publish only verified restore points and preserve all previous ones during the upgrade.
     store.put([meta, ...(entries.result || [])], internalIndexKey);
    } catch (error) { abort(error); }
   };
  });
 } catch (error) {
  // This ID was just allocated for this attempt and never appeared in the restore list.
  await write(store => store.delete(backup)).catch(() => {});
  throw error;
 }

 return {backup, preferences:await backupHash(JSON.stringify(preferences))};
}

(() => {
 const status = $('checkStatus'), notice = $('updateNotice'), accept = $('applyUpdate'), checkButton = $('checkUpdate');
 const auto = $('autoUpdateCheck');
 const key = RELEASE_PROFILE.autoUpdate;
 const saved = localStorage.getItem(key) ?? (RELEASE_PROFILE.legacyAutoUpdate && localStorage.getItem(RELEASE_PROFILE.legacyAutoUpdate));
 auto.checked = saved !== 'off';
 let checking = false, manuallyRequested = false, applying = false, candidate = null, deferred = null;
 const blocked = () => Boolean(pfUpdateBlock());
 const block = document.createElement('div'), blockText = document.createElement('p'), blockGo = document.createElement('button');
 block.id = 'updateBlock';
 block.setAttribute('role', 'alert');
 block.hidden = true;
 blockGo.type = 'button';
 blockGo.id = 'updateBlockGo';
 block.append(blockText, blockGo);
 notice.append(block);
 blockGo.onclick = () => { const page = blockGo.dataset.page; block.hidden = true; if (page) showPage(page); };
 function showBlock(reason) {
  blockText.textContent = reason.text;
  blockGo.hidden = !reason.goto;
  blockGo.textContent = reason.label || '';
  blockGo.dataset.page = reason.goto || '';
  block.hidden = false;
  block.scrollIntoView({block: 'nearest'});
 }
 function paint() {
  notice.hidden = !candidate;
  if (!candidate) block.hidden = true;
  accept.hidden = !candidate || demoMode;
  $('updateLater').hidden = !candidate || demoMode;
  $('updateNotes').textContent = candidate?.notes || '';
 }
 async function check(manual = false) {
  if (applying || !navigator.onLine || (!manual && !auto.checked)) return;
  if (manual) {
   manuallyRequested = true;
   status.textContent = '';
  }
  if (checking) return;
  checking = true;
  accept.disabled = true;
  try {
   const {available} = await pfUpdateRequest('PF_CHECK');
   candidate = available && (manuallyRequested || available.id !== deferred) ? available : null;
   $('availableVersion').textContent = (available?.version || APP_RELEASE.version) + RELEASE_PROFILE.suffix;
   $('lastUpdateCheck').textContent = 'Zuletzt geprüft: ' + new Date().toLocaleString('de-AT');
   const note = $('moreUpdateNote');
   if (note) note.textContent = available ? 'Version ' + available.version + ' verfügbar' : '';
   if (manuallyRequested && !available) status.textContent = 'Keine weitere Version gefunden.';
   paint();
  } catch (error) {
   if (manuallyRequested) status.textContent = error.message;
  } finally { checking = false; manuallyRequested = false; accept.disabled = applying; }
 }
 function resume() {
  pfWritesFrozen = false;
  applying = false;
  document.body.inert = false;
  accept.disabled = false;
 }
 accept.addEventListener('click', async event => {
  if (!event.isTrusted || !candidate || applying || demoMode) return;
  block.hidden = true;
  const reason = pfUpdateBlock();
  if (reason) { status.textContent = ''; showBlock(reason); return; }
  const target = candidate;
  let token, baseline;
  applying = true;
  accept.disabled = true;
  document.body.inert = true;
  try {
   await writeQueue;
   if (blocked() || pendingWrites) throw Error('Bitte warte, bis laufende Vorgänge abgeschlossen sind.');
   pfWritesFrozen = true;
   ({token} = await pfUpdateRequest('PF_AGREE', {id:target.id}));
   baseline = await readState();
   const proof = await pfCreateUpdateBackup();
   if (proof.preferences !== await backupHash(JSON.stringify(snapshotPreferences()))) throw Error('Die Einstellungen wurden während der Sicherung geändert.');
   const result = await pfUpdateRequest('PF_BACKUP', {token, proof});
   location.replace(result.url);
  } catch (error) {
   const cancelled = !token || await pfUpdateRequest('PF_CANCEL', {token}).then(() => true, () => false);
   const retained = baseline && cancelled && await Promise.all([
    readState(), pfUpdateRequest('PF_ROUTER', {}, 4000)
   ]).then(([actual, {active}]) => active.version === APP_RELEASE.version && active.id === location.pathname.split('/').at(-2) &&
    actual.revision === baseline.revision && JSON.stringify(actual.data) === JSON.stringify(baseline.data), () => false);
   status.textContent = retained
    ? 'Die Aktualisierung wurde aus Sicherheitsgründen nicht durchgeführt. Deine bisherige App-Version und deine Daten bleiben erhalten.'
    : error.message;
   resume();
  }
 });
 $('updateLater').onclick = () => { deferred = candidate?.id; candidate = null; paint(); };
 $('updateMessages')?.addEventListener('click', () => $('openMessages').click());
 auto.onchange = () => { localStorage.setItem(key, auto.checked ? 'on' : 'off'); if (auto.checked) check(); };
 checkButton.onclick = () => check(true);
 document.addEventListener('pf-state-ready', () => check());
 document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
 window.addEventListener('online', () => check());
 paint();
})();
