const assert = require('node:assert/strict');
const {join} = require('node:path');
const fs = require('node:fs/promises');
const {chromium,webkit} = require('playwright');
const root = process.env.PF_LAB_ROOT || '/workspace/pf-0812-abschluss';
const base = process.env.PF_LAB_URL || 'http://127.0.0.1:3868';
const engine = process.env.PF_ENGINE || 'Chromium';
const scope = 'excel'+engine.toLowerCase();
const url = base+'/'+scope+'/';
const build = process.env.PF_TEST_BUILD || 'test-lab2';
const label = id => '#'+id;
const worksheet = name => join(__dirname,'fixtures','xlsx',name+'.xlsx');
(async()=>{
 await fs.writeFile(join(root,'run',scope+'.json'),JSON.stringify({root:join(root,build)}));
 const b=await (engine==='WebKit'?webkit:chromium).launch(engine==='WebKit'?
  {executablePath:process.env.WEBKIT_WRAPPER}:{executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const c=await b.newContext({acceptDownloads:true});
  const p=await c.newPage();
  await p.goto(url+'aktualisieren.html');
  await p.locator('#transitionStart').click({timeout:60_000});
  await p.waitForFunction(()=>typeof s!=='undefined'&&s);
  if(await p.locator('#welcomeStart').isVisible())await p.locator('#welcomeStart').click();
  await p.evaluate(()=>pfOpenUpdate());
  await p.locator('#checkUpdate').click();
  await p.locator('#applyUpdate').click({timeout:60_000});
  await p.waitForFunction(()=>typeof s!=='undefined'&&s&&APP_RELEASE.version==='0.8.12');
  await p.evaluate(async()=>{
   await replaceState({version:1,projects:[{id:'p',name:'Synthetische Fahrt'}],entries:[]},s);
   backupSet({...backupSettings(),days:0});
   document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
  });
  const click=id=>p.locator(label(id)).click();
  const confirm=()=>p.locator('dialog[open]').last().locator('.pf-dialog-actions button:not(.pf-cancel)').first().click();
  const preview=()=>p.locator('#importPreview').innerText();
  const dialog=p.locator('#importDialog');
  async function load(name){
   await p.locator('#importcsv').setInputFiles(worksheet(name));
   await dialog.waitFor();
  }
  await p.evaluate(()=>{showPage('settings');document.querySelectorAll('#moreMenu .moreGroup').forEach(x=>x.open=true);});
  await p.locator('#moreMenu').getByRole('button',{name:'Excel / CSV',exact:true}).click();
  // The chosen files are decoded in the current page; no fetch to any HTTP endpoint is needed.
  await p.evaluate(()=>{localStorage.setItem(RELEASE_PROFILE.autoUpdate,'off');$('autoUpdateCheck').checked=false;});
  const network=[];
  await p.route('**/*',route=>{network.push(route.request().url());return route.abort();});
  if(engine==='Chromium')await c.setOffline(true);
  await load('charges-combined');
  assert.deepEqual(await p.locator('#importSheetSelect option').allTextContents(),['Ladevorgänge','Monatsübersicht']);
  assert.equal(await p.locator('#importHeaderRow').inputValue(),'4');
  assert.match(await preview(),/31 importierbar · 0 mögliche Dubletten · 0 Fehler/);
  assert.match(await preview(),/476,86/);
  assert.match(await preview(),/2 Zeilen ausgeschlossen/);
  await p.locator('#importSheetSelect').selectOption({label:'Monatsübersicht'});
  assert.match(await preview(),/1 importierbar/);
  await p.locator('#importSheetSelect').selectOption({label:'Ladevorgänge'});
  assert.match(await preview(),/31 importierbar/);
  await p.locator('#importExcluded').fill('5, 6–7');
  await p.locator('#importExcluded').press('Tab');
  assert.match(await preview(),/28 importierbar/);
  await p.locator('#importExcluded').fill('');
  await p.locator('#importExcluded').press('Tab');
  await p.locator('#importDialog details summary').click();
  await p.locator('#importProject').selectOption('p');
  await p.locator('#importAssignProject').check();
  await p.locator('#importCategory').fill('Mobilität');
  await p.locator('#importCompany').fill('Synthetische Ladestation');
  let state=await p.evaluate(()=>readState());
  assert.equal(state.data.entries.length,0);
  await click('importConfirm');
  await p.locator('dialog[open]').last().getByRole('button',{name:'Abbrechen'}).click();
  assert.equal((await p.evaluate(()=>readState())).data.entries.length,0);
  await click('importConfirm');await confirm();
  assert.equal((await p.evaluate(()=>readState())).data.entries.length,0);
  await p.locator('dialog[open]').last().getByText(/Sicherheitskopie in Dateien/).waitFor();
  await confirm();
  await p.waitForFunction(()=>s.entries.length===31);
  state=await p.evaluate(()=>readState());
  assert.equal(state.data.entries.reduce((n,x)=>n+x.cents,0),47686);
  assert(state.data.entries.every(x=>x.kind==='Ausgabe'&&x.project==='p'&&x.cat==='Mobilität'&&x.company==='Synthetische Ladestation'));
  await p.locator('dialog[open]').last().getByRole('button',{name:'OK'}).click();
  await load('charges-combined');
  await p.locator('#importDialog details summary').evaluate(node=>node.parentElement.open=true);
  await p.locator('#importProject').selectOption('p');
  await p.locator('#importAssignProject').check();
  await p.locator('#importCategory').fill('Mobilität');
  await p.locator('#importCompany').fill('Synthetische Ladestation');
  assert.match(await preview(),/0 importierbar · 31 mögliche Dubletten · 0 Fehler/);
  await click('importCancel');
  console.log('PASS XLSX01 zwei Blätter, Zeile 4, 31 Buchungen/47.686 Cent, Summenzeile, Zuordnungen, beide Bestätigungen, Dubletten',engine);

  await load('shared-formula-1904');
  assert.match(await preview(),/1 importierbar · 0 mögliche Dubletten · 1 Fehler/);
  assert.match(await preview(),/1904-01-01 · Muster Ladestation/);
  assert.match(await preview(),/12,34/);
  await click('importCancel');
  await load('manual-header');
  await p.locator('#importHeaderRow').fill('7');await p.locator('#importHeaderRow').press('Tab');
  for(const [field,col] of [['date','1'],['desc','3'],['amount','7']])
   await p.locator('#map_'+field).selectOption(col);
  assert.match(await preview(),/2 importierbar/);
  await click('importCancel');
  for(const name of ['relocated-workbook','strict-namespace','libreoffice-native']){
   await load(name);
   assert.match(await preview(),/31 importierbar/);
   await click('importCancel');
  }
  console.log('PASS XLSX02 Formelcache, 1904, manuelle Zeile/Zuordnung, OOXML Strict, LibreOffice, verlegte Arbeitsmappe',engine);

  const exported=await p.evaluate(async()=>Array.from(new Uint8Array(await pfExcelBuild(s.entries,false).arrayBuffer())));
  await p.locator('#importcsv').setInputFiles({name:'Eigenexport.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(exported)});
  await dialog.waitFor();
  assert.match(await preview(),/0 importierbar · 31 mögliche Dubletten · 0 Fehler/);
  await click('importCancel');
  await p.locator('#importcsv').setInputFiles({name:'Synthetisch.csv',mimeType:'text/csv',buffer:Buffer.from(
   'Datum;Beschreibung;Betrag\n13.12.2026;CSV Ertrag;3,05\n14.12.2026;CSV Ausgabe;-2,13\n15.12.2026;Unexakt;1,001')});
  await dialog.waitFor();
  assert.match(await preview(),/2 importierbar · 0 mögliche Dubletten · 1 Fehler/);
  assert.match(await preview(),/Ausgaben.*2,13.*Erträge.*3,05/s);
  await click('importCancel');
  assert.equal((await p.evaluate(()=>readState())).data.entries.length,31);
  assert.deepEqual(network,[]);
  console.log('PASS XLSX03 Eigenexport, CSV, keine Netzwerkabfragen',engine);
 }finally{await b.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
