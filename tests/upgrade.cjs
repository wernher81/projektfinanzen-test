const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium,webkit,devices}=require('playwright');
const engine=process.env.PF_ENGINE||'Chromium';
const location=(process.env.PF_STAGE_ROOT||'/workspace/pf-0811/serve')+'/transition-'+engine;
const url=(process.env.PF_STAGE_URL||'http://127.0.0.1:3813')+'/transition-'+engine+'/';
async function route(name){
 await fs.unlink(location).catch(()=>{});
 await fs.symlink(name,location);
}
(async()=>{
 const browser=engine==='WebKit'?await webkit.launch({executablePath:process.env.WEBKIT_WRAPPER}):await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 for(const fault of [false,true]){
  const context=await browser.newContext({...devices['iPhone SE']});
  try{
   await route('before');
   const p=await context.newPage();p.setDefaultTimeout(16000);
   await p.goto(url);await p.waitForFunction(()=>typeof s==='object'&&s&&!!navigator.serviceWorker.controller);
   assert.equal(await p.evaluate(()=>APP_RELEASE.version),'0.8.10');
   await p.locator('#welcomeStart').click();
   await p.evaluate(async fault=>{
    backupSet({...backupSettings(),days:0,internalEnabled:false,internalProtection:true});
    const state={version:1,projects:[{id:'p',name:'Projekt',budget:{mode:'own',period:'total',cents:10000}},{id:'u',parent:'p',name:'Teilprojekt'}],categories:[{name:'Material'}],companies:['Muster GmbH'],
     entries:[{id:'b',kind:'Ausgabe',project:'p',date:'2026-03-01',desc:'Montage',cents:4500,cat:'Material',company:'Muster GmbH',receipts:[{name:'Beleg.pdf',data:'data:application/pdf;base64,JVBERi0xLjQK'}],splitId:'split'},
      {id:'split2',kind:'Ausgabe',project:'u',date:'2026-03-01',desc:'Montage Teil 2',cents:1000,cat:'Material',splitId:'split'}],
     series:[{id:'serie',anchor:'2026-03-01',interval:'1',status:'paused',mode:'manual',cursor:0,parts:[{kind:'Ausgabe',desc:'Materialserie',project:'p',cat:'Material',cents:1000}]}],
     documents:[{id:'d',bookingId:'b',title:'Montage',company:'Muster GmbH',project:'p',category:'Material',type:'Rechnung',status:'Offen',receipts:[],rules:[{id:'r',kind:'warranty',start:'2026-03-01',end:'2027-03-01',months:12,reminder:30,done:false},{id:'pfand',kind:'deposit',start:'2026-03-01',end:'2027-03-01',reminder:30,done:false,amount:500,refunds:[]}]}]};
    await replaceState(state,s);
    localStorage.setItem('pftest-palette','prism');
    backupSet({...backupSettings(),confirmed:new Date().toISOString(),hash:await backupHash(JSON.stringify(s))});
    if(fault){
     const put=IDBObjectStore.prototype.put;
     IDBObjectStore.prototype.put=function(value,key){
      if(String(key).startsWith('internal-backups:'))throw new DOMException('QA-Quote','QuotaExceededError');
      return put.call(this,value,key);
     };
    }
   },fault);
   const previous=await p.evaluate(()=>readState());
   await route('after');
   await p.evaluate(()=>window.dispatchEvent(new Event('online')));
   if(fault){
    await p.waitForFunction(()=>document.querySelector('#updateStatus').textContent.includes('Update angehalten'));
    assert.equal(await p.evaluate(()=>APP_RELEASE.version),'0.8.10');
    assert.deepEqual(await p.evaluate(()=>readState()),previous);
    console.log('PASS',engine,'Quotenfehler verhindert Update und Finanzdaten bleiben identisch');
   }else{
    await p.waitForFunction(()=>APP_RELEASE.version==='0.8.11'&&s?.entries.length===2);
    assert.deepEqual(await p.evaluate(()=>readState()),previous);
    const safety=await p.evaluate(async()=>{
     const point=(await readInternal(internalIndexKey)).find(record=>record.reason==='update');
     const backup=await readInternal(point.id);
     const text=backup.compression?await new Response(new Blob([backup.payload]).stream().pipeThrough(new DecompressionStream('gzip'))).text():backup.payload;
     const restored=await backupRead(text);
     await replaceState({version:1,projects:[],entries:[]},s);
     await replaceState(restored.v,s,'beforeRestore',restored.preferences);
     await finishRestoredPreferences();
     return {reason:point.reason,data:(await readState()).data,palette:localStorage.getItem('pftest-palette'),caches:await caches.keys()};
    });
    assert.equal(safety.reason,'update');assert.equal(safety.palette,'prism');
    assert.deepEqual(safety.data,previous.data);
    assert.deepEqual(safety.caches.filter(key=>key.startsWith('pftest-v')),['pftest-v0.8.11']);
    console.log('PASS',engine,'Automatisches Update, Schutzpunkt und vollständige Wiederherstellung');
   }
  }finally{await context.close();}
 }
 }finally{await fs.unlink(location).catch(()=>{});await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
