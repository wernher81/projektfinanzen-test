// Regressionstest PFIMP-01 (0.8.13): Tabellenimport ohne erzwungene Sicherheitskopie,
// wenn eine bestätigte externe Sicherung dem aktuellen Bestand entspricht.
// Nur synthetische Daten (Fixture charges-combined). Aufbau wie excel-compat.cjs.
const assert = require('node:assert/strict');
const {join} = require('node:path');
const fs = require('node:fs/promises');
const {chromium,webkit} = require('playwright');
const root = process.env.PF_LAB_ROOT || '/workspace/pf-0812-abschluss';
const base = process.env.PF_LAB_URL || 'http://127.0.0.1:3868';
const engine = process.env.PF_ENGINE || 'Chromium';
const scope = 'importabdeckung'+engine.toLowerCase();
const url = base+'/'+scope+'/';
const build = process.env.PF_TEST_BUILD || 'test-lab2';
const worksheet = name => join(__dirname,'fixtures','xlsx',name+'.xlsx');
(async()=>{
 await fs.writeFile(join(root,'run',scope+'.json'),JSON.stringify({root:join(root,build)}));
 const b=await (engine==='WebKit'?webkit:chromium).launch(engine==='WebKit'?
  {executablePath:process.env.WEBKIT_WRAPPER}:{executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const c=await b.newContext({acceptDownloads:true});
  const p=await c.newPage();
  const downloads=[];
  p.on('download',d=>downloads.push(d.suggestedFilename()));
  await p.goto(url);
  await p.waitForFunction(()=>typeof s!=='undefined'&&s&&typeof APP_RELEASE!=='undefined',{},{timeout:60_000});
  if(await p.locator('#welcomeStart').isVisible())await p.locator('#welcomeStart').click();
  const reset=()=>p.evaluate(async()=>{
   await replaceState({version:1,projects:[{id:'p',name:'Synthetische Fahrt'}],entries:[]},s);
   document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
  });
  await reset();
  await p.evaluate(()=>{localStorage.setItem(RELEASE_PROFILE.autoUpdate,'off');$('autoUpdateCheck').checked=false;});
  await p.evaluate(()=>{showPage('settings');document.querySelectorAll('#moreMenu .moreGroup').forEach(x=>x.open=true);});
  await p.locator('#moreMenu').getByRole('button',{name:'Excel / CSV',exact:true}).click();
  const dialog=p.locator('#importDialog');
  const topDialog=()=>p.locator('dialog[open]').last();
  const confirm=()=>topDialog().locator('.pf-dialog-actions button:not(.pf-cancel)').first().click();
  const entries=()=>p.evaluate(()=>readState().then(x=>x.data.entries.length));
  async function load(){
   await p.locator('#importcsv').setInputFiles(worksheet('charges-combined'));
   await dialog.waitFor();
   await p.locator('#importAssignProject').waitFor({state:'attached'});
  }

  // A) Bestätigte externe Sicherung, Bestand unverändert: kein Dateiexport, kein zweiter Dialog.
  await p.evaluate(async()=>backupSet({...backupSettings(),days:0,confirmed:new Date().toISOString(),hash:await backupHash(JSON.stringify(s))}));
  assert.equal(await p.evaluate(()=>backupCurrent()),true);
  await load();
  await p.locator('#importConfirm').click();
  await topDialog().getByText(/keine weitere Sicherheitskopie nötig/).waitFor();
  await confirm();
  await p.waitForFunction(()=>s.entries.length===31);
  assert.equal(await entries(),31);
  assert.equal(await p.getByText(/Sicherheitskopie in Dateien/).count(),0);
  assert.deepEqual(downloads,[],'PFIMP-01 A: kein Download der Sicherheitskopie');
  await topDialog().getByRole('button',{name:'OK'}).click();
  console.log('PASS PFIMP-01a bestätigte Sicherung deckt Bestand: Import ohne Zweitdialog und ohne Download',engine);

  // B) Bestand seit der bestätigten Sicherung geändert: alter Ablauf mit Sicherheitskopie und zweitem Dialog.
  await reset();
  await p.evaluate(()=>backupSet({...backupSettings(),days:0,confirmed:new Date().toISOString(),hash:'veraltet'}));
  assert.equal(await p.evaluate(()=>backupCurrent()),false);
  await load();
  await p.locator('#importConfirm').click();
  assert.equal(await topDialog().getByText(/keine weitere Sicherheitskopie/).count(),0);
  await confirm();
  await topDialog().getByText(/Sicherheitskopie in Dateien/).waitFor();
  assert.equal(downloads.length,1,'PFIMP-01 B: Sicherheitskopie wird angeboten');
  assert.match(downloads[0],/Vor-Tabellenimport/);
  assert.equal(await entries(),0,'vor der zweiten Bestätigung nichts geschrieben');
  await topDialog().getByRole('button',{name:'Abbrechen'}).click();
  assert.equal(await entries(),0);
  console.log('PASS PFIMP-01b ohne passende Sicherung: Sicherheitskopie und Zweitdialog, Abbruch schreibt nichts',engine);

  // C) Ohne bestätigte Sicherung überhaupt: ebenfalls alter Ablauf.
  await p.evaluate(()=>backupSet({days:0}));
  assert.equal(await p.evaluate(()=>backupCurrent()),false);
  await p.locator('#importConfirm').click();
  assert.equal(await topDialog().getByText(/keine weitere Sicherheitskopie/).count(),0);
  await topDialog().getByRole('button',{name:'Abbrechen'}).click();
  assert.equal(await entries(),0);
  console.log('PASS PFIMP-01c ohne bestätigte Sicherung: alter Ablauf',engine);
 }finally{await b.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
