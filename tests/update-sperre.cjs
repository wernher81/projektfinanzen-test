// Test PFUPD-01 (0.8.27): Wenn ein Update wegen offener Eingaben nicht startet, nennt die App den konkreten Grund
// direkt unter dem Update-Knopf und bietet einen Sprung zum Entwurf an. Nur erfundene Daten, Update-Dienst wird nachgebildet.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const URL_ = process.env.PF_STATIC_URL || 'http://127.0.0.1:3870/index.html';
const exe = process.env.CHROMIUM_EXECUTABLE;
const root = path.join(__dirname,'..');
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  const p=await (await b.newContext({serviceWorkers:'block',viewport:{width:390,height:799}})).newPage();p.setDefaultTimeout(60_000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(URL_);
  await p.waitForFunction(()=>typeof s==='object'&&s,{},{timeout:30_000});
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  await p.evaluate(()=>{ // Hinweis-Markup wie im Update-Paket (scripts/build-update-lab.mjs)
   $('checkStatus').insertAdjacentHTML('afterend','<div id="updateNotice" hidden><strong>Neue Version verfügbar</strong><p id="updateNotes"></p><div class="pf-dialog-actions"><button type="button" id="updateLater" class="pf-cancel">Später</button><button type="button" id="applyUpdate">Jetzt aktualisieren</button></div></div>');
  });
  await p.addScriptTag({content:fs.readFileSync(path.join(root,'updates/update-client.js'),'utf8')});
  await p.evaluate(()=>{window.pfUpdateRequest=async type=>{if(type==='PF_CHECK')return {available:{id:'test',version:'9.9.9',notes:'Test'}};throw Error('nicht verfügbar')}});
  const open=async()=>{await p.evaluate(()=>{pfOpenUpdate()});await p.locator('#checkUpdate').click();await p.locator('#applyUpdate').waitFor();};
  const block=()=>p.locator('#updateBlock');
  // 1. Entwurf in „Neue Buchung“
  await p.evaluate(()=>{showPage('new');$('desc').value='Innermanzing';$('amount').value='13,03'});
  await open();
  await p.locator('#applyUpdate').click();
  await block().waitFor({state:'visible'});
  const text=await block().innerText();
  assert.match(text,/Entwurf/);assert.match(text,/Innermanzing/);assert.match(text,/€ 13,03/,'Text nennt Bezeichnung und Betrag: '+text);
  // Meldung liegt direkt unter dem Update-Knopf (im Hinweisfeld)
  const order=await p.evaluate(()=>{const a=$('applyUpdate').getBoundingClientRect(),m=$('updateBlock').getBoundingClientRect();return m.top>=a.bottom});
  assert(order,'Meldung steht unter dem Knopf „Jetzt aktualisieren“');
  assert.equal((await p.locator('#checkStatus').textContent()).trim(),'','alte allgemeine Meldung nicht mehr');
  // Sprung zum Entwurf
  await p.locator('#updateBlockGo').click();
  assert.equal(await p.evaluate(()=>document.querySelector('.page:not([hidden])').id),'new');
  assert.equal(await p.locator('#desc').inputValue(),'Innermanzing','Entwurf bleibt unverändert');
  console.log('PASS PFUPD-01a: Entwurf wird mit Inhalt genannt, Knopf springt zum Formular');
  // 2. Ohne Entwurf, aber offener Dialog
  await p.evaluate(()=>{$('cancel').click()});
  await p.evaluate(()=>{pfOpenUpdate()});
  await p.evaluate(()=>{const d=document.createElement('dialog');d.id='zzDialog';document.body.append(d);d.showModal()});
  const reason=await p.evaluate(()=>pfUpdateBlock());
  assert.match(reason.text,/Fenster/);assert(!reason.goto);
  await p.evaluate(()=>document.querySelector('#zzDialog').remove());
  // 3. Alles frei: keine Sperre
  assert.equal(await p.evaluate(()=>pfUpdateBlock()),null,'ohne offene Eingabe keine Sperre');
  console.log('PASS PFUPD-01b: anderer Grund (Fenster offen) wird benannt, ohne Sprungknopf; frei = keine Sperre');
  // 4. Übrig gebliebene Auswahl in Backup-/Import-Feldern sperrt nicht (0.8.30); ausgewählter Beleg schon
  const pick=id=>p.evaluate(i=>{const dt=new DataTransfer();dt.items.add(new File(['x'],'a.json'));document.getElementById(i).files=dt.files},id);
  for(const id of ['restore','backupVerify','exchangeImport','importcsv'])await pick(id);
  assert.equal(await p.evaluate(()=>pfUpdateBlock()),null,'Reste in Backup-/Importfeldern sperren nicht');
  await pick('receipt');
  assert.match((await p.evaluate(()=>pfUpdateBlock())).text,/Datei ausgewählt/);
  console.log('PASS PFUPD-01c: Reste in Backup-/Importfeldern sperren nicht, ausgewählter Beleg schon');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
