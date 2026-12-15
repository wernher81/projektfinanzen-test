// Test PFPDF-01 (0.8.23): PDF-Belege werden seitenbreit angezeigt (nicht abgeschnitten); defekte PDF fällt auf den Rahmen zurück. PFPDF-02 (0.8.24): Zoom.
// Nur erfundene Demodaten und eine selbst erzeugte Test-PDF.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const URL_ = (process.env.PF_STATIC_URL || 'http://127.0.0.1:3870/index.html') + '?demo=1';
const exe = process.env.CHROMIUM_EXECUTABLE;
function pdf(width,height,pages){
 const objs=[];const add=s=>{objs.push(s);return objs.length};
 add('<< /Type /Catalog /Pages 2 0 R >>');
 const kids=[];add('PLATZHALTER');
 for(let i=0;i<pages;i++){const pg=objs.length+1,ct=pg+1;kids.push(pg+' 0 R');
  add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents ${ct} 0 R /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> >>`);
  const text=`BT /F1 40 Tf 40 ${height-80} Td (Synthetik Seite ${i+1}) Tj ET 0 0 0 rg ${width-60} 40 40 40 re f`;
  add(`<< /Length ${text.length} >>\nstream\n${text}\nendstream`);}
 objs[1]=`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages} >>`;
 let out='%PDF-1.4\n';const off=[];objs.forEach((o,i)=>{off.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`});
 const x=out.length;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+off.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
 return Buffer.from(out,'latin1').toString('base64');
}
(async()=>{
 const b=await chromium.launch(exe?{executablePath:exe,args:['--no-sandbox']}:{args:['--no-sandbox']});
 try{
  const p=await (await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844}})).newPage();p.setDefaultTimeout(60_000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(URL_);
  await p.waitForFunction(()=>typeof s==='object'&&s&&s.entries?.length>0&&typeof showReceipt==='function',{},{timeout:30_000});
  if(await p.locator('#welcomeStart').isVisible().catch(()=>false))await p.locator('#welcomeStart').click();
  // breite, zweiseitige PDF (Querformat A4 breit: 842 x 595)
  await p.evaluate(b64=>showReceipt({name:'breit.pdf',type:'application/pdf',data:'data:application/pdf;base64,'+b64}),pdf(842,595,2));
  await p.waitForFunction(()=>document.querySelectorAll('.pf-receipt-preview canvas').length===2,{},{timeout:30_000});
  const m=await p.evaluate(()=>{const box=document.querySelector('.pf-pdf-pages'),cs=[...box.querySelectorAll('canvas')];
   const c=cs[0],ctx=c.getContext('2d'),d=ctx.getImageData(0,0,c.width,c.height).data;let dark=0;for(let i=0;i<d.length;i+=4)if(d[i]<100&&d[i+1]<100&&d[i+2]<100)dark++;
   return {box:box.clientWidth,scroll:box.scrollWidth,canvas:Math.round(c.getBoundingClientRect().width),dark,frame:!!document.querySelector('.pf-receipt-preview iframe'),n:cs.length}});
  assert(m.scroll<=m.box+1,'Seite nicht breiter als das Fenster (scrollWidth '+m.scroll+' > '+m.box+')');
  assert(Math.abs(m.canvas-m.box)<=2,'Seite füllt die Fensterbreite: '+m.canvas+' / '+m.box);
  assert(m.dark>200,'Seite wurde gezeichnet (dunkle Pixel '+m.dark+')');
  assert(!m.frame,'kein Rahmen bei funktionierender PDF');
  // Zoom (PFPDF-02): + vergrößert, Inhalt wird breiter als das Fenster (waagrecht scrollbar), Mitte-Knopf setzt zurück, Doppeltippen wechselt
  const zs=()=>p.evaluate(()=>{const box=document.querySelector('.pf-pdf-pages'),c=box.querySelector('canvas');return {label:document.querySelector('.pf-pdf-zoom-btn:nth-child(2)').textContent,cw:Math.round(c.getBoundingClientRect().width),box:box.clientWidth,scroll:box.scrollWidth,pxw:c.width,n:box.querySelectorAll('canvas').length}});
  assert.equal(await p.locator('.pf-pdf-zoom-btn').count(),3,'Zoom-Knöpfe vorhanden');
  await p.locator('.pf-pdf-zoom-btn[aria-label=Vergrößern]').click();
  await p.waitForFunction(()=>document.querySelector('.pf-pdf-pages canvas').width>800,{},{timeout:20_000}).catch(()=>{});
  let z=await zs();assert.equal(z.label,'150 %');assert(Math.abs(z.cw-z.box*1.5)<=3,'150 %: Seitenbreite '+z.cw+' vs '+z.box*1.5);assert(z.scroll>z.box+50,'waagrecht scrollbar');assert.equal(z.n,2,'weiterhin 2 Seiten');
  await p.locator('.pf-pdf-zoom-btn[aria-label^="Auf Seitenbreite"]').click();
  await p.waitForFunction(b=>[...document.querySelectorAll('.pf-pdf-pages canvas')].every(c=>c.getBoundingClientRect().width<=b+2),m.box,{timeout:20_000});
  z=await zs();assert.equal(z.label,'100 %');assert(z.scroll<=z.box+1,'zurück auf Seitenbreite');
  await p.locator('.pf-pdf-pages').dblclick({position:{x:40,y:40}});
  await p.waitForFunction(()=>document.querySelector('.pf-pdf-zoom-btn:nth-child(2)').textContent==='200 %',{},{timeout:20_000});
  assert.equal((await zs()).n,2);
  await p.evaluate(()=>document.querySelector('.pf-receipt-preview').close());
  // defekte Datei: Rückfall auf den eingebetteten Rahmen
  await p.evaluate(()=>showReceipt({name:'defekt.pdf',type:'application/pdf',data:'data:application/pdf;base64,'+btoa('das ist keine pdf')}));
  await p.waitForSelector('.pf-receipt-preview iframe',{timeout:20_000});
  assert.equal(await p.locator('.pf-receipt-preview .pf-pdf-pages').count(),0,'defekte PDF: Seitenbereich entfernt');
  assert.deepEqual(errors.filter(e=>!/defekt|Invalid PDF|keine pdf/i.test(e)),[]);
  console.log('PASS PFPDF-02 Zoom (+, zurücksetzen, Doppeltippen)');console.log('PASS PFPDF-01: Seite '+m.canvas+'/'+m.box+' px, '+m.n+' Seiten, Rückfall bei defekter Datei');
 }finally{await b.close()}
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
