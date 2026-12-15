// Tests PFBLK-01..03 (0.8.26): Sammelbearbeitung (Projekt, Kategorie, Firma) mit Rückgängig; Beschriftung „Bezeichnung“.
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
  await p.waitForFunction(()=>typeof s==='object'&&s&&s.entries?.length>=6,{},{timeout:30_000});
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  // Ausgangslage: 6 Buchungen, 3 ohne, 3 mit Kategorie; keine Firma bei 4
  const ids=await p.evaluate(async()=>{
   const list=s.entries.slice(0,6);
   list.forEach((x,i)=>{x.cat=i<3?'':'AltKat';if(i<4)delete x.company;else x.company='AltFirma'});
   await save();return list.map(x=>x.id);
  });
  const snap=()=>p.evaluate(ids=>ids.map(id=>{const x=s.entries.find(e=>e.id===id);return {cat:x.cat||'',company:x.company||'',project:x.project||'',upd:x.updatedAt||''}}),ids);
  const before=await snap();
  const choose=()=>p.evaluate(async ids=>{showPage('bookings');multiMode=true;chosen=new Set(ids);render('bookings');},ids);
  const dialog=p.locator('dialog.pf-form-dialog[open]');
  await choose();
  await p.locator('#multiMove').click();
  await dialog.waitFor();
  // PFBLK-03: Feld heißt Bezeichnung
  assert.equal(await p.locator('#bulkProject').inputValue(),'__keep','Projekt steht auf „Nicht ändern“');
  assert.equal(await p.locator('#multiMove').textContent(),'Auswahl bearbeiten');
  assert(await p.locator('#bulkOnlyEmpty').isChecked(),'Nur-leere-Option standardmäßig an');
  assert(await p.locator('.pf-dialog-actions button[type=submit]').isDisabled(),'ohne Eingabe nichts zu übernehmen');
  // Kategorie nur bei leeren
  await p.locator('#bulkCat').fill('NeuKat');
  await p.locator('#bulkCompany').fill('NeueFirma');
  const sum=await p.locator('.pf-bulk-summary').textContent();
  assert.match(sum,/^4 von 6 Buchungen werden geändert/,'Zusammenfassung: '+sum);
  assert.match(sum,/Kategorie: 3/);assert.match(sum,/Firma: 4/);
  await p.locator('.pf-dialog-actions button[type=submit]').click();
  await p.locator('dialog.pf-dialog[open]').waitFor();
  assert.match(await p.locator('dialog.pf-dialog[open]').innerText(),/rückgängig/);
  await p.locator('dialog.pf-dialog[open] .pf-dialog-actions button:not(.pf-cancel)').first().click();
  await p.locator('.pf-bulk-undo').waitFor();
  const after=await snap();
  assert.deepEqual(after.map(x=>x.cat),['NeuKat','NeuKat','NeuKat','AltKat','AltKat','AltKat'],'nur leere Kategorien ergänzt');
  assert.deepEqual(after.map(x=>x.company),['NeueFirma','NeueFirma','NeueFirma','NeueFirma','AltFirma','AltFirma'],'nur leere Firmen ergänzt');
  assert(after[0].upd&&after[0].upd!==before[0].upd,'Änderungszeit gesetzt');
  assert.equal(after[5].upd,before[5].upd,'unveränderte Buchung behält Änderungszeit');
  console.log('PASS PFBLK-01: Sammelbearbeitung ergänzt nur leere Kategorie/Firma');
  // PFBLK-02: Rückgängig stellt Werte und Zeitstempel wieder her
  await p.locator('.pf-bulk-undo button:has-text("Rückgängig")').click();
  await p.locator('.pf-bulk-undo').waitFor({state:'detached'});
  const undone=await snap();
  assert.deepEqual(undone,before,'Rückgängig stellt alle Werte wieder her');
  console.log('PASS PFBLK-02: Rückgängig stellt Kategorie, Firma und Änderungszeit wieder her');
  // Überschreiben + Projekt, danach nach Änderung einer Buchung nur teilweise rückgängig
  await choose();
  await p.locator('#multiMove').click();await dialog.waitFor();
  await p.locator('#bulkOnlyEmpty').uncheck();
  await p.locator('#bulkCat').fill('Ueberschrieben');
  assert.match(await p.locator('.pf-bulk-summary').textContent(),/^6 von 6 Buchungen werden geändert/);
  await p.locator('.pf-dialog-actions button[type=submit]').click();
  await p.locator('dialog.pf-dialog[open] .pf-dialog-actions button:not(.pf-cancel)').first().click();
  await p.locator('.pf-bulk-undo').waitFor();
  assert.deepEqual((await snap()).map(x=>x.cat),Array(6).fill('Ueberschrieben'));
  await p.evaluate(async id=>{const x=s.entries.find(e=>e.id===id);x.cat='Manuell';await save()},ids[0]);
  await p.locator('.pf-bulk-undo button:has-text("Rückgängig")').click();
  await p.locator('dialog.pf-dialog[open]').waitFor();
  assert.match(await p.locator('dialog.pf-dialog[open]').innerText(),/5 Buchungen zurückgesetzt\. 1 wurden? inzwischen geändert/);
  const part=await snap();
  assert.equal(part[0].cat,'Manuell','inzwischen geänderte Buchung bleibt unverändert');
  assert.deepEqual(part.slice(1).map(x=>x.cat),before.slice(1).map(x=>x.cat));
  console.log('PASS PFBLK-02b: Rückgängig überspringt inzwischen geänderte Buchungen');
  // PFBLK-03: Feld „Bezeichnung“ statt „Beschreibung“
  await p.evaluate(()=>showPage('new'));
  const label=await p.evaluate(()=>$('desc').closest('label').firstChild.textContent.trim());
  assert.equal(label,'Bezeichnung');
  console.log('PASS PFBLK-03: Feld heißt „Bezeichnung“');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
