// Regressionstest PFBIG-01 (0.8.13): Tabellenimport, Sicherung und Rücklesen bei großem Bestand (~25 MB).
// Hintergrund: Auf dem iPhone ging der Import bei ~23 MB nach der Sicherheitskopie verloren.
// Ausschließlich synthetische Zufallsdaten. Aufruf wie import-ohne-zweitkopie.cjs
// (statischer Server, PF_STATIC_URL, CHROMIUM_EXECUTABLE). Der Service Worker wird blockiert.
// Dieser Test belegt nicht das iOS-Verhalten (App-Neustart durch iOS); dafür bleibt die iPhone-Abnahme.
const assert = require('node:assert/strict');
const {join} = require('node:path');
const {chromium} = require('playwright');
const URL_ = process.env.PF_STATIC_URL || 'http://127.0.0.1:3870/index.html';
const exe = process.env.CHROMIUM_EXECUTABLE;
const RECEIPTS = 9, RECEIPT_BYTES = 2_000_000, ENTRIES = 600;
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  const c=await b.newContext({acceptDownloads:true,serviceWorkers:'block'});
  const p=await c.newPage();p.setDefaultTimeout(60_000);
  const downloads=[];p.on('download',d=>downloads.push(d.suggestedFilename()));
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(URL_);
  await p.waitForFunction(()=>typeof s!=='undefined'&&s&&typeof APP_RELEASE!=='undefined',{},{timeout:30_000});
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();

  // Großen synthetischen Bestand erzeugen und speichern
  const seeded=await p.evaluate(async({RECEIPTS,RECEIPT_BYTES,ENTRIES})=>{
   const toB64=bytes=>{let out='';for(let i=0;i<bytes.length;i+=0x8000)out+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(out)};
   const receipt=n=>{const bytes=new Uint8Array(RECEIPT_BYTES);for(let i=0;i<bytes.length;i+=65536)crypto.getRandomValues(bytes.subarray(i,Math.min(i+65536,bytes.length)));
    return {name:'Synthetisch'+n+'.png',data:'data:image/png;base64,'+toB64(bytes)}};
   const entries=[];
   for(let i=0;i<ENTRIES;i++)entries.push({id:'g'+i,project:'p',date:'2025-'+String(1+i%12).padStart(2,'0')+'-'+String(1+i%28).padStart(2,'0'),
    desc:'Synthetische Buchung '+i,cat:'Material',kind:'Ausgabe',cents:100+i,company:'Beispielfirma',receipts:i<RECEIPTS?[receipt(i)]:[]});
   const state={version:1,projects:[{id:'p',name:'Synthetisches Großprojekt'}],entries,categories:[{name:'Material'}],companies:['Beispielfirma']};
   const t0=performance.now();
   await replaceState(state,s);
   backupSet({...backupSettings(),days:0,internalEnabled:false,internalProtection:false});
   document.querySelectorAll('dialog[open]').forEach(d=>d.close());
   return {ms:Math.round(performance.now()-t0),bytes:JSON.stringify(s).length,entries:s.entries.length};
  },{RECEIPTS,RECEIPT_BYTES,ENTRIES});
  assert(seeded.bytes>20e6,'Bestand muss über 20 MB groß sein: '+seeded.bytes);
  assert.equal(seeded.entries,ENTRIES);

  // Sicherung packen und vollständig zurücklesen (wie vor jedem Update und Export)
  const backup=await p.evaluate(async()=>{
   const t0=performance.now();const text=await backupPack(s,snapshotPreferences());const read=await backupRead(text);
   return {ms:Math.round(performance.now()-t0),bytes:text.length,verified:read.verified,entries:read.v.entries.length};
  });
  assert.equal(backup.verified,true);assert.equal(backup.entries,ENTRIES);
  console.log('PASS PFBIG-01a Bestand',(seeded.bytes/1e6).toFixed(1),'MB gespeichert in',seeded.ms,'ms; Sicherung packen und zurücklesen',backup.ms,'ms');

  // Bestätigte externe Sicherung deckt den Bestand: Import ohne Zweitdialog und ohne Download
  await p.evaluate(async()=>backupSet({...backupSettings(),days:0,confirmed:new Date().toISOString(),hash:await backupHash(JSON.stringify(s))}));
  assert.equal(await p.evaluate(()=>backupCurrent()),true);
  await p.evaluate(()=>{showPage('settings');document.querySelectorAll('#moreMenu .moreGroup').forEach(x=>x.open=true);});
  await p.locator('#moreMenu').getByRole('button',{name:'Excel / CSV',exact:true}).click();
  await p.locator('#importcsv').setInputFiles(join(__dirname,'fixtures','xlsx','charges-combined.xlsx'));
  await p.locator('#importDialog').waitFor();
  const top=()=>p.locator('dialog[open]').last();
  const t0=Date.now();
  await p.locator('#importConfirm').click();
  await top().getByText(/keine weitere Sicherheitskopie nötig/).waitFor();
  await top().locator('.pf-dialog-actions button:not(.pf-cancel)').first().click();
  await p.waitForFunction(n=>s.entries.length===n,ENTRIES+31);
  const importMs=Date.now()-t0;
  assert.equal(await p.getByText(/Sicherheitskopie in Dateien/).count(),0);
  assert.deepEqual(downloads,[]);
  const after=await p.evaluate(async()=>{const st=await readState();
   return {entries:st.data.entries.length,receipts:st.data.entries.reduce((n,x)=>n+(x.receipts||[]).length,0),cents:st.data.entries.reduce((n,x)=>n+x.cents,0)};});
  assert.equal(after.entries,ENTRIES+31);
  assert.equal(after.receipts,RECEIPTS,'Belege müssen vollständig erhalten bleiben');
  const base=[...Array(ENTRIES).keys()].reduce((n,i)=>n+100+i,0);
  assert.equal(after.cents,base+47686,'Summe vorher plus 476,86 EUR');
  console.log('PASS PFBIG-01b Import bei großem Bestand in',importMs,'ms, Belege und Summe erhalten, kein Download');

  assert.deepEqual(errors,[],'keine Seitenfehler');
 }finally{await b.close()}
})().catch(error=>{console.error('FAIL PFBIG-01',error.message?.split('\n').slice(0,6).join('\n')||error);process.exitCode=1;});
