// The revision lives beside the data so backup format 1 remains compatible.
const emptyState = () => ({version:1,...dataContextFields(), projects:[], entries:[]});
let db, s, editing=null, attachment=null;
let storedState, storedRevision, writeQueue=Promise.resolve(), writeGeneration=0;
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
  if(typeof backupStatus==='function')backupStatus();
}

function writeState(snapshot, baseline, recoveryKey) {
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
        if(recoveryKey)store.put(data.result ?? emptyState(),recoveryKey);
        store.put(snapshot,'main');
        store.put(nextRevision,'revision');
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
  const job=writeQueue.then(async()=>{
    if(generation!==writeGeneration)throw stateConflict();
    if(replacement && JSON.stringify(s)!==replacement.previous)throw stateConflict();
    try{
      storedRevision=await writeState(snapshot,{data:storedState,revision:storedRevision},replacement?.recoveryKey);
      storedState=snapshot;
    }catch(error){
      writeGeneration++;
      if(error.code==='PF_WRITE_CONFLICT'){
        try{
          const latest=await readState();
          storedState=latest.data;
          storedRevision=latest.revision;
        }catch{/* Keep the last confirmed state and require another revision check. */}
      }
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
  });
  writeQueue=job.catch(()=>{});
  return job;
}

async function save() {
  s.categories=categoryList();
  try{
    await enqueueState(structuredClone(s));
    return true;
  }catch(error){
    pfAlert(error.message);
    return false;
  }
}

function replaceState(next, previous, recoveryKey) {
  return enqueueState(structuredClone(next),{previous:JSON.stringify(previous),recoveryKey});
}

const stateRequest=indexedDB.open(demoMode?'ProjektFinanzen_TEST_DEMO':'ProjektFinanzen_TEST',2);
let firstDatabaseOpen=false;
stateRequest.onupgradeneeded=event=>{
  if(event.oldVersion===0){
    firstDatabaseOpen=true;
    stateRequest.result.createObjectStore('state');
  }
};
stateRequest.onblocked=()=>pfAlert('Bitte andere Fenster und Homescreen-Instanzen von ProjektFinanzen schließen. Die Datenbank-Aktualisierung wartet.');
stateRequest.onerror=()=>pfAlert('Datenbank nicht verfügbar. Falls ein Update installiert wurde, die App neu laden.');
stateRequest.onsuccess=async()=>{
  db=stateRequest.result;
  db.onversionchange=()=>{db.close();pfAlert('Die Datenbank wird in einem anderen Fenster aktualisiert. Bitte diese Seite neu laden.');};
  try{
    if(document.readyState==='loading')await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
    let initial=await readState();
    if(demoMode && initial.data===undefined){
      try{await writeState(demoSeed(),initial)}catch(error){
        if(error.code!=='PF_WRITE_CONFLICT')throw error;
      }
      initial=await readState();
    }
    if(initial.data!==undefined)assertStateContext(initial.data);
    storedState=initial.data;
    storedRevision=initial.revision;
    s=structuredClone(storedState ?? emptyState());
    updateStateView();
    recProcess();
    const welcomed=!demoMode && typeof welcomeOnStartup==='function' && welcomeOnStartup(firstDatabaseOpen);
    if(!demoMode && !welcomed && typeof backupStartup==='function' && backupHasData())backupStartup();
  }catch{
    pfAlert('Datenbank konnte nicht gelesen werden.');
  }
};
