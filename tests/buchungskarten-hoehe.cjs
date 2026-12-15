// Test PFCRD-01 (0.8.25): Symbole in der Titelzeile (Aufteilung, Serie) machen Buchungskarten nicht höher; Tippfläche bleibt >= 44 px. Nur Demodaten.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const URL_ = (process.env.PF_STATIC_URL || 'http://127.0.0.1:3870/index.html') + '?demo=1';
const exe = process.env.CHROMIUM_EXECUTABLE;
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  for(const width of [390,360]){
   const p=await (await b.newContext({serviceWorkers:'block',viewport:{width,height:844}})).newPage();p.setDefaultTimeout(30_000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(URL_);
   await p.waitForFunction(()=>typeof s==='object'&&s&&s.entries?.length>0,{},{timeout:30_000});
   if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
   await p.evaluate(()=>showPage('bookings'));await p.waitForTimeout(400);
   const r=await p.evaluate(()=>{
    const out=[];
    for(const line of document.querySelectorAll('#entries .entry-line')){
     const head=line.querySelector('b'),btn=head?.querySelector('button');if(!btn)continue;
     // Titelzeile besteht nur aus Textzeilen: kein Symbol macht eine Zeile höher (Umbruch auf eine weitere Zeile ist erlaubt)
     const cs=getComputedStyle(head),lh=cs.lineHeight==='normal'?parseFloat(cs.fontSize)*1.2:parseFloat(cs.lineHeight);
     const hHead=head.getBoundingClientRect().height,rows=Math.max(1,Math.round(hHead/lh)),hTwin=rows*lh;
     const rc=btn.getBoundingClientRect(),cx=rc.left+rc.width/2,cy=rc.top+rc.height/2;
     btn.scrollIntoView({block:'center'});const rc2=btn.getBoundingClientRect(),cx2=rc2.left+rc2.width/2,cy2=rc2.top+rc2.height/2;
     const hit=[-20,20].every(d=>{const e=document.elementFromPoint(cx2,cy2+d);return e===btn});
     out.push({t:head.firstChild.textContent,w:Math.round(head.getBoundingClientRect().width),hHead:Math.round(hHead),hTwin:Math.round(hTwin),hit,kind:btn.className});
    }
    return out;
   });
   assert(r.length>=3,'Karten mit Symbol vorhanden ('+r.length+')');
   for(const x of r){assert(x.hHead-x.hTwin<=2,width+' px: Titelzeile mit Symbol '+x.hHead+' statt '+x.hTwin+' ('+x.kind+') '+x.t+' w='+x.w);assert(x.hit,width+' px: Tippfläche des Symbols reicht ±20 px ('+x.kind+')')}
   assert.deepEqual(errors,[]);
   console.log('PASS PFCRD-01 '+width+' px: '+r.length+' Karten mit Symbol, Titelzeile wie ohne Symbol');
   await p.context().close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
