const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const url=process.env.TEST_URL||'http://127.0.0.1:3870/index.html?demo=1';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const p=await (await b.newContext({serviceWorkers:'block',viewport:{width:390,height:800}})).newPage();p.setDefaultTimeout(15000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.waitForFunction(()=>typeof s!=='undefined'&&s&&s.entries?.length>=6);
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  const text=await p.evaluate(async()=>await backupPack(structuredClone(s)));
  await p.locator('#readFile').setInputFiles({name:'b.json',mimeType:'application/json',buffer:Buffer.from(text)});
  await p.locator('#readRestore').waitFor();
  const w=await p.evaluate(()=>['readVerify','readRestore','readCancel'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return {id,l:Math.round(r.left),w:Math.round(r.width)}}));
  assert.equal(new Set(w.map(x=>x.w)).size,1,'gleiche Breite: '+JSON.stringify(w));
  assert.equal(new Set(w.map(x=>x.l)).size,1,'gleicher linker Rand: '+JSON.stringify(w));
  console.log('PASS PFRDF-03a: die Knöpfe im Dialog „Backup erkannt“ sind gleich breit und bündig');
  assert.deepEqual(errors,[]);
  // b: Text der Rückfrage nach der Sicherheitskopie
  const src=fs.readFileSync(__dirname+'/../backup.js','utf8');
  assert.ok(src.includes('Sicherheitskopie wurde zum Speichern angeboten'));
  assert.ok(!/zum Download angeboten/.test(src));
  console.log('PASS PFRDF-03b: Rückfrage spricht von „Speichern“ statt „Download“');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
