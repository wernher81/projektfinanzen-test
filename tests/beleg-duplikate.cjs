// Test PFRCP-03 (0.8.17): Exakt gleiche Belege werden je Buchung bzw. Beleg nicht doppelt angehängt.
// Nur synthetische Daten. Aufruf wie belege-verkleinern.cjs (PF_STATIC_URL, CHROMIUM_EXECUTABLE).
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const URL_ = process.env.PF_STATIC_URL || 'http://127.0.0.1:3870/index.html';
const exe = process.env.CHROMIUM_EXECUTABLE;
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  const c=await b.newContext({serviceWorkers:'block'});
  const p=await c.newPage();p.setDefaultTimeout(60_000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(URL_);
  await p.waitForFunction(()=>typeof s!=='undefined'&&s&&typeof mergeNewReceipts==='function',{},{timeout:30_000});
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  const made=await p.evaluate(async()=>{
   const mk=(w,h,seed)=>{const cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d');
    for(let i=0;i<w;i+=4)for(let j=0;j<h;j+=4){x.fillStyle=`rgb(${(i*seed)%255},${(j*seed)%255},${(i+j)%255})`;x.fillRect(i,j,4,4)}return cv};
   const jpg=async cv=>new Promise(r=>cv.toBlob(async bl=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(bl)},'image/jpeg',0.9));
   return {big:await jpg(mk(2600,3000,7)),small:await jpg(mk(300,300,3)),other:await jpg(mk(300,300,5))};
  });
  const buf=u=>Buffer.from(u.split(',')[1],'base64');
  const file=(name,u)=>({name,mimeType:'image/jpeg',buffer:buf(u)});
  const dialogText=()=>p.evaluate(()=>[...document.querySelectorAll('dialog[open].pf-dialog')].map(d=>d.textContent).join('|'));
  const closeAlerts=()=>p.evaluate(()=>document.querySelectorAll('dialog.pf-dialog').forEach(d=>d.close()));

  // A: Buchungsseite – gleiche Datei zweimal in einer Auswahl und danach nochmals
  await p.evaluate(()=>showPage('booking'));
  await p.locator('#receipt').setInputFiles([file('Foto.jpg',made.big),file('Foto.jpg',made.big)]);
  await p.waitForFunction(()=>attachment?.length>=1);
  assert.equal(await p.evaluate(()=>attachment.length),1,'PFRCP-03a doppelt in einer Auswahl → 1 Anhang');
  assert.match(await dialogText(),/Foto\.jpg ist bereits vorhanden/);await closeAlerts();
  await p.locator('#receipt').setInputFiles([file('Foto.jpg',made.big)]);
  await p.waitForFunction(()=>!receiptBusy);
  assert.equal(await p.evaluate(()=>attachment.length),1,'PFRCP-03b erneut dieselbe Datei (verkleinert deterministisch) → weiter 1');
  assert.match(await dialogText(),/bereits vorhanden/);await closeAlerts();
  await p.locator('#receipt').setInputFiles([file('Foto.jpg',made.other)]);
  await p.waitForFunction(()=>attachment.length===2);
  await p.locator('#receipt').setInputFiles([file('Zweit.jpg',made.small)]);
  await p.waitForFunction(()=>attachment.length===3);
  assert.equal(await p.evaluate(()=>attachment.length),3,'PFRCP-03c andere Inhalte oder anderer Name sind erlaubt');
  await p.evaluate(()=>resetBooking());

  // B: Beleg bearbeiten – Duplikat gegen Beleg und gegen verknüpfte Buchung
  await p.evaluate(async({small})=>{
   const state={version:1,projects:[{id:'p',name:'Test'}],categories:[{name:'Material'}],companies:[],entries:[
    {id:'e1',project:'p',date:'2025-01-02',desc:'Buchung',cat:'Material',kind:'Ausgabe',cents:1000,receipts:[{name:'Foto.jpg',data:small}]}],documents:[]};
   await replaceState(state,s);showPage('settings');
  },made);
  await p.evaluate(()=>openBookingDocument(s.entries[0]));
  const dlg=p.locator('dialog.pf-form-dialog[open]');
  await dlg.locator('input[type=file]').setInputFiles([file('Foto.jpg',made.small),file('Neu.jpg',made.other)]);
  await dlg.getByRole('button',{name:'Speichern'}).click();
  await p.waitForFunction(()=>(s.documents||[]).length===1);
  const docNames=await p.evaluate(()=>s.documents[0].receipts.map(r=>r.name));
  assert.deepEqual(docNames,['Neu.jpg'],'PFRCP-03d Datei, die schon an der Buchung hängt, wird nicht zusätzlich am Beleg gespeichert');
  assert.match(await dialogText(),/Foto\.jpg ist bereits vorhanden/);await closeAlerts();
  await p.evaluate(()=>openBookingDocument(s.entries[0]));
  await dlg.locator('input[type=file]').setInputFiles([file('Neu.jpg',made.other)]);
  await dlg.getByRole('button',{name:'Speichern'}).click();
  await p.waitForFunction(()=>!document.querySelector('dialog.pf-form-dialog[open]'));
  assert.equal(await p.evaluate(()=>s.documents[0].receipts.length),1,'PFRCP-03e erneut gleiche Datei am Beleg → weiter 1');
  assert.equal(await p.evaluate(()=>(s.documents||[]).length),1);
  assert.deepEqual(errors,[]);
  console.log('PASS PFRCP-03 exakt gleiche Belege werden nicht doppelt angehängt (Buchung, Beleg, Hinweis)');
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
