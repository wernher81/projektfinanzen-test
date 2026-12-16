const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium, webkit, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.TEST_URL || 'http://127.0.0.1:3813/after/';
const key = process.env.PF_ENGINE || 'Chromium';
const results = [];
const nav = (p,id) => p.locator('nav [data-page="'+id+'"]').click();
const alert = p => p.locator('dialog[open].pf-dialog').last();
const snapshot = p => p.evaluate(async()=>{
 const keys=await new Promise((resolve,reject)=>{
  const request=db.transaction('state').objectStore('state').getAllKeys();
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
 return {keys,...await readState()};
});
const fixture = {
 version:1,
 projects:[{id:'p',name:'QA Prüfprojekt'}],
 entries:[{id:'e',desc:'Gesicherte Altbuchung',project:'p',cat:'Test',date:'2026-03-01',
  kind:'Ausgabe',cents:3574,receipt:null,receipts:[{name:'Testbeleg.pdf',data:'data:application/pdf;base64,JVBERi0xLjQK'}]}]
};
async function fault(page,type){
 await page.evaluate(type=>{
  const original=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(value,key){
   if(key!=='revision')return original.call(this,value,key);
   IDBObjectStore.prototype.put=original;
   this.transaction.addEventListener('abort',()=>{window.abortObserved=true},{once:true});
   if(type==='quota')throw new DOMException('Simulierter Quotenfehler beim letzten Schreibauftrag','QuotaExceededError');
   // The existing revision key forces an actual asynchronous request error.
   const request=this.add(value,key);
   request.addEventListener('error',()=>{window.requestError=request.error.name},{once:true});
   return request;
  };
 },type);
}
async function reloadAndVerify(p,before){
 await p.reload();
 await p.waitForFunction(()=>s?.version===1);
 const reminder=p.getByRole('button',{name:'Ohne Sicherung fortfahren',exact:true});
 if(await reminder.isVisible())await reminder.click();
 assert.deepEqual(await snapshot(p),before);
}
async function run(browser,id,fn){
 const c=await browser.newContext({...devices['iPhone 15 Pro Max'],acceptDownloads:true});
 const p=await c.newPage();p.setDefaultTimeout(15000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.goto(url);await p.waitForFunction(()=>s?.version===1&&navigator.serviceWorker.controller);
  await p.locator('#welcomeStart').click();
  await p.evaluate(async data=>{
   localStorage.setItem('pftest-backup-settings',JSON.stringify({days:0,internalEnabled:false}));
   await replaceState(data,s);
  },fixture);
  await p.waitForFunction(()=>!internalBackupBusy);
  const before=await snapshot(p);
  await fn(p,before);
  assert.deepEqual(errors,[]);
  results.push({id,status:'bestanden'});console.log('PASS',id);
 }catch(e){results.push({id,status:'fehlgeschlagen',detail:e.stack});console.error('FAIL',id,e.stack)}
 finally{await c.close()}
}
async function booking(browser,type){
 await run(browser,type==='quota'?'SF01 Quotenfehler bei Buchung':'SF02 Asynchroner Schreibfehler bei Buchung',async(p,before)=>{
  await nav(p,'new');
  await p.locator('#desc').fill('Neuer Entwurf');
  await p.locator('#amount').fill('12,34');
  await fault(p,type);
  await p.locator('#booking [type=submit]').click();
  const dialog=alert(p);
  await dialog.getByText(/Die Änderung wurde nicht gespeichert. Der bisherige Datenbestand ist erhalten/).waitFor();
  assert.match(await dialog.innerText(),type==='quota'?/Speicherplatz.*reicht nicht aus/:/Schreibvorgang konnte nicht abgeschlossen werden/);
  assert.equal(await p.evaluate(()=>window.abortObserved),true);
  if(type!=='quota')assert.equal(await p.evaluate(()=>window.requestError),'ConstraintError');
  assert.equal(await p.locator('#desc').inputValue(),'Neuer Entwurf');
  assert.equal(await p.locator('#amount').inputValue(),'12,34');
  assert.deepEqual(await snapshot(p),before);
  await dialog.getByRole('button',{name:'OK'}).click();
  await p.locator('#booking [type=submit]').click();
  await p.locator('#bookings').waitFor();
  const committed=await snapshot(p);
  assert.notEqual(committed.revision,before.revision);
  assert.deepEqual(committed.data.entries[0],before.data.entries[0]);
  assert.equal(committed.data.entries[1].cents,1234);
  await reloadAndVerify(p,committed);
 });
}
(async()=>{
 const b=key==='WebKit'?await webkit.launch({executablePath:process.env.WEBKIT_WRAPPER})
  :await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  await booking(b,'quota');
  await booking(b,'request');
  await run(b,'SF03 Quotenfehler bei Backup-Wiederherstellung',async(p,before)=>{
   const payload=await p.evaluate(()=>backupPack({...s,entries:[]}));
   await nav(p,'settings');
   await p.locator('#moreMenu').getByRole('button',{name:'Datensicherung',exact:true}).click();
   await p.locator('#restore').setInputFiles({name:'QA-Backup.json',mimeType:'application/json',buffer:Buffer.from(payload)});
   await alert(p).locator('.pf-dialog-actions button:not(.pf-cancel)').first().click();
   await alert(p).getByText(/Sicherheitskopie wurde zum Speichern angeboten/).waitFor();
   await fault(p,'quota');
   await alert(p).locator('.pf-dialog-actions button:not(.pf-cancel)').first().click();
   await alert(p).getByText(/Wiederherstellung fehlgeschlagen:.*Speicherplatz.*nicht gespeichert/s).waitFor();
   assert.equal(await p.evaluate(()=>window.abortObserved),true);
   assert.deepEqual(await snapshot(p),before,'Zustand, Revision und Recovery-Schlüssel müssen unverändert sein');
   await alert(p).getByRole('button',{name:'OK'}).click();
   await reloadAndVerify(p,before);
  });
 }finally{
  await b.close();await fs.writeFile(__dirname+'/schreibfehler-'+key+'.json',JSON.stringify(results,null,2));
  if(results.some(r=>r.status!=='bestanden'))process.exitCode=1;
 }
})().catch(error=>{console.error(error);process.exitCode=1});
