const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.env.TEST_URL||'http://127.0.0.1:3870/index.html?demo=1';
const PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const mk=async mode=>{
   const ctx=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:800},acceptDownloads:true});
   await ctx.addInitScript(mode=>{
    window.__shared=[];
    if(mode!=='none'){
     navigator.canShare=()=>true;
     navigator.share=async d=>{window.__shared.push(d.files.map(f=>f.name+'|'+f.type));if(mode==='abort')throw new DOMException('x','AbortError');if(mode==='denied')throw new DOMException('x','NotAllowedError')};
    }
   },mode);
   const p=await ctx.newPage();p.setDefaultTimeout(15000);p.__dl=0;p.on('download',()=>p.__dl++);
   p.__err=[];p.on('pageerror',e=>p.__err.push(e.message));
   await p.goto(url);await p.waitForFunction(()=>typeof s!=='undefined'&&s&&s.entries?.length>=6);
   if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
   return p;
  };
  const run=async(mode,code)=>{const p=await mk(mode);await p.evaluate(code);await p.waitForTimeout(400);return {shared:await p.evaluate(()=>window.__shared),dl:p.__dl,err:p.__err,p}};
  const cases=[
   ['PFEXC-01a Austauschdatei','exShare("DEMO-a.json","{}")',/DEMO-a\.json\|application\/json/],
   ['PFEXC-01b Excel','exportBookingsExcel(s.entries.slice(0,3),"b.xlsx")',/DEMO-b\.xlsx\|application\/vnd\.openxmlformats/],
  ];
  for(const [id,code,re] of cases){
   let o=await run('ok',code);assert.equal(o.shared.length,1,id+' ok');assert.match(o.shared[0][0],re);assert.equal(o.dl,0);
   o=await run('abort',code);assert.equal(o.shared.length,1);assert.equal(o.dl,0,id+' Abbruch lädt nichts');
   o=await run('denied',code);assert.equal(o.dl,1,id+' Fehler → Download');
   o=await run('none',code);assert.equal(o.shared.length,0);assert.equal(o.dl,1,id+' ohne Teilen → Download');
   assert.deepEqual(o.err,[]);
   console.log('PASS '+id+': Teilen-Menü, Abbruch, Fehler und fehlendes Teilen verhalten sich wie vorher (über den gemeinsamen Baustein)');
  }
  // c: Beleg teilen
  const rc='showReceipt({name:"b.png",data:"'+PNG+'"},()=>{})';
  for(const [mode,expShared,expAlert] of [['ok',1,false],['abort',1,false],['denied',1,true]]){
   const p=await mk(mode);await p.evaluate(rc);
   await p.getByRole('button',{name:'Teilen / Öffnen'}).click();await p.waitForTimeout(400);
   assert.equal((await p.evaluate(()=>window.__shared)).length,expShared,mode);
   const txt=await p.locator('dialog[open]').allInnerTexts();
   assert.equal(txt.some(x=>/Teilen fehlgeschlagen/.test(x)),expAlert,mode+' Hinweis');
  }
  console.log('PASS PFEXC-01c: Beleg teilen: Erfolg und Abbruch ohne Hinweis, Fehler mit Hinweis');
  // d: ein gemeinsamer Baustein, keine eigene Teilen-Logik mehr in Export und Beleg
  const fs=require('node:fs');
  for(const f of ['exchange.js']){assert.ok(!/navigator\.share\(/.test(fs.readFileSync(__dirname+'/../'+f,'utf8')),f+' ruft navigator.share nicht selbst auf')}
  const app=fs.readFileSync(__dirname+'/../app.js','utf8');
  assert.equal((app.match(/navigator\.share\(/g)||[]).length,1,'app.js: genau ein navigator.share-Aufruf');
  console.log('PASS PFEXC-01d: genau ein Aufruf von navigator.share in app.js, keiner in exchange.js');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
