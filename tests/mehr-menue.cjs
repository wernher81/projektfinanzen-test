// Regressionstest PFMEN-01 (0.8.33): Im Mehr-Menü erscheint jeder Eintrag nur einmal (Schnellzugriff-Favoriten stehen nicht noch einmal
// in ihrer Gruppe), Installation, Hilfe, App kennenlernen und Begrüßungsseite sind eine Seite „Hilfe und Start“.
// Nur erfundene Eingaben.  python3 -m http.server 3870  &&  node tests/mehr-menue.cjs
// Gegenprobe: mit app.js und index.html aus 0.8.32 muss der Test scheitern.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const URL_=process.env.PF_STATIC_URL||'http://127.0.0.1:3870/index.html';
const exe=process.env.CHROMIUM_EXECUTABLE;
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  const p=await (await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844}})).newPage();p.setDefaultTimeout(30000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(URL_);await p.waitForFunction(()=>typeof s==='object'&&s&&typeof APP_RELEASE!=='undefined',{},{timeout:30000});
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  await p.evaluate(()=>{showPage('settings');document.querySelectorAll('#moreMenu .moreGroup').forEach(d=>d.open=true)});
  const names=()=>p.evaluate(()=>[...document.querySelectorAll('#moreMenu button')].filter(x=>x.offsetParent!==null&&!x.closest('.moreQuickHead')).map(x=>(x.querySelector('.moreText')?.childNodes[0]?.textContent||x.textContent).trim()));
  let n=await names();
  const dup=n.filter((x,i)=>n.indexOf(x)!==i);
  assert.deepEqual(dup,[],'jeder Eintrag nur einmal: '+dup);
  for(const gone of ['Installation','Hilfe','App kennenlernen','Begrüßungsseite'])assert(!n.includes(gone),gone+' ist kein eigener Eintrag mehr');
  assert(n.includes('Hilfe und Start'),'Eintrag „Hilfe und Start“ vorhanden');
  for(const fav of ['Auswertungen','Datensicherung','Datenaustausch','Darstellung'])assert.equal(n.filter(x=>x===fav).length,1,fav+' genau einmal (als Kachel)');
  console.log('PASS PFMEN-01a: jeder Eintrag einmal, Hilfe und Start statt vier Einträgen');
  // Hilfe und Start enthält alles
  await p.evaluate(()=>{[...document.querySelectorAll('#moreMenu button')].find(x=>x.querySelector('.moreText')?.childNodes[0].textContent==='Hilfe und Start').click()});
  const inside=await p.evaluate(()=>[...document.querySelector('#openQuickGuide').closest('.settings-card').querySelectorAll('button')].filter(x=>x.offsetParent!==null).map(x=>x.id));
  assert.deepEqual(inside,['openQuickGuide','openDemo','openWelcome','openInstallGuide','shareApp']);
  console.log('PASS PFMEN-01b: Hilfe und Start enthält Kurzanleitung, App kennenlernen, Begrüßungsseite, Installation, App-Link teilen');
  // Favorit entfernen: Eintrag kehrt in seine Gruppe zurück
  await p.evaluate(()=>{document.querySelector('nav button[data-page="settings"]').click();document.querySelectorAll('#moreMenu .moreGroup').forEach(d=>d.open=true)});
  await p.locator('.moreQuickHead button').click();
  const dlg=p.locator('dialog.moreFavDialog[open]');await dlg.waitFor();
  await dlg.locator('label',{hasText:'Auswertungen'}).locator('input').uncheck();
  await dlg.locator('.pf-dialog-actions button:not(.pf-cancel)').click();
  n=await names();
  assert.equal(n.filter(x=>x==='Auswertungen').length,1,'Auswertungen weiterhin genau einmal');
  const inGroup=await p.evaluate(()=>[...document.querySelectorAll('#moreMenu .moreGroup button')].some(x=>x.offsetParent!==null&&x.querySelector('.moreText')?.childNodes[0].textContent==='Auswertungen'));
  assert(inGroup,'ohne Favorit steht Auswertungen wieder in der Gruppe');
  console.log('PASS PFMEN-01c: Favorit entfernt, Eintrag steht wieder in seiner Gruppe');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e.message.split('\n').slice(0,5).join('\n'));process.exit(1)});
