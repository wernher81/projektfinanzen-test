// Regressionstest PFAMT-01 (0.8.31): Formular und Import lesen Beträge gleich; die Meldung nennt den Grund.
// PFAMT-02: Keine doppelten IDs im Dokument (der zweite Knopf „Versionsnachrichten“ war wirkungslos).
// Nur erfundene Eingaben.  python3 -m http.server 3870  &&  node tests/betrag-eingabe.cjs
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const URL_=process.env.PF_STATIC_URL||'http://127.0.0.1:3870/index.html';
const exe=process.env.CHROMIUM_EXECUTABLE;
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  const p=await (await b.newContext({serviceWorkers:'block'})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL_);await p.waitForFunction(()=>typeof s!=='undefined'&&s&&typeof APP_RELEASE!=='undefined',{},{timeout:30000});
  const r=await p.evaluate(()=>{const f=v=>splitCents(v);const imp=v=>{try{return importAmount(v)}catch{return null}};
   const ok=['12,5','1234,56','1.234,56','12.50','€ 12,50','12,50 €','EUR 1.000,00','0,01','5'];
   const bad=['1,234.56','12,345','-5','abc','1.234','','0','12,5,0'];
   return {ok:ok.map(v=>[v,f(v)]),bad:bad.map(v=>[v,f(v),amountProblem(v)]),same:ok.filter(v=>f(v)!==imp(v))}});
  const expect={'12,5':1250,'1234,56':123456,'1.234,56':123456,'12.50':1250,'€ 12,50':1250,'12,50 €':1250,'EUR 1.000,00':100000,'0,01':1,'5':500};
  for(const [v,c] of r.ok)assert.equal(c,expect[v],`„${v}“ → ${c}`);
  assert.deepEqual(r.same,[],'Formular und Import lesen gültige Beträge gleich: '+r.same);
  for(const [v,c,m] of r.bad){assert.equal(c,0,`„${v}“ wird abgelehnt`);assert(m&&m.length>10,`„${v}“ hat eine Meldung`)}
  const msg=Object.fromEntries(r.bad.map(([v,,m])=>[v,m]));
  assert.match(msg['1,234.56'],/Nachkommastellen/);assert.match(msg['-5'],/größer als 0/);assert.match(msg['abc'],/Ziffern/);assert.match(msg[''],/eingeben/);assert.match(msg['0'],/größer als 0/);
  console.log('PASS PFAMT-01: Beträge werden einheitlich gelesen, Ablehnungen nennen den Grund');
  const dup=await p.evaluate(()=>{const seen=new Map();for(const e of document.querySelectorAll('[id]'))seen.set(e.id,(seen.get(e.id)||0)+1);return [...seen].filter(([,n])=>n>1).map(([id])=>id)});
  assert.deepEqual(dup,[],'doppelte IDs: '+dup);
  console.log('PASS PFAMT-02: keine doppelten IDs');assert.deepEqual(errs,[]);
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
