const assert=require('node:assert/strict');
const {chromium,webkit,devices}=require('playwright');
const profiles={
 '320×568':{...devices['iPhone SE'],viewport:{width:320,height:568}},
 '375×667':{...devices['iPhone SE'],viewport:{width:375,height:667}},
 '390×844':{...devices['iPhone 13'],viewport:{width:390,height:844}},
 '430×932':{...devices['iPhone 15 Pro Max'],viewport:{width:430,height:932}},
 Tablet:devices['iPad Mini'],Desktop:{...devices['Desktop Chrome'],viewport:{width:1440,height:900}}
};
const engine=process.env.PF_ENGINE||'Chromium',url=process.env.TEST_URL||'http://127.0.0.1:3813/after/';
(async()=>{
 const browser=engine==='WebKit'?await webkit.launch({executablePath:process.env.WEBKIT_WRAPPER}):await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--ignore-certificate-errors']});
 try{
 for(const name of (process.env.PF_PROFILES||Object.keys(profiles).join(',')).split(',')){
  const context=await browser.newContext({...(profiles[name]||devices[name]),ignoreHTTPSErrors:true});
  try{
   const page=await context.newPage();await page.goto(url);await page.waitForFunction(needSw=>s&&(!needSw||navigator.serviceWorker.controller),process.env.PF_NO_SW!=='1');
   if(await page.locator('#welcomeStart').isVisible())await page.locator('#welcomeStart').click();
   const viewport=(profiles[name]||devices[name]).viewport;
   for(const direction of (process.env.PF_DIRECTIONS||'portrait,landscape').split(',')){
   await page.setViewportSize(direction==='portrait'?viewport:{width:viewport.height,height:viewport.width});
   const result=await page.evaluate(()=>{
    const root=document.documentElement,errors=[],themes=['light','dark'],fonts=['normal','large','xl'];
    const palettes=[...$('paletteChoice').options].map(option=>option.value);
    const cards=[...$('settings').querySelectorAll(':scope > .settings-card')];
    const display=$('themeChoices').closest('.settings-card'),home=$('moreHome'),banner=$('demoBanner');
    const measure=(scope,key)=>{
     if(root.scrollWidth>innerWidth+1)errors.push([key,'Seitenüberlauf',root.scrollWidth-innerWidth]);
     for(const button of scope.querySelectorAll('button')){
      if(!button.getClientRects().length||button.offsetWidth===0)continue;
      if(button.scrollWidth>button.clientWidth+2&&button.textContent.trim())errors.push([key,'Schaltflächenüberlauf',button.textContent.trim()]);
      if(getComputedStyle(button).overflowWrap!=='normal'&&button.textContent.trim())errors.push([key,'Worttrennung',button.textContent.trim()]);
     }
    };
    let count=0;
    for(const palette of palettes)for(const mode of themes)for(const font of fonts){
     Object.assign(root.dataset,{palette,theme:mode,font});
     const key=[palette,mode,font];
     const brand=document.querySelector('h1 .pf-brand-word');
     if(getComputedStyle(brand).color!=='rgb(255, 255, 255)'||getComputedStyle(brand.querySelector('strong')).color!=='rgb(146, 245, 26)')errors.push([key,'Logo']);
     for(const id of ['overview','new','bookings','settings','reports','messagesPage','projectDetail','welcome']){
      if(!$(id))continue;
      showPage(id);measure($(id),[key,id]);
     }
     showPage('settings');home.hidden=true;
     for(const card of cards){
      cards.forEach(item=>item.hidden=item!==card);
      measure(card,[key,card.querySelector('h2')?.textContent]);
     }
     cards.forEach(item=>item.hidden=item!==display);
     const controls=[...$('themeChoices').querySelectorAll('button')],bounds=controls.map(button=>button.getBoundingClientRect());
     if(controls.map(button=>button.textContent.trim()).join('|')!=='System|Hell|Dunkel'||bounds.some(b=>Math.abs(bounds[0].width-b.width)>1||Math.abs(bounds[0].height-b.height)>1))errors.push([key,'Moduswahl']);
     cards.forEach(item=>item.hidden=true);home.hidden=false;
     banner.hidden=false;measure(banner,[key,'Demo']);
     const reset=$('demoReset').getBoundingClientRect(),exit=$('demoExit').getBoundingClientRect();
     if(reset.top!==exit.top||exit.left-reset.right<6||reset.height<44||exit.height<44)errors.push([key,'Demo-Touchflächen']);
     banner.hidden=true;
     if(innerWidth<=420)for(const dialog of document.querySelectorAll('dialog[id]')){
      if(dialog.open)continue;
      dialog.showModal();
      measure(dialog,[key,dialog.id]);
      dialog.close();
     }
     count++;
    }
    return {palettes:palettes.length,count,errors};
   });
   assert.equal(result.palettes,8);assert.equal(result.count,48);
   if(result.errors.length)throw Error(JSON.stringify([...new Set(result.errors.map(([key,...details])=>JSON.stringify([key[1],...details])))].slice(0,32)));
   console.log('PASS VIS-01',engine,name,direction,result.count,'Paletten-, Modus- und Schriftkombinationen');
   }
  }finally{await context.close()}
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
