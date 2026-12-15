// Test PFFLT-01 (0.8.19): Leere Projekte werden bei aktivem Filter ausgeblendet (Hinweiszeile, Umschalten, Option). PFFLT-02: Demo-Balken Abstand zum oberen Rand.
// Nur erfundene Demodaten.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const URL_ = (process.env.PF_STATIC_URL || 'http://127.0.0.1:3870/index.html') + '?demo=1';
const exe = process.env.CHROMIUM_EXECUTABLE;
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  const p=await (await b.newContext({serviceWorkers:'block',viewport:{width:390,height:799}})).newPage();p.setDefaultTimeout(60_000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(URL_);
  await p.waitForFunction(()=>typeof s==='object'&&s&&s.entries?.length>0,{},{timeout:30_000});
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  await p.evaluate(()=>showPage('overview'));
  const state=()=>p.evaluate(()=>({names:[...document.querySelectorAll('#dashboard .tree-project span:first-child')].map(e=>e.textContent),hint:document.querySelector('#dashboard .hidden-projects-hint')?.textContent||''}));
  const setCat=v=>p.evaluate(v=>{$('catfilter').value=v;$('catfilter').onchange()},v);
  const all=await state();
  assert(all.names.length>=5&&!all.hint,'ohne Filter: alle Projekte, keine Hinweiszeile ('+all.names.length+')');
  await setCat('Apotheke');
  const f=await state();
  assert(f.names.length<all.names.length&&f.names.length>=1,'Filter blendet leere Projekte aus ('+f.names.length+' von '+all.names.length+')');
  const n=all.names.length-f.names.length;
  assert.match(f.hint,new RegExp('^'+n+' Projekte? ausgeblendet'),'Hinweiszeile mit Anzahl: '+f.hint);
  // Tippen zeigt alle wieder an, erneutes Tippen blendet aus
  await p.locator('#dashboard .hidden-projects-hint').click();
  const shown=await state();
  assert.equal(shown.names.length,all.names.length,'Hinweis anzeigen zeigt alle Projekte');
  assert.match(shown.hint,/wieder ausblenden/);
  await p.locator('#dashboard .hidden-projects-hint').click();
  assert.equal((await state()).names.length,f.names.length,'erneut tippen blendet wieder aus');
  // Option aus: alle Projekte sichtbar, keine Hinweiszeile
  await p.evaluate(()=>{$('hideEmptyProjects').checked=false;$('hideEmptyProjects').onchange()});
  const off=await state();
  assert.equal(off.names.length,all.names.length);assert(!off.hint,'Option aus: keine Hinweiszeile');
  await p.evaluate(()=>{$('hideEmptyProjects').checked=true;$('hideEmptyProjects').onchange()});
  assert.equal((await state()).names.length,f.names.length,'Option an: wieder ausgeblendet');
  // Filter zurücksetzen
  await setCat('');
  const back=await state();assert.equal(back.names.length,all.names.length);assert(!back.hint);
  // Datumsfilter in ferner Vergangenheit: keine Treffer, Projekte ausgeblendet
  await p.evaluate(()=>{$('from').value='2000-01-01';$('to').value='2000-01-31';$('to').onchange()});
  const d=await state();assert(d.names.length<all.names.length,'Datumsfilter blendet Projekte ohne Treffer aus');
  assert.deepEqual(errors,[]);
  console.log('PASS PFFLT-01: '+all.names.length+' → '+f.names.length+' Projekte bei Filter, Hinweis „'+f.hint+'“');
  // PFFLT-02: Demo-Balken hat Abstand zum oberen Rand
  await p.evaluate(()=>{$('from').value='';$('to').value='';$('to').onchange()});
  const top=await p.evaluate(()=>{window.scrollTo(0,0);const e=$('demoBanner');const r=e.getBoundingClientRect();return {hidden:e.hidden,top:r.top,safe:parseFloat(getComputedStyle(document.body).paddingBlockStart)}});
  assert(!top.hidden,'Demo-Balken sichtbar');
  assert(top.top>=24,'Demo-Balken mindestens 24 px vom oberen Rand ('+top.top+')');
  console.log('PASS PFFLT-02: Demo-Balken '+top.top+' px vom oberen Rand');
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
