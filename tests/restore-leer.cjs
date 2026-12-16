// Regressionstest PFRST-01 (0.8.29): Wiederherstellung in einen leeren Bestand braucht keine Sicherheitskopie
// (iOS-Vorschau des Downloads unterbrach den Ablauf). Mit Daten bleibt der alte Ablauf mit Sicherheitskopie.
// Nur synthetische Daten.  python3 -m http.server 3870  &&  node tests/restore-leer.cjs
// Gegenprobe: mit backup.js aus 0.8.28 muss PFRST-01a scheitern.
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
 const file=await p.evaluate(async()=>{const old=structuredClone(s);await replaceState({version:1,projects:[{id:'p1',name:'Synthetisch A'}],entries:[]},s);const t=await backupPack(structuredClone(s));return t});
 const reset=async(withData)=>{await p.evaluate(async d=>{document.querySelectorAll('dialog[open]').forEach(x=>x.close());await replaceState(d?{version:1,projects:[{id:'x',name:'Vorhanden'}],entries:[]}:{version:1,projects:[],entries:[]},s)},withData);downloads.length=0};
 const top=()=>p.locator('dialog[open]').last();
 const ok=()=>top().locator('.pf-dialog-actions button:not(.pf-cancel)').first().click();
 const load=()=>p.locator('#restore').setInputFiles({name:'b.json',mimeType:'application/json',buffer:Buffer.from(file)});
 const names=()=>p.evaluate(()=>readState().then(x=>x.data.projects.map(q=>q.name)));
 // A leer
 await reset(false);assert.equal(await p.evaluate(()=>backupHasData()),false);
 await load();await top().getByText(/Alle aktuellen Daten werden ersetzt/).waitFor({timeout:10000});await ok();
 await top().getByText(/Backup wiederhergestellt/).waitFor({timeout:10000});
 assert.deepEqual(downloads,[]);assert.deepEqual(await names(),['Synthetisch A']);
 console.log('PASS PFRST-01a leerer Bestand: ein Bestätigen, kein Download, Daten da');
 await ok();
 // B mit Daten
 await reset(true);assert.equal(await p.evaluate(()=>backupHasData()),true);
 await load();await top().getByText(/Alle aktuellen Daten werden ersetzt/).waitFor({timeout:10000});await ok();
 await top().getByText(/Sicherheitskopie wurde zum Speichern angeboten/).waitFor({timeout:10000});
 assert.equal(downloads.length,1);assert.match(downloads[0],/Vor-Wiederherstellung/);assert.deepEqual(await names(),['Vorhanden']);
 await top().getByRole('button',{name:'Abbrechen'}).click();assert.deepEqual(await names(),['Vorhanden']);
 console.log('PASS PFRST-01b vorhandene Daten: Sicherheitskopie und zweite Bestätigung, Abbruch ändert nichts');
 console.log('pageerrors:',errs.length?errs:'keine');await b.close();
})().catch(e=>{console.error('FAIL',e.message.split('\n').slice(0,8).join('\n'));process.exit(1)});
