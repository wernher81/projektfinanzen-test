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
  const toExchange=()=>p.evaluate(()=>{showPage('settings');const d=document.getElementById('exchangeOpen');d.closest('.settings-card').hidden=false;d.open=true});
  // Suchbegriff: erstes Wort einer Bezeichnung, das nicht alle Buchungen trifft
  const word=await p.evaluate(()=>{const hay=x=>[x.desc,x.cat,x.company,path(x.project)].join(' ').toLowerCase();for(const x of s.entries){const w=(x.desc||'').split(/\s+/).find(t=>t.length>=4);if(!w)continue;const n=s.entries.filter(y=>hay(y).includes(w.toLowerCase())).length;if(n>0&&n<s.entries.length)return w}return null});
  assert.ok(word,'Demodaten liefern einen Suchbegriff');
  const expected=await p.evaluate(w=>s.entries.filter(x=>[x.desc,x.cat,x.company,path(x.project)].join(' ').toLowerCase().includes(w.toLowerCase())).length,word);
  assert.ok(expected>0&&expected<await p.evaluate(()=>s.entries.length));
  // a: Suchbegriff aus Buchungen erscheint im Datenaustausch, Zahl stimmt mit der Trefferliste überein
  await p.evaluate(()=>showPage('bookings'));
  await p.locator('#search').fill(word);
  const list=await p.evaluate(()=>document.querySelectorAll('#entries [data-id], #entries .entry, #entries article').length);
  await toExchange();
  assert.equal(await p.locator('#exchangeSearch').inputValue(),word);
  assert.match(await p.locator('#exchangeSharedNote').innerText(),new RegExp('Suche .'+word));
  assert.equal(await p.evaluate(()=>exRefresh().length),expected);
  assert.match(await p.evaluate(()=>exchangePreview.textContent),new RegExp('^Suche .'+word+'. · '+expected+' Buchung'));
  console.log('PASS PFSHF-03a: Datenaustausch übernimmt den Suchbegriff aus den Buchungen; Zahl und Hinweis stimmen');
  // b: Export-Dialog „Mit den aktuellen Filtern“ nutzt dieselben Treffer
  assert.equal(await p.evaluate(()=>pfCurrentFilter.rows().length),expected);
  console.log('PASS PFSHF-03b: aktuelle Filter für den Export enthalten den Suchbegriff');
  // c: Suchbegriff ändern wirkt sofort; leeren löscht den Filter
  await p.evaluate(()=>showPage('bookings'));await p.locator('#search').fill('');
  await toExchange();
  assert.equal(await p.locator('#exchangeSearch').inputValue(),'');
  assert.equal(await p.evaluate(()=>exRefresh().length),await p.evaluate(()=>s.entries.length));
  console.log('PASS PFSHF-03c: ohne Suchbegriff werden wieder alle Buchungen angezeigt');
  // d: „Nur mit Beleg“ wird ebenfalls übernommen
  await p.evaluate(()=>showPage('bookings'));await p.evaluate(()=>document.getElementById('onlyReceipts').click());
  await toExchange();
  assert.equal(await p.locator('#exchangeReceiptOnly').isChecked(),true);
  const withReceipt=await p.evaluate(()=>s.entries.filter(x=>bookingReceipts(x).length).length);
  assert.equal(await p.evaluate(()=>exRefresh().length),withReceipt);
  console.log('PASS PFSHF-03d: „Nur mit Beleg“ wird übernommen');
  // e: Zurücksetzen leert Suche und Beleg-Filter im Datenaustausch
  await p.evaluate(()=>{exchangeSharedReset.click()});
  assert.equal(await p.locator('#exchangeSearch').inputValue(),'');assert.equal(await p.locator('#exchangeReceiptOnly').isChecked(),false);
  console.log('PASS PFSHF-03e: „Übernommene Filter entfernen“ löscht Suche und Beleg-Filter');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
