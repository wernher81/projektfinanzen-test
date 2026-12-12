const CACHE='pftest-v0.8.10';
const ASSETS=['./','./index.html','./app.js','./presentation.js','./state.js','./demo.js','./demo-ui.js','./vendor/tesseract/core/tesseract-core-lstm.wasm.js','./vendor/tesseract/lang/deu.traineddata.gz','./vendor/tesseract/lang/eng.traineddata.gz','./release.css','./vendor/pdfjs/pdf.min.mjs','./vendor/pdfjs/pdf.worker.min.mjs','./vendor/tesseract/tesseract.min.js','./vendor/tesseract/worker.min.js','./import.js','./ocr.js','./suggestions.js','./manifest.json','./backup.js','./internal-backup.js','./companies.js','./documents.js','./exchange.js','./theme.js','./messages.js','./messages.json','./messages-live.json','./release.js','./display-preflight.js','./install.js','./welcome.js','./projektfinanzen-icon.svg','./ProjektFinanzen_TEST_icon5_180.png','./ProjektFinanzen_TEST_icon5_192.png','./ProjektFinanzen_TEST_icon5_512.png','./ProjektFinanzen_TEST_icon5_maskable.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'}))))));
self.addEventListener('message',event=>{
 const type=event.data?.type, reply=event.ports[0];
 if(type==='UPDATE_INFO'){
  reply?.postMessage({version:CACHE.match(/v(\d+\.\d+\.\d+)$/)?.[1],schema:2});
 }
 if(type==='SKIP_WAITING')event.waitUntil(self.skipWaiting());
 if(type==='SKIP_WAITING_IF_SINGLE'){
  event.waitUntil((async()=>{
   const windows=(await self.clients.matchAll({type:'window',includeUncontrolled:true}))
    .filter(client=>client.url.startsWith(self.registration.scope));
   const accepted=windows.length===1&&windows[0].id===event.source?.id;
   reply?.postMessage({accepted});
   if(accepted)await self.skipWaiting();
  })());
 }
});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('pftest-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(!new URL(e.request.url).pathname.startsWith(new URL(self.registration.scope).pathname))return; if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return; e.respondWith(caches.open(CACHE).then(async c=>{if(/\/messages(?:-live)?\.json$/.test(new URL(e.request.url).pathname))return fetch(e.request).catch(()=>c.match(e.request));if(e.request.mode==='navigate'&&[new URL('./',self.location.href).pathname,new URL('./index.html',self.location.href).pathname].includes(new URL(e.request.url).pathname))return (await c.match('./index.html'))||fetch(e.request);return (await c.match(e.request))||fetch(e.request);}));});
