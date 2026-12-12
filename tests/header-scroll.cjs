const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium,webkit,devices}=require('playwright');
const engine=process.env.PF_ENGINE||'Chromium';
const url=process.env.TEST_URL||'http://127.0.0.1:3809/after/';
(async()=>{
 const browser=engine==='WebKit'?await webkit.launch({executablePath:process.env.WEBKIT_WRAPPER}):
  await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--ignore-certificate-errors']});
 try{
 for(const [width,height] of [[320,568],[430,932]]){
  const context=await browser.newContext({...devices['iPhone SE'],viewport:{width,height},ignoreHTTPSErrors:true});
  try{
   const page=await context.newPage();
   let nativeMedia=false;
   if(engine==='Chromium'){
    const cdp=await context.newCDPSession(page);
    await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'display-mode',value:'standalone'}]});
    nativeMedia=await page.evaluate(()=>matchMedia('(display-mode: standalone)').matches);
   }
   if(!nativeMedia)await context.addInitScript(()=>{
    // Linux WebKit has no iOS container. Emulate the web API the app actually reads.
    Object.defineProperty(navigator,'standalone',{configurable:true,value:true});
   });
   await page.goto(url);await page.waitForFunction(()=>s&&navigator.serviceWorker.controller);
   if(await page.locator('#welcomeStart').isVisible())await page.locator('#welcomeStart').click();
   await page.evaluate(async()=>{
    backupSet({...backupSettings(),days:0,internalEnabled:false});
    const projects=Array.from({length:8},(_,i)=>({id:'s'+i,name:'Testprojekt '+i}));
    const entries=Array.from({length:14},(_,i)=>({id:'e'+i,date:'2026-03-01',desc:'Montage '+i,kind:'Ausgabe',cents:100,cat:'Material',project:'s0'}));
    await replaceState({version:1,projects,entries},s);
   });
   const out=process.env.PF_SHOTS||'scrollbilder';
   await fs.mkdir(out,{recursive:true});
   for(const id of ['overview','new','bookings','settings']){
    await page.evaluate(id=>{showPage(id);scrollTo(0,0)},id);
    const head=await page.evaluate(()=>{
     const logo=document.querySelector('body > h1').getBoundingClientRect();
     const header=document.querySelector('.page:not([hidden]) .pf-screen-heading').getBoundingClientRect();
     return {logo:logo.top,gap:header.top-logo.bottom,standalone:navigator.standalone===true||matchMedia('(display-mode: standalone)').matches};
    });
    assert(head.standalone);assert.equal(head.gap,24);
    await page.screenshot({path:out+'/'+engine+'-'+width+'-'+id+'-oben.png'});
    if(id==='new'){
     const save=page.locator('#booking button[type=submit]');
     if(width===430){
      assert(await save.evaluate(b=>b.getBoundingClientRect().bottom<=document.querySelector('nav').getBoundingClientRect().top),'Speichern muss bei ausreichender Höhe direkt sichtbar sein');
     }
     await save.evaluate(b=>b.scrollIntoView({block:'center'}));
     assert(await save.evaluate(b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}),'Untere Navigation darf Speichern nicht verdecken');
    }else{
     await page.evaluate(()=>scrollTo(0,350));
     assert(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+24||scrollY>0&&document.querySelector('.page:not([hidden]) .pf-screen-heading').getBoundingClientRect().top<24),
      'Kopf und Titel müssen mitscrollen – '+id);
    }
    await page.screenshot({path:out+'/'+engine+'-'+width+'-'+id+'-scroll.png'});
   }
   console.log('PASS GEO-02',engine,width+'×'+height,nativeMedia?'Stand-alone-Medienemulation':'Stand-alone-API-Emulation', 'Scrollpositionen und Speichern-Aktion');
  }finally{await context.close()}
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
