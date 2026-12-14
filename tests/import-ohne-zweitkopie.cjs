// Regressionstest PFIMP-01 (0.8.13): Tabellenimport ohne erzwungene Sicherheitskopie,
// wenn eine bestätigte externe Sicherung dem aktuellen Bestand entspricht.
// Ausschließlich synthetische Daten (Fixture charges-combined). Kein Update-Labor nötig:
//   python3 -m http.server 3870   (im Repository-Stamm oder im TEST-Build)
//   node tests/import-ohne-zweitkopie.cjs
// Optional: PF_STATIC_URL, CHROMIUM_EXECUTABLE. Der Service Worker wird blockiert.
// Gegenprobe: mit import.js aus 0.8.12 muss PFIMP-01a scheitern.
const assert=require('node:assert/strict');const {join}=require('node:path');
const {chromium}=require('playwright');
const URL_=process.env.PF_STATIC_URL||'http://127.0.0.1:3870/index.html';
const exe=process.env.CHROMIUM_EXECUTABLE;
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 const c=await b.newContext({acceptDownloads:true,serviceWorkers:'block'});
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 const downloads=[];p.on('download',d=>downloads.push(d.suggestedFilename()));
 await p.goto(URL_);
 await p.waitForFunction(()=>typeof s!=='undefined'&&s&&typeof APP_RELEASE!=='undefined',{},{timeout:30000});
 if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
 const reset=()=>p.evaluate(async()=>{await replaceState({version:1,projects:[{id:'p',name:'Synthetische Fahrt'}],entries:[]},s);document.querySelectorAll('dialog[open]').forEach(d=>d.close());});
 await reset();
 await p.evaluate(()=>{showPage('settings');document.querySelectorAll('#moreMenu .moreGroup').forEach(x=>x.open=true);});
 await p.locator('#moreMenu').getByRole('button',{name:'Excel / CSV',exact:true}).click();
 const dialog=p.locator('#importDialog'),top=()=>p.locator('dialog[open]').last();
 const confirm=()=>top().locator('.pf-dialog-actions button:not(.pf-cancel)').first().click();
 const n=()=>p.evaluate(()=>readState().then(x=>x.data.entries.length));
 const load=async()=>{await p.locator('#importcsv').setInputFiles(join(__dirname,'fixtures','xlsx','charges-combined.xlsx'));await dialog.waitFor();};
 // A
 await p.evaluate(async()=>backupSet({...backupSettings(),days:0,confirmed:new Date().toISOString(),hash:await backupHash(JSON.stringify(s))}));
 assert.equal(await p.evaluate(()=>backupCurrent()),true);
 await load();await p.locator('#importConfirm').click();
 await top().getByText(/keine weitere Sicherheitskopie nötig/).waitFor({timeout:10000});
 await confirm();await p.waitForFunction(()=>s.entries.length===31,{},{timeout:15000});
 assert.equal(await p.getByText(/Sicherheitskopie in Dateien/).count(),0);assert.deepEqual(downloads,[]);
 console.log('PASS PFIMP-01a gedeckter Bestand: Import ohne Zweitdialog und ohne Download');
 await top().getByRole('button',{name:'OK'}).click();
 // B
 await reset();await p.evaluate(()=>backupSet({...backupSettings(),days:0,confirmed:new Date().toISOString(),hash:'veraltet'}));
 assert.equal(await p.evaluate(()=>backupCurrent()),false);
 await load();await p.locator('#importConfirm').click();
 assert.equal(await top().getByText(/keine weitere Sicherheitskopie/).count(),0);
 await confirm();await top().getByText(/Sicherheitskopie in Dateien/).waitFor({timeout:10000});
 assert.equal(downloads.length,1);assert.match(downloads[0],/Vor-Tabellenimport/);assert.equal(await n(),0);
 await top().getByRole('button',{name:'Abbrechen'}).click();assert.equal(await n(),0);
 console.log('PASS PFIMP-01b veraltete Sicherung: alter Ablauf, Abbruch schreibt nichts');
 // C
 await p.evaluate(()=>backupSet({days:0}));assert.equal(await p.evaluate(()=>backupCurrent()),false);
 await p.locator('#importConfirm').click();
 assert.equal(await top().getByText(/keine weitere Sicherheitskopie/).count(),0);
 await top().getByRole('button',{name:'Abbrechen'}).click();assert.equal(await n(),0);
 console.log('PASS PFIMP-01c ohne bestätigte Sicherung: alter Ablauf');console.log('pageerrors:',errs.length?errs:'keine');
 await b.close();
})().catch(e=>{console.error('FAIL',e.message.split('\n').slice(0,6).join('\n'));process.exit(1)});
