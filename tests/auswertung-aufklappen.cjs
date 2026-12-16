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
  await p.evaluate(()=>{showPage('reports');document.querySelector('#reportMonthsGroup').open=true});
  const bars=p.locator('#reportMonths .report-bar');await bars.first().waitFor();
  assert.equal(await p.locator('#reports .report-bar-head span:last-child').first().textContent(),'','Kein Textzeichen als Pfeil');
  assert.ok(await p.locator('#reports .report-bar-head .pf-chevron').count()>0);
  // a: Antippen öffnet die Buchungen direkt unter der Zeile
  await bars.nth(2).click();
  const open=await p.evaluate(()=>{const d=document.getElementById('reportDrill'),prev=d.previousElementSibling;return {hidden:d.hidden,afterBar:prev?.classList.contains('report-bar'),expanded:prev?.getAttribute('aria-expanded'),rows:d.querySelectorAll('.entry-line').length}});
  assert.deepEqual([open.hidden,open.afterBar,open.expanded],[false,true,'true']);assert.ok(open.rows>0);
  console.log('PASS PFRPT-01a: Antippen einer Auswertungszeile zeigt die Buchungen direkt darunter');
  // b: erneut Antippen schließt und stellt die Liste an ihren Platz zurück
  await bars.nth(2).click();
  const closed=await p.evaluate(()=>{const d=document.getElementById('reportDrill');return {hidden:d.hidden,home:d.previousElementSibling?.id,expanded:document.querySelectorAll('.report-bar[aria-expanded=true]').length}});
  assert.deepEqual(closed,{hidden:true,home:'reportExport',expanded:0});
  console.log('PASS PFRPT-01b: Zweites Antippen klappt wieder zu');
  // c: Neuaufbau der Auswertung verliert die Liste nicht
  await bars.nth(1).click();
  await p.evaluate(()=>{document.getElementById('reportMetric').value='out';document.getElementById('reportMetric').dispatchEvent(new Event('change'))});
  await p.waitForTimeout(300);
  assert.ok(await p.evaluate(()=>!!document.getElementById('reportDrill')&&document.getElementById('reportDrill').hidden));
  await p.locator('#reportCatsGroup > summary').click();await p.locator('#reportCats .report-bar').first().click();
  assert.equal(await p.evaluate(()=>document.getElementById('reportDrill').hidden),false);
  console.log('PASS PFRPT-01c: Nach Neuaufbau der Auswertung funktioniert das Aufklappen weiter');
  // d: Doppelpfeile oben öffnen und schließen alle Gruppen samt Buchungsliste
  await p.evaluate(()=>{showPage('reports')});
  const st=()=>p.evaluate(()=>({open:['reportMonthsGroup','reportCatsGroup','reportCompaniesGroup','reportBudgetsGroup'].map(i=>document.getElementById(i).open),drillHidden:document.getElementById('reportDrill').hidden,home:document.getElementById('reportDrill').previousElementSibling?.id,ex:document.getElementById('reportExpandAll').getAttribute('aria-pressed'),co:document.getElementById('reportCollapseAll').getAttribute('aria-pressed')}));
  await p.locator('#reportCollapseAll').click();
  let t=await st();assert.deepEqual(t.open,[false,false,false,false]);assert.deepEqual([t.ex,t.co],['false','true']);
  await p.locator('#reportExpandAll').click();
  t=await st();assert.deepEqual(t.open,[true,true,true,true]);assert.deepEqual([t.ex,t.co],['true','false']);
  await p.locator('#reportMonths .report-bar').nth(1).click();
  assert.equal((await st()).drillHidden,false);
  await p.locator('#reportCollapseAll').click();
  t=await st();assert.deepEqual(t.open,[false,false,false,false]);assert.equal(t.drillHidden,true);assert.equal(t.home,'reportExport');
  console.log('PASS PFRPT-01d: Doppelpfeile in den Auswertungen öffnen und schließen alle Bereiche samt Buchungsliste');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
