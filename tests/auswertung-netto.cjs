// Test PFRPT-01 (0.8.20): „Netto“ = Erträge − Ausgaben; grün bei Überschuss (+), rot bei Mehrausgaben (−), grau bei 0.
// Übersicht, Auswertung und Excel-Export. Nur Demodaten.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const URL_ = (process.env.PF_STATIC_URL || 'http://127.0.0.1:3870/index.html') + '?demo=1';
const exe = process.env.CHROMIUM_EXECUTABLE;
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  const p=await (await b.newContext({serviceWorkers:'block',viewport:{width:390,height:799}})).newPage();p.setDefaultTimeout(60_000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(URL_);
  await p.waitForFunction(()=>typeof s==='object'&&s&&s.entries?.length>0,{},{timeout:30_000});
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  const col=(sel)=>p.evaluate(sel=>getComputedStyle(document.querySelector(sel)).color,sel);
  // Übersicht: gesamt → Überschuss
  await p.evaluate(()=>showPage('overview'));
  const label=await p.evaluate(()=>$('net').parentElement.textContent);
  assert(/^Netto/.test(label)&&!/Nettokosten/.test(label),'Beschriftung Netto: '+label);
  const tot=await p.evaluate(()=>{const [a,e]=totals(s.entries);return {a,e,net:$('net').textContent,tone:$('net').dataset.amountTone,color:getComputedStyle($('net')).color,exp:getComputedStyle($('out')).color,inc:getComputedStyle($('inc')).color}});
  assert(tot.e>tot.a,'Demodaten: Erträge > Ausgaben');
  assert(/^\+/.test(tot.net.replace(/\s/g,'')),'Überschuss mit Plus: '+tot.net);assert.equal(tot.tone,'income');assert.equal(tot.color,tot.inc,'grün wie Erträge');
  // Projekt mit nur Ausgaben → Mehrausgaben rot
  const pid=await p.evaluate(()=>{const pr=s.projects.find(x=>{const es=s.entries.filter(e=>e.project===x.id);return es.length&&totals(es)[1]===0n&&totals(es)[0]>0n});return pr?.id});
  assert(pid,'Projekt nur mit Ausgaben vorhanden');
  await p.evaluate(id=>{$('filter').value=id;$('filter').onchange()},pid);
  const neg=await p.evaluate(()=>({net:$('net').textContent,tone:$('net').dataset.amountTone,color:getComputedStyle($('net')).color,exp:getComputedStyle($('out')).color}));
  assert(/^-|^−/.test(neg.net.replace(/\s/g,'')),'Mehrausgaben mit Minus: '+neg.net);assert.equal(neg.tone,'expense');assert.equal(neg.color,neg.exp,'rot wie Ausgaben');
  await p.evaluate(()=>{$('filter').value='';$('filter').onchange()});
  // Auswertung
  await p.evaluate(()=>{reportSelectionIds=null;setupReportScope();viewDirty.add('reports');showPage('reports')});
  await p.waitForSelector('#reportTotals strong');
  const rep=await p.evaluate(()=>{const o={};for(const d of document.querySelectorAll('#reportTotals > div'))o[d.firstChild.textContent.trim()]={t:d.querySelector('strong').textContent,c:getComputedStyle(d.querySelector('strong')).color};return o});
  assert(rep['Netto']&&!rep['Nettokosten'],'Auswertung: Netto statt Nettokosten');
  assert(/^\+/.test(rep['Netto'].t.replace(/\s/g,'')),'Auswertung: Plus bei Überschuss '+rep['Netto'].t);assert.equal(rep['Netto'].c,rep['Erträge'].c,'grün');
  await p.evaluate(id=>{$('reportProject').value=id;$('reportProject').onchange()},pid);
  const rep2=await p.evaluate(()=>{const d=[...document.querySelectorAll('#reportTotals > div')].find(d=>d.firstChild.textContent.trim()==='Netto').querySelector('strong');return {t:d.textContent,c:getComputedStyle(d).color,a:getComputedStyle([...document.querySelectorAll('#reportTotals > div')][0].querySelector('strong')).color}});
  assert(/^-|^−/.test(rep2.t.replace(/\s/g,''))&&rep2.c===rep2.a,'Auswertung: Mehrausgaben rot mit Minus '+rep2.t);
  // Export
  const x=await p.evaluate(async()=>{const sheets=await readXlsx(await pfExcelBuild(s.entries,false).arrayBuffer());const [a,i]=totals(s.entries);return {rows:sheets[1].rows,exp:decimalMoney(i-a)}});
  const row=x.rows.find(r=>r[0]==='Netto');assert(row&&!x.rows.some(r=>r[0]==='Nettokosten'),'Excel: Zeile Netto');
  assert.equal(String(row[1]),x.exp,'Excel: Netto = Erträge − Ausgaben');
  // Projektkarte mit Überschuss: +Betrag in Grün (wie Erträge)
  await p.evaluate(()=>showPage('overview'));
  const gain=await p.evaluate(()=>{const g=document.querySelector('#dashboard .tree-gain');return g&&{t:g.textContent,c:getComputedStyle(g).color,i:getComputedStyle($('inc')).color}});
  assert(gain&&/^\+/.test(gain.t)&&gain.c===gain.i,'Projektkarte mit Überschuss: +Betrag grün '+JSON.stringify(gain));
  // Projektdetail und Buchungsgruppen: gleiche Regel
  const det=await p.evaluate(id=>{openProject(id);return $('detailTotals').textContent},pid);
  assert(/Netto\s*[-−]/.test(det),'Projektdetail: nur Ausgaben → Minus '+det);
  const inc=await p.evaluate(()=>{const pr=s.projects.find(x=>{const es=s.entries.filter(e=>e.project===x.id);return es.length&&totals(es)[0]===0n&&totals(es)[1]>0n});openProject(pr.id);return $('detailTotals').textContent});
  assert(/Netto\s*\+/.test(inc),'Projektdetail: nur Erträge → Plus '+inc);
  assert.deepEqual(errors,[]);
  console.log('PASS PFRPT-01: Netto '+tot.net+' grün, '+neg.net+' rot, Auswertung und Excel konsistent');
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
