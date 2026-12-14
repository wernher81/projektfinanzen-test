const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium, webkit, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.TEST_URL || 'http://127.0.0.1:3813/after/';
const key = process.env.PF_ENGINE || 'Chromium';
const cases = [];
const entry = (p, desc) => p.locator('#entries .entry-line').filter({ hasText: desc });
const nav = (p, id) => p.locator('nav [data-page="'+id+'"]').click();

async function run(browser, id, fn) {
 const context = await browser.newContext(devices['iPhone 15 Pro Max']);
 const p = await context.newPage();
 p.setDefaultTimeout(10000);
 const errors = [];
 p.on('pageerror', e => errors.push(e.message));
 try {
  await p.goto(url);
  await p.waitForFunction(() => typeof s === 'object' && s);
  await p.locator('#welcomeStart').click();
  await p.evaluate(async () => {
   const projects = [
    {id:'house',name:'Haus',budget:{mode:'own',period:'total',cents:100000}},
    {id:'garden',name:'Garten',parent:'house'},
    {id:'travel',name:'Reisen',budget:{mode:'own',period:'total',cents:50000}}
   ];
   const entries = Array.from({length:260}, (_, i) => ({
    id:'entry-'+i,project:i<130?'garden':'travel',cents:1234,date:i<130?'2025-01-03':'2025-02-04',
    kind:'Ausgabe',desc:'Messzeile '+String(i).padStart(3,'0'),cat:'Alt',receipt:null,receipts:[],
    createdAt:new Date(Date.UTC(2025,0,1,0,i)).toISOString()
   }));
   await replaceState({...emptyState(),projects,entries},s);
  });
  const result = await fn(p);
  assert.deepEqual(errors, []);
  cases.push({id,status:'bestanden',result});
  console.log('PASS',id,result||'');
 } catch (e) {
  cases.push({id,status:'fehlgeschlagen',detail:e.stack});
  console.error('FAIL',id,e.stack);
 } finally {
  await context.close();
 }
}

async function saveNew(p, desc, project) {
 await nav(p,'new');
 await p.locator('#desc').fill(desc);
 await p.locator('#amount').fill('9,87');
 if(project)await p.locator('#project').selectOption({value:project});
 await p.locator('#booking [type=submit]').click();
 await p.locator('#bookings').waitFor();
}

(async () => {
 const engine = key==='WebKit' ? webkit : chromium;
 const b=await engine.launch(key==='WebKit' ? {executablePath:process.env.WEBKIT_WRAPPER} : {executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try {
  await run(b,'RND01 Betroffene Ansichten und Projektkarten',async p=>{
   assert.equal(await p.locator('#entries .entry-line').count(),0);
   await p.evaluate(()=>{
    window.house=document.querySelectorAll('.tree-line')[0];
    window.travel=document.querySelectorAll('.tree-line')[1];
   });
   await saveNew(p,'Buchung Haus','garden');
   await entry(p,'Buchung Haus').waitFor();
   assert(await p.evaluate(()=>house.isConnected&&travel.isConnected));
   await nav(p,'overview');
   assert(await p.evaluate(()=>!house.isConnected&&travel.isConnected));
   assert.match(await p.locator('.tree-card').filter({hasText:'Haus'}).locator('.tree-cost').innerText(),/1[.\s]614,07/);
   return 'Verdeckte Ansicht deferred, unabhängige Projektkarte blieb im DOM';
  });
  await run(b,'RND02 Sortierung, Filter, Mehrfachauswahl, Scrollanker',async p=>{
   await nav(p,'bookings');
   await p.locator('#bookingFilterDetails').evaluate(details=>{details.open=true});
   await p.locator('#sortDate').selectOption('asc');
   await p.locator('#search').fill('Messzeile');
   await p.evaluate(()=>{window.firstRow=document.querySelector('#entries .entry-line')});
   await p.locator('#multiToggle').click();
   assert(await p.evaluate(()=>firstRow===document.querySelector('#entries .entry-line')));
   await p.locator('#multiAll').click();
   assert.match(await p.locator('#multiCount').textContent(),/^260 ausgewählt · Ausgaben/);
   await p.evaluate(()=>{
    const row=document.querySelectorAll('#entries .entry-line')[100];
    window.anchor=row;row.scrollIntoView({block:'center'});
    window.originalTop=row.getBoundingClientRect().top;
   });
   await saveNew(p,'Zusatz ohne Treffer');
   assert.equal(await p.locator('#search').inputValue(),'Messzeile');
   assert.equal(await p.locator('#sortDate').inputValue(),'asc');
   assert.match(await p.locator('#multiCount').textContent(),/^260 ausgewählt · Ausgaben/);
   assert.equal(await p.locator('#entries input:checked').count(),260);
   const shift=await p.evaluate(()=>anchor.isConnected?Math.abs(anchor.getBoundingClientRect().top-originalTop):Infinity);
   assert(shift<=2, 'Scrollversatz '+shift);
   assert.match(await p.locator('#entries .entry-line').first().innerText(),/Messzeile 000/);
   return '260 ausgewählt, ursprünglicher Scrollanker nach Rückkehr innerhalb ±2 px';
  });
  await run(b,'RND03 Geschlossene Gruppen und vollständige Auswahl',async p=>{
   await nav(p,'bookings');
   await p.locator('#bookingFilterDetails').evaluate(details=>{details.open=true});
   await p.locator('#grouping').selectOption('both');
   let group=p.locator('#entries .entry-group').filter({has:p.locator('summary', {hasText:'Haus / Garten'})});
   const top=p.locator('#entries > .entry-group').filter({hasText:'Haus / Garten'});
   await top.locator(':scope > summary').click();
   await p.waitForFunction(()=>closedGroups.size===1);
   await p.locator('#grouping').selectOption('project');
   await p.locator('#grouping').selectOption('both');
   assert.equal(await top.locator('.entry-line').count(),0);
   await p.locator('#multiToggle').click();
   await p.locator('#multiAll').click();
   assert.match(await p.locator('#multiCount').textContent(),/^260 ausgewählt · Ausgaben/);
   await top.locator(':scope > summary').click();
   await p.waitForFunction(()=>document.querySelectorAll('#entries input:checked').length===260);
   assert.equal(await group.count(),1);
   return 'Geschlossene Gruppe leer beim Neuaufbau, alle nach Öffnung ausgewählt';
  });
  await run(b,'RND04 Auswertungsregister genau einmal aktualisieren',async p=>{
   await p.evaluate(()=>{
    const original=renderReports;
    window.reportCalls=0;
    renderReports=(...args)=>{window.reportCalls++;return original(...args)};
   });
   await nav(p,'settings');
   await p.locator('#moreMenu').getByRole('button',{name:'Auswertungen',exact:true}).click();
   await p.locator('#reports').waitFor();
   assert.equal(await p.evaluate(()=>reportCalls),1);
   await p.locator('#reportYear').selectOption('2025');
   assert.match(await p.locator('#reportTotals').innerText(),/3[.\s]208,40/);
   return 'Ein Renderlauf beim Öffnen, geänderter Jahresfilter zeigt korrekte Summe';
  });
 } finally {
  await b.close();
  await fs.writeFile(__dirname+'/render-regression-'+key+'.json',JSON.stringify(cases,null,2));
  if(cases.some(x=>x.status!=='bestanden'))process.exitCode=1;
 }
})().catch(error=>{console.error(error);process.exitCode=1});
