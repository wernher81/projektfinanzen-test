const fs=require('node:fs/promises');
const {chromium,devices}=require('playwright');
(async()=>{
 const phase=process.argv[2]||'before', root=process.env.TEST_URL||'http://127.0.0.1:3809/'+phase+'/';
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--ignore-certificate-errors']});
 const c=await browser.newContext({...devices['iPhone SE'],ignoreHTTPSErrors:true,colorScheme:process.env.PF_SCHEME||'light'});
 const p=await c.newPage(),out=__dirname+'/'+phase, records=[];
 await fs.mkdir(out,{recursive:true});
 async function shot(name,group,fn){
  try{
   await fn();
   const geometry=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,focus:document.activeElement?.tagName,
    outline:getComputedStyle(document.activeElement).outlineStyle,dialogs:document.querySelectorAll('dialog[open]').length}));
   await p.screenshot({path:out+'/'+name+'.png',fullPage:true,animations:'disabled'});
   records.push({name,group,geometry});
  }catch(e){records.push({name,group,error:e.message});}
  await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 }
 try{
 await p.goto(root);await p.waitForFunction(()=>typeof s==='object'&&s);
 await p.waitForFunction(()=>document.getElementById('messagesStatus').textContent!=='Nachrichten werden geladen …');
 await p.evaluate(()=>document.getElementById('messagesReadAll').click());
 await shot('willkommen','Unterseite',async()=>p.evaluate(()=>showPage('welcome')));
 await p.evaluate(async()=>{
  backupSet({...backupSettings(),days:0,internalEnabled:false});
  await replaceState({version:1,projects:[{id:'p',name:'Haus und Garten – synthetischer Projektname',budget:{mode:'own',period:'total',cents:10000}},{id:'u',parent:'p',name:'Werkstatt'}],entries:[{id:'e',project:'u',kind:'Ausgabe',date:'2026-03-01',desc:'Montagematerial',cat:'Material',company:'Musterbetrieb',cents:4500,receipts:[{name:'Rechnung.pdf',data:'data:application/pdf;base64,JVBERi0xLjQK'}]},{id:'r',project:'p',kind:'Ertrag',date:'2026-03-05',desc:'Materialrückgabe',cat:'Material',cents:1250},{id:'w',project:'u',kind:'Ausgabe',date:'2026-03-10',desc:'Ersatzteil',cat:'Material',cents:1890}],categories:[{name:'Material',archived:false}],companies:['Musterbetrieb']},s);
 });
 for(const name of ['overview','new','bookings','settings'])await shot(name,'Hauptregister',()=>p.evaluate(id=>showPage(id),name));
 await shot('bookings-filter-open','Bedienzustand',()=>p.evaluate(()=>{
  showPage('bookings');const filter=$('bookingFilterDetails');if(filter)filter.open=true;
 }));
 await shot('mehr-geoeffnet','Bedienzustand',()=>p.evaluate(()=>{
  document.querySelector('nav [data-page=settings]').click();
  document.querySelectorAll('#moreMenu .moreGroup').forEach(group=>group.open=true);
 }));
 for(const name of ['Nachrichten','Auswertungen','Datensicherung','Datenaustausch','Excel / CSV','Belegverwaltung','Fristen','Darstellung','Benutzerprofil','App-Aktualisierung','Installation','Hilfe','Information & Rechtliches','Firmen','Kategorien','Buchungsserien','Begrüßungsseite']){
  await shot(name.replaceAll(/[^\p{L}\d]+/gu,'-'),'Mehr',()=>p.evaluate(name=>{
   document.querySelector('nav [data-page=settings]').click();
   [...$('moreMenu').querySelectorAll('button .moreText')].find(x=>x.childNodes[0].textContent===name)?.closest('button').click();
  },name));
 }
 const states={
  projekt:()=>createProject(),budget:()=>editBudget(s.projects[0]),projektbearbeiten:()=>editProject('p'),
  beleg:()=>$('receiptMenuOpen').click(),belegbearbeiten:()=>editDocument(),garantie:()=>$('bookingWarranty').click(),
  pfand:()=>$('bookingDeposit').click(),warnung:()=>pfAlert('Synthetische Warnung'),bestaetigung:()=>{pfConfirm('Synthetische Bestätigung');},
  rueckerstattung:()=>refundDeposit({id:'qa'},{id:'rule',kind:'deposit',amount:100,refunds:[]}),
  ocr:()=>openDialog($('ocrDialog')),import:()=>openDialog($('importDialog')),feedback:()=>openDialog($('feedbackDialog')),
  schnellzugriff:()=>document.querySelector('.moreQuickHead button').click()
 };
 for(const [name,fn] of Object.entries(states))await shot('dialog-'+name,'Dialog',async()=>{
  await p.evaluate(()=>document.querySelector('nav [data-page=settings]').click());
  await p.evaluate(fn);
  if(!await p.locator('dialog[open]').count())throw Error('Kein geöffnetes Dialogfenster');
 });
 await p.goto(root+'?demo=1');await p.waitForFunction(()=>typeof s==='object'&&s);
 await shot('demo','Unterseite',()=>p.evaluate(()=>showPage('overview')));
 }finally{await fs.writeFile(out+'/audit.json',JSON.stringify(records,null,2));await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
