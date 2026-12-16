const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const url=process.env.TEST_URL||'http://127.0.0.1:3870/index.html?demo=1';
(async()=>{
 const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
 assert.ok(!/details>summary::before\{[^}]*left:/.test(html),'Der allgemeine Aufklapp-Pfeil darf nicht mit left positioniert sein');
 assert.ok(html.includes('Budget: verbraucht von gesamt')&&!html.includes('Budget Soll / Ist')&&!html.includes('Budget Ist / Soll'),'Überschrift Budget: verbraucht von gesamt');
 console.log('PASS PFARW-01a: Überschrift heißt „Budget: verbraucht von gesamt“, Aufklapp-Pfeil nicht mehr links positioniert');
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const p=await (await b.newContext({serviceWorkers:'block',viewport:{width:390,height:800}})).newPage();p.setDefaultTimeout(15000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.waitForFunction(()=>typeof s!=='undefined'&&s&&s.entries?.length>=6);
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  const side=sel=>p.evaluate(sel=>{const e=document.querySelector(sel);if(!e)return 'fehlt';const r=e.getBoundingClientRect();const cs=getComputedStyle(e,'::before'),ca=getComputedStyle(e,'::after');const pe=cs.content!=='none'&&cs.content!=='normal'?cs:ca;const left=parseFloat(pe.left);return Number.isFinite(left)?(left>r.width/2?'rechts':'links'):'unbekannt'},sel);
  await p.evaluate(()=>showPage('reports'));
  for(const id of ['reportMonthsGroup','reportCatsGroup','reportCompaniesGroup','reportBudgetsGroup'])assert.equal(await side('#'+id+'>summary'),'rechts',id);
  await p.evaluate(()=>showPage('bookings'));
  await p.waitForSelector('.entry-group>summary');
  assert.equal(await side('.entry-group>summary'),'rechts','Buchungsgruppe');
  console.log('PASS PFARW-01b: Pfeile der Auswertungsgruppen und Buchungsgruppen stehen rechts');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
