const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.env.TEST_URL||'http://127.0.0.1:3870/index.html?demo=1';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const p=await (await b.newContext({serviceWorkers:'block',viewport:{width:390,height:900},acceptDownloads:true})).newPage();p.setDefaultTimeout(15000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.waitForFunction(()=>typeof s!=='undefined'&&s&&s.entries?.length>=6);
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  await p.evaluate(()=>{showPage('settings');document.querySelectorAll('#moreMenu .moreGroup').forEach(g=>g.open=true)});
  await p.locator('#moreMenu').getByRole('button',{name:'Datensicherung',exact:false}).first().click();
  // a: Reihenfolge Sichern → Prüfen → Wiederherstellen
  const heads=await p.locator('#backupCard .pf-backup-step > h3').allInnerTexts();
  assert.deepEqual(heads,['1 · Sichern','2 · Prüfen','3 · Wiederherstellen']);
  console.log('PASS PFBAK-01a: Datensicherung ist als Ablauf Sichern → Prüfen → Wiederherstellen geordnet');
  // b: jeder Knopf liegt im passenden Schritt
  const inStep=(step,id)=>p.evaluate(([s,i])=>!!document.querySelector('#'+s+' #'+i),[step,id]);
  for(const [step,ids] of [['backupStepSave',['internalBackupNow','backup','backupStatus','backupConfirm']],['backupStepCheck',['integrityCheck','integrityResult','backupVerify']],['backupStepRestore',['backupRestoreOpen','restore','internalBackupList','backupHistory']]])
   for(const id of ids)assert(await inStep(step,id),id+' gehört in '+step);
  assert.equal(await p.locator('#backupSettingsOpen').count(),1);
  console.log('PASS PFBAK-01b: alle bisherigen Bedienelemente sind vorhanden und im richtigen Schritt');
  // c: keine doppelten IDs in der Karte
  const dup=await p.evaluate(()=>{const ids=[...document.querySelectorAll('#backupCard [id]')].map(e=>e.id);return ids.filter((x,i)=>ids.indexOf(x)!==i)});
  assert.deepEqual(dup,[]);
  console.log('PASS PFBAK-01c: keine doppelten IDs in der Datensicherung');
  // d: Erklärung der fünf Arten
  assert.equal(await p.locator('#backupKinds li').count(),5);
  console.log('PASS PFBAK-01d: „Welche Sicherungen gibt es?“ nennt fünf Arten');
  // e: Funktionen laufen weiter: intern sichern, Datenbestand prüfen, Datei sichern
  await p.locator('#internalBackupNow').click();
  await p.waitForFunction(()=>document.querySelectorAll('#internalBackupList > *').length>=1);
  await p.locator('#integrityCheck').click();
  await p.waitForFunction(()=>document.getElementById('integrityResult').textContent.trim().length>0);
  const dl=p.waitForEvent('download');await p.locator('#backup').click();
  assert.match((await dl).suggestedFilename(),/Backup/);
  console.log('PASS PFBAK-01e: Intern sichern, Datenbestand prüfen und Datei sichern funktionieren im neuen Ablauf');
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
