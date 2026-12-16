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
  // Weitergabe an die alten Wege beobachten, ohne sie auszuführen
  await p.evaluate(()=>{window.__got=[];for(const id of ['backupVerify','restore','exchangeImport','importcsv']){const e=document.getElementById(id);e.onchange=null;e.addEventListener('change',()=>window.__got.push(id+':'+e.files[0].name))}});
  const send=async(name,mime,content)=>{
   await p.evaluate(()=>{window.__got.length=0});
   await p.locator('#readFile').setInputFiles({name,mimeType:mime,buffer:Buffer.isBuffer(content)?content:Buffer.from(content)});
   await p.waitForTimeout(300);
  };
  const got=()=>p.evaluate(()=>window.__got);
  const backupText=await p.evaluate(async()=>await backupPack(structuredClone(s)));
  const exchangeText=await p.evaluate(()=>JSON.stringify({format:exportFormat('ProjektFinanzen-exchange'),formatVersion:1,payload:'{}'}));
  // a: Backup → Auswahldialog, „Nur prüfen“ → backupVerify
  await send('b.json','application/json',backupText);
  assert(await p.locator('#readDialog').isVisible(),'Dialog „Backup erkannt“');
  assert.deepEqual(await got(),[]);
  await p.locator('#readVerify').click();await p.waitForTimeout(200);
  assert.deepEqual(await got(),['backupVerify:b.json']);
  console.log('PASS PFRDF-01a: Backup wird erkannt, „Nur prüfen“ geht an den Prüfweg');
  // b: Wiederherstellen → restore; Abbrechen → nichts
  await send('b.json','application/json',backupText);await p.locator('#readRestore').click();await p.waitForTimeout(200);
  assert.deepEqual(await got(),['restore:b.json']);
  await send('b.json','application/json',backupText);await p.locator('#readCancel').click();await p.waitForTimeout(200);
  assert.deepEqual(await got(),[]);
  console.log('PASS PFRDF-01b: „Wiederherstellen“ geht an den Wiederherstellungsweg, „Abbrechen“ tut nichts');
  // c: Austauschdatei
  await send('a.json','application/json',exchangeText);
  assert.deepEqual(await got(),['exchangeImport:a.json']);
  console.log('PASS PFRDF-01c: Austauschdatei geht an den Austausch-Import');
  // d: CSV und XLSX
  await send('t.csv','text/csv','Datum;Betrag\n2026-01-01;1,00\n');
  assert.deepEqual(await got(),['importcsv:t.csv']);
  await send('t.xlsx','application/octet-stream',Buffer.from([0x50,0x4b,3,4,0,0]));
  assert.deepEqual(await got(),['importcsv:t.xlsx']);
  console.log('PASS PFRDF-01d: CSV und Excel gehen an den Tabellen-Import');
  // e: Älteres Backup ohne Umschlag
  await send('alt.json','application/json',JSON.stringify({projects:[],entries:[]}));
  assert(await p.locator('#readDialog').isVisible());await p.locator('#readCancel').click();
  console.log('PASS PFRDF-01e: älteres Backup ohne Umschlag wird als Backup erkannt');
  // f: Unbekannte Datei
  await send('x.json','application/json','{"hallo":1}');
  assert.deepEqual(await got(),[]);
  assert.match(await p.locator('dialog[open]').innerText(),/Dateityp nicht erkannt/);
  await p.locator('dialog[open] button').first().click();
  await send('x.bin','application/octet-stream','nur text');
  assert.match(await p.locator('#readFileStatus').innerText(),/nicht erkannt/);
  console.log('PASS PFRDF-01f: unbekannte Dateien werden mit Hinweis abgelehnt');
  // g: Oberfläche: ein Knopf, alte Felder verborgen, Einstiege in den drei Karten
  assert.equal(await p.locator('[data-read-file]').count(),4);
  for(const id of ['restore','backupVerify','exchangeImport','importcsv'])assert.equal(await p.locator('#'+id).isVisible(),false,id+' sollte verborgen sein');
  console.log('PASS PFRDF-01g: ein Einlese-Weg, alte Auswahlfelder verborgen, Einstiege in Backup (Prüfen, Wiederherstellen), Datenaustausch und Excel/CSV');
  assert.deepEqual(errors,[]);
  // h: Ende-zu-Ende mit den echten Wegen (ohne Beobachter): Prüfen ändert nichts, CSV öffnet die Importvorschau
  const q=await (await b.newContext({serviceWorkers:'block',viewport:{width:390,height:800}})).newPage();q.setDefaultTimeout(15000);
  await q.goto(url);await q.waitForFunction(()=>typeof s!=='undefined'&&s&&s.entries?.length>=6);
  if(await q.locator('#welcomeStart').isVisible().catch(()=>false))await q.locator('#welcomeStart').click();
  const before=await q.evaluate(()=>JSON.stringify(s));
  const text=await q.evaluate(async()=>await backupPack(structuredClone(s)));
  await q.locator('#readFile').setInputFiles({name:'b.json',mimeType:'application/json',buffer:Buffer.from(text)});
  await q.locator('#readVerify').click();
  await q.locator('dialog[open]').filter({hasText:'Prüfsumme korrekt'}).waitFor();
  assert.equal(await q.evaluate(()=>JSON.stringify(s)),before,'Prüfen ändert keine Daten');
  await q.locator('dialog[open] button').first().click();
  const csv='Datum;Projekt;Kategorie;Bezeichnung;Art;Betrag;Geschäft / Firma\n"2026-02-01";"";"Test";"Einlese Test";"Ausgabe";"12,50";""\n';
  await q.locator('#readFile').setInputFiles({name:'t.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await q.locator('dialog[open]').filter({hasText:'Demodateien'}).waitFor();
  assert.equal(await q.evaluate(()=>JSON.stringify(s)),before,'abgelehnter Import ändert keine Daten');
  console.log('PASS PFRDF-02: mit den echten Wegen: Prüfen ändert nichts, CSV erreicht den Tabellen-Import (Demo-Schutz greift)');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
