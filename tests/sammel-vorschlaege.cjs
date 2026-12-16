// Test PFBLK-04 (0.8.34): Im Dialog „Auswahl bearbeiten“ erscheinen unter Kategorie und Firma sichtbare Vorschläge:
// vorhandene Werte (nach Häufigkeit), gefiltert nach Eingabe, Antippen übernimmt; Hinweis bei neuem Wert. Nur erfundene Demodaten.
// Gegenprobe: mit app.js aus 0.8.33 muss der Test scheitern.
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
  await p.waitForFunction(()=>typeof s==='object'&&s&&s.entries?.length>=6,{},{timeout:30_000});
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  const ids=await p.evaluate(async()=>{
   const list=s.entries.slice(0,6);
   list.forEach((x,i)=>{x.cat=i<3?'ZZ Häufig':i===3?'ZZ Selten':'';if(i<2)x.company='ZZ Firma Eins';else delete x.company});
   await save();return list.map(x=>x.id);
  });
  await p.evaluate(async ids=>{showPage('bookings');multiMode=true;chosen=new Set(ids);render('bookings')},ids);
  await p.locator('#multiMove').click();
  const dialog=p.locator('dialog.pf-form-dialog[open]');await dialog.waitFor();
  const chips=id=>p.locator('#'+id+' .pf-chip').allTextContents();
  const note=id=>p.locator('#'+id+' .pf-suggest-note').textContent();
  assert.equal(await dialog.locator('datalist').count(),0,'keine unsichtbare Datalist mehr');
  assert(await p.locator('#bulkCatSuggest').isHidden(),'ohne Fokus und ohne Eingabe bleibt der Dialog kurz');
  await p.locator('#bulkCat').focus();
  assert(await p.locator('#bulkCatSuggest').isVisible(),'beim Antippen des Felds erscheinen die Vorschläge');
  assert.match(await note('bulkCatSuggest'),/^Vorhandene Kategorien \(\d+\)/,'Hinweis ohne Eingabe');
  assert((await chips('bulkCatSuggest')).length>=1,'ohne Eingabe werden Kategorien angeboten');
  console.log('PASS PFBLK-04a: ohne Eingabe stehen vorhandene Kategorien sichtbar unter dem Feld');
  await p.locator('#bulkCat').fill('zz');
  assert.deepEqual(await chips('bulkCatSuggest'),['ZZ Häufig','ZZ Selten'],'gefiltert, häufigste zuerst');
  assert.match(await note('bulkCatSuggest'),/^2 passende Kategorien/);
  await p.locator('#bulkCat').fill('zz sel');
  assert.deepEqual(await chips('bulkCatSuggest'),['ZZ Selten']);assert.match(await note('bulkCatSuggest'),/^1 passende Kategorie,/);
  console.log('PASS PFBLK-04b: Eingabe filtert (ohne Rücksicht auf Groß-/Kleinschreibung), häufigste zuerst');
  await p.locator('#bulkCatSuggest .pf-chip').first().click();
  assert.equal(await p.locator('#bulkCat').inputValue(),'ZZ Selten','Antippen übernimmt den Namen');
  assert.equal(await note('bulkCatSuggest'),'Vorhandene Kategorie.');
  assert.equal(await p.locator('#bulkCatSuggest .pf-chip[aria-pressed=true]').count(),1,'gewählter Vorschlag markiert');
  console.log('PASS PFBLK-04c: Antippen übernimmt den Namen, Hinweis „Vorhandene Kategorie“');
  await p.locator('#bulkCat').fill('Völlig neu');
  assert.deepEqual(await chips('bulkCatSuggest'),[]);
  assert.equal(await note('bulkCatSuggest'),'Neue Kategorie „Völlig neu“ wird beim Übernehmen angelegt.');
  console.log('PASS PFBLK-04d: unbekannter Name wird als neue Kategorie angekündigt');
  await p.locator('#bulkCompany').fill('zz');
  assert.deepEqual(await chips('bulkCompanySuggest'),['ZZ Firma Eins']);
  await p.locator('#bulkCompanySuggest .pf-chip').first().click();
  assert.equal(await p.locator('#bulkCompany').inputValue(),'ZZ Firma Eins');
  assert.equal(await note('bulkCompanySuggest'),'Vorhandene Firma.');
  console.log('PASS PFBLK-04e: Firma hat dieselben Vorschläge');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e.message.split('\n').slice(0,6).join('\n'));process.exit(1)});
