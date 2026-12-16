const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.env.TEST_URL||'http://127.0.0.1:3870/index.html?demo=1';
const IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const mk=async(ua,mode)=>{
   const ctx=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:800},acceptDownloads:true,...(ua?{userAgent:ua}:{})});
   await ctx.addInitScript(mode=>{
    window.__shared=[];
    if(mode!=='none'){
     navigator.canShare=()=>true;
     navigator.share=async d=>{window.__shared.push(d.files.map(f=>f.name+'|'+f.type));if(mode==='abort')throw new DOMException('x','AbortError');if(mode==='denied')throw new DOMException('x','NotAllowedError')};
    }
   },mode);
   const p=await ctx.newPage();p.setDefaultTimeout(15000);
   await p.goto(url);await p.waitForFunction(()=>typeof s!=='undefined'&&s&&s.entries?.length>=6);
   if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
   return p;
  };
  const dl=async(p,expect)=>{ // führt download() aus; zählt Downloads
   let count=0;p.on('download',()=>count++);
   const r=await p.evaluate(async()=>await download('Test.csv','a;b','text/csv'));
   await p.waitForTimeout(300);return {r,count,shared:await p.evaluate(()=>window.__shared)};
  };
  // a: iPhone → Teilen-Menü, kein Download
  let p=await mk(IOS,'ok');let o=await dl(p);
  assert.equal(o.r,true);assert.equal(o.count,0);assert.equal(o.shared.length,1);assert.match(o.shared[0][0],/Test\.csv\|text\/csv/);
  console.log('PASS PFSHR-01a: iPhone bietet Dateien über das Teilen-Menü an, ohne Dateivorschau');
  // b: Abbruch → false, kein Download
  p=await mk(IOS,'abort');o=await dl(p);
  assert.equal(o.r,false);assert.equal(o.count,0);
  console.log('PASS PFSHR-01b: Abbruch im Teilen-Menü liefert „nicht gespeichert“ und lädt nichts herunter');
  // c: Fehler (z. B. Aktivierung abgelaufen) → Download wie bisher
  p=await mk(IOS,'denied');o=await dl(p);
  assert.equal(o.r,true);assert.equal(o.count,1);
  console.log('PASS PFSHR-01c: Fehler im Teilen-Menü fällt auf normalen Download zurück');
  // d: Nicht-iOS bleibt beim Download
  p=await mk(null,'ok');o=await dl(p);
  assert.equal(o.count,1);assert.equal(o.shared.length,0);
  console.log('PASS PFSHR-01d: Windows/Desktop bleibt beim normalen Download');
  // e: CSV-Export aus dem Export-Dialog nutzt das Teilen-Menü auf dem iPhone
  p=await mk(IOS,'ok');
  await p.evaluate(()=>openExportDialog());
  await p.locator('#ex-exFormat-csv').check();await p.locator('#exportGo').click();await p.waitForTimeout(500);
  const sh=await p.evaluate(()=>window.__shared);assert.equal(sh.length,1);assert.match(sh[0][0],/Buchungen\.csv\|text\/csv/);
  console.log('PASS PFSHR-01e: CSV-Export geht auf dem iPhone über das Teilen-Menü');
  // f: Sicherheitskopie vor Import wartet, bis das Teilen-Menü fertig ist
  p=await mk(IOS,'ok');
  const order=await p.evaluate(async()=>{
   const log=[];
   const orig=navigator.share;navigator.share=async d=>{log.push('share-start');await new Promise(r=>setTimeout(r,400));log.push('share-end');return orig(d)};
   const baseConfirm=window.pfConfirm;window.pfConfirm=async(...a)=>{log.push('confirm');return false};
   const safety=await backupPack(structuredClone(s));
   await download(backupFilename('Vor-Test'),safety,'application/json');
   await pfConfirm('x');
   return log;
  });
  assert.deepEqual(order,['share-start','share-end','confirm']);
  console.log('PASS PFSHR-01f: Bestätigung erscheint erst nach dem Teilen-Menü');
 // g: alle Sicherheitskopien warten auf das Teilen-Menü (Quelltextprüfung der Aufrufstellen)
  const fs=require('node:fs'),path=require('node:path');
  for(const [f,name] of [['backup.js','Vor-Wiederherstellung'],['exchange.js','Vor-Import'],['import.js','Vor-Tabellenimport'],['state.js','Lokaler-Wiederherstellungspunkt']]){
   const src=fs.readFileSync(path.join(__dirname,'..',f),'utf8');
   assert(src.includes("await download(backupFilename('"+name+"')"),f+': Aufruf ohne await');
  }
  console.log('PASS PFSHR-01g: Sicherheitskopien vor Wiederherstellung/Import warten auf das Teilen-Menü');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
