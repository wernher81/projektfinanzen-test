// Regressionstest PFRST-02 (0.8.31): Austauschdatei in eine leere App einlesen braucht keine Sicherheitskopie
// und kein zweites Fenster (iOS-Dateivorschau). Mit Daten bleibt der alte Ablauf. Nur synthetische Daten.
//   python3 -m http.server 3870  &&  node tests/import-leer.cjs
// Gegenprobe: mit exchange.js aus 0.8.30 muss PFRST-02a scheitern.
const assert=require('node:assert/strict');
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
 const top=()=>p.locator('dialog[open]').last();
 const ok=()=>top().locator('.pf-dialog-actions button:not(.pf-cancel)').first().click();
 const reset=async(projects,entries=[])=>{await p.evaluate(async([list,rows])=>{document.querySelectorAll('dialog[open]').forEach(x=>x.close());await replaceState({version:1,projects:list,entries:rows},s)},[projects,entries]);downloads.length=0};
 const names=()=>p.evaluate(()=>readState().then(x=>x.data.projects.map(q=>q.name)));
 await reset([{id:'p1',name:'Synthetisch A'}],[{id:'e1',project:'p1',kind:'Ausgabe',date:'2026-03-10',desc:'Ersatzteil',cat:'Material',cents:1890,createdAt:'2026-03-10T10:00:00.000Z',createdBy:'Test',updatedAt:'2026-03-10T10:00:00.000Z',updatedBy:'Test'}]);
 const dl=p.waitForEvent('download');await p.evaluate(()=>$('exchangeExport').click());
 await top().waitFor({timeout:10000});await ok();
 const file=await (await dl).createReadStream().then(st=>new Promise(r=>{let s='';st.on('data',d=>s+=d);st.on('end',()=>r(s))}));
 const load=async()=>{await p.locator('#exchangeImport').setInputFiles({name:'a.json',mimeType:'application/json',buffer:Buffer.from(file)});await top().getByText(/Buchungen zum Import auswählen/).waitFor({timeout:10000});await top().getByRole('button',{name:'Auswahl übernehmen'}).click()};
 // A leer
 await reset([]);assert.equal(await p.evaluate(()=>backupHasData()),false);
 await load();await top().getByText(/Import durchführen/).waitFor({timeout:10000});await ok();
 await top().getByText(/Import abgeschlossen/).waitFor({timeout:10000});
 assert.deepEqual(downloads,[]);assert.deepEqual(await names(),['Synthetisch A']);assert.equal(await p.evaluate(()=>s.entries.length),1);
 console.log('PASS PFRST-02a leerer Bestand: ein Bestätigen, kein Download, Daten da');await ok();
 // B mit Daten
 await reset([{id:'x',name:'Vorhanden'}]);assert.equal(await p.evaluate(()=>backupHasData()),true);
 await load();await top().getByText(/Import durchführen/).waitFor({timeout:10000});await ok();
 await top().getByText(/Sicherheitskopie in Dateien/).waitFor({timeout:10000});
 assert.equal(downloads.length,1);assert.match(downloads[0],/Vor-Import/);assert.deepEqual(await names(),['Vorhanden']);
 await top().getByRole('button',{name:'Abbrechen'}).click();assert.deepEqual(await names(),['Vorhanden']);
 console.log('PASS PFRST-02b vorhandene Daten: Sicherheitskopie und zweite Bestätigung, Abbruch ändert nichts');
 console.log('pageerrors:',errs.length?errs:'keine');await b.close();
})().catch(e=>{console.error('FAIL',e.message.split('\n').slice(0,8).join('\n'));process.exit(1)});
