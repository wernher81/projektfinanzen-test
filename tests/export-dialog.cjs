const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const url=process.env.TEST_URL||'http://127.0.0.1:3870/index.html?demo=1';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const ctx=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:800},acceptDownloads:true});
  const p=await ctx.newPage();p.setDefaultTimeout(15000);
  await p.goto(url);await p.waitForFunction(()=>typeof s!=='undefined'&&s&&s.entries?.length>=6);
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  const L=id=>p.locator('#'+id);
  const run=async(open,steps)=>{const w=p.waitForEvent('download');await open();await steps();await L('exportGo').click();const d=await w;return {name:d.suggestedFilename(),data:await fs.readFile(await d.path())}};
  const openMore=()=>p.evaluate(()=>{showPage('settings');document.querySelectorAll('#moreMenu .moreGroup').forEach(g=>g.open=true)});
  // a: kein alter Einzelknopf mehr
  for(const id of ['excelExport','csv','multiExcel'])assert.equal(await p.locator('#'+id).count(),0,id+' sollte entfallen sein');
  console.log('PASS PFEXP-01a: alte Einzelknöpfe (Excel, CSV, Auswahl als Excel) entfallen');
  // b: Dialog über Excel/CSV-Karte: Standard Excel alle
  await p.evaluate(()=>{showPage('settings')});
  await p.locator('#moreMenu').getByRole('button',{name:'Excel / CSV',exact:true}).first().click().catch(async()=>{await openMore();await p.locator('#moreMenu').getByRole('button',{name:'Excel / CSV',exact:true}).first().click()});
  let r=await run(()=>L('exportOpen').click(),async()=>{assert(await p.locator('#ex-exFormat-xlsx').isChecked());assert(await p.locator('#ex-exScope-alle').isChecked())});
  assert.equal(r.name,'DEMO-Buchungen.xlsx');assert.equal(r.data.subarray(0,2).toString(),'PK');
  console.log('PASS PFEXP-01b: Exportieren öffnet Dialog, Standard Excel/alle Buchungen');
  // c: CSV
  r=await run(()=>L('exportOpen').click(),()=>p.locator('#ex-exFormat-csv').check());
  assert.equal(r.name,'DEMO-Buchungen.csv');assert.match(r.data.toString(),/Datum;Projekt/);
  console.log('PASS PFEXP-01c: CSV-Format');
  // d: Filter-Scope wirkt (Datenaustausch-Filter: Rückgabe von exRefresh)
  await p.evaluate(()=>{const c=[...document.querySelectorAll('#bookingCategory option')].map(o=>o.value).filter(Boolean)[0];const sel=document.getElementById('bookingCategory');sel.value=c;sel.dispatchEvent(new Event('change'))});
  const filt=await p.evaluate(()=>pfCurrentFilter.rows().length);
  assert(filt>0&&filt<await p.evaluate(()=>s.entries.length),'Kategorie-Filter schränkt ein');
  r=await run(()=>L('exportOpen').click(),async()=>{await p.locator('#ex-exFormat-csv').check();await p.locator('#ex-exScope-filter').check();assert.match(await L('exportHint').innerText(),/Kategorie/)});
  const lines=r.data.toString().trim().split('\n'),head=lines.findIndex(l=>l.startsWith('Datum;'));assert(head>=0);assert.equal(lines.length-head-1,filt);
  console.log('PASS PFEXP-01d: „Mit den aktuellen Filtern“ exportiert die gefilterten Buchungen');
  // e: Auswahl nur mit Mehrfachauswahl
  await p.evaluate(()=>showPage('bookings'));
  await L('multiToggle').click();
  assert.equal(await L('multiExport').isDisabled(),true);
  await L('multiAll').click();
  r=await run(()=>L('multiExport').click(),async()=>{assert(await p.locator('#ex-exScope-auswahl').isChecked(),'Auswahl vorgewählt');await p.locator('#ex-exFormat-csv').check()});
  assert.equal(r.name,'DEMO-Buchungsauswahl.csv');
  console.log('PASS PFEXP-01e: Auswahl-Export mit vorgewähltem Umfang');
  // f: Austauschdatei sperrt Umfang
  await L('multiExport').click();
  await p.locator('#ex-exFormat-austausch').check();
  assert.equal(await p.locator('#ex-exScope-alle').isDisabled(),true);
  assert.equal(await p.locator('#ex-exScope-auswahl').isDisabled(),true);
  assert(await p.locator('#ex-exScope-filter').isChecked());
  // g: Auswertung erzwingt CSV
  await p.locator('#ex-exWhat-auswertung').check();
  assert(await p.locator('#ex-exFormat-csv').isChecked());
  assert.equal(await p.locator('#ex-exFormat-xlsx').isDisabled(),true);
  console.log('PASS PFEXP-01f: Austauschdatei sperrt Umfang; Auswertung erzwingt CSV');
  await p.getByRole('button',{name:'Abbrechen'}).click();
  // h: Auswertungsseite
  await p.evaluate(()=>{reportSelectionIds=null;setupReportScope();viewDirty.add('reports');showPage('reports')});
  r=await run(()=>L('reportExport').click(),async()=>{assert(await p.locator('#ex-exWhat-auswertung').isChecked())});
  assert.equal(r.name.endsWith('.csv'),true);assert.match(r.data.toString(),/Zeitraum.{0,3}Ausgaben/);
  console.log('PASS PFEXP-01g: Auswertung exportiert über denselben Dialog');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
