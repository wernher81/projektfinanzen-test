const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.env.TEST_URL||'http://127.0.0.1:3870/index.html?demo=1';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const p=await (await b.newContext({serviceWorkers:'block',viewport:{width:390,height:800}})).newPage();p.setDefaultTimeout(15000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.waitForFunction(()=>typeof s!=='undefined'&&s&&s.entries?.length>=6);
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  const openAll=()=>p.evaluate(()=>document.querySelectorAll('.pf-filter-disclosure').forEach(d=>d.open=true));
  const V=id=>p.locator('#'+id).inputValue();
  const cats=await p.evaluate(()=>[...document.querySelectorAll('#bookingCategory option')].map(o=>o.value).filter(Boolean));
  const proj=await p.evaluate(()=>[...document.querySelectorAll('#bookingProject option')].map(o=>o.value).filter(v=>v&&v!==UNASSIGNED)[0]);
  const cat=cats[0];
  // a: Kategorie auf Buchungen → Projekte und Auswertungen übernehmen sie
  await p.evaluate(()=>showPage('bookings'));await openAll();
  await p.locator('#bookingCategory').selectOption(cat);
  assert.equal(await V('catfilter'),cat);
  await p.evaluate(()=>showPage('overview'));
  assert.equal(await p.evaluate(()=>overviewEntries().length),await p.evaluate(c=>s.entries.filter(x=>x.cat===c).length,cat),'Projekte rechnen mit dem übernommenen Filter');
  await p.evaluate(()=>showPage('bookings'));
  await p.evaluate(()=>{reportSelectionIds=null;setupReportScope();viewDirty.add('reports');showPage('reports')});await openAll();
  assert.equal(await V('reportCategory'),'cat:'+cat);
  console.log('PASS PFSHF-01a: Kategorie gilt auf Buchungen, Projekte und Auswertungen');
  // b: Projekt auf Auswertungen → Buchungen/Projekte; Zahlen passen zum Filter
  await p.locator('#reportProject').selectOption(proj);
  assert.equal(await V('bookingProject'),proj);assert.equal(await V('filter'),proj);
  console.log('PASS PFSHF-01b: Projekt gilt auf allen drei Seiten');
  // c: Zeitraum Projekte → Buchungen
  await p.evaluate(()=>showPage('overview'));await openAll();
  await p.locator('#period').selectOption('year');
  assert.equal(await V('bookingPeriod'),'year');
  const y=new Date().getFullYear();
  assert.equal(await V('bookingFrom'),y+'-01-01');
  await p.evaluate(()=>showPage('bookings'));await openAll();
  await p.locator('#bookingPeriod').selectOption('lastMonth');
  assert.equal(await V('period'),'custom');assert.equal(await V('from'),await V('bookingFrom'));
  console.log('PASS PFSHF-01c: Zeitraum wird zwischen Projekte und Buchungen abgeglichen');
  // d: Buchungsliste zeigt nur gefilterte Treffer, Projektseite zählt gleich
  const hint=await p.locator('#bookingFilterDetails .pf-shared-note').innerText();
  assert.match(hint,/Gemeinsamer Filter aktiv/);assert.match(hint,/Kategorie/);
  console.log('PASS PFSHF-01d: Hinweis nennt die aktiven gemeinsamen Filter');
  // e: Alle Filter zurücksetzen leert alle drei Seiten
  await p.evaluate(()=>{document.getElementById('bookingFilterDetails').open=true});
  await p.locator('#clearFilters').click();
  for(const id of ['catfilter','bookingCategory','filter','bookingProject','from','bookingFrom'])assert.equal(await V(id),'',id);
  await p.evaluate(()=>{viewDirty.add('reports');showPage('reports')});
  assert.equal(await V('reportCategory'),'');assert.equal(await V('reportProject'),'');
  console.log('PASS PFSHF-01e: Zurücksetzen gilt für alle Seiten');
  // f: ausgeschaltet bleiben die Seiten unabhängig
  await p.evaluate(()=>showPage('bookings'));
  await p.evaluate(()=>{document.getElementById('bookingFilterDetails').open=true});
  await p.locator('#bookingFilterDetails .pf-shared-toggle').uncheck();
  await p.locator('#bookingCategory').selectOption(cat);
  assert.equal(await V('catfilter'),'');
  await p.locator('#bookingFilterDetails .pf-shared-toggle').check();
  assert.equal(await V('catfilter'),cat);
  console.log('PASS PFSHF-01f: Schalter „Filter auf allen Seiten gleich halten“');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
