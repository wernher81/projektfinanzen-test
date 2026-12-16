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
  // Suchbegriff, der nur über den Projektpfad (letztes durchsuchtes Feld) trifft
  const name=await p.evaluate(()=>{const hay=x=>[x.desc,x.cat,x.company].join(' ').toLowerCase();const k=s.projects.find(x=>x.parent&&x.name.length>=4&&s.entries.some(e=>e.project===x.id)&&!s.entries.some(e=>hay(e).includes(x.name.toLowerCase())));return k?.name});
  assert.ok(name,'Demodaten haben ein Unterprojekt, dessen Name nur im Pfad vorkommt');
  const count=()=>p.evaluate(()=>document.querySelectorAll('#entries .entry-line').length);
  await p.evaluate(()=>showPage('bookings'));
  await p.locator('#search').fill(name);const base=await count();
  assert.ok(base>0);
  for(const v of [name+' ',' '+name,' '+name+'  ',name.replace(/ /g,'  ')]){await p.locator('#search').fill(v);assert.equal(await count(),base,JSON.stringify(v))}
  console.log('PASS PFSRC-01a: Leerzeichen vor, nach oder in der Suche ändern die Trefferliste nicht');
  // b: Datenaustausch und Export nutzen dieselbe Bereinigung
  await p.locator('#search').fill(name+' ');
  const nums=await p.evaluate(()=>{showPage('settings');const d=document.getElementById('exchangeOpen');d.closest('.settings-card').hidden=false;d.open=true;return [exRefresh().length,pfCurrentFilter.rows().length]});
  assert.deepEqual(nums,[base,base]);
  console.log('PASS PFSRC-01b: Datenaustausch und Export zählen mit Leerzeichen dieselben Treffer wie die Liste');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
