const assert=require('node:assert/strict');
const {chromium,webkit,devices}=require('playwright');
const PF_VERSION=process.env.PF_VERSION||require('node:fs').readFileSync(require('node:path').join(__dirname,'..','release.js'),'utf8').match(/version:'([\d.]+)'/)[1];
const engine=process.env.PF_ENGINE||'Chromium',url=process.env.TEST_URL||'http://127.0.0.1:3813/after/';
const expected=PF_VERSION,channel=process.env.PF_CHANNEL||'test';
(async()=>{
 const browser=engine==='WebKit'?await webkit.launch({executablePath:process.env.WEBKIT_WRAPPER}):await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--ignore-certificate-errors']});
 try{
 const context=await browser.newContext({...devices['iPhone SE'],ignoreHTTPSErrors:true});
 const page=await context.newPage();await page.goto(url);await page.waitForFunction(()=>s&&navigator.serviceWorker.controller);
 const released=await page.evaluate(async()=>{
  const controller=navigator.serviceWorker.controller;
  const worker=await new Promise(resolve=>{
   const channel=new MessageChannel();channel.port1.onmessage=e=>{channel.port1.close();resolve(e.data)};
   controller.postMessage({type:'UPDATE_INFO'},[channel.port2]);
  });
  const manifest=await (await fetch('./manifest.json')).json();
  return {version:APP_RELEASE.version,channel:APP_RELEASE.channel,worker,manifest,
   installed:document.querySelector('[data-app-version][data-channel-suffix]').textContent,
   guide:document.querySelector('#quickGuideTitle [data-app-version]').textContent,db:db.name};
 });
 assert.equal(released.version,expected);assert.equal(released.channel,channel);
 assert.deepEqual(released.worker,{version:expected,schema:2});
 assert.equal(released.manifest.id,'./');assert.equal(released.manifest.scope,'./');assert.equal(released.manifest.start_url,'./');
 assert.equal(released.installed,expected+(channel==='test'?' TEST':''));
 assert.equal(released.guide,expected);
 assert.equal(released.db,channel==='test'?'ProjektFinanzen_TEST':'ProjektFinanzen');
 if(await page.locator('#welcomeStart').isVisible())await page.locator('#welcomeStart').click();
 await page.locator('nav [data-page=settings]').click();
 if(await page.locator('#unreadNotice').isVisible())await page.locator('#unreadLater').click();
 await page.evaluate(()=>document.querySelectorAll('#moreMenu .moreGroup').forEach(group=>group.open=true));
 await page.locator('#moreMenu .moreGroup').getByRole('button',{name:'App-Aktualisierung',exact:true}).click();
 await page.locator('#checkUpdate').click();
 await page.waitForFunction(version=>document.getElementById('availableVersion').textContent.startsWith(version),expected);
 console.log('PASS Laufzeit, installierte und verfügbare Version, Worker, Manifest und Datenbank stimmen zusammen.');
 await page.evaluate(()=>document.documentElement.dataset.theme='light');
 const header=await page.evaluate(()=>{
  const root=document.documentElement,body=document.body,lock=document.querySelector('.pf-brand-lockup'),svg=lock.querySelector('svg');
  const box=svg.getBoundingClientRect();
  return {body:getComputedStyle(body).backgroundImage,root:getComputedStyle(root).backgroundImage,
   logo:getComputedStyle(lock).backgroundColor,zoom:getComputedStyle(lock.closest('h1')).zoom,
   top:box.top+scrollY,width:box.width,height:box.height};
 });
 assert.equal(header.body,'none');assert.match(header.root,/linear-gradient/);
 assert.equal(header.logo,'rgb(32, 32, 57)');assert.equal(header.zoom,'1');
 assert.equal(header.width,28);assert.equal(header.height,28);assert(header.top>=12);
 console.log('PASS Gemeinsamer Hintergrund, zusammenhängende Wortmarke, ganzzahliges SVG und oberer Abstand.');
 if(engine==='Chromium'){
  await context.setOffline(true);
  await page.reload();await page.waitForFunction(()=>s&&navigator.serviceWorker.controller);
  assert.equal(await page.evaluate(()=>APP_RELEASE.version),expected);
  assert.equal(await page.locator('strong[data-app-version][data-channel-suffix]').textContent(),released.installed);
  console.log('PASS Offline-Neustart zeigt dieselbe installierte Version.');
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
