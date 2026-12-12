const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium,webkit,devices}=require('playwright');
const engine=process.env.PF_ENGINE||'Chromium';
const root=process.env.PF_STAGE_ROOT||'/workspace/pf-0811/serve';
const testURL=process.env.TEST_URL||'http://127.0.0.1:3813/after/';
const slot='preferences-'+engine+(process.env.PF_MUTATE_PREFERENCE==='1'?'-negative':'');
const upgradeURL=new URL('/'+slot+'/',testURL).href;
const route=root+'/'+slot;
const results=[];
async function pass(name,fn){await fn();results.push(name);console.log('PASS',name)}
(async()=>{
 const browser=engine==='WebKit'?await webkit.launch({executablePath:process.env.WEBKIT_WRAPPER}):
  await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--ignore-certificate-errors']});
 const context=scheme=>browser.newContext({...devices['iPhone SE'],colorScheme:scheme,ignoreHTTPSErrors:true});
 const display=page=>page.evaluate(()=>{
  const root=document.documentElement;
  return {theme:root.dataset.theme||'system',palette:root.dataset.palette,font:root.dataset.font,
   scheme:getComputedStyle(root).colorScheme,background:getComputedStyle(root).getPropertyValue('--bg').trim()};
 });
 const scheme=async(page,want)=>{
  await page.waitForFunction(want=>getComputedStyle(document.documentElement).colorScheme===want,want);
 };
 const setRoute=async(name)=>{await fs.unlink(route).catch(()=>{});await fs.symlink(name,route)};
 try{
 for(const initial of process.env.PF_UPGRADE_ONLY==='1'?[]:['light','dark']){
  const c=await context(initial);
  try{
   const p=await c.newPage();await p.goto(testURL);await p.waitForFunction(()=>s&&navigator.serviceWorker.controller);
   await pass('E-'+initial+' Erststart mit System, Neon und Standard',async()=>{
    assert.deepEqual(await p.evaluate(()=>readDisplayPreferences()),{theme:'system',palette:'neon',font:'normal'});
    await scheme(p,initial);
   });
   const opposite=initial==='light'?'dark':'light';
   await pass('E-'+initial+' Systemwechsel nach '+opposite,async()=>{
    await p.emulateMedia({colorScheme:opposite});
    await scheme(p,opposite);assert.equal((await display(p)).theme,'system');
   });
   await pass('E-'+initial+' Manuelle Wahl hat bei entgegengesetztem OS Vorrang',async()=>{
    await p.evaluate(initial=>{$('themeChoice').value=initial;$('themeChoice').dispatchEvent(new Event('change'));},initial);
    await scheme(p,initial);assert.equal((await display(p)).theme,initial);
   });
   await pass('E-'+initial+' Neustart erhält die Auswahl',async()=>{
    await p.reload();await p.waitForFunction(()=>s);
    assert.equal((await display(p)).theme,initial);
   });
   if(engine==='Chromium'){
    await pass('E-'+initial+' Offline-Neustart erhält die Auswahl',async()=>{
     await c.setOffline(true);
     await p.reload();await p.waitForFunction(()=>s&&navigator.serviceWorker.controller);
     assert.equal((await display(p)).theme,initial);
    });
   }
  }finally{await c.close()}
 }
 if(process.env.PF_SKIP_UPDATE==='1')return;
 for(const mode of ['light','dark','system']){
  const c=await context(mode==='light'?'dark':'light');
  try{
   await setRoute('before');
   const p=await c.newPage();await p.goto(upgradeURL);
   await p.waitForFunction(()=>s&&navigator.serviceWorker.controller);
   assert.equal(await p.evaluate(()=>APP_RELEASE.version),'0.8.10');
   await p.locator('#welcomeStart').click();
   await p.waitForFunction(()=>document.getElementById('messagesStatus').textContent!=='Nachrichten werden geladen …');
   await p.evaluate(async mode=>{
    $('messagesReadAll').click();
    const settings={
     'pftest-theme':mode,'pftest-palette':'prism','pftest-font-size':'xl',
     pfAuthorName:'Prüfprofil',pfAuthorId:'qa-profile',pfShowMeta:'0',
     pfMoreFavorites:'["Datensicherung","Auswertungen"]','pftest-show-budgets':'false',
     'pftest-sortDate':'asc','pftest-grouping':'month','pftest-detailGrouping':'none',
     'pftest-auto-update-check':'on','qa-kundenschluessel':'0'
    };
    for(const [key,value] of Object.entries(settings))localStorage.setItem(key,value);
    await replaceState({version:1,projects:[{id:'p',name:'Projekt'}],
     entries:[{id:'b',kind:'Ausgabe',project:'p',date:'2026-03-01',desc:'Montage',cents:4500,
      cat:'Material',receipts:[{name:'Beleg.pdf',data:'data:application/pdf;base64,JVBERi0xLjQK'}]}]},s);
    backupSet({...backupSettings(),days:0,internalEnabled:false,internalInterval:'weekly',internalLimit:5,
      internalProtection:true,confirmed:new Date().toISOString(),hash:await backupHash(JSON.stringify(s))});
   },mode);
   const read=()=>p.evaluate(async()=>{
    const settings=Object.fromEntries(Object.keys(localStorage).sort().map(key=>[key,localStorage.getItem(key)]));
    // Only the released message catalog may legitimately change. Read IDs and preferences must survive.
    const messages=JSON.parse(settings['pftest-messages-v1']||'{}');
    delete messages.items;delete messages.legacy;
    settings['pftest-messages-v1']=JSON.stringify(messages);
    return {settings,data:await readState()};
   });
   const before=await read();
   await setRoute('after');
   await p.evaluate(()=>window.dispatchEvent(new Event('online')));
   await p.waitForFunction(()=>typeof s!=='undefined'&&APP_RELEASE.version==='0.8.11'&&s?.entries.length===1,{},{timeout:22000});
   await p.waitForFunction(()=>document.getElementById('messagesStatus').textContent!=='Nachrichten werden geladen …');
   if(process.env.PF_MUTATE_PREFERENCE==='1')await p.evaluate(()=>localStorage.setItem('pftest-show-budgets','true'));
   await pass('U-PREF-'+mode+' Vollständiger Einstellungs- und Datenvergleich',async()=>{
    assert.deepEqual(await read(),before);
    const after=await display(p);
    assert.deepEqual([after.theme,after.palette,after.font],[mode,'prism','xl']);
    await scheme(p,mode==='dark'?'dark':'light');
    assert(await p.evaluate(async()=>(await readInternal(internalIndexKey)).some(point=>point.reason==='update')));
   });
  }finally{await c.close()}
 }
 }finally{
  await fs.unlink(route).catch(()=>{});
  await browser.close();
 }
})().catch(err=>{console.error(err);process.exit(1)});
