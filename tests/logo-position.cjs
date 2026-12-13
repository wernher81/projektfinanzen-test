const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium,webkit,devices}=require('playwright');
const engine=process.env.PF_ENGINE||'Chromium';
const root=process.env.PF_STAGE_URL||'http://127.0.0.1:3813';
const profiles={'320×568':[320,568],'375×667':[375,667],'390×844':[390,844],'430×932':[430,932],Tablet:[768,1024],Desktop:[1440,900]};
const mutations={
 old:()=>document.documentElement.style.setProperty('--pf-brand-offset','12px'),
 one:()=>{const s=document.createElement('style');s.textContent='body:has(#bookings:not([hidden])) > h1 {inset-block-start:12px!important}';document.head.append(s)},
 title:()=>{const s=document.createElement('style');s.textContent='.pf-screen-heading h2{transform:translateY(6px)}';document.head.append(s)},
 height:()=>{const s=document.createElement('style');s.textContent='.pf-screen-heading{min-height:100px!important}';document.head.append(s)},
 content:()=>{const s=document.createElement('style');s.textContent='#new .pf-screen-heading{margin-bottom:20px!important}';document.head.append(s)}
};
const seen=[];
(async()=>{
 const browser=engine==='WebKit'?await webkit.launch({executablePath:process.env.WEBKIT_WRAPPER}):
  await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--ignore-certificate-errors']});
 try{
 for(const name of (process.env.PF_PROFILES||Object.keys(profiles).join(',')).split(',')){
  const [width,height]=profiles[name];
  const collect=async(phase,demo=false)=>{
   const context=await browser.newContext({...width<600?devices['iPhone SE']:{},viewport:{width,height},ignoreHTTPSErrors:true});
   try{
    await context.addInitScript(()=>Object.defineProperty(navigator,'standalone',{configurable:true,value:true}));
    const page=await context.newPage();
    await page.goto(root+'/'+phase+'/'+(demo?'?demo=1':''));
    await page.waitForFunction(()=>typeof s!=='undefined'&&s);
    if(await page.locator('#welcomeStart').isVisible())await page.locator('#welcomeStart').click();
    await page.evaluate(async demo=>{
     backupSet({...backupSettings(),days:0,internalEnabled:false});
     if(!demo){
      const projects=Array.from({length:6},(_,i)=>({id:'p'+i,name:'Projekt '+i}));
      const entries=Array.from({length:12},(_,i)=>({id:'e'+i,date:'2026-03-01',desc:'Montage '+i,kind:'Ausgabe',cents:100,cat:'Material',project:'p0'}));
      await replaceState({version:1,projects,entries},s);
     }
     document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
    },demo);
    if(phase==='after'&&process.env.PF_NEGATIVE)await page.evaluate(mutations[process.env.PF_NEGATIVE]);
    const measured=await page.evaluate(({demo,single})=>{
     const root=document.documentElement;
     const logo=document.querySelector('body > h1');
     const dimensions=element=>{
      if(!element||!element.getClientRects().length)return null;
      const r=element.getBoundingClientRect();
      return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom};
     };
     const selectors=['overview','new','bookings','settings','reports','messagesPage','projectDetail'];
     const shades=single||demo?['light']:['light','dark','system'];
     const palettes=single||demo?['neon']:[...document.querySelector('#paletteChoice').options].map(option=>option.value);
     const fonts=single||demo?['normal']:['normal','large','xl'];
     const insets=single||demo?[0]:[0,47,59];
     const rows=[];
     for(const id of selectors){
      showPage(id);scrollTo(0,0);
      for(const theme of shades)for(const palette of palettes)for(const font of fonts)for(const safe of insets){
       Object.assign(root.dataset,{theme,palette,font});if(theme==='system')delete root.dataset.theme;
       root.style.setProperty('--pf-safe-top',safe+'px');
       const page=document.getElementById(id),header=page.querySelector('.pf-screen-heading'),title=header.querySelector('h2');
       const actions=[...header.querySelectorAll('button')].map(dimensions).filter(Boolean);
       const first=header.nextElementSibling;
       const block=dimensions(logo),head=dimensions(header);
       const children=[...logo.querySelectorAll('.pf-brand-icon,.pf-brand-word,.pf-test-badge')].map(dimensions);
       const cards=[...page.querySelectorAll(id==='overview'?'#dashboard .tree-card':'#entries .entry-line')].filter(card=>dimensions(card));
       const layer=[logo,...logo.querySelectorAll('*'),document.body,root].map(node=>{
        const s=getComputedStyle(node);return [s.filter,s.backdropFilter||'none',s.transform,s.textShadow,s.maskImage||'none',s.clipPath,s.opacity];
       });
       const hit=document.elementFromPoint(block.x+block.w/4,block.y+block.h/2);
       rows.push({theme,palette,font,safe,id,demo,logo:block,children,head,title:dimensions(title),actions,content:dimensions(first),
        gap:head.y-block.b,cardGaps:cards.slice(1).flatMap((card,i)=>cards[i].nextElementSibling===card?[dimensions(card).y-dimensions(cards[i]).b]:[]),
        contentGap:first?dimensions(first)?.y-head.b:null,
        overflow:root.scrollWidth-innerWidth,layer,hit:logo.contains(hit)});
      }
     }
     return rows;
    },{demo,single:Boolean(process.env.PF_NEGATIVE)});
    if(process.env.PF_SHOTS&&!demo&&name==='375×667'){
     const directory=process.env.PF_SHOTS;
     await fs.mkdir(directory,{recursive:true});
     for(const id of ['overview','new','bookings','settings']){
      await page.evaluate(id=>{Object.assign(document.documentElement.dataset,{palette:'neon',font:'normal',theme:'light'});document.documentElement.style.removeProperty('--pf-safe-top');showPage(id);scrollTo(0,0)},id);
      await page.screenshot({path:directory+'/'+phase+'-'+id+'.png',clip:{x:0,y:0,width,height:365},animations:'disabled'});
      await page.locator('.pf-brand-lockup').screenshot({path:directory+'/'+phase+'-'+id+'-logo.png',animations:'disabled'});
     }
    }
    return measured;
   }finally{await context.close()}
  };
  const old=await collect('before'),next=await collect('after');
  const before=old.concat(await collect('before',true)),after=next.concat(await collect('after',true));
  assert.equal(after.length,before.length);
  seen.push({name,before,after});
  const near=(a,b,message)=>assert(Math.abs(a-b)<=1,message+': '+a+' / '+b);
  const same=(a,b,key)=>{
   assert.equal(Boolean(a),Boolean(b),key);
   if(a)for(const prop of ['x','y','w','h','b'])near(a[prop],b[prop],key+' '+prop);
  };
  for(let i=0;i<before.length;i++){
   const a=before[i],b=after[i],label=[name,b.id,b.theme,b.palette,b.font,b.safe,b.demo?'Demo':'Normal'].join(' ');
   near(b.logo.y-a.logo.y,6,label+' Logo-Versatz');
   if(b.safe===0&&!b.demo){near(a.logo.y,24,label+' Referenz-Logo');near(b.logo.y,30,label+' Logo-Oberkante');}
   near(b.logo.w,a.logo.w,label+' Logobreite');near(b.logo.h,a.logo.h,label+' Logohöhe');
   b.children.forEach((value,j)=>{
    near(value.y-a.children[j].y,6,label+' Logo-Kind-Versatz');
    near(value.w,a.children[j].w,label+' Logo-Kind-Breite');
    near(value.h,a.children[j].h,label+' Logo-Kind-Höhe');
   });
   same(a.head,b.head,label+' Kopfbereich');same(a.title,b.title,label+' Titel');
   if(b.id==='new'){
    // The form's action row is independently responsive. Its total height is retained in the raw comparison.
    for(const prop of ['x','y','w'])near(a.content[prop],b.content[prop],label+' Folgeinhalt '+prop);
   }else same(a.content,b.content,label+' Folgeinhalt');
   assert.equal(a.actions.length,b.actions.length,label+' Aktionen');
   a.actions.forEach((button,j)=>same(button,b.actions[j],label+' Aktion'));
   if(['overview','new','bookings','settings'].includes(b.id))near(b.gap,6,label+' Logo-Kopf-Abstand');
   if(['overview','new','bookings','settings'].includes(b.id))assert(b.contentGap>=16,label+' Mindestabstand zum Inhalt');
   assert(b.cardGaps.every(gap=>gap>=8&&Math.abs(gap-8)<=1),label+' Kartenabstand');
   assert(b.overflow<=0&&b.hit,label+' Überlagerung / Überlauf');
   assert(b.layer.every(layer=>layer.slice(0,6).every(val=>val==='none')&&layer[6]==='1'),label+' Überlagerung / Unschärfe');
  }
  console.log('PASS LOGO-01',engine,name,after.length,'direkte Geometrievergleiche inklusive Demo');
 }
 }finally{
  await fs.writeFile(process.env.PF_OUTPUT||('logo-vergleich-'+engine+'.json'),JSON.stringify(seen,null,2));
  await browser.close();
 }
})().catch(err=>{console.error(err);process.exit(1)});
