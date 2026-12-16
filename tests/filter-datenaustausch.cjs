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
  const setSel=(id,v)=>p.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('change'))},[id,v]);
  const cat=await p.evaluate(()=>[...document.querySelectorAll('#bookingCategory option')].map(o=>o.value).filter(Boolean)[0]);
  const openExchange=async()=>{await p.evaluate(()=>{showPage('settings');const d=document.getElementById('exchangeOpen');d.open=false});await p.evaluate(()=>{const d=document.getElementById('exchangeOpen');d.closest('.settings-card').hidden=false;d.open=true});await p.waitForTimeout(300)};
  const checked=()=>p.evaluate(()=>[...document.querySelectorAll('#exchangeCats input:checked')].map(i=>i.value));
  // a: Kategorie von Buchungen wird vorbelegt, Hinweis sichtbar
  await p.evaluate(()=>showPage('bookings'));
  await setSel('bookingCategory',cat);
  await openExchange();
  assert.deepEqual(await checked(),[cat]);
  assert.match(await p.locator('#exchangeSharedNote').innerText(),/übernommen.*Kategorie/);
  const n=await p.evaluate(()=>exRefresh().length);
  assert.equal(n,await p.evaluate(c=>s.entries.filter(x=>x.cat===c).length,cat));
  console.log('PASS PFSHF-02a: Datenaustausch übernimmt Kategorie, Hinweis und Zahl stimmen');
  // b: eigene Änderung bleibt, solange sich die gemeinsamen Filter nicht ändern
  const second=await p.evaluate(c=>{const i=[...document.querySelectorAll('#exchangeCats input')].find(x=>x.value&&x.value!==c);i.checked=true;return i.value},cat);
  await openExchange();
  assert.deepEqual((await checked()).sort(),[cat,second].sort());
  console.log('PASS PFSHF-02b: eigene Ergänzungen im Datenaustausch bleiben erhalten');
  // b2: Fall vom iPhone: Filter wirkt auch bei geschlossenem Bereich, Hinweis bleibt, Auswahl wird nach Leeren wieder übernommen
  await p.evaluate(()=>{document.getElementById('exchangeOpen').open=false});
  const proj=await p.evaluate(()=>[...document.querySelectorAll('#bookingProject option')].map(o=>o.value).filter(v=>v&&v!==UNASSIGNED)[0]);
  await p.evaluate(()=>showPage('bookings'));
  await setSel('bookingCategory','');await setSel('bookingProject',proj);
  await p.evaluate(()=>showPage('settings'));
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#exchangeProjects input:checked')].map(i=>i.value)),[proj],'Projekt ist auch bei geschlossenem Bereich eingetragen');
  assert.match(await p.locator('#exchangeSharedNote').innerText(),/^Aus den gemeinsamen Filtern übernommen: Projekt/,'Hinweistext wird nicht überschrieben');
  await p.evaluate(()=>exchangeReset.click());
  await openExchange();
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#exchangeProjects input:checked')].map(i=>i.value)),[proj],'nach Zurücksetzen wird der gemeinsame Filter wieder übernommen');
  const m=await p.evaluate(()=>exchangePreview.textContent);assert.match(m,/Projektfilter: 1/);
  assert.equal(await p.evaluate(()=>exRefresh().length),await p.evaluate(pr=>s.entries.filter(x=>within(x.project,pr)).length,proj));
  console.log('PASS PFSHF-02g: Projektfilter wirkt auch bei geschlossenem Bereich; Hinweis bleibt; Vorschau zählt gefiltert');
  // c: kein Zurückschreiben auf andere Seiten
  assert.equal(await p.locator('#bookingProject').inputValue(),proj);
  console.log('PASS PFSHF-02c: Datenaustausch schreibt nicht in die gemeinsamen Filter zurück');
  // d: Firma wird ausdrücklich als nicht anwendbar genannt
  const comp=await p.evaluate(()=>[...document.querySelectorAll('#bookingCompany option')].map(o=>o.value).filter(Boolean)[0]);
  if(comp){await p.evaluate(()=>showPage('bookings'));await setSel('bookingCompany',comp);await openExchange();assert.match(await p.locator('#exchangeSharedNote').innerText(),/Firma.*nicht angewendet/);console.log('PASS PFSHF-02d: Firmenfilter wird als nicht anwendbar genannt')}
  // e: Entfernen
  await p.locator('#exchangeSharedReset').click();
  assert.deepEqual(await checked(),[]);assert.equal(await p.locator('#exchangeSharedBox').isHidden(),true);
  console.log('PASS PFSHF-02e: „Übernommene Filter entfernen“ leert die Auswahl');
  // f: Export-Dialog beschriftet Umfang je nach Format
  await p.evaluate(()=>showPage('bookings'));
  await p.evaluate(()=>{multiMode=false});
  await p.evaluate(()=>document.getElementById('exportOpen')||0);
  await p.evaluate(()=>openExportDialog());
  assert.match(await p.locator('#exportDialog label:has(#ex-exScope-filter)').innerText(),/aktuellen Filtern/);
  await p.locator('#ex-exFormat-austausch').check();
  assert.match(await p.locator('#exportDialog label:has(#ex-exScope-filter)').innerText(),/Datenaustausch/);
  console.log('PASS PFSHF-02f: Export-Dialog nennt den Umfang je nach Format passend');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
