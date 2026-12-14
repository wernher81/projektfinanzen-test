// Test PFDEMO-01 (0.8.17): Demo-Datensatz ist gültig, realitätsnah und für jedes Datum konsistent.
// Nur erfundene Daten. Aufruf wie belege-verkleinern.cjs (PF_STATIC_URL, CHROMIUM_EXECUTABLE).
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const URL_ = (process.env.PF_STATIC_URL || 'http://127.0.0.1:3870/index.html') + '?demo=1';
const exe = process.env.CHROMIUM_EXECUTABLE;
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  const p=await (await b.newContext({serviceWorkers:'block'})).newPage();p.setDefaultTimeout(60_000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(URL_);
  await p.waitForFunction(()=>typeof s==='object'&&s&&typeof demoSeed==='function'&&s.entries?.length>0,{},{timeout:30_000});
  const dates=['2026-01-31','2026-02-28','2026-03-01','2026-05-15','2026-12-14','2027-06-30','2028-02-29'];
  for(const day of dates){
   const r=await p.evaluate(day=>{
    const today=new Date(day+'T12:00:00'),seed=demoSeed(today);backupValidate(structuredClone(seed));
    const text=today.toLocaleDateString('sv-SE'),kinds=new Set(seed.entries.map(e=>e.kind));
    const issues=[];
    if(seed.entries.some(e=>e.date>text))issues.push('Buchung in der Zukunft');
    const addMonths=(date,m)=>{const [y,mo,d]=date.split('-').map(Number),t=new Date(Date.UTC(y,mo-1+m,1));t.setUTCDate(Math.min(d,new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate()));return t.toISOString().slice(0,10)};
    for(const r of seed.series){
     let due=0;while(due<400&&(r.interval==='7d'?recDate(r.anchor,'7d',due):addMonths(r.anchor,Number(r.interval)*due))<=text)due++;
     const booked=seed.entries.filter(e=>e.recId===r.id).length;
     const expectedBooked=r.mode==='manual'?due-1:due;
     if(r.cursor!==(r.mode==='manual'?due-1:due))issues.push('Cursor '+r.id+' '+r.cursor+' ≠ '+due);
     if(booked!==Math.max(0,expectedBooked))issues.push('Gebucht '+r.id+' '+booked+' ≠ '+expectedBooked);
    }
    const months=new Set(seed.entries.map(e=>e.date.slice(0,7)));
    const intervals=new Set(seed.series.map(x=>x.interval));
    const splits=new Map();for(const e of seed.entries)if(e.splitId)splits.set(e.splitId,(splits.get(e.splitId)||0)+1);
    return {issues,entries:seed.entries.length,months:months.size,income:kinds.has('Ertrag'),intervals:[...intervals].sort(),
      manual:seed.series.some(x=>x.mode==='manual'),receipts:seed.entries.filter(e=>e.receipts.length).length,
      docs:seed.documents.length,deposit:seed.documents.some(d=>d.rules.some(x=>x.kind==='deposit')),
      splitsOk:[...splits.values()].every(n=>n>=2),companies:seed.companies.length,ids:new Set(seed.entries.map(e=>e.id)).size===seed.entries.length};
   },day);
   assert.deepEqual(r.issues,[],day+': '+r.issues.join('; '));
   assert(r.entries>=150,day+': zu wenige Buchungen '+r.entries);
   assert(r.income&&r.manual&&r.deposit&&r.splitsOk&&r.ids,day+': Merkmale fehlen');
   assert(r.intervals.includes('1')&&r.intervals.includes('3')&&r.intervals.includes('12'),day+': monatlich, vierteljährlich und jährlich erwartet');
   assert(r.receipts>=5&&r.docs>=3&&r.companies>=15,day+': Belege/Dokumente/Firmen zu wenig');
  }
  // Der geladene Demobestand bleibt nach der Serienverarbeitung unverändert (keine Nachbuchungen).
  const same=await p.evaluate(()=>{const n=s.entries.length;recProcess();return s.entries.length===n});
  assert(same,'recProcess bucht beim Laden nichts nach');
  // Betrachtung 14 Monate: mindestens 13 verschiedene Monate (heute immer enthalten)
  const monthCount=await p.evaluate(()=>new Set(s.entries.map(e=>e.date.slice(0,7))).size);
  assert(monthCount>=13,'Zeitraum zu kurz: '+monthCount);
  // PFDEMO-02: Hinweis auf der Seite Neu nur im Demomodus, sichtbar und nicht abgeschnitten
  await p.setViewportSize({width:390,height:844});
  await p.evaluate(()=>showPage('new'));
  const note=p.locator('#demoBookingNote');
  assert(await note.isVisible(),'PFDEMO-02a Hinweis im Demomodus sichtbar');
  assert.match(await note.innerText(),/Demomodus.*nur im Demo-Datenbestand.*nicht in deinen echten Daten/);
  const box=await note.boundingBox();assert(box.x>=0&&box.x+box.width<=390&&box.height>20,'PFDEMO-02b Hinweis innerhalb der Breite: '+JSON.stringify(box));
  const page2=await p.context().newPage();await page2.setViewportSize({width:390,height:844});
  await page2.goto(URL_.replace('?demo=1',''));
  await page2.waitForFunction(()=>typeof s==='object'&&s,{},{timeout:30_000});
  if(await page2.locator('#welcomeStart').isVisible().catch(()=>false))await page2.locator('#welcomeStart').click();
  await page2.evaluate(()=>showPage('new'));
  assert.equal(await page2.locator('#demoBookingNote').isVisible(),false,'PFDEMO-02c im normalen Betrieb kein Hinweis');
  assert.deepEqual(errors,[]);
  console.log('PASS PFDEMO-01 Demo-Datensatz gültig und konsistent für',dates.length,'Stichtage');
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
