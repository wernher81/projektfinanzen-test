// The revision lives beside the data so backup format 1 remains compatible.
const emptyState = () => ({version:1,...dataContextFields(), projects:[], entries:[]});
let db, s, editing=null, attachment=null;
let storedState, storedRevision, writeQueue=Promise.resolve(), writeGeneration=0, pendingWrites=0;
const databaseName=(APP_RELEASE.channel==='live'?'ProjektFinanzen':'ProjektFinanzen_TEST')+(demoMode?'_DEMO':'');
const continuityKey=databaseName+':last-confirmed-state';
const recoveryKeys=['migration-v1-main','beforeRestore','beforeTableImport','beforeExchange'];
const validState=value=>value?.version===1&&Array.isArray(value.projects)&&Array.isArray(value.entries);
const hasLocalRecords=value=>['projects','entries','categories','series','companies','documents'].some(key=>Array.isArray(value?.[key])&&value[key].length);
function rememberedState(){
  try{return JSON.parse(localStorage.getItem(continuityKey))}catch{return null}
}
function rememberState(data,revision){
  try{localStorage.setItem(continuityKey,JSON.stringify({revision,hasRecords:hasLocalRecords(data)}))}catch{}
}
function storageStatus(text, snapshots=[]){
  document.body.dataset.storagePending='';
  document.getElementById('storageStatusText').textContent=text;
  document.getElementById('storageRetry').hidden=false;
  const recovery=document.getElementById('storageRecovery');
  recovery.replaceChildren();
  for(const [key,data] of snapshots){
    const button=document.createElement('button');
    button.type='button';
    button.textContent='Sicherung exportieren · '+key;
    button.onclick=async()=>{
      try{download(backupFilename('Lokaler-Wiederherstellungspunkt'),await backupPack(data),'application/json')}
      catch{pfAlert('Lokale Sicherung konnte nicht exportiert werden. Bitte vorhandene Sicherungen behalten.')}
    };
    recovery.append(button);
  }
}
function continuityDetails(){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('state'), store=tx.objectStore('state');
    const marker=store.get('continuity');
    const recovery=recoveryKeys.map(key=>[key,store.get(key)]);
    tx.oncomplete=()=>resolve({
      marker:marker.result,
      snapshots:recovery.filter(([,req])=>validState(req.result)&&hasLocalRecords(req.result))
        .filter(([,req])=>req.result.dataContext===(demoMode?'demo':undefined))
        .map(([key,req])=>[key,req.result])
    });
    tx.onabort=()=>reject(tx.error || Error('Sicherungspunkte konnten nicht gelesen werden.'));
  });
}
async function canOpenState(initial){
  if(initial.data!==undefined)assertStateContext(initial.data);
  if(validState(initial.data)&&hasLocalRecords(initial.data))return true;
  const {marker,snapshots}=await continuityDetails();
  const validEmpty=validState(initial.data)&&marker?.revision===initial.revision&&
    typeof initial.revision==='string'&&marker?.hasRecords===false;
  const malformed=initial.data!==undefined&&!validState(initial.data);
  const knownPrior=marker?.hasRecords||rememberedState()?.hasRecords||snapshots.length>0;
  if(malformed||(!validEmpty&&(knownPrior||(initial.data===undefined&&initial.revision!==undefined)))){
    storageStatus('Der erwartete Datenbestand ist nicht lesbar oder fehlt. Speichern ist gesperrt. Prüfe den ursprünglichen App-Zugang und sichere vorhandene Wiederherstellungspunkte.',snapshots);
    return false;
  }
  return true;
}
const stateConflict = () => Object.assign(
  Error('Der Datenbestand wurde in einem anderen Fenster geändert. Diese Änderung wurde nicht gespeichert. Bitte den aktuellen Stand prüfen und den Vorgang wiederholen.'),
  {code:'PF_WRITE_CONFLICT'}
);

function readState() {
  return new Promise((resolve,reject) => {
    const tx=db.transaction('state'), store=tx.objectStore('state');
    const data=store.get('main'), revision=store.get('revision');
    tx.oncomplete=()=>resolve({data:data.result, revision:revision.result});
    tx.onabort=()=>reject(tx.error || Error('Daten konnten nicht gelesen werden.'));
  });
}

function updateStateView() {
  s.categories=categoryList();
  render();
  refreshCompanies();
  renderDeadlines();
  if(typeof backupStatus==='function')backupStatus();
}

function writeState(snapshot, baseline, recoveryKey, safetyBackup, preferences) {
  assertStateContext(snapshot);
  return new Promise((resolve,reject) => {
    const tx=db.transaction('state','readwrite'), store=tx.objectStore('state');
    const data=store.get('main'), revision=store.get('revision'), nextRevision=uid();
    let failure;
    tx.onerror=event=>{
      const error=event.target.error;
      // Requests cancelled by abort must not replace the original cause.
      if(error?.name!=='AbortError')failure??=error;
    };
    tx.oncomplete=()=>resolve(nextRevision);
    tx.onabort=()=>reject(failure || tx.error || Error('IndexedDB-Transaktion abgebrochen.'));
    revision.onsuccess=()=>{
      try{
        // An older client can write without updating the revision.
        if(revision.result!==baseline.revision || JSON.stringify(data.result)!==JSON.stringify(baseline.data)){
          failure=stateConflict();
          tx.abort();
          return;
        }
        if(safetyBackup)writeInternalBackup(store,safetyBackup,{force:true});
        if(recoveryKey)store.put(data.result ?? emptyState(),recoveryKey);
        if(preferences)store.put(preferences,'restore-preferences');
        store.put(snapshot,'main');
        store.put(nextRevision,'revision');
        // Commit the continuity marker atomically with the state it describes.
        store.put({revision:nextRevision,hasRecords:hasLocalRecords(snapshot)},'continuity');
      }catch(error){
        // A synchronous error scheduling a later write must roll back
        // earlier requests in this transaction as well.
        failure=error;
        tx.abort();
      }
    };
  });
}

function enqueueState(snapshot, replacement) {
  const generation=writeGeneration;
  pendingWrites++;
  const job=writeQueue.then(async()=>{
    if(!s||generation!==writeGeneration)throw stateConflict();
    if(replacement && JSON.stringify(s)!==replacement.previous)throw stateConflict();
    try{
      const reason=replacement?.recoveryKey;
      const safety=reason&&(reason==='beforeRestore'||internalOptions().protection)
        ? await prepareInternalBackup(storedState ?? emptyState(),storedRevision,reason) : null;
      storedRevision=await writeState(snapshot,{data:storedState,revision:storedRevision},reason,safety,replacement?.preferences);
      storedState=snapshot;
      rememberState(snapshot,storedRevision);
    }catch(error){
      writeGeneration++;
      if(error.code==='PF_WRITE_CONFLICT'){
        try{
          const latest=await readState();
          if(!await canOpenState(latest)){
            s=undefined;
            throw error;
          }
          storedState=latest.data;
          storedRevision=latest.revision;
        }catch{/* Keep the last confirmed state and require another revision check. */}
      }
      if(!s)throw error;
      s=structuredClone(storedState ?? emptyState());
      updateStateView();
      if(error.code==='PF_WRITE_CONFLICT')throw error;
      const reason=error.name==='QuotaExceededError'
        ?'Der lokale Speicherplatz für ProjektFinanzen reicht nicht aus.'
        :'Der lokale Schreibvorgang konnte nicht abgeschlossen werden.';
      throw Error(reason+' Die Änderung wurde nicht gespeichert. Der bisherige Datenbestand ist erhalten.',{cause:error});
    }
    if(replacement){
      writeGeneration++;
      s=structuredClone(snapshot);
    }
    updateStateView();
  }).finally(()=>{pendingWrites--;});
  job.then(()=>{if(!pendingWrites)checkInternalBackups();},()=>{});
  writeQueue=job.catch(()=>{});
  return job;
}

async function save() {
  if(!s)return false;
  retainLinkedReceipts(s,storedState);
  s.categories=categoryList();
  try{
    await enqueueState(structuredClone(s));
    return true;
  }catch(error){
    pfAlert(error.message);
    return false;
  }
}

function replaceState(next, previous, recoveryKey, preferences) {
  return enqueueState(structuredClone(next),{previous:JSON.stringify(previous),recoveryKey,preferences});
}

document.getElementById('storageRetry').onclick=()=>location.reload();
let firstDatabaseOpen=false;
function openStateDatabase(){
  let request;
  try{request=indexedDB.open(databaseName,2)}
  catch{
    storageStatus('Die lokale Datenbank ist in diesem Browser nicht verfügbar.');
    return;
  }
  request.onupgradeneeded=event=>{
    if(event.oldVersion===0){
      firstDatabaseOpen=true;
      request.result.createObjectStore('state');
      return;
    }
    // Preserve the v1 data without normalizing or replacing the main key.
    // If making this copy fails, the schema upgrade is rolled back.
    const tx=request.transaction;
    if(!request.result.objectStoreNames.contains('state')){tx.abort();return}
    const store=tx.objectStore('state'),main=store.get('main');
    main.onsuccess=()=>{
      if(main.result===undefined)return;
      try{
        if(!validState(main.result))throw Error('Unbekannter Altbestand');
        assertStateContext(main.result);
        const snapshot=store.get('migration-v1-main');
        snapshot.onsuccess=()=>{
          try{if(snapshot.result===undefined)store.add(main.result,'migration-v1-main')}
          catch{tx.abort()}
        };
      }catch{tx.abort()}
    };
  };
  request.onblocked=()=>storageStatus('Die Datenbank-Aktualisierung wartet. Schließe andere geöffnete Fenster und Home-Bildschirm-Instanzen derselben App.');
  request.onerror=()=>storageStatus('Die lokale Datenbank konnte nicht geöffnet oder aktualisiert werden. Öffne den ursprünglichen App-Zugang erneut und behalte vorhandene Sicherungen.');
  request.onsuccess=async()=>{
    db=request.result;
    db.onversionchange=()=>{
      db.close();
      s=undefined;
      storageStatus('Ein anderes Fenster aktualisiert die lokale Datenbank. Lade diese Seite anschließend neu.');
    };
    try{
      await finishRestoredPreferences();
      let initial=await readState();
      if(!await canOpenState(initial))return;
      if(demoMode&&initial.data===undefined){
        try{await writeState(demoSeed(),initial)}catch(error){
          if(error.code!=='PF_WRITE_CONFLICT')throw error;
        }
        initial=await readState();
        if(!await canOpenState(initial))return;
      }
      storedState=initial.data;
      storedRevision=initial.revision;
      if(hasLocalRecords(storedState))rememberState(storedState,storedRevision);
      s=structuredClone(storedState ?? emptyState());
      updateStateView();
      delete document.body.dataset.storagePending;
      recProcess();
      if(!demoMode){
        const priorUse=hasPriorAppUse();
        const welcomed=welcomeOnStartup(firstDatabaseOpen,priorUse);
        if(!welcomed&&(backupHasData()||priorUse))backupStartup();
      }
      document.dispatchEvent(new Event('pf-state-ready'));
    }catch{
      s=undefined;
      storageStatus('Der lokale Datenbestand konnte nicht geladen werden. Speichern ist gesperrt. Bitte behalte vorhandene Sicherungen und öffne den ursprünglichen App-Zugang.');
    }
  };
}
document.addEventListener('DOMContentLoaded',openStateDatabase,{once:true});
