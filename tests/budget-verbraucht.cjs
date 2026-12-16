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
  const rows=async()=>{await p.evaluate(()=>{showPage('reports');renderReports()});await p.waitForSelector('#reportBudgets .report-budget',{state:'attached'});return p.evaluate(()=>[...document.querySelectorAll('#reportBudgets .report-budget')].map(x=>x.textContent.replace(/\s+/g,' ').trim()))};
  const normal=await rows();
  assert.ok(normal.length>0);
  for(const t of normal){assert.match(t,/€ [\d.,]+ von € [\d.,]+/,t);assert.ok(!/ \/ €/.test(t),t)}
  console.log('PASS PFBUD-01a: Budgetzeile in Auswertungen lautet „verbraucht von gesamt“, ohne Schrägstrich');
  // b: Projektkarte nennt den verbrauchten Betrag
  await p.evaluate(()=>showPage('overview'));
  const card=await p.evaluate(()=>[...document.querySelectorAll('.budget-box')].map(x=>x.textContent.replace(/\s+/g,' ').trim()));
  assert.ok(card.length>0&&card.every(t=>/Verbraucht -?€ [\d.,]+/.test(t)),JSON.stringify(card.slice(0,2)));
  console.log('PASS PFBUD-01b: Projektkarte zeigt „Verbraucht …“');
  // c: Mehr Erträge als Ausgaben -> 0 %, Hinweis, keine negative Prozentzahl
  const name=await p.evaluate(()=>{showPage('reports');renderReports();const y=$('reportYear').value;const inY=e=>e.kind==='Ausgabe'&&String(e.date).startsWith(y);const pr=s.projects.find(x=>x.budget&&s.entries.some(e=>inY(e)&&within(e.project,x.id)));const out=s.entries.filter(e=>inY(e)&&within(e.project,pr.id));const total=out.reduce((a,e)=>a+BigInt(e.cents),0n);s.entries.push({...out[0],id:'zz-ertrag',kind:'Ertrag',date:new Date().toLocaleDateString('sv-SE'),cents:Number(total*3n+100n)});return pr.name});
  const rows2=await rows();
  const hit=rows2.find(t=>t.includes(name));
  assert.ok(hit&&hit.includes('Mehr Erträge als Ausgaben'),hit);
  await p.evaluate(()=>{showPage('overview');render('all')});
  const card2=await p.evaluate(()=>[...document.querySelectorAll('.budget-box')].map(x=>x.textContent.replace(/\s+/g,' ').trim()));
  assert.ok(card2.some(t=>t.includes('Mehr Erträge als Ausgaben')&&t.includes('0 %')),JSON.stringify(card2));
  assert.ok(!card2.some(t=>/-\d+ %/.test(t)),'keine negative Prozentzahl');
  console.log('PASS PFBUD-01c: Bei mehr Erträgen als Ausgaben zeigen Karte und Auswertung 0 % und den Hinweis');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
