// Test PFRPT-01 (0.8.20): Nettokosten in der Auswertung immer in Textfarbe; Ausgaben rot, Erträge grün. Nur Demodaten.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const URL_ = (process.env.PF_STATIC_URL || 'http://127.0.0.1:3870/index.html') + '?demo=1';
const exe = process.env.CHROMIUM_EXECUTABLE;
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  for(const theme of ['dark','light']){
   const p=await (await b.newContext({serviceWorkers:'block',viewport:{width:390,height:799},colorScheme:theme})).newPage();p.setDefaultTimeout(60_000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(URL_);
   await p.waitForFunction(()=>typeof s==='object'&&s&&s.entries?.length>0,{},{timeout:30_000});
   if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
   await p.evaluate(()=>{reportSelectionIds=null;setupReportScope();viewDirty.add('reports');showPage('reports')});
   await p.waitForSelector('#reportTotals strong');
   const r=await p.evaluate(()=>{const o={};for(const d of document.querySelectorAll('#reportTotals > div'))o[d.firstChild.textContent.trim()]=getComputedStyle(d.querySelector('strong')).color;o.ink=getComputedStyle(document.querySelector('#reports h2')||document.body).color;return o});
   assert.equal(r['Nettokosten'],r.ink,theme+': Nettokosten in Textfarbe ('+r['Nettokosten']+' vs '+r.ink+')');
   assert.notEqual(r['Ausgaben'],r.ink,theme+': Ausgaben farbig');
   assert.notEqual(r['Erträge'],r.ink,theme+': Erträge farbig');
   assert.deepEqual(errors,[]);
   console.log('PASS PFRPT-01 '+theme+': Netto '+r['Nettokosten']+', Ausgaben '+r['Ausgaben']+', Erträge '+r['Erträge']);
   await p.context().close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
