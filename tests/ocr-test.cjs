const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const url=process.env.TEST_URL||'http://127.0.0.1:3813/after/';
const dir=__dirname,shots=path.join(dir,'screenshots'),results=[],errors=[],requests=new Set();
let browser,ctx,p;
const el=id=>p.locator('#'+id),click=id=>el(id).click(),nav=id=>p.locator('nav [data-page='+id+']').click(),modal=()=>p.locator('dialog[open]').last();
const btn=(label,scope=p)=>scope.getByRole('button',{name:label,exact:true});
const shot=name=>p.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'});
const state=()=>p.evaluate(()=>structuredClone(s));
const check=async(fn,timeout=5500)=>{let last;const end=Date.now()+timeout;do{try{return await fn()}catch(e){last=e;await new Promise(r=>setTimeout(r,90))}}while(Date.now()<end);throw last};
const contains=(l,q)=>check(async()=>assert.match(await l.innerText(),q));
const confirm=()=>modal().locator('.pf-dialog-actions button:not(.pf-cancel)').first().click();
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

 await setup('iPhone 13');
 await test('T28',async()=>{await nav('new');await upload('ocrFile','beleg.png',await fs.readFile(path.join(dir,'fixtures/beleg.png')),'image/png');await p.waitForFunction(()=>document.querySelector('#ocrDialog').open||document.querySelector('#ocrStatus').textContent.includes('fehlgeschlagen'),undefined,{timeout:35000});assert.equal(await el('ocrDialog').isVisible(),true,await el('ocrStatus').innerText());assert.match(await el('ocrRaw').inputValue(),/MUSTERHANDEL/i);assert.equal(await el('ocrDate').inputValue(),'2026-02-12');assert.match(await el('ocrAmount').inputValue(),/^14[,.]25$/);await shot('15-ocr-bild');await click('ocrApply');assert.match(await el('amount').inputValue(),/^14[,.]25$/);await contains(el('receiptstatus'),/1 Beleg/);return 'Bild-OCR erkennt Betrag und Datum, übernimmt Betrag und hält Beleg im Entwurf'});
 await ctx.close();await setup();
 await test('T29',async()=>{await nav('new');await p.waitForFunction(()=>!!navigator.serviceWorker.controller);await ctx.setOffline(true);await upload('ocrFile','beleg.pdf',await fs.readFile(path.join(dir,'fixtures/beleg.pdf')),'application/pdf');await el('ocrDialog').waitFor({timeout:15000});assert.match(await el('ocrRaw').inputValue(),/Musterbeleg/);await contains(el('receiptstatus'),/1 Beleg/);await shot('16-ocr-offline');return 'Beim ersten Aufruf offline wurden PDF-Text und Beleg verarbeitet';});
 }finally{await browser.close();await fs.writeFile(path.join(dir,'ocr-ergebnisse.json'),JSON.stringify({results,errors,requests:[...requests]},null,2));}
})().catch(e=>{console.error(e);process.exitCode=1});
