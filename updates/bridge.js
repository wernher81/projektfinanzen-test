'use strict';

const info = document.getElementById('transitionStatus');
const launch = document.getElementById('transitionStart');
const repair = document.getElementById('transitionRepair');
let opening = false, statusInFlight = false, statusChanged = false, retryTimer, registration;
const retryButton = document.getElementById('transitionRetry');

function request(type, timeout = 2500) {
 return new Promise((resolve, reject) => {
  const worker = registration?.active || navigator.serviceWorker?.controller;
  if (!worker) { reject(Error('Kein aktiver ProjektFinanzen-Dienst.')); return; }
  const link = new MessageChannel();
  const timer = setTimeout(() => { link.port1.close(); reject(Error('Der bisherige Dienst antwortet noch.')); }, timeout);
  link.port1.onmessage = event => {
   clearTimeout(timer);
   link.port1.close();
   if (event.data?.ok) resolve(event.data.value);
   else reject(Error(event.data?.error || 'Die App-Fassung ist derzeit nicht verfügbar.'));
  };
  worker.postMessage({type}, [link.port2]);
 });
}
async function status() {
 if (opening) return;
 if (statusInFlight) { statusChanged = true; return; }
 statusInFlight = true;
 statusChanged = false;
 clearTimeout(retryTimer);
 try {
  const {active} = await request('PF_ROUTER');
  info.textContent = 'Freigegebene App-Version: ' + active.version + '.';
  launch.hidden = false;
  repair.hidden = false;
  retryButton.hidden = true;
  const pinned = new URL('./pf-app/'+active.id+'/index.html',location.href);
  pinned.search = location.search;
  launch.href = pinned.href;
  if (!location.pathname.endsWith('/aktualisieren.html')) {
   opening = true;
   location.replace(pinned.href);
  }
 } catch (error) {
  info.textContent = error.message + ' Bitte bei bestehender Internetverbindung erneut prüfen.';
  retryButton.hidden = false;
  launch.hidden = true;
  repair.hidden = true;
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
