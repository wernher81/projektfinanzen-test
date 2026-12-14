const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {join} = require('node:path');
const {gunzipSync} = require('node:zlib');
const {createHash} = require('node:crypto');
const {chromium,webkit} = require('playwright');
const {main,preferences,oldMetadata,existingArchive,seedSchemaOne} = require('./fixtures/schema-one.cjs');
const root = process.env.PF_LAB_ROOT || '/workspace/pf-0812-abschluss';
const base = process.env.PF_LAB_URL || 'http://127.0.0.1:3868';
const engine = process.env.PF_ENGINE || 'Chromium';
const scope = 'migration'+engine.toLowerCase();
const url = base+'/'+scope+'/';
const build = process.env.PF_TEST_BUILD || 'test-lab3';
async function snapshot(page) {
 return page.evaluate(()=>new Promise((resolve,reject)=>{
  const open=indexedDB.open('ProjektFinanzen_TEST');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result, tx=db.transaction('state'), store=tx.objectStore('state');
   const keys=store.getAllKeys(), records=store.getAll();
   tx.oncomplete=()=>{
    const result={version:db.version,entries:Object.fromEntries(keys.result.map((key,i)=>{
     const item=records.result[i];
     return [key,item?.payload instanceof ArrayBuffer?{...item,payload:Array.from(new Uint8Array(item.payload))}:item];
    }))};
    db.close();resolve(result);
   };
  };
 }));
}
(async()=>{
 const configure=directory=>fs.writeFile(join(root,'run',scope+'.json'),JSON.stringify({root:join(root,directory)}));
 await configure('old-test');
 const b=await (engine==='WebKit'?webkit:chromium).launch(engine==='WebKit'?
  {executablePath:process.env.WEBKIT_WRAPPER}:{executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const c=await b.newContext({acceptDownloads:true});
  const p=await c.newPage();
  await p.goto(base+'/observer');
  await p.evaluate(async url=>{
   const registration=await navigator.serviceWorker.register(url+'sw.js');
   await new Promise((resolve,reject)=>{
    if(registration.active?.state==='activated')return resolve();
    const worker=registration.installing||registration.waiting||registration.active;
    const check=()=>{
     if(worker.state==='activated')resolve();
     if(worker.state==='redundant')reject(Error('Alt-Worker wurde nicht installiert.'));
    };
    worker.addEventListener('statechange',check);
    check();
   });
  },url);
  await seedSchemaOne(p);
  const old=await snapshot(p);
  assert.equal(old.version,1);
  assert.deepEqual(old.entries.main,main);
  await configure(build);
  await p.goto(url+'aktualisieren.html');
  await p.locator('#legacyMigration').waitFor({timeout:60_000});
  await p.locator('#transitionStatus').getByText(/Freigegebene App-Version: 0\.8\.11/).waitFor({timeout:60_000});
  assert.equal(await p.locator('#legacyMigrate').isDisabled(),true);
  const next=p.waitForEvent('download');
  await p.locator('#legacyExport').click();
  const file=await fs.readFile(await (await next).path());
  const exportObject=JSON.parse(file);
  assert.equal(exportObject.sha256,createHash('sha256').update(exportObject.payload).digest('hex'));
  const checkArchive=await p.evaluate(async bytes=>{
   const restored=await legacyUnpack(new TextDecoder().decode(new Uint8Array(bytes)),'ProjektFinanzen_TEST');
   const point=restored.restored.get('internal-backups:review-existing');
   return {main:restored.main,preferences:restored.preferences,compressed:Array.from(new Uint8Array(point.payload))};
  },Array.from(file));
  assert.deepEqual(checkArchive.main,main);
  assert.deepEqual(checkArchive.preferences,preferences);
  assert.equal(gunzipSync(Buffer.from(checkArchive.compressed)).toString(),existingArchive);
  await p.locator('#legacyFile').setInputFiles({name:'verändert.json',mimeType:'application/json',
   buffer:Buffer.from(JSON.stringify({...exportObject,sha256:'invalid'}))});
  await p.locator('#legacyStatus').getByText(/ungültig|beschädigt/).waitFor();
  assert.equal(await p.locator('#legacyMigrate').isDisabled(),true);
  assert.deepEqual(await snapshot(p),old);
  console.log('PASS MIG01 vollständiger schreibgeschützter Export, gepacktes Altbackup und beschädigte Datei',engine);

  const pick=()=>p.locator('#legacyFile').setInputFiles({name:'Altarchiv.json',mimeType:'application/json',buffer:file});
  await pick();
  await p.locator('#legacyStatus').getByText('Altarchiv geprüft.',{exact:false}).waitFor();
  assert.deepEqual(await snapshot(p),old);
  // A second browser client may keep a database open outside the worker scope.
  const second=await c.newPage();
  await second.goto(base+'/observer');
  await second.evaluate(()=>new Promise((resolve,reject)=>{
   const open=indexedDB.open('ProjektFinanzen_TEST',1);
   open.onsuccess=()=>{window.qaKeep=open.result;resolve();};
   open.onerror=()=>reject(open.error);
  }));
  await p.locator('#legacyMigrate').click();
  await p.locator('#legacyStatus').getByText(/andere App-Instanz hält den Altbestand geöffnet/).waitFor({timeout:60_000});
  await second.evaluate(()=>window.qaKeep.close()); await second.close();
  assert.deepEqual(await snapshot(p),old);
  console.log('PASS MIG02 blockierte Übernahme, keine späte Mutation nach Schließen des Halters',engine);

  await p.reload();
  await p.locator('#legacyMigration').waitFor({timeout:60_000});
  await p.locator('#transitionStatus').getByText(/Freigegebene App-Version: 0\.8\.11/).waitFor({timeout:60_000});
  assert.equal(await p.locator('#legacyMigrate').isDisabled(),true);
  await pick();
  await p.locator('#legacyMigrate').click();
  await p.locator('#legacyStatus').getByText(/geprüft und abgeschlossen/).waitFor({timeout:60_000});
  const migrated=await snapshot(p);
  assert.equal(migrated.version,2);
  for (const [key,value] of Object.entries(old.entries)) if(key!=='internal-backups:index')assert.deepEqual(migrated.entries[key],value);
  assert.deepEqual(migrated.entries['internal-backups:index'].slice(1),[oldMetadata]);
  const fresh=migrated.entries[migrated.entries['legacy-migration'].backup];
  assert.equal(fresh.meta.reason,'migration');
  assert.equal(JSON.parse(fresh.payload).sha256,createHash('sha256').update(JSON.parse(fresh.payload).payload).digest('hex'));
  assert.deepEqual(JSON.parse(JSON.parse(fresh.payload).payload).data,main);
  assert.deepEqual(JSON.parse(JSON.parse(fresh.payload).payload).preferences,preferences);
  await p.locator('#transitionStart').click();
  await p.waitForFunction(()=>typeof s!=='undefined'&&s&&db.version===2);
  assert.deepEqual((await p.evaluate(()=>readState())).data,main);
  assert.deepEqual(await p.evaluate(keys=>Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)])),Object.keys(preferences)),preferences);
  console.log('PASS MIG03 Wiederaufnahme, transaktionaler Schemawechsel, vollständiger Vergleich und geprüfter Wiederherstellungspunkt',engine);
 }finally{await b.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
