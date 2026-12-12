const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium,webkit,devices}=require('playwright');
const engine=process.env.PF_ENGINE||'Chromium';
const url=process.env.TEST_URL||'http://127.0.0.1:3809/after/';
const profiles={
 '320×568':[320,568],'375×667':[375,667],'390×844':[390,844],'430×932':[430,932],Tablet:[768,1024],Desktop:[1440,900]
};
const baseline=process.env.PF_BASELINE==='1';
(async()=>{
 const browser=engine==='WebKit'?await webkit.launch({executablePath:process.env.WEBKIT_WRAPPER}):
  await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--ignore-certificate-errors']});
 const results=[];
 try{
 for(const name of (process.env.PF_PROFILES||Object.keys(profiles).join(',')).split(',')){
  const [width,height]=profiles[name];
  const context=await browser.newContext({...width<600?devices['iPhone SE']:{},viewport:{width,height},ignoreHTTPSErrors:true});
  try{
   const page=await context.newPage();await page.goto(url);await page.waitForFunction(()=>s);
   if(await page.locator('#welcomeStart').isVisible())await page.locator('#welcomeStart').click();
   await page.evaluate(async()=>{
    backupSet({...backupSettings(),days:0,internalEnabled:false});
    const projects=Array.from({length:6},(_,i)=>({id:'p'+i,name:'Projekt '+i,budget:{mode:'own',period:'total',cents:10000}}));
    const entries=Array.from({length:12},(_,i)=>({id:'e'+i,date:'2026-03-01',desc:'Montage '+i,kind:'Ausgabe',cents:50+i,cat:'Material',project:'p0'}));
    await replaceState({version:1,projects,entries},s);
    document.getElementById('messagesReadAll').click();
   });
   const negative={
    gap:'#overview .pf-screen-heading[data-actions]{padding-block-end:0!important}',
    title:'#bookings .pf-screen-heading h2{transform:translateY(4px)!important}',
    cards:':root{--pf-card-gap:0px!important}'
   }[process.env.PF_NEGATIVE];
   if(negative)await page.addStyleTag({content:negative});
   const entries=await page.evaluate(({baseline,profile})=>{
    const root=document.documentElement;
    const rect=node=>node.getBoundingClientRect();
    const center=b=>(b.top+b.bottom)/2;
    const pairs=boxes=>boxes.slice(1).map((b,i)=>b.top-boxes[i].bottom);
    const modes=baseline?['light']:['light','dark','system'];
    const palettes=baseline?['neon']:[...document.getElementById('paletteChoice').options].map(option=>option.value);
    const fonts=baseline?['normal']:['normal','large','xl'];
    const rows=[];
    for(const mode of modes)for(const palette of palettes)for(const font of fonts){
     if(mode==='system')delete root.dataset.theme;else root.dataset.theme=mode;
     Object.assign(root.dataset,{palette,font});
     const measurements=[];
     for(const id of ['overview','new','bookings','settings']){
      showPage(id);window.scrollTo(0,0);
      const section=document.getElementById(id);
      const title=section.querySelector('h2');
      const header=title.closest('header,.projects-toolbar,.pf-page-toolbar,.moreHeadingRow')||title;
      const logo=document.querySelector('body > h1');
      const logoBox=rect(logo),titleBox=rect(title),headBox=rect(header);
      const buttons=[...header.querySelectorAll('button')].filter(button=>button.getClientRects().length);
      const buttonBoxes=buttons.map(rect).sort((a,b)=>a.left-b.left);
      const ruler=getComputedStyle(header).borderBottomWidth;
      const content=header.nextElementSibling;
      const cards=[...section.querySelectorAll(id==='overview'?'#dashboard .tree-card':'#entries .entry-line')].filter(card=>card.getClientRects().length);
      measurements.push({id,titleTop:titleBox.top,logoTop:logoBox.top,titleCenter:center(titleBox),
       logoGap:headBox.top-logoBox.bottom,contentGap:content?rect(content).top-headBox.bottom:null,
       ruleGap:buttonBoxes.length&&ruler!=='0px'?Math.min(...buttonBoxes.map(b=>headBox.bottom-parseFloat(ruler)-b.bottom)):null,
       centerDeltas:buttonBoxes.map(b=>Math.abs(center(b)-center(titleBox))),
       actionGaps:buttonBoxes.slice(1).map((b,i)=>b.left-buttonBoxes[i].right),
       cardGaps:pairs(cards.map(rect)),
       overshoot:root.scrollWidth-innerWidth,
       clipped:buttons.some(button=>button.scrollWidth>button.clientWidth+1),
       logoFilter:getComputedStyle(logo).filter,headingFilter:getComputedStyle(header).filter,
       logoWidth:rect(logo.querySelector('svg')).width});
     }
     rows.push({profile,palette,font,mode,measurements});
    }
    return rows;
   },{baseline,profile:name});
   results.push(...entries);
   if(!baseline){
    for(const row of entries){
     const key=[name,row.palette,row.font,row.mode].join(' / ');
     const main=row.measurements;
     const near=(a,b)=>Math.abs(a-b)<=1;
     assert(main.every(m=>near(m.logoTop,main[0].logoTop)&&near(m.titleTop,main[0].titleTop)),key+' Titel/Logo '+JSON.stringify(main));
     for(const m of main){
      assert(near(m.logoGap,24),key+' '+m.id+' Logoabstand '+m.logoGap);
      assert(m.contentGap>=16,key+' '+m.id+' Inhaltsabstand '+m.contentGap);
      assert(m.ruleGap===null||m.ruleGap>=16,key+' '+m.id+' Trennlinienabstand '+m.ruleGap);
      assert(m.centerDeltas.every(delta=>delta<=1),key+' '+m.id+' Zentrierung '+m.centerDeltas);
      assert(m.actionGaps.every(gap=>gap>=8),key+' '+m.id+' Aktionsabstand '+m.actionGaps);
      assert(m.cardGaps.every(gap=>gap>=8&&near(gap,8)),key+' '+m.id+' Kartenabstand '+m.cardGaps);
      if(m.id==='overview'||m.id==='bookings')assert(m.cardGaps.length>0,key+' Karten ohne Messprobe');
      assert(m.overshoot<=0&&!m.clipped,key+' '+m.id+' Überlauf');
      assert.equal(m.logoFilter,'none',key);assert.equal(m.headingFilter,'none',key);assert.equal(m.logoWidth,28,key);
     }
    }
    await page.evaluate(()=>{showPage('bookings');window.scrollTo(0,Math.floor(document.body.scrollHeight/2))});
    const scrolling=await page.evaluate(()=>({offset:scrollY,top:document.querySelector('#bookings header').getBoundingClientRect().top}));
    assert(scrolling.offset>0&&scrolling.top<24, name+' Kopf scrollt mit '+JSON.stringify(scrolling));
   }
   console.log('PASS GEO-01',engine,name,entries.length,'Darstellungen mit je vier gemessenen Registern');
  }finally{await context.close()}
 }
 }finally{
  await fs.writeFile(process.env.PF_OUTPUT||('geometrie-'+engine+'.json'),JSON.stringify(results,null,2));
  await browser.close();
 }
})().catch(err=>{console.error(err);process.exit(1)});
