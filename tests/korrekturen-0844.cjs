const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.env.TEST_URL||'http://127.0.0.1:3870/index.html?demo=1';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const p=await (await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844}})).newPage();p.setDefaultTimeout(15000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.waitForFunction(()=>typeof s!=='undefined'&&s&&s.entries?.length>=6);
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  // a: Einzahl/Mehrzahl
  const r=await p.evaluate(()=>[pfCount(0,'Projekt','Projekte'),pfCount(1,'Projekt','Projekte'),pfCount(2,'Projekt','Projekte')]);
  assert.deepEqual(r,['0 Projekte','1 Projekt','2 Projekte']);
  console.log('PASS PFFIX-01a: Zählwörter stehen bei 1 in der Einzahl');
  // b: Zusammenfassung der Backup-Prüfung
  const sum=await p.evaluate(()=>backupSummary({projects:[{}],entries:[{}],documents:[],series:[{}]}));
  assert.equal(sum,'1 Projekt, 1 Buchung, 0 Belege, 1 Buchungsserie');
  const sum2=await p.evaluate(()=>backupSummary({projects:[{},{}],entries:[{},{}],documents:[],series:[]}));
  assert.equal(sum2,'2 Projekte, 2 Buchungen, 0 Belege, 0 Buchungsserien');
  console.log('PASS PFFIX-01b: Backup-Zusammenfassung mit richtiger Einzahl/Mehrzahl');
  // c: Kennzahl-Knöpfe auf Auswertungen in einer Reihe, gleich breit
  await p.evaluate(()=>showPage('reports'));await p.waitForTimeout(400);
  const bx=await p.evaluate(()=>[...document.querySelectorAll('#reportMetrics button')].map(x=>{const q=x.getBoundingClientRect();return {t:Math.round(q.top),w:Math.round(q.width),l:Math.round(q.left)}}));
  assert.equal(bx.length,3);
  assert.equal(new Set(bx.map(x=>x.t)).size,1,'eine Reihe: '+JSON.stringify(bx));
  assert.ok(Math.max(...bx.map(x=>x.w))-Math.min(...bx.map(x=>x.w))<=1,'gleich breit: '+JSON.stringify(bx));
  console.log('PASS PFFIX-01c: Netto, Ausgaben und Erträge stehen in einer Reihe');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
