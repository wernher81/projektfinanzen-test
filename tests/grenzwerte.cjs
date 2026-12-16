const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {fixture,cases,rounding}=require('./grenzwerte-soll.json');
const url=process.env.TEST_URL||'http://127.0.0.1:3813/after/';
const results=[];
const id=(p,key)=>p.locator('#'+key);
const nav=(p,key)=>p.locator('nav [data-page="'+key+'"]').click();
const dialog=p=>p.locator('dialog[open]').last();
const settings=async(p,text)=>{await nav(p,'settings');if(await id(p,'unreadLater').isVisible())await id(p,'unreadLater').click();await id(p,'moreMenu').getByRole('button',{name:text,exact:true}).click()};
const normalize=s=>s.replace(/\s+/g,' ').replace(/−/g,'-').trim();
const shot=(p,name)=>p.screenshot({path:path.join(__dirname,'screenshots',name+'.png')});
const checkText=async(loc,expected)=>assert(normalize(await loc.innerText()).includes(expected),await loc.innerText());
const file=(p,key,name,body,mimeType='text/csv')=>id(p,key).setInputFiles({name,buffer:Buffer.from(body),mimeType});
const accept=p=>dialog(p).locator('.pf-dialog-actions button:not(.pf-cancel)').first().click();
async function run(b,id,fn){
 const c=await b.newContext({...devices['iPhone 15 Pro Max'],acceptDownloads:true});
 const p=await c.newPage();p.setDefaultTimeout(7500);
 try{
  await p.goto(url);await p.waitForFunction(()=>typeof s!=='undefined'&&s?.version===1);
  await p.locator('#welcomeStart').click();
  await p.evaluate(async fixture=>{await replaceState(fixture,s)},fixture);
  const detail=await fn(p);
  results.push({id,status:'bestanden',detail});console.log('PASS',id,detail||'');
 }catch(e){results.push({id,status:'fehlgeschlagen',detail:e.message});console.error('FAIL',id,e.message)}
 finally{await c.close()}
}
async function main(){
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 await run(b,'G01 Übersicht und Projektbeträge',async p=>{
  for(const [id,key] of [['out','expenses'],['inc','income']])await checkText(p.locator('#'+id),cases[key].local);
  await checkText(p.locator('#net'),'-'+cases.net.local);
  const root=p.locator('.tree-card').filter({hasText:'Grenzbudget'}).first();
  await checkText(root,'+€ 0,02'); // 0.8.22: Überschuss auf der Projektkarte mit Plus (Kosten -0,02 €)
  await checkText(root,cases.monthly.local);
  await checkText(root,cases.root_rest.local);
  const exceeded=p.locator('.tree-card').filter({hasText:'Großausgaben'}).first();
  await checkText(exceeded,'Überschritten');
  await checkText(exceeded,'€ 0,02');
  await shot(p,'Grenzbetrag-Uebersicht');
 });
 await run(b,'G02 Grenzwerte und Rundungsregeln',async p=>{
  const actual=await p.evaluate(rounding=>({
   rounding:rounding.map(x=>String(roundRatio(BigInt(x.n),BigInt(x.d)))),
   negativeCent:money(-1n),
   high:parseDecimalCents('90071992547409.91'),
   tooHigh:parseDecimalCents('90071992547409.92'),
   tooNegative:parseDecimalCents('-90071992547409.92'),
   tooPrecise:parseDecimalCents('0.005'),
   negativeImport:importAmount('-90071992547409,91')
  }),rounding);
  assert.deepEqual(actual.rounding,rounding.map(x=>x.want));
  assert.equal(normalize(actual.negativeCent),cases.near_negative.local);
  assert.equal(actual.high,Number.MAX_SAFE_INTEGER);
  assert.equal(actual.tooHigh,null);assert.equal(actual.tooNegative,null);assert.equal(actual.tooPrecise,null);
  assert.equal(actual.negativeImport,-Number.MAX_SAFE_INTEGER);
 });
 await run(b,'G03 Aufteilung mit Summe oberhalb der Einzelgrenze',async p=>{
  await nav(p,'bookings');
  const row=p.locator('#entries .entry-line').filter({hasText:'Große Aufteilung'}).first();
  await row.getByRole('button',{name:'Buchungsaktionen'}).click();
  await dialog(p).getByRole('button',{name:'Bearbeiten',exact:true}).click();
  assert.equal(await id(p,'amount').inputValue(),cases.split.decimal);
  await checkText(id(p,'splitBalance'),cases.split.local);
  await checkText(id(p,'splitBalance'),'Rest: € 0,00');
  const inputs=id(p,'splitRows').locator('.split-amount');
  await inputs.last().fill('0,03');
  await id(p,'booking').locator('[type=submit]').click();
  await dialog(p).getByText(/entsprechen/).first().waitFor();
  await accept(p);await inputs.last().fill('0,02');
  await id(p,'booking').locator('[type=submit]').click();await id(p,'bookings').waitFor();
  const actual=await p.evaluate(async()=>{const v=(await readState()).data;return v.entries.filter(x=>x.splitId==='split').map(x=>x.cents)});
  assert.deepEqual(actual,[Number.MAX_SAFE_INTEGER,2]);
 });
 await run(b,'G04 Auswertung, Jahresbudget und CSV',async p=>{
  await settings(p,'Auswertungen');await id(p,'reportRange').selectOption('2026:year:0');
  await id(p,'reportBudgetsGroup').locator('summary').click();
  for(const key of ['expenses','income'])await checkText(id(p,'reportTotals'),cases[key].local);
  await checkText(id(p,'reportTotals'),'Netto -'+cases.net.local);
  const budget=id(p,'reportBudgets').locator('.report-budget').filter({hasText:'Grenzbudget'}).first();
  await checkText(budget,cases.annual.local);
  await checkText(budget,cases.root_net.local);
  const download=p.waitForEvent('download');await id(p,'reportExport').click();await id(p,'exportGo').click();
  const csv=await fs.readFile(await (await download).path(),'utf8');
  assert.match(csv,/90071992547409,91/);
  assert(csv.includes('-'+cases.net.decimal.replace('.',',')));
  await shot(p,'Grenzbetrag-Auswertung');
 });
 await run(b,'G05 Excel- und CSV-Rundlauf an der Obergrenze',async p=>{
  const result=await p.evaluate(async()=>{
   const blob=pfExcelBuild(s.entries,false);
   const sheets=await readXlsx(await blob.arrayBuffer());
   return {main:sheets[0].rows,summary:sheets[1].rows};
  });
  assert(result.main.some(r=>r[3]==='Hoher Ertrag'&&r[5]==='90071992547409.91'));
  assert(result.summary.some(r=>r[0]==='Ausgaben'&&r[1]===cases.expenses.decimal));
  assert(result.summary.some(r=>r[0]==='Netto'&&r[1]==='-'+cases.net.decimal));
  await settings(p,'Excel / CSV');
  const download=p.waitForEvent('download');await id(p,'exportOpen').click();await id(p,'exportGo').click();
  const xlsx=await fs.readFile(await (await download).path());
  await file(p,'importcsv','Grenzwerte.xlsx',xlsx,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  await id(p,'importPreview').getByText(/0 importierbar · 6 mögliche Dubletten · 0 Fehler/).waitFor();
  await id(p,'importCancel').click();
  const csv='Datum;Beschreibung;Betrag\n2026-12-01;Negativer Grenzimport;-90071992547409,91\n2026-12-01;Positiver Cent;0,01\n2026-12-01;Über Einzelgrenze;90071992547409,92\n2026-12-01;Dritte Nachkommastelle;1,005';
  await file(p,'importcsv','Grenzwerte.csv',csv);
  await id(p,'importPreview').getByText(/2 importierbar · 0 mögliche Dubletten · 2 Fehler/).waitFor();
  await id(p,'importConfirm').click();await dialog(p).getByText(/Buchungen übernehmen/).first().waitFor();await accept(p);
  await dialog(p).getByText(/Sicherheitskopie in Dateien/).first().waitFor();await accept(p);
  await dialog(p).getByText(/2 Buchungen importiert/).first().waitFor();await accept(p);
  assert.deepEqual(await p.evaluate(()=>s.entries.slice(-2).map(x=>[x.kind,x.cents])),[['Ausgabe',Number.MAX_SAFE_INTEGER],['Ertrag',1]]);
 });
 await run(b,'G06 Legacy-Backup und JSON-Vertrag',async p=>{
  const data=await p.evaluate(async fixture=>{
   const payload=JSON.stringify(fixture),env={format:'ProjektFinanzen-backup',formatVersion:1,appVersion:'0.6.60',sha256:await backupHash(payload),payload};
   const legacy=await backupRead(JSON.stringify(env));
   const outgoing=JSON.parse(await backupPack(legacy.v));
   return {legacy:legacy.verified,formatVersion:outgoing.formatVersion,payload:JSON.parse(outgoing.payload),idb:(await readState()).data};
  },fixture);
  assert.equal(data.legacy,true);assert.equal(data.formatVersion,1);
  assert.deepEqual(data.payload,fixture);assert.deepEqual(data.idb.entries,fixture.entries);
  assert(data.idb.entries.every(x=>typeof x.cents==='number'&&Number.isSafeInteger(x.cents)));
 });
 await run(b,'G07 Serienbeträge oberhalb der Einzelgrenze',async p=>{
  await nav(p,'new');
  await id(p,'amount').fill('90071992547409,91');
  await id(p,'recActive').check();
  await id(p,'recInterval').selectOption('7d');
  await checkText(id(p,'recAnnual'),cases.weekly_annual.local);
  await id(p,'recInterval').selectOption('1');
  await checkText(id(p,'recAnnual'),cases.monthly_annual.local);
 });
 }finally{
  await b.close();await fs.writeFile(path.join(__dirname,'grenzwert-ergebnisse.json'),JSON.stringify(results,null,2));
 }
 if(results.some(r=>r.status!=='bestanden'))process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1});
