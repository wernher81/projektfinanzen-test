// Test PFRCP-02 (0.8.17): Büroklammer in der Buchungsliste zählt auch Anhänge des verknüpften Belegs.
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
  await p.waitForFunction(()=>typeof s!=='undefined'&&s&&typeof replaceState==='function',{},{timeout:30_000});
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  const px='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=';
  await p.evaluate(async px=>{
   const e=(id,desc,extra={})=>({id,project:'p',date:'2025-01-02',desc,cat:'Material',kind:'Ausgabe',cents:1000,...extra});
   const doc=(id,bookingId,n)=>({id,title:'D'+id,company:'',project:'',category:'',bookingId,type:'Rechnung',status:'Offen',rules:[],receipts:Array.from({length:n},(_,i)=>({name:'x'+i+'.jpg',data:px}))});
   const state={version:1,projects:[{id:'p',name:'Test'}],categories:[{name:'Material'}],companies:[],entries:[
    e('e1','Nur Buchung',{receipts:[{name:'a.jpg',data:px}]}),
    e('e2','Nur Belegverwaltung'),
    e('e3','Beides',{receipts:[{name:'a.jpg',data:px}]}),
    e('e4','Ohne')],
    documents:[doc('d2','e2',2),doc('d3','e3',1)]};
   await replaceState(state,s);
   showPage('bookings');
  },px);
  const label=async desc=>{
   const row=p.locator('.entry-line',{hasText:desc}).first();
   await row.waitFor();
   return (await row.locator('.entry-receipt-slot').innerText()).trim();
  };
  assert.equal(await label('Nur Buchung'),'📎 1','PFRCP-02a Anhang an der Buchung');
  assert.equal(await label('Nur Belegverwaltung'),'📎 2','PFRCP-02b Anhänge des verknüpften Belegs');
  assert.equal(await label('Beides'),'📎 2','PFRCP-02c Buchung plus Beleg');
  assert.equal(await label('Ohne'),'','PFRCP-02d ohne Anhang keine Büroklammer');
  // Klick öffnet die Liste mit allen Anhängen
  await p.locator('.entry-line',{hasText:'Nur Belegverwaltung'}).first().locator('.entry-receipt-slot button').click();
  assert.equal(await p.locator('dialog.receipt-dialog .receipt-item').count(),2,'PFRCP-02e Liste zeigt beide Anhänge');
  assert.deepEqual(errors,[]);
  console.log('PASS PFRCP-02 Büroklammer zählt Anhänge der Buchung und des verknüpften Belegs');
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
