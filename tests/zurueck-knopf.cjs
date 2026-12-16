// Test PFNAV-01 (0.8.21): Zurück-Knopf (← Mehr) mittig zwischen Logo und Überschrift auf allen Mehr-Unterseiten, Auswertung und Nachrichten. Nur Demodaten.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const URL_ = (process.env.PF_STATIC_URL || 'http://127.0.0.1:3870/index.html') + '?demo=1';
const exe = process.env.CHROMIUM_EXECUTABLE;
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  const p=await (await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844}})).newPage();p.setDefaultTimeout(30_000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(URL_);
  await p.waitForFunction(()=>typeof s==='object'&&s&&s.entries?.length>0,{},{timeout:30_000});
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  const measure=()=>p.evaluate(()=>{
   const vis=e=>e&&e.offsetParent!==null,r=e=>e.getBoundingClientRect();
   const back=[...document.querySelectorAll('#moreBack,#messagesBack,#reportBack,#detailBack')].find(vis);if(!back)return null;
   const logo=document.querySelector('body > h1 .pf-brand-word')||document.querySelector('body > h1');
   const h=[...document.querySelectorAll('.page:not([hidden]) h2')].filter(vis).find(e=>r(e).top>r(back).top-1);
   // sichtbarer Abstand: Logo-Unterkante → Knopf, Knopf → Überschrift-Text
   return {id:back.id,above:r(back).top-r(logo).bottom,below:r(h).top-r(back).bottom};
  });
  const seen=[];
  const titles=['Datensicherung','Datenaustausch','Excel / CSV','Belegverwaltung','Fristen','Darstellung','Benutzerprofil','App-Aktualisierung','Nachrichten','Hilfe und Start','Information & Rechtliches'];
  for(const t of titles){
   await p.evaluate(()=>showPage('settings'));
   await p.evaluate(t=>{[...document.querySelectorAll('#moreMenu button')].find(b=>b.querySelector('.moreText')?.childNodes[0].textContent.trim()===t)?.click()},t);
   const m=await measure();assert(m,t+': Zurück-Knopf sichtbar');seen.push(m);
  }
  await p.evaluate(()=>{reportSelectionIds=null;setupReportScope();viewDirty.add('reports');showPage('reports')});seen.push(await measure());
  await p.evaluate(()=>showPage('messagesPage'));seen.push(await measure());
  await p.evaluate(()=>openProject(s.projects.find(x=>!x.parent&&s.entries.some(e=>e.project===x.id)).id));seen.push(await measure());
  for(const m of seen){assert(m,'Messung');assert(Math.abs(m.below-m.above)<=(m.id==='detailBack'?10:16),m.id+': Abstände oben '+m.above+' / unten '+m.below+' nicht ausgeglichen');assert(m.above>=14,m.id+': mindestens 14 px unter dem Logo ('+m.above+')')}
  assert.deepEqual(errors,[]);
  console.log('PASS PFNAV-01: '+seen.length+' Seiten, Abstand oben/unten '+[...new Set(seen.map(m=>Math.round(m.above)+'/'+Math.round(m.below)))].join(', '));
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
