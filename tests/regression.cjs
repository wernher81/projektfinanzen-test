const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const url=process.env.TEST_URL||'http://127.0.0.1:3807/after/';
const dir=__dirname,shots=path.join(dir,'screenshots'),results=[],errors=[],requests=new Set();
let browser,ctx,p;
const el=id=>p.locator('#'+id),click=id=>el(id).click(),nav=id=>p.locator('nav [data-page='+id+']').click(),modal=()=>p.locator('dialog[open]').last();
const btn=(label,scope=p)=>scope.getByRole('button',{name:label,exact:true});
const shot=name=>p.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'});
const state=()=>p.evaluate(()=>structuredClone(s));
const check=async(fn,timeout=5500)=>{let last;const end=Date.now()+timeout;do{try{return await fn()}catch(e){last=e;await new Promise(r=>setTimeout(r,90))}}while(Date.now()<end);throw last};
const contains=(l,q)=>check(async()=>assert.match(await l.innerText(),q));
const confirm=()=>modal().locator('.pf-dialog-actions button').first().click();
const close=()=>p.keyboard.press('Escape');
const download=async(id,fn)=>{const wait=p.waitForEvent('download');wait.catch(()=>{});await click(id);if(fn)await fn();return fs.readFile(await (await wait).path())};
const test=async(id,fn)=>{try{const detail=await fn();results.push({id,status:'bestanden',detail});console.log('PASS',id,detail||'')}catch(e){results.push({id,status:'fehlgeschlagen',detail:e.message});console.log('FAIL',id,e.message);await shot('fehler-'+id).catch(()=>{})}};
async function setup(device='iPhone SE',scheme='light'){
 ctx=await browser.newContext({...devices[device],defaultBrowserType:undefined,acceptDownloads:true,colorScheme:scheme,ignoreHTTPSErrors:true});
 p=await ctx.newPage();p.setDefaultTimeout(4500);p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.add(r.method()+' '+r.url().split('?')[0]));
 assert.equal((await p.goto(url)).status(),200);
 await p.waitForFunction(()=>typeof s==='object'&&!!s);
 if(await p.locator('dialog[open].pf-dialog').count())await p.locator('dialog[open].pf-dialog').getByRole('button',{name:'Abbrechen'}).click();
 if(await el('welcomeStart').isVisible())await click('welcomeStart');
}
async function project(name,parent){
 await nav('overview');await click('addProject');await el('pname').fill(name);if(parent)await el('parent').selectOption({label:parent});
 await el('newproject').locator('[type=submit]').click();await check(async()=>assert((await state()).projects.some(x=>x.name===name)));
}
async function form(desc,amount,kind='Ausgabe',project='QA Hauptprojekt',category='Material'){
 await nav('new');await el('kind').selectOption(kind);await el('desc').fill(desc);await el('amount').fill(amount);
 if(project)await el('project').selectOption({label:project});await el('cat').fill(category);
}
const submit=()=>el('booking').locator('[type=submit]').click();
const settings=async(section)=>{await nav('settings');if(section)await btn(section,el('moreMenu')).click()};
const upload=(id,name,buffer,mimeType)=>el(id).setInputFiles({name,buffer:Buffer.from(buffer),mimeType});
const verifyCount=n=>check(async()=>assert.equal((await state()).entries.length,n));
(async()=>{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--ignore-certificate-errors']});
 try{
 const fixture={version:1,projects:[{id:'p-legacy',name:'QA Altprojekt',parent:null}],entries:[{id:'e-legacy',date:'2026-01-03',project:'p-legacy',desc:'QA Altbestand',cat:'Alt',cents:4020,kind:'Ausgabe',receipt:null}]};
 const stored=(key='main')=>p.evaluate(key=>new Promise((resolve,reject)=>{
  const r=db.transaction('state').objectStore('state').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
 }),key);
 const stable=n=>check(async()=>assert.equal((await stored()).entries.length,n));
 await setup();
 await test('R01',async()=>{
  await project('QA Hauptprojekt');await form('QA Entwurf mit Optionen','14,25','Ausgabe','QA Hauptprojekt','QA Kategorie');
  await upload('receipt','beleg.pdf',await fs.readFile(path.join(dir,'fixtures/beleg.pdf')),'application/pdf');
  await contains(el('receiptstatus'),/1 Beleg/);
  await click('splitToggle');
  await p.locator('.split-amount').nth(0).fill('4,25');await p.locator('.split-amount').nth(1).fill('10,00');
  const tomorrow=new Date(Date.now()+86400000).toISOString().slice(0,10);
  await el('recActive').check();await el('recInterval').selectOption('3');await el('recStart').fill(tomorrow);
  for(const reg of ['overview','bookings','settings','new'])await nav(reg);
  assert.equal(await el('desc').inputValue(),'QA Entwurf mit Optionen');assert.equal(await el('amount').inputValue(),'14,25');
  assert.equal(await el('recStart').inputValue(),tomorrow);assert.equal(await el('recInterval').inputValue(),'3');
  assert.deepEqual(await p.locator('.split-amount').evaluateAll(a=>a.map(x=>x.value)),['4,25','10,00']);
  await contains(el('receiptstatus'),/1 Beleg/);await submit();await stable(2);let z=await stored();
  assert.equal(z.series[0].parts.length,2);assert(z.entries.every(x=>x.receipts[0].name==='beleg.pdf'));
 });
 await test('R02',async()=>{
  await settings('Kategorien');await contains(el('categoryRows'),/QA Kategorie/);
  const category=name=>el('categoryRows').locator('.row').filter({hasText:name}).getByRole('button',{name:'Kategorieaktionen'});
  const add=async value=>{await click('addCategory');await modal().locator('input').fill(value);await confirm();await contains(el('categoryRows'),new RegExp(value))};
  await add('QA Zielkategorie');await category('QA Kategorie').click();
  await modal().locator('select').selectOption('QA Zielkategorie');await btn('Zusammenführen',modal()).click();await confirm();
  await check(async()=>assert.equal((await stored()).series[0].parts[0].cat,'QA Zielkategorie'));
  await category('QA Zielkategorie').click();await btn('Archivieren',modal()).click();await contains(el('categoryRows'),/QA Zielkategorie \(archiviert\)/);
  await category('QA Zielkategorie').click();await btn('Aktivieren',modal()).click();
  await add('QA Unbelegt');await category('QA Unbelegt').click();await btn('Löschen',modal()).click();await confirm();
  await check(async()=>assert.doesNotMatch(await el('categoryRows').innerText(),/QA Unbelegt/));await click('closeCategories');
 });
 await test('R03',async()=>{
  const existing=p;const b=await ctx.newPage();await b.goto(url);p=b;
  await p.waitForFunction(()=>s?.entries.length===2);if(await btn('Ohne Sicherung fortfahren',modal()).count())await btn('Ohne Sicherung fortfahren',modal()).click();
  await settings('Datensicherung');await upload('restore','alt-backup.json',JSON.stringify(fixture),'application/json');
  await contains(modal(),/Alle aktuellen Daten werden ersetzt/);await confirm();await contains(modal(),/Sicherheitskopie/);
  p=existing;await form('QA parallele Speicherung','5,00');await submit();await stable(3);
  p=b;await confirm();await contains(modal(),/in einem anderen Fenster geändert/);
  await stable(3);assert.equal(await stored('beforeRestore'),undefined);assert.equal((await stored()).entries.at(-1).desc,'QA parallele Speicherung');
  await b.close();p=existing;
 });
 await test('R04',async()=>{
  await ctx.close();ctx=await browser.newContext({...devices['iPhone SE'],ignoreHTTPSErrors:true,acceptDownloads:true});p=await ctx.newPage();p.setDefaultTimeout(4500);
  const seed=new URL('qa-seed',url).href;
  await ctx.route(seed,route=>route.fulfill({body:'<!doctype html><title>Test</title>',contentType:'text/html'}));
  await p.goto(seed);
  await p.evaluate(fixture=>new Promise((resolve,reject)=>{
   const open=indexedDB.open('ProjektFinanzen_TEST',1);
   open.onupgradeneeded=()=>open.result.createObjectStore('state');
   open.onsuccess=()=>{const db=open.result,t=db.transaction('state','readwrite');t.objectStore('state').put(fixture,'main');t.oncomplete=()=>{db.close();resolve()};t.onabort=()=>reject(t.error)};
  }),fixture);
  await p.goto(url);await p.waitForFunction(()=>s?.entries.length===1);
  if(await btn('Ohne Sicherung fortfahren',modal()).count())await btn('Ohne Sicherung fortfahren',modal()).click();
  assert.equal(await el('welcomeStart').isVisible(),false);
  assert.equal(await p.evaluate(()=>db.version),2);assert.deepEqual(await stored(),fixture);
  await form('QA nach Migration','3,80','Ertrag','QA Altprojekt','Alt');await submit();await stable(2);
  assert.equal((await stored()).entries[0].cents,4020);assert.equal(typeof await stored('revision'),'string');
  await settings('Datensicherung');
  const legacyEnvelope=await p.evaluate(async fixture=>{const payload=JSON.stringify(fixture);return {format:'ProjektFinanzen-backup',formatVersion:1,appVersion:'0.6.60',sha256:await backupHash(payload),payload}},fixture);
  await upload('restore','legacy-0.6.60.json',JSON.stringify(legacyEnvelope),'application/json');
  await contains(modal(),/0\.6\.60/);await confirm();await contains(modal(),/Sicherheitskopie/);await confirm();await contains(modal(),/Backup wiederhergestellt/);await close();
  assert.deepEqual(await stored(),fixture);assert.equal((await stored('beforeRestore')).entries.length,2);
 });
 await test('R05',async()=>{
  await nav('settings');await contains(el('moreHome').locator('footer'),/Deine Projekte.\s*Deine Finanzen.\s*Deine Daten.\s*Lokal. Privat. Unabhängig./);
  await settings('Information & Rechtliches');await p.locator('.settings-card:visible summary').filter({hasText:/^Datenschutz$/}).click();await contains(p.locator('.settings-card:visible'),/unverschlüsselt/);await contains(p.locator('.settings-card:visible'),/lokal ausgelieferten Sprachmodellen im Browser/);
  await settings('Installation');await click('openInstallGuide');
  for(const [platform,label] of [['ios',/Safari/],['android',/Chrome/],['windows',/Edge oder Chrome/]]){
   await p.locator(`[data-platform=${platform}]`).click();await contains(el('installSteps'),label);
   assert.equal(await el('installSteps').locator('svg').count(),3);
  }
  await shot('17-installation-windows');await click('installLater');
 });
 await test('R06',async()=>{
  await settings('Darstellung');await el('fontChoice').selectOption('xl');
  await el('themeChoice').selectOption('dark');
  const colors=[];
  for(const palette of ['emerald','blue','copper','violet','aurora','nordic','neon','prism']){
   await el('paletteChoice').selectOption(palette);
   colors.push(await p.locator('html').evaluate(x=>getComputedStyle(x).getPropertyValue('--accent').trim()));
   assert.equal(await p.locator('.pf-brand-word strong').evaluate(x=>getComputedStyle(x).color),'rgb(146, 245, 26)');
  }
  assert(new Set(colors).size>=6);
  await nav('new');
  const layout=await p.evaluate(()=>{
   const date=$('date').getBoundingClientRect(),kind=$('kind').getBoundingClientRect(),tools=document.querySelector('.booking-extras').getBoundingClientRect(),actions=document.querySelector('#new .booking-actions');
   return {dateWidth:date.width,kindTop:kind.top,dateTop:date.top,toolsBottom:tools.bottom,actionsTop:actions.getBoundingClientRect().top,position:getComputedStyle(actions).position};
  });
  assert(layout.dateWidth>=220);assert(layout.dateTop>layout.kindTop);assert(layout.toolsBottom<=layout.actionsTop+1);assert.equal(layout.position,'static');
  await el('booking').locator('[type=submit]').scrollIntoViewIfNeeded();
  await el('booking').locator('[type=submit]').click({trial:true});await shot('18-layout-xl');
 });
 await test('R07',async()=>{
  const touched=[];p.on('request',r=>touched.push(r.url()));await p.reload();
  await p.waitForFunction(()=>s?.version===1);
  assert(!touched.some(x=>x.includes('file-crypto.js')),'Verschlüsselungsmodul ist aktiv geladen');
  const result=await p.evaluate(async()=>{
   const {encryptFile, decryptFile}=await import('./file-crypto.js');
   const source='{"data":"QA-Übung mit €"}',password='Testpassphrase für den Prüflauf';
   const first=await encryptFile(source,password,'backup'),second=await encryptFile(source,password,'backup');
   const restore=await decryptFile(first,password,'backup');
   const rejected=async fn=>{try{await fn();return false}catch{return true}};
   return {same:restore===source,random:first.iv!==second.iv&&first.salt!==second.salt,cipher:!first.content.includes('Übung'),wrong:await rejected(()=>decryptFile(first,'anders','backup')),modified:await rejected(()=>decryptFile({...first,content:(first.content[0]==='A'?'B':'A')+first.content.slice(1)},password,'backup')),purpose:await rejected(()=>decryptFile({...first,purpose:'exchange'},password,'exchange'))};
  });
  assert(Object.values(result).every(Boolean),JSON.stringify(result));
 });
 }finally{await browser.close();await fs.writeFile(path.join(dir,'regression.json'),JSON.stringify({results,errors,requests:[...requests]},null,2));}
})().catch(e=>{console.error(e);process.exitCode=1});
