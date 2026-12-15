const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {createHash} = require('node:crypto');
const os = require('node:os');
const {join} = require('node:path');
const {chromium,webkit} = require('playwright');

const root = process.env.PF_LAB_ROOT || '/workspace/pf-0812-fort';
const run = join(root,'run');
const base = process.env.PF_LAB_URL || 'http://127.0.0.1:3862';
const engine = process.env.PF_ENGINE || 'Chromium';
const browserType = engine==='WebKit' ? webkit : chromium;
const launch = engine==='WebKit' ? {executablePath:process.env.WEBKIT_WRAPPER} :
 {executablePath:process.env.CHROMIUM_EXECUTABLE || '/usr/bin/chromium', args:['--no-sandbox']};
// Versionskette: Altstand 0.8.11, Ziel = Version des Kandidaten, danach zwei simulierte Folgeversionen.
const target = process.env.PF_TARGET || require('node:fs').readFileSync(join(__dirname,'..','release.js'),'utf8').match(/version:'([\d.]+)'/)[1];
const bump = n => target.split('.').map(Number).map((x,i)=>i===2?x+n:x).join('.');
const V = {target, next1:bump(1), next2:bump(2)};
const readNotice = 'qa-bereits-gelesen';
const errors = [];
const runId = (process.env.PF_LAB_RUN || '').replace(/[^a-zA-Z0-9]/g,'');
const testFilter = new RegExp(process.env.PF_TEST_FILTER || '.');
const marker = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR9sAAAAASUVORK5CYII=';
const data = {version:1, projects:[{id:'p',name:'Synthetische Werkstatt',budget:{cents:10000,mode:'own',period:'total'}},
 {id:'child',name:'Synthetischer Innenausbau',parent:'p'}], entries:[{id:'e',project:'child',date:'2025-03-05',desc:'Montage',
 cat:'Material',kind:'Ausgabe',cents:1879,company:'Beispielfirma',receipts:[{name:'Probe.png',data:marker}]}],
 categories:[{name:'Material'}], companies:['Beispielfirma']};
let browser;
async function test(id, fn) {
 if (!testFilter.test(id)) return;
 try { await fn(); console.log('PASS',id,engine); }
 catch(error) { errors.push(id); console.error('FAIL',id,engine,error); }
}
async function set(scope, root, overrides = {}) {
 const file = join(run,scope+'.json');
 await fs.writeFile(file+'.tmp',JSON.stringify({root,...overrides}));
 await fs.rename(file+'.tmp',file);
}
const scopeURL = scope => base+'/'+scope+'/';
const chosen = (scenario = 'test') => join(root,process.env['PF_'+scenario.toUpperCase()+'_BUILD'] || scenario+'-v4');
const legacy = scenario => join(root,'old-'+scenario);

async function expectVersion(p, wanted) {
 await p.waitForFunction(wanted=>typeof s!=='undefined' && s && APP_RELEASE.version===wanted &&
  Boolean(navigator.serviceWorker.controller),wanted,{timeout:45_000});
}
async function seed(p) {
 await p.evaluate(async ({fixture,readNotice})=>{
  if(!$('welcome').hidden)$('welcomeStart').click();
  backupSet({...backupSettings(),days:0,internalEnabled:false,internalProtection:false});
  const profile=RELEASE_PROFILE, pref=profile.settingsPrefix;
  for (const [k,v] of Object.entries({
   [profile.theme]:'dark',[pref+'palette']:'prism',[pref+'font-size']:'xl',[pref+'show-budgets']:'false',
   [pref+'sortDate']:'desc',[pref+'grouping']:'none',[profile.favorites]:'[]',[profile.authorName]:'Synthetisches Profil',
   [profile.autoUpdate]:'off',[pref+'icon-confirmed']:'4'
  })) localStorage.setItem(k,v);
  const notices=JSON.parse(localStorage.getItem(profile.messageKey)||'null')||{items:[],legacy:[],read:[]};
  notices.read=[...new Set([...notices.read,readNotice])];
  localStorage.setItem(profile.messageKey,JSON.stringify(notices));
  await replaceState(fixture,s);
  const marker = await runInternalBackup('manual');
  document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
 },{fixture:data,readNotice});
 await p.waitForFunction(()=>!internalBackupBusy);
}
async function read(p) {
 return p.evaluate(async ()=>{
  const preferences=snapshotPreferences();
  const iconKey=RELEASE_PROFILE.settingsPrefix+'icon-confirmed';
  const iconValue=localStorage.getItem(iconKey);
  if(iconValue!==null)preferences[iconKey]=iconValue;
  const readNotices=JSON.parse(preferences[RELEASE_PROFILE.messageKey]||'null')?.read||[];
  delete preferences[RELEASE_PROFILE.messageKey];
  return {state:await readState(),preferences,readNotices,points:await readInternal(internalIndexKey)||[]};
 });
}
async function compare(p, prev, count = 0) {
 const after = await read(p);
 assert.deepEqual(after.state,prev.state);
 assert.deepEqual(after.preferences,prev.preferences);
 assert(prev.readNotices.every(id=>after.readNotices.includes(id)),'Vorhandener Lesestatus ging verloren.');
 assert.equal(after.points.length,prev.points.length+count);
 assert.deepEqual(after.points.slice(count),prev.points);
 if (count) {
  const snapshot = await p.evaluate(async ()=>{
   const row = (await readInternal(internalIndexKey))[0];
   const stored = await readInternal(row.id);
   const external = await backupRead(stored.payload);
   return {reason:row.reason, data:external.v, verified:external.verified, settings:external.preferences};
  });
  assert.equal(snapshot.reason,'update'); assert.equal(snapshot.verified,true);
  assert.deepEqual(snapshot.data,prev.state.data);
  const noticeKey=await p.evaluate(()=>RELEASE_PROFILE.messageKey);
  const savedReadNotices=JSON.parse(snapshot.settings[noticeKey]||'null')?.read||[];
  assert(prev.readNotices.every(id=>savedReadNotices.includes(id)),'Lesestatus fehlt im Wiederherstellungspunkt.');
  delete snapshot.settings[noticeKey];
  assert.deepEqual(snapshot.settings,prev.preferences);
 }
 return after;
}
async function enter(p, scope, scenario = 'test', overrides = {}) {
 const {legacyCacheLost,...serverOptions}=overrides;
 const old = scenario==='test'?'0.8.11':'0.8.5';
 const start = scopeURL(scope);
 await set(scope,legacy(scenario));
 await p.goto(start);
 await expectVersion(p,old);
 await seed(p);
 const original=await read(p);
 assert(original.state.data?.entries.some(entry=>entry.id==='e'),'Ausgangsbestand im Altprogramm fehlt.');
 if(legacyCacheLost)await p.evaluate(async()=>{
  const cache=await caches.open(RELEASE_PROFILE.cache+APP_RELEASE.version);
  const url=new URL('release.js',location.href);
  await cache.delete(url);
  if(await cache.match(url))throw Error('Der simulierte Verlust der alten Versionsdatei ist nicht wirksam.');
 });
 await set(scope,chosen(scenario),serverOptions);
 await p.goto(start+'aktualisieren.html');
 await p.locator('#transitionStart').click({timeout:45_000});
 await expectVersion(p,old);
 await compare(p,original);
}
async function ui(p) { await p.evaluate(()=>pfOpenUpdate()); }
async function check(p, display = true) {
 await ui(p);
 const button=p.locator('#checkUpdate');
 await button.click();
 if (display) await p.locator('#applyUpdate').waitFor({timeout:45_000});
}
async function newPage(suffix, fn) {
 const ctx = await browser.newContext({acceptDownloads:true,timezoneId:'UTC'});
 const scope = runId+engine.toLowerCase()+suffix;
 try {
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  try { await fn(page,ctx,scope); }
  catch (error) {
   const current=ctx.pages().at(-1);
   console.error(scope,{url:current?.url(),details:await current?.evaluate(()=>({
    status:document.querySelector('#checkStatus,#transitionStatus')?.textContent,
    storage:document.querySelector('#storageStatusText')?.textContent,
    body:document.body.innerText.slice(0,320)
   })).catch(()=>null)});
   if (current) await current.screenshot({path:join(root,'qa',scope+'-failed.png'),timeout:5000}).catch(()=>{});
   throw error;
  }
 } finally { await ctx.close(); }
}

(async()=>{
 browser=await browserType.launch(launch);
 try {
 const releases = JSON.parse(await fs.readFile(join(chosen(),'lab-versions.json')));
 const [first,second,third] = releases.candidates;
 await test('UP01–UP06 Bestand TEST, Später, neuer Infrastruktur-Worker und drei Versionswechsel',()=>newPage('chain',async(p,ctx,scope)=>{
  await enter(p,scope);
  const original=await read(p);
  assert(original.readNotices.includes(readNotice),'Synthetischer Lesestatus fehlt im Ausgangsstand.');
  assert.equal(original.state.data.entries[0].receipts[0].data,marker);
  await check(p);
  assert.match(await p.locator('#availableVersion').textContent(),new RegExp(V.target.replaceAll(".","\\.")));
  const attempted = scopeURL(scope)+'pf-app/'+first.id+'/index.html';
  await p.goto(attempted);
  await expectVersion(p,'0.8.11');
  await check(p);
  await p.locator('#updateLater').click();
  await p.close();
  p=await ctx.newPage();
  await p.goto(scopeURL(scope));
  await expectVersion(p,'0.8.11');
  await set(scope,chosen(),{worker:'sw.js'});
  await p.evaluate(async()=> {
   const registration = await navigator.serviceWorker.getRegistration();
   const controller = navigator.serviceWorker.controller;
   const control = new Promise((resolve,reject) => {
    const timer = setTimeout(()=>reject(Error('Infrastrukturwechsel ohne beobachteten Controllerwechsel.')),15_000);
    const changed = () => {
     if (!navigator.serviceWorker.controller || navigator.serviceWorker.controller===controller) return;
     clearTimeout(timer);
     navigator.serviceWorker.removeEventListener('controllerchange',changed);
     resolve();
    };
    navigator.serviceWorker.addEventListener('controllerchange',changed);
   });
   await registration.update();
   await control;
  });
  await p.goto(scopeURL(scope));
  await expectVersion(p,'0.8.11');
  await compare(p,original);
  let snapshot=original;
  for (const [i,target] of releases.candidates.entries()) {
   await set(scope,chosen(),{target:target.id});
   await check(p);
   if (i===1) await set(scope,chosen(),{target:third.id});
   await p.locator('#applyUpdate').click();
   await expectVersion(p,target.version);
   snapshot=await compare(p,snapshot,1);
   const confirmation=await p.evaluate(()=>document.getElementById('checkStatus').textContent);
   assert.match(confirmation,/abgeschlossen/);
  }
  await set(scope,join(root,'unavailable-program-server'));
  await p.goto(scopeURL(scope),{waitUntil:'domcontentloaded'});
  await expectVersion(p,V.next2);
  await compare(p,snapshot);
 }));
 await test('UP26 Interne Sicherungen werden nach dem Update auf das Limit begrenzt, die Update-Sicherung bleibt',()=>newPage('trim',async(p,ctx,scope)=>{
  await enter(p,scope,'test');
  await p.evaluate(async()=>{
   backupSet({...backupSettings(),internalEnabled:true,internalLimit:10});
   for(let i=0;i<5;i++)await runInternalBackup('manual');
   backupSet({...backupSettings(),internalLimit:5});
  });
  const before=await p.evaluate(()=>readInternal(internalIndexKey));
  assert(before.length>=6,'Ausgangslage: mehr Sicherungen als das Limit, ist '+before.length);
  const oldest=before.at(-1).id;
  await check(p);
  await p.locator('#applyUpdate').click();
  await expectVersion(p,V.target);
  await p.waitForFunction(async()=>(await readInternal(internalIndexKey)).length<=5,null,{timeout:20_000});
  const after=await p.evaluate(()=>readInternal(internalIndexKey));
  assert.equal(after.length,5);
  assert.equal(after[0].reason,'update','Die Update-Sicherung ist die neueste und bleibt erhalten.');
  assert(!after.some(row=>row.id===oldest),'Die älteste Sicherung wurde entfernt.');
  const stored=await p.evaluate(id=>readInternal(id).then(x=>Boolean(x)),after[0].id);
  assert.equal(stored,true);
 }));
 await test('UP07 LIVE 0.8.5 auf gemeinsamen lokalen Build',()=>newPage('live',async(p,ctx,scope)=>{
  await enter(p,scope,'live');
  const snapshot=await read(p);
  assert.equal(await p.evaluate(()=>db.name),'ProjektFinanzen');
  await check(p);
  await p.locator('#applyUpdate').click();
  await expectVersion(p,V.target);
  await compare(p,snapshot,1);
  const manifest=await p.locator('link[rel=manifest]').getAttribute('href');
  assert.equal(new URL(manifest,p.url()).href,scopeURL(scope)+'manifest.json');
 }));
 await test('UP24 Bekannter Altworker bei fehlendem Cache-Nachweis hält den Altstand',()=>newPage('lostlegacycache',async(p,ctx,scope)=>{
  await enter(p,scope,'test',{legacyCacheLost:true});
  const original=await read(p);
  await check(p);
  await p.locator('#updateLater').click();
  await p.goto(scopeURL(scope));
  await expectVersion(p,'0.8.11');
  await compare(p,original);
 }));
 await test('UP25 Mitternacht erzeugt keinen Entwurf und ein geändertes Datum bleibt geschützt',()=>newPage('midnight',async(p,ctx,scope)=>{
  await enter(p,scope);
  const original=await read(p);
  await check(p);
  await p.locator('#applyUpdate').click();
  await expectVersion(p,V.target);
  const previous=await compare(p,original,1);
  await p.clock.setFixedTime(new Date('2027-01-03T23:59:30Z'));
  await p.evaluate(()=>resetBooking());
  const date=await p.locator('#date').inputValue();
  await p.clock.setFixedTime(new Date('2027-01-04T00:01:00Z'));
  assert.notEqual(await p.evaluate(()=>recToday()),date);
  assert.equal(await p.locator('#date').inputValue(),date);
  assert.equal(await p.evaluate(()=>hasBookingDraft()),false);
  await set(scope,chosen(),{target:second.id});
  await check(p);
  await p.evaluate(()=>{$('date').value='2027-01-02';});
  assert.equal(await p.evaluate(()=>hasBookingDraft()),true);
  await p.locator('#applyUpdate').click();
  await p.waitForFunction(()=>$('updateBlock')&&!$('updateBlock').hidden&&/Entwurf/.test($('updateBlock').textContent));
  await expectVersion(p,V.target);
  assert.equal(await p.locator('#date').inputValue(),'2027-01-02');
  await compare(p,previous);
  await p.evaluate(()=>resetBooking());
  await p.locator('#applyUpdate').click();
  await expectVersion(p,V.next1);
  await compare(p,previous,1);
 }));
 await test('UP08–UP10 Download fehlt, verändert und offline; Bestand bleibt gepinnt',()=>newPage('download',async(p,ctx,scope)=>{
  const stopped='pf-artifacts/'+first.id+'/state.js.pfdata';
  await enter(p,scope,'test',{missing:stopped});
  const snapshot=await read(p);
  await check(p,false);
  await p.waitForFunction(()=>/datei fehlt/.test($('checkStatus').textContent));
  await set(scope,chosen(),{broken:stopped});
  await check(p,false);
  await p.waitForFunction(()=>/datei beschädigt/.test($('checkStatus').textContent));
  await expectVersion(p,'0.8.11');
  await compare(p,snapshot);
  await set(scope,chosen());
  await check(p);
  await set(scope,join(root,'unavailable-program-server'));
  await p.goto(scopeURL(scope),{waitUntil:'domcontentloaded'});
  await expectVersion(p,'0.8.11');
  await compare(p,snapshot);
  await set(scope,chosen());
  await check(p);
 }));
 await test('UP11–UP12 Quotenfehler und beschädigte Sicherung',()=>newPage('backup',async(p,ctx,scope)=>{
  await enter(p,scope);
  const snapshot=await read(p);
  for (const fault of ['quota','damage']) {
   await check(p);
   await p.evaluate(fault=>{
    const add=IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add=function(value,key){
     IDBObjectStore.prototype.add=add;
     if (value?.meta?.reason==='update') {
      if (fault==='quota') throw new DOMException('QA quota','QuotaExceededError');
      value.payload+=' QA';
     }
     return add.call(this,value,key);
    };
   },fault);
   await p.locator('#applyUpdate').click();
   await p.waitForFunction(()=>/aus Sicherheitsgründen nicht durchgeführt/.test($('checkStatus').textContent));
   await expectVersion(p,'0.8.11');
   const actual = await read(p);
   assert.deepEqual(actual.state,snapshot.state);
   assert.deepEqual(actual.preferences,snapshot.preferences);
   assert.deepEqual(actual.points,snapshot.points);
  }
 }));
 await test('UP13–UP14 Mehrere Tabs und ungespeicherter Entwurf',()=>newPage('parallel',async(p,ctx,scope)=>{
  await enter(p,scope);
  const snapshot=await read(p);
  const other=await ctx.newPage();
  await other.goto(scopeURL(scope));
  await expectVersion(other,'0.8.11');
  await check(p);
  await p.locator('#applyUpdate').click();
  await p.waitForFunction(()=>/weiteren ProjektFinanzen-Fenster/.test($('checkStatus').textContent));
  await compare(p,snapshot);
  await other.close();
  await p.evaluate(()=>showPage('new'));
  await p.locator('#desc').fill('Entwurf schützen');
  await check(p);
  await p.locator('#applyUpdate').click();
  await p.waitForFunction(()=>$('updateBlock')&&!$('updateBlock').hidden&&/Entwurf/.test($('updateBlock').textContent));
  assert.equal(await p.locator('#desc').inputValue(),'Entwurf schützen');
  await compare(p,snapshot);
 }));
 await test('UP15 Freigegebener Cache fehlt, Reparatur lädt nur denselben Stand',()=>newPage('cache',async(p,ctx,scope)=>{
  await enter(p,scope);
  await check(p);
  await p.evaluate(async()=>{
   const base = location.pathname.split('/pf-app/')[0]+'/';
   const active = location.pathname.split('/pf-app/')[1].split('/')[0];
   await new Promise((resolve,reject)=>{
    const open=indexedDB.open('pf-release:'+base+':program');
    open.onsuccess=()=>{
     const connection=open.result;
     const tx=connection.transaction('files','readwrite');
     tx.objectStore('files').delete(active+'/index.html');
     tx.oncomplete=()=>{connection.close();resolve();};
     tx.onabort=()=>reject(tx.error);
    };
    open.onerror=()=>reject(open.error);
   });
  });
  await p.goto(scopeURL(scope));
  await p.getByText('Die freigegebene App-Fassung ist in diesem Browser nicht vollständig verfügbar.').waitFor();
  await p.getByRole('link',{name:/Aktualisierung und Wiederherstellung öffnen/}).click();
  await p.locator('#transitionRepair').click({timeout:45_000});
  await p.waitForFunction(()=>document.querySelector('#transitionStatus').textContent.includes('wieder verfügbar'));
  await p.locator('#transitionStart').click();
  await expectVersion(p,'0.8.11');
 }));
 await test('UP16 Zustimmung abgebrochen, nach Browserneustart Altversion',async()=>{
  const dir=await fs.mkdtemp(join(os.tmpdir(),'pf-consent-'));
  const scope=runId+engine.toLowerCase()+'restart';
  const context=()=>browserType.launchPersistentContext(dir,launch);
  let ctx=await context();
  try {
   let p=ctx.pages()[0]||await ctx.newPage();
   await enter(p,scope);
   const snapshot=await read(p);
   await check(p);
   await p.evaluate(id=>{
    // Keep the genuine click and recorded consent; let the browser close before the write.
    pfCreateUpdateBackup=async()=>{ window.qaConsentReached=true; return new Promise(()=>{}); };
   },first.id);
   await p.locator('#applyUpdate').click({noWaitAfter:true});
   await p.waitForFunction(()=>window.qaConsentReached);
   await ctx.close();
   ctx=await context();
   p=ctx.pages()[0]||await ctx.newPage();
   await p.goto(scopeURL(scope));
   await expectVersion(p,'0.8.11');
   await compare(p,snapshot);
  } finally { await ctx.close(); }
 });
 await test('UP17 Abbruch während der Aktivierung',()=>newPage('interrupted',async(p,ctx,scope)=>{
  await ctx.addInitScript(()=>{
   if (!new URL(location.href).searchParams.has('pf-update')) return;
   const open=IDBFactory.prototype.open;
   IDBFactory.prototype.open=function(name,...args){
    const req=open.call(this,name,...args);
    if(name==='ProjektFinanzen_TEST'){ window.qaTrialPaused=true; return {}; }
    return req;
   };
  });
  await enter(p,scope);
  const snapshot=await read(p);
  await check(p);
  await p.locator('#applyUpdate').click();
  await p.waitForFunction(()=>window.qaTrialPaused);
  await p.close();
  p=await ctx.newPage();
  await p.goto(scopeURL(scope));
  await expectVersion(p,'0.8.11');
  await compare(p,snapshot,1);
 }));
 if (process.env.PF_BAD_BUILD) await test('UP18 Fehlerhafte Zielanwendung bleibt nach Probe gesperrt',()=>newPage('badboot',async(p,ctx,scope)=>{
  const bad = join(root,process.env.PF_BAD_BUILD);
  await enter(p,scope);
  const snapshot=await read(p);
  await set(scope,bad);
  await check(p);
  await p.getByRole('button',{name:'Jetzt aktualisieren'}).click();
  await p.waitForFunction(()=>document.querySelector('#storageStatusText')?.textContent.includes('Die App wurde nicht aktiviert.'));
  await p.locator('#storageRetry').click();
  await expectVersion(p,'0.8.11');
  await compare(p,snapshot,1);
 }));
 await test('UP19 Schema 1 bleibt unverändert und ist als externe Datensicherung lesbar',()=>newPage('schemaone',async(p,ctx,scope)=>{
  await p.goto(base+'/observer');
  await p.evaluate(data=>new Promise((resolve,reject)=>{
   const open=indexedDB.open('ProjektFinanzen_TEST',1);
   open.onupgradeneeded=()=>open.result.createObjectStore('state');
   open.onsuccess=()=>{
    const db=open.result, tx=db.transaction('state','readwrite');
    tx.objectStore('state').add(data,'main');
    tx.oncomplete=()=>{db.close();resolve();};
    tx.onabort=()=>reject(tx.error);
   };
  }),data);
  await set(scope,chosen());
  await p.goto(scopeURL(scope)+'aktualisieren.html');
  await p.locator('#legacyMigration').waitFor();
  await p.locator('summary').click();
  const next=p.waitForEvent('download');
  await p.locator('#transitionExport').click();
  const archive=JSON.parse(await fs.readFile(await (await next).path(),'utf8'));
  assert.equal(archive.sha256,createHash('sha256').update(archive.payload).digest('hex'));
  assert.deepEqual(JSON.parse(archive.payload).data,data);
  assert.equal(await p.locator('#transitionStart').isVisible(),false);
  assert.equal(await p.locator('#legacyMigrate').isDisabled(),true);
  const check=await p.evaluate(()=>new Promise((resolve,reject)=>{
   const open=indexedDB.open('ProjektFinanzen_TEST');
   open.onerror=()=>reject(open.error);
   open.onsuccess=()=>{
    const db=open.result, tx=db.transaction('state'), store=tx.objectStore('state');
    const main=store.get('main'), keys=store.getAllKeys();
    tx.oncomplete=()=>{resolve({version:db.version,main:main.result,keys:keys.result});db.close();};
   };
  }));
  assert.deepEqual(check,{version:1,main:data,keys:['main']});
 }));
 await test('UP20 Wiederherstellung des Update-Punkts einschließlich Beleg',()=>newPage('restore',async(p,ctx,scope)=>{
  await enter(p,scope);
  const snapshot=await read(p);
  await check(p);
  await p.locator('#applyUpdate').click();
  await expectVersion(p,V.target);
  await compare(p,snapshot,1);
  await p.evaluate(async()=>{
   await replaceState({...s,entries:[]},s);
   const id=(await readInternal(internalIndexKey)).find(row=>row.reason==='update').id;
   void restoreInternalBackup(id);
  });
  const dialog=p.locator('dialog[open]').last();
  await dialog.getByRole('button',{name:'Daten ersetzen'}).click();
  await p.waitForFunction(()=>s?.entries[0]?.id==='e');
  assert.deepEqual((await read(p)).state.data,snapshot.state.data);
  const reasons=(await read(p)).points.map(point=>point.reason);
  assert(reasons.includes('update')&&reasons.includes('beforeRestore'));
 }));
 await test('UP21 Journalverlust und Infrastrukturwechsel ohne stillen Rücksprung',()=>newPage('journal',async(p,ctx,scope)=>{
  await enter(p,scope);
  await check(p);
  await p.locator('#applyUpdate').click();
  await expectVersion(p,V.target);
  const snapshot=await read(p);
  await p.goto(base+'/observer');
  await p.evaluate(path=>new Promise((resolve,reject)=>{
   const request=indexedDB.deleteDatabase('pf-release:'+path+':journal');
   request.onsuccess=resolve;
   request.onerror=()=>reject(request.error);
  }),new URL(scopeURL(scope)).pathname);
  let response=await p.goto(scopeURL(scope));
  assert.equal(response.status(),503);
  await set(scope,chosen(),{worker:'sw.js'});
  await p.evaluate(async()=>{
   const registration=await navigator.serviceWorker.getRegistration();
   await Promise.race([
    new Promise((resolve,reject)=>{
     registration.addEventListener('updatefound',()=>{
      const worker=registration.installing;
      const inspect=()=>{
       if(worker.state==='redundant')resolve();
       if(worker.state==='activated')reject(Error('Infrastruktur darf keine Standardfreigabe rekonstruieren.'));
      };
      worker.addEventListener('statechange',inspect);
      inspect();
     },{once:true});
     registration.update().catch(reject);
    }),
    new Promise((_,reject)=>setTimeout(()=>reject(Error('Ergebnis des Infrastrukturwechsels fehlt.')),20_000))
   ]);
  });
  await p.goto(scopeURL(scope)+'aktualisieren.html');
  assert.equal(await p.locator('#transitionStart').isVisible(),false);
  await p.locator('summary').click();
  const next=p.waitForEvent('download');
  await p.locator('#transitionExport').click();
  const archive=JSON.parse(await fs.readFile(await (await next).path(),'utf8'));
  assert.equal(archive.sha256,createHash('sha256').update(archive.payload).digest('hex'));
  assert.deepEqual(JSON.parse(archive.payload).data,snapshot.state.data);
  response=await p.goto(scopeURL(scope));
  assert.equal(response.status(),503);
 }));
 await test('UP22 Verbindungsabbruch während einer Programmdatei',()=>newPage('transport',async(p,ctx,scope)=>{
  const truncated='pf-artifacts/'+first.id+'/vendor/tesseract/worker.min.js.pfdata';
  await enter(p,scope,'test',{truncated});
  const snapshot=await read(p);
  await check(p,false);
  await p.waitForFunction(()=>!$('checkStatus').hidden&&$('checkStatus').textContent.length>0,null,{timeout:35000});
  assert.equal(await p.locator('#applyUpdate').isVisible(),false);
  await expectVersion(p,'0.8.11');
  await compare(p,snapshot);
  await set(scope,chosen());
  await check(p);
  assert.equal(await p.locator('#applyUpdate').isVisible(),true);
  await compare(p,snapshot);
 }));
 await test('UP23 Änderung nach Sicherung verhindert überholte Freigabe',()=>newPage('revision',async(p,ctx,scope)=>{
  await enter(p,scope);
  const witness=await ctx.newPage();
  await witness.goto(base+'/observer');
  await check(p);
  await p.evaluate(()=>{
   const prepare=pfCreateUpdateBackup;
   pfCreateUpdateBackup=async()=>{
    const proof=await prepare();
    window.qaSaved=proof.backup;
    await new Promise(resolve=>{window.qaResume=resolve;});
    return proof;
   };
  });
  await p.locator('#applyUpdate').click();
  await p.waitForFunction(()=>Boolean(window.qaSaved));
  await witness.evaluate(()=>new Promise((resolve,reject)=>{
   const open=indexedDB.open('ProjektFinanzen_TEST');
   open.onerror=()=>reject(open.error);
   open.onsuccess=()=>{
    const db=open.result, tx=db.transaction('state','readwrite'), store=tx.objectStore('state');
    const req=store.get('main');
    req.onsuccess=()=>{
     const state=req.result;
     state.entries[0].desc='Parallel bestätigte Buchung';
     store.put(state,'main');
     store.put('qa-parallel-revision','revision');
    };
    tx.oncomplete=()=>{db.close();resolve();};
    tx.onabort=()=>reject(tx.error);
   };
  }));
  await p.evaluate(()=>window.qaResume());
  await p.waitForFunction(()=>/nicht mehr aktuell|haben sich geändert/.test($('checkStatus').textContent));
  assert.doesNotMatch(await p.locator('#checkStatus').textContent(),/deine Daten bleiben erhalten/i);
  await witness.close();
  await p.goto(scopeURL(scope));
  await expectVersion(p,'0.8.11');
  const current=await read(p);
  assert.equal(current.state.revision,'qa-parallel-revision');
  assert.equal(current.state.data.entries[0].desc,'Parallel bestätigte Buchung');
  assert.equal(current.state.data.entries[0].receipts[0].data,marker);
 }));
 } finally { await browser.close(); }
 if(errors.length){console.error(errors.length,'Prüfgruppen fehlgeschlagen');process.exitCode=1;}
})().catch(error=>{console.error(error);process.exitCode=1});
