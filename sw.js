const CACHE='pftest-v0.8.45';
const ASSETS=['./','./index.html','./app.js','./presentation.js','./state.js','./demo.js','./demo-ui.js','./vendor/tesseract/core/tesseract-core-lstm.wasm.js','./vendor/tesseract/lang/deu.traineddata.gz','./vendor/tesseract/lang/eng.traineddata.gz','./release.css','./vendor/pdfjs/pdf.min.mjs','./vendor/pdfjs/pdf.worker.min.mjs','./vendor/tesseract/tesseract.min.js','./vendor/tesseract/worker.min.js','./import.js','./ocr.js','./suggestions.js','./manifest.json','./backup.js','./internal-backup.js','./companies.js','./documents.js','./receipts.js','./exchange.js','./filters.js','./readfile.js','./theme.js','./messages.js','./messages.json','./messages-live.json','./release.js','./display-preflight.js','./install.js','./welcome.js','./projektfinanzen-icon.svg','./ProjektFinanzen_TEST_icon5_180.png?ci=3','./ProjektFinanzen_TEST_icon5_192.png?ci=3','./ProjektFinanzen_TEST_icon5_512.png?ci=3','./ProjektFinanzen_TEST_icon5_maskable.png?ci=3'];
// Draft guard: a legacy installation cannot approve this architecture upgrade.
self.addEventListener('install',event=>event.waitUntil((async()=>{
 if(self.registration.active)throw Error('Upgrade requires a separate, verified consent transition.');
 const cache=await caches.open(CACHE);
 await cache.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})));
})()));
self.addEventListener('message',event=>{
 if(event.data?.type==='UPDATE_INFO'){
  event.ports[0]?.postMessage({version:CACHE.match(/v(\d+\.\d+\.\d+)$/)?.[1],schema:2});
 }
});
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(!new URL(e.request.url).pathname.startsWith(new URL(self.registration.scope).pathname))return; if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return; e.respondWith(caches.open(CACHE).then(async c=>{if(/\/messages(?:-live)?\.json$/.test(new URL(e.request.url).pathname))return fetch(e.request).catch(()=>c.match(e.request));if(e.request.mode==='navigate'&&[new URL('./',self.location.href).pathname,new URL('./index.html',self.location.href).pathname].includes(new URL(e.request.url).pathname))return (await c.match('./index.html'))||fetch(e.request);return (await c.match(e.request))||fetch(e.request);}));});
