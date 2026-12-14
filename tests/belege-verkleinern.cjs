// Test PFRCP-01 (0.8.14): Belege verkleinern (neue und vorhandene) mit geschützter Sicherung der Originale.
// Nur synthetische Bilder. Aufruf wie import-ohne-zweitkopie.cjs (PF_STATIC_URL, CHROMIUM_EXECUTABLE).
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const URL_ = process.env.PF_STATIC_URL || 'http://127.0.0.1:3870/index.html';
const exe = process.env.CHROMIUM_EXECUTABLE;
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  const c=await b.newContext({acceptDownloads:true,serviceWorkers:'block'});
  const p=await c.newPage();p.setDefaultTimeout(60_000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(URL_);
  await p.waitForFunction(()=>typeof s!=='undefined'&&s&&typeof readReceiptFile==='function',{},{timeout:30_000});
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();

  // Synthetisches Großfoto (JPEG und PNG) und PDF erzeugen
  const made=await p.evaluate(async()=>{
   const canvas=document.createElement('canvas');canvas.width=2600;canvas.height=3400;const x=canvas.getContext('2d');
   for(let i=0;i<canvas.width;i+=3)for(let j=0;j<canvas.height;j+=3){x.fillStyle=`rgb(${Math.random()*255|0},${Math.random()*255|0},${Math.random()*255|0})`;x.fillRect(i,j,3,3)}
   const blobOf=(t,q)=>new Promise(r=>canvas.toBlob(r,t,q));
   const b64=async blob=>{const u=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(blob)});return u};
   const jpg=await b64(await blobOf('image/jpeg',0.95)),png=await b64(await blobOf('image/png'));
   const pdf='data:application/pdf;base64,'+btoa('%PDF-1.4\n'+'x'.repeat(300000)+'\n%%EOF');
   const tiny=document.createElement('canvas');tiny.width=tiny.height=40;
   const tinyJpg=await b64(await new Promise(r=>tiny.toBlob(r,'image/jpeg',0.5)));
   return {jpg,png,pdf,tinyJpg};
  });
  const bytes=u=>Math.round(u.length*0.75);
  assert(bytes(made.jpg)>1e6,'Testbild muss groß sein: '+bytes(made.jpg));

  // A: Neue Belege über das Eingabefeld der Buchungsseite
  await p.evaluate(()=>showPage('booking'));
  const toBuf=u=>Buffer.from(u.split(',')[1],'base64');
  await p.locator('#receipt').setInputFiles([
   {name:'Foto.jpg',mimeType:'image/jpeg',buffer:toBuf(made.jpg)},
   {name:'Rechnung.pdf',mimeType:'application/pdf',buffer:toBuf(made.pdf)},
   {name:'Klein.jpg',mimeType:'image/jpeg',buffer:toBuf(made.tinyJpg)}]);
  await p.waitForFunction(()=>attachment?.length===3);
  const att=await p.evaluate(()=>attachment.map(a=>({name:a.name,bytes:Math.round(a.data.length*0.75),head:a.data.slice(0,30)})));
  assert.equal(att[0].name,'Foto.jpg');assert(att[0].bytes<bytes(made.jpg)*0.5,'Foto verkleinert: '+att[0].bytes+' von '+bytes(made.jpg));
  assert.equal(att[1].bytes,bytes(made.pdf),'PDF unverändert');
  assert.equal(att[2].bytes,bytes(made.tinyJpg),'kleines Bild unverändert');
  const dim=await p.evaluate(async()=>{const bm=await createImageBitmap(receiptBlob(attachment[0].data));return [bm.width,bm.height]});
  assert.equal(Math.max(...dim),2000);
  console.log('PASS PFRCP-01a neue Belege: Foto',(bytes(made.jpg)/1e6).toFixed(1),'MB →',(att[0].bytes/1e6).toFixed(2),'MB, lange Kante 2000, PDF und Kleinbild unverändert');
  await p.evaluate(()=>resetBooking());

  // B: Bestand mit vorhandenen großen Belegen (auch alte Einzelform x.receipt und Dokument)
  const orig=await p.evaluate(async({made})=>{
   const state={version:1,projects:[{id:'p',name:'Test'}],categories:[{name:'Material'}],companies:[],entries:[
    {id:'e1',project:'p',date:'2025-01-02',desc:'Mit Foto und PDF',cat:'Material',kind:'Ausgabe',cents:1000,receipts:[{name:'a.jpg',data:made.jpg},{name:'b.pdf',data:made.pdf}]},
    {id:'e2',project:'p',date:'2025-01-03',desc:'PNG',cat:'Material',kind:'Ausgabe',cents:2000,receipts:[{name:'c.png',data:made.png}]},
    {id:'e3',project:'p',date:'2025-01-04',desc:'Alt',cat:'Material',kind:'Ausgabe',cents:3000,receipt:{name:'d.jpg',data:made.jpg}}],
    documents:[{id:'d1',title:'Dok',company:'',project:'',category:'',bookingId:'',type:'Rechnung',status:'Offen',receipts:[{name:'e.jpg',data:made.jpg}],rules:[]}]};
   await replaceState(state,s);backupSet({...backupSettings(),internalLimit:5});
   return JSON.stringify(s);
  },{made});
  await p.evaluate(()=>{showPage('settings');});
  assert.equal(await p.locator('.settings-card:has(#documentAdd) #receiptShrink').count(),1,'Belegspeicher liegt in der Belegverwaltung');
  assert.equal(await p.locator('.settings-card:has(> h2:text-is("Belegspeicher"))').count(),0,'keine eigene Karte');
  await p.evaluate(()=>openReceiptShrink());
  await p.locator('.receipt-shrink-go').waitFor();
  assert.equal(await p.locator('.receipt-dialog .receipt-item').count(),4,'4 verkleinerbare Belege (PDF nicht)');
  // Layout: Text der Zeile darf nicht schmal umbrechen (iPhone-Befund 0.8.14)
  await p.setViewportSize({width:390,height:844});
  const w=await p.locator('.receipt-dialog .receipt-item span').first().evaluate(e=>e.getBoundingClientRect().width);
  assert(w>150,'Zeilentext hat genug Breite: '+w);
  if(process.env.PF_SHOT)await p.screenshot({path:process.env.PF_SHOT});
  // Belegliste (0.8.16): langer Dateiname darf den Öffnen-Knopf nicht aus dem Dialog schieben
  await p.evaluate(()=>{document.querySelector('.receipt-shrink-dialog')?.close();receiptList([{name:'2026-12-03_Buchung_1750088312.pdf',data:'data:application/pdf;base64,AAAA'},{name:'IMG_1584.jpg',data:'data:image/jpeg;base64,AAAA'}])});
  const geo=await p.evaluate(()=>{const d=document.querySelector('dialog[open].receipt-dialog:not(.receipt-shrink-dialog)').getBoundingClientRect();return [...document.querySelectorAll('dialog[open].receipt-dialog:not(.receipt-shrink-dialog) .receipt-item button')].map(b=>({right:b.getBoundingClientRect().right,dlg:d.right,w:b.getBoundingClientRect().width}))});
  geo.forEach(g=>{assert(g.right<=g.dlg+0.5,'Öffnen-Knopf liegt im Dialog: '+JSON.stringify(g));assert(g.w>60,'Öffnen-Knopf nicht gequetscht: '+g.w)});
  await p.evaluate(()=>document.querySelector('dialog[open].receipt-dialog').close());
  await p.evaluate(()=>openReceiptShrink());await p.locator('.receipt-shrink-go').waitFor();
  // Vorschau öffnen und zurück
  await p.locator('.receipt-dialog .receipt-item button').first().click();
  await p.locator('.pf-receipt-preview img').waitFor();
  await p.locator('.pf-receipt-preview').evaluate(d=>d.close());
  await p.locator('.receipt-shrink-go').waitFor();
  // Einen Beleg abwählen (Dokument-Beleg), dann ausführen
  await p.locator('.receipt-dialog .receipt-item input').nth(3).uncheck();
  await p.locator('.receipt-shrink-go').click();
  await p.locator('dialog[open].pf-dialog .pf-dialog-actions button:not(.pf-cancel)').click();
  await p.waitForFunction(()=>s.entries[0].receipts[0].data.length<3e6).catch(async e=>{console.log(await p.evaluate(()=>JSON.stringify({len:s.entries[0].receipts[0].data.length,dlg:[...document.querySelectorAll('dialog[open]')].map(d=>d.textContent.slice(0,200))})));throw e});
  await p.waitForFunction(()=>document.querySelector('dialog.pf-dialog p')?.textContent.includes('verkleinert'));
  const now=await p.evaluate(()=>({e:s.entries.map(x=>({id:x.id,cents:x.cents,desc:x.desc,r:(x.receipts||[x.receipt]).map(r=>[r.name,r.data.length])})),d:s.documents[0].receipts[0].data.length}));
  const o=JSON.parse(orig);
  assert(now.e[0].r[0][1]<o.entries[0].receipts[0].data.length*0.5);
  assert.equal(now.e[0].r[1][1],o.entries[0].receipts[1].data.length,'PDF unverändert');
  assert(now.e[1].r[0][1]<o.entries[1].receipts[0].data.length*0.5,'PNG verkleinert');assert.equal(now.e[1].r[0][0],'c.jpg');
  assert(now.e[2].r[0][1]<o.entries[2].receipt.data.length*0.5,'alte Einzelform verkleinert');
  assert.equal(now.d,o.documents[0].receipts[0].data.length,'abgewählter Dokumentbeleg bleibt');
  assert.deepEqual(now.e.map(x=>[x.id,x.cents,x.desc]),o.entries.map(x=>[x.id,x.cents,x.desc]));
  console.log('PASS PFRCP-01b vorhandene Belege verkleinert, Auswahl respektiert, PDF und übrige Felder unverändert');

  // C: Originale liegen unverändert in der geschützten internen Sicherung
  const pinned=await p.evaluate(async()=>{
   const rows=await readInternal(internalIndexKey);const row=rows.find(r=>r.reason==='beforeReceiptShrink');
   if(!row)return null;const rec=await readInternal(row.id);
   const text=rec.compression?await new Response(new Blob([rec.payload]).stream().pipeThrough(new DecompressionStream('gzip'))).text():rec.payload;
   const snap=await backupRead(text);return {pinned:row.pinned,verified:snap.verified};
  });
  assert(pinned,'geschützte Sicherung vorhanden');assert.equal(pinned.pinned,true);assert.equal(pinned.verified,true);
  const same=await p.evaluate(async(orig)=>{
   const rows=await readInternal(internalIndexKey);const rec=await readInternal(rows.find(r=>r.reason==='beforeReceiptShrink').id);
   const text=rec.compression?await new Response(new Blob([rec.payload]).stream().pipeThrough(new DecompressionStream('gzip'))).text():rec.payload;
   const snap=await backupRead(text);const o=JSON.parse(orig);
   return JSON.stringify(snap.v.entries)===JSON.stringify(o.entries)&&JSON.stringify(snap.v.documents)===JSON.stringify(o.documents);
  },orig);
  assert.equal(same,true,'Originalbelege in der Sicherung bitgenau erhalten');
  console.log('PASS PFRCP-01c Originale bitgenau in geschützter, geprüfter Sicherung');

  // D: Geschützte Sicherung übersteht Limit-Kürzung (Limit 5, 7 weitere Sicherungen, Limit-Änderung)
  for(let i=0;i<7;i++)await p.evaluate(()=>runInternalBackup('manual'));
  await p.evaluate(()=>trimInternalBackups());
  const rows=await p.evaluate(()=>readInternal(internalIndexKey));
  assert.equal(rows.filter(r=>r.reason==='beforeReceiptShrink').length,1,'geschützte Sicherung bleibt');
  assert.equal(rows.filter(r=>!r.pinned).length,5,'übrige Sicherungen auf Limit 5 gekürzt');
  console.log('PASS PFRCP-01d geschützte Sicherung bleibt trotz Limit; übrige auf 5 gekürzt');

  // E: Speicheranzeige
  await p.evaluate(()=>refreshStorageInfo());
  assert.match(await p.locator('#storageInfo').textContent(),/Belegt|Dauerhafter Speicher/);
  console.log('PASS PFRCP-01e Speicheranzeige vorhanden');
  assert.deepEqual(errors,[],'keine Seitenfehler');
 }finally{await b.close()}
})().catch(error=>{console.error('FAIL PFRCP-01',error.message?.split('\n').slice(0,8).join('\n')||error);process.exitCode=1;});
