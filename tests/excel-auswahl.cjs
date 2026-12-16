const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {execFileSync}=require('node:child_process');
const {chromium,webkit,devices}=require('playwright');
const PF_VERSION=process.env.PF_VERSION||require('node:fs').readFileSync(require('node:path').join(__dirname,'..','release.js'),'utf8').match(/version:'([\d.]+)'/)[1];
const engine=process.env.PF_ENGINE||'Chromium',url=process.env.TEST_URL||'http://127.0.0.1:3813/after/';
const expected=PF_VERSION;
(async()=>{
 const browser=engine==='WebKit'?await webkit.launch({executablePath:process.env.WEBKIT_WRAPPER}):await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--ignore-certificate-errors']});
 try{
 const context=await browser.newContext({...devices['iPhone SE'],ignoreHTTPSErrors:true,acceptDownloads:true});
 const page=await context.newPage();page.setDefaultTimeout(22000);
 const loc=id=>page.locator('#'+id);
 await page.goto(url);await page.waitForFunction(()=>s&&navigator.serviceWorker.controller);
 assert.equal(await page.evaluate(()=>APP_RELEASE.version),expected);
 await loc('welcomeStart').click();
 await page.evaluate(async()=>{
  backupSet({...backupSettings(),days:0,internalEnabled:false});
  const base={date:'2026-03-01',cat:'Material',project:'',kind:'Ausgabe'};
  await replaceState({version:1,projects:[],entries:[
   {...base,id:'a',desc:'Montage A',cents:Number.MAX_SAFE_INTEGER},
   {...base,id:'b',desc:'Montage B',kind:'Ertrag',cents:1250},
   {...base,id:'c',desc:'Außerhalb der Auswahl',cents:2222}]},s);
 });
 const unpack=async(id,name)=>{
  const event=page.waitForEvent('download');await loc(id).click();await page.locator('#ex-exFormat-xlsx').check();await loc('exportGo').click();const file=await event;
  assert.equal(file.suggestedFilename(),name);
  const path=await file.path(),bytes=(await fs.readFile(path)).toString('base64');
  const parts=await page.evaluate(async encoded=>Object.fromEntries(await unzipXlsx(Uint8Array.from(atob(encoded),x=>x.charCodeAt(0)).buffer)),bytes);
  parts['xl/media/logo.png']=execFileSync('unzip',['-p',path,'xl/media/logo.png']).toString('base64');
  return parts;
 };
 const clickTab=id=>page.locator('nav [data-page='+id+']').click();
 await clickTab('bookings');await loc('multiToggle').click();
 assert.equal(await loc('multiExport').isDisabled(),true);
 await loc('search').fill('Montage');await loc('multiAll').click();
 assert.equal(await loc('multiExport').isDisabled(),false);
 const selected=await unpack('multiExport','Buchungsauswahl.xlsx');
 const sheet=selected['xl/worksheets/sheet1.xml'],totals=selected['xl/worksheets/sheet2.xml'];
 assert.match(sheet,/Montage A/);assert.match(sheet,/Montage B/);assert.doesNotMatch(sheet,/Außerhalb der Auswahl/);
 assert.match(sheet,/90071992547409\.91/);assert.match(sheet,/<v>12\.5<\/v>/);
 assert.match(totals,/90071992547397\.41/);
 assert.match(sheet,/<cols>/);assert.match(sheet,/<drawing /);
 assert.equal((sheet.match(/<row r=/g)||[]).length,6);
 console.log('PASS Ausschließlich zwei ausgewählte Zeilen, normale und extreme Centbeträge sowie ihre Nettosumme.');
 await clickTab('settings');
 if(await loc('unreadNotice').isVisible())await loc('unreadLater').click();
 await page.evaluate(()=>document.querySelectorAll('#moreMenu .moreGroup').forEach(group=>group.open=true));
 await page.locator('#moreMenu .moreGroup').getByRole('button',{name:'Excel / CSV',exact:true}).click();
 const general=await unpack('exportOpen','Buchungen.xlsx');
 for(const key of ['xl/media/logo.png','xl/styles.xml','xl/drawings/drawing1.xml','xl/workbook.xml']){
  assert(selected[key]);assert.equal(selected[key],general[key]);
 }
 assert.match(general['xl/worksheets/sheet1.xml'],/Außerhalb der Auswahl/);
 console.log('PASS Logo, Farb- und Zellformate, Druck- und Arbeitsmappenstruktur entsprechen dem regulären XLSX-Export.');
 await clickTab('bookings');
 assert.equal(await loc('multiExport').isDisabled(),false);
 await context.setOffline(true);
 const offline=await unpack('multiExport','Buchungsauswahl.xlsx');
 assert.equal(offline['xl/styles.xml'],selected['xl/styles.xml']);
 assert.doesNotMatch(offline['xl/worksheets/sheet1.xml'],/Außerhalb der Auswahl/);
 await context.setOffline(false);
 await loc('multiNone').click();assert.equal(await loc('multiExport').isDisabled(),true);
 console.log('PASS Export arbeitet offline und ist ohne Auswahl gesperrt.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
