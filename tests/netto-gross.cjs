// Regressionstest PFNET-01 (0.8.32): Auf der Projekte-Seite steht Netto zuerst und deutlich größer als Ausgaben und Erträge.
// Nichts läuft bei 390 px Breite über, auch bei „Sehr groß“. Nur erfundene Daten.  python3 -m http.server 3870  &&  node tests/netto-gross.cjs
// Gegenprobe: mit index.html und release.css aus 0.8.31 muss der Test scheitern.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const URL_=process.env.PF_STATIC_URL||'http://127.0.0.1:3870/index.html';
const exe=process.env.CHROMIUM_EXECUTABLE;
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  for(const font of ['normal','large','xl']){
   const p=await (await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844}})).newPage();
   await p.goto(URL_);await p.waitForFunction(()=>typeof s!=='undefined'&&s&&typeof APP_RELEASE!=='undefined',{},{timeout:30000});
   if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
   const r=await p.evaluate(async f=>{document.documentElement.dataset.font=f;await replaceState({version:1,projects:[{id:'p1',name:'Haus'}],entries:[{id:'a',project:'p1',kind:'Ausgabe',date:'2026-03-10',desc:'X',cat:'M',cents:1593990},{id:'b',project:'p1',kind:'Ertrag',date:'2026-03-11',desc:'Y',cat:'M',cents:603184}]},s);showPage('overview');
    const size=id=>parseFloat(getComputedStyle(document.getElementById(id)).fontSize),box=id=>document.getElementById(id).getBoundingClientRect();
    return {order:[...document.querySelectorAll('.pf-project-totals strong')].map(x=>x.id),net:size('net'),out:size('out'),inc:size('inc'),netTop:box('net').top,outTop:box('out').top,over:document.documentElement.scrollWidth>document.documentElement.clientWidth,netRight:box('net').right,incRight:box('inc').right,vw:innerWidth,text:document.getElementById('net').textContent}},font);
   assert.deepEqual(r.order,['net','out','inc'],font+': Reihenfolge Netto, Ausgaben, Erträge');
   assert(r.net>=r.out*1.4,`${font}: Netto ${r.net}px deutlich größer als Ausgaben ${r.out}px`);
   assert(r.netTop<r.outTop,font+': Netto steht über Ausgaben');
   assert(!r.over&&r.netRight<=r.vw&&r.incRight<=r.vw,font+': nichts läuft über');
   assert.match(r.text,/9\.908,06/);
   await p.close();
  }
  console.log('PASS PFNET-01: Netto zuerst und groß, keine Überläufe bei Standard, Groß und Sehr groß');
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
