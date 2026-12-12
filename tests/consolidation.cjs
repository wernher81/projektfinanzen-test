const assert=require('node:assert/strict');
const {chromium,webkit,devices}=require('playwright');
const engine=process.env.PF_ENGINE||'Chromium';
const url=process.env.TEST_URL||'http://127.0.0.1:3807/after/';
(async()=>{
 const browser=engine==='WebKit'?await webkit.launch({executablePath:process.env.WEBKIT_WRAPPER}):
  await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--ignore-certificate-errors']});
 try{
 const page=await browser.newPage({...devices['iPhone SE'],ignoreHTTPSErrors:true});
 await page.goto(url);await page.waitForFunction(()=>s&&navigator.serviceWorker.controller);
 if(await page.locator('#welcomeStart').isVisible())await page.locator('#welcomeStart').click();
 await page.evaluate(async()=>{
  backupSet({...backupSettings(),days:0,internalEnabled:false});
  const base={date:'2026-03-01',cat:'Material',project:'p'};
  await replaceState({version:1,projects:[{id:'p',name:'Projekt',budget:{mode:'own',period:'total',cents:10000}}],
   entries:[{...base,id:'a',desc:'Montage A',kind:'Ausgabe',cents:12000},{...base,id:'b',desc:'Erstattung',kind:'Ertrag',cents:2000}]},s);
  document.getElementById('messagesReadAll').click();
 });
 const metrics=await page.evaluate(()=>{
  let headings=[];
  for(const id of ['overview','new','bookings','settings']){
   showPage(id);const heading=document.getElementById(id).querySelector('h2'),logo=document.querySelector('.pf-brand-icon');
   headings.push({y:heading.getBoundingClientRect().top+scrollY,size:getComputedStyle(heading).fontSize,logo:logo.getBoundingClientRect().top+scrollY});
  }
  return headings;
 });
 assert.equal(new Set(metrics.map(item=>item.size)).size,1,JSON.stringify(metrics));
 assert(Math.max(...metrics.map(item=>item.y))-Math.min(...metrics.map(item=>item.y))<=1,JSON.stringify(metrics));
 assert.equal(new Set(metrics.map(item=>item.logo)).size,1);
 console.log('PASS CI-01 Einheitlicher Logo- und Titelabstand der Hauptregister');
 await page.evaluate(()=>showPage('overview'));
 const budget=await page.locator('.budget-box').first().evaluate(box=>({bg:getComputedStyle(box).backgroundColor,text:box.textContent,color:box.querySelector('progress').style.getPropertyValue('--bar-color')}));
 assert.equal(budget.bg,'rgba(0, 0, 0, 0)');assert.match(budget.text,/100 %/);assert.equal(budget.color,'var(--budget-bad)');
 console.log('PASS CI-02 Integrierte Budgetkarte mit korallenroter Ampel bei exakt 100 Prozent');
 await page.evaluate(()=>{showPage('bookings')});
 await page.getByRole('button',{name:'Buchungsaktionen'}).first().click();
 const menu=page.locator('dialog.action-menu-dialog[open]');
 assert.deepEqual(await menu.locator('.pf-action-row').allTextContents(),['Bearbeiten','Duplizieren','Beleg / Fristen','Erstellungsdetails','Löschen']);
 assert.equal(await menu.getByRole('button',{name:'Schließen',exact:true}).innerText(),'×');
 await menu.getByRole('button',{name:'Schließen',exact:true}).click();
 console.log('PASS CI-03 Aktionsmenü mit Schließen-X, Reihenfolge und Löschen am Ende');
 const info=await page.evaluate(()=>{
  const previous={createdAt:'2026-01-01',creator:{id:'qa',name:'Person'},desc:'gleich'};
  const noOp=pfStamp(previous,{desc:'gleich'});
  const changed=pfStamp(previous,{desc:'anders'});
  return {same:noOp,changed,new:pfStamp(null),unknown:bookingDetails({}),labels:bookingDetails(previous)};
 });
 assert.equal(info.same.updatedAt,undefined);assert.equal(info.new.updatedAt,undefined);
 assert.equal(info.changed.createdAt,info.same.createdAt);assert(info.changed.updatedAt);
 assert.equal(info.unknown[2][1],'Unbekannt');assert.equal(info.labels[2][1],'Noch nicht geändert');
 console.log('PASS CI-04 Metadaten von Neuanlage, unverändertem Speichern, Änderung und Altbestand');
 await page.evaluate(()=>document.getElementById('openReports').click());
 const report=await page.evaluate(()=>{
  const tones=[reportTone(12n,'out'),reportTone(12n,'inc'),reportTone(12n,'net'),reportTone(-12n,'net'),reportTone(0n,'net')];
  const closed=[...document.querySelectorAll('#reports .pf-report-group')].every(item=>!item.open);
  document.getElementById('reportMonthsGroup').open=true;
  const row=[...document.querySelectorAll('#reportMonths .report-bar')].find(item=>item.dataset.amountTone==='expense');
  return {tones,closed,amount:getComputedStyle(row.querySelector('strong')).color,bar:getComputedStyle(row.querySelector('.report-bar-fill')).backgroundColor};
 });
 assert.deepEqual(report.tones,['expense','income','expense','income','neutral']);
 assert(report.closed);assert.equal(report.amount,report.bar);
 console.log('PASS CI-05 Auswertungsgruppen und übereinstimmende semantische Betrags- und Balkenfarben');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
