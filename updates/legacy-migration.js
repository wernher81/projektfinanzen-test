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
