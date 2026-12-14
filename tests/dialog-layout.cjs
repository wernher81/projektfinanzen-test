// Test PFDLG-01 (0.8.18): Dialog „Beleg bearbeiten“ passt ohne Scrollen auf ein iPhone, gleichmäßige Abstände, Aktionen sichtbar.
// Nur erfundene Demodaten. Aufruf wie belege-verkleinern.cjs (PF_STATIC_URL, CHROMIUM_EXECUTABLE).
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const URL_ = (process.env.PF_STATIC_URL || 'http://127.0.0.1:3870/index.html') + '?demo=1';
const exe = process.env.CHROMIUM_EXECUTABLE;
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  // 390×799 entspricht der nutzbaren Höhe eines iPhones mit Statusleiste und Home-Anzeige (dort ca. 751 px Dialoghöhe)
  for(const [w,h,fits] of [[390,799,true],[375,667,false]]){
   const p=await (await b.newContext({serviceWorkers:'block',viewport:{width:w,height:h}})).newPage();p.setDefaultTimeout(60_000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(URL_);
   await p.waitForFunction(()=>typeof s==='object'&&s&&s.entries?.length>0,{},{timeout:30_000});
   if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
   await p.evaluate(()=>openBookingDocument(s.entries.find(e=>e.desc==='Stromabschlag')));
   await p.waitForSelector('dialog.pf-form-dialog[open]');await p.waitForTimeout(300);
   const m=await p.evaluate(()=>{
    const d=document.querySelector('dialog.pf-form-dialog[open]'),dr=d.getBoundingClientRect(),form=d.querySelector('form');
    const rect=e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right}};
    const kids=[...form.children].map(e=>({cls:e.className,tag:e.tagName,...rect(e)}));
    const actions=rect(form.querySelector('.pf-dialog-actions'));
    return {scrollH:d.scrollHeight,clientH:d.clientHeight,scrollW:d.scrollWidth,clientW:d.clientWidth,dialog:{top:dr.top,bottom:dr.bottom,left:dr.left,right:dr.right},kids,actions};
   });
   assert(m.scrollW<=m.clientW+1,w+'×'+h+': kein seitliches Scrollen');
   if(fits)assert(m.scrollH<=m.clientH+1,w+'×'+h+': Inhalt passt ohne Scrollen ('+m.scrollH+' > '+m.clientH+')');
   assert(m.actions.bottom<=m.dialog.bottom+1&&m.actions.top>=m.dialog.top,w+'×'+h+': Abbrechen/Speichern sichtbar');
   // Zeilenabstände: gleiche Lücke zwischen aufeinanderfolgenden Zeilen (Firma-Beschriftung → Feld ist enger)
   const rows=[];for(const k of m.kids.filter(k=>!/pf-dialog-actions/.test(k.cls))){const last=rows.at(-1);if(last&&Math.abs(last.top-k.top)<2)last.bottom=Math.max(last.bottom,k.bottom);else rows.push({top:k.top,bottom:k.bottom,first:k});}
   const gaps=rows.slice(1).map((r,i)=>Math.round(r.top-rows[i].bottom));
   const unique=[...new Set(gaps)];
   assert(unique.length<=2&&unique.every(g=>g===10||g===8),w+'×'+h+': gleichmäßige Abstände (8 beim Firmenfeld, sonst 10), gefunden '+gaps.join(','));
   assert.equal(gaps.filter(g=>g===8).length,1,'genau ein enger Abstand (Beschriftung Firma)');
   // Belegart und Status stehen nebeneinander
   const half=m.kids.filter(k=>/pf-half/.test(k.cls));
   assert.equal(half.length,2);assert(Math.abs(half[0].top-half[1].top)<2&&half[0].right<=half[1].left+1,'Belegart und Status nebeneinander');
   assert.deepEqual(errors,[]);
   console.log('PASS PFDLG-01 '+w+'×'+h+': Dialog '+m.scrollH+'/'+m.clientH+' px, Abstände '+gaps.join(','));
   await p.context().close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
