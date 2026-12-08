(()=>{
 const el=id=>document.getElementById(id), d=el('installGuide'), key='pftest-install-guide-seen';
 const standalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches;
 const ios=/iPad|iPhone|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1), android=/Android/i.test(navigator.userAgent);
 let promptEvent;
 const q=el('quickGuide'), qkey='pftest-quick-guide-seen';
 const quickSeen=()=>{try{return localStorage.getItem(qkey)==='1'}catch{return false}};
 function quick(){if(!q.open){q.showModal();q.scrollTop=0;}}
 function quickClose(){try{localStorage.setItem(qkey,'1')}catch{}if(q.open)q.close()}
 el('openQuickGuide').onclick=quick;el('quickGuideClose').onclick=quickClose;q.addEventListener('cancel',e=>{e.preventDefault();quickClose()});
 function guide(){
  const steps=ios?['Falls du den Link in WhatsApp, Edge oder einem anderen Browser geöffnet hast: kopiere ihn und öffne ihn in Safari.','Tippe in Safari auf das Teilen-Symbol (Quadrat mit Pfeil nach oben).','Wähle „Zum Home-Bildschirm“ und bestätige mit „Hinzufügen“.']:android?['Öffne den Link in Chrome.','Öffne das Browsermenü (⋮).','Wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.']:['Öffne den Link in Chrome oder Edge.','Wähle das Installationssymbol in der Adressleiste oder im Browsermenü die Option zum Installieren der App.'];
  el('installPlatform').textContent=standalone()?'Die App läuft bereits im eigenständigen Modus.':ios?'Installation am iPhone / iPad':android?'Installation unter Android':'Installation am Computer';
  el('installSteps').replaceChildren(...steps.map(t=>{const li=document.createElement('li');li.textContent=t;return li}));
  el('installNative').hidden=!promptEvent||standalone();if(!d.open)d.showModal();
 }
 function dismiss(){try{localStorage.setItem(key,'1')}catch{}if(d.open)d.close();if(!quickSeen())quick()}
 el('openInstallGuide').onclick=guide;el('installDismiss').onclick=dismiss;el('installLater').onclick=dismiss;d.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;el('installNative').hidden=standalone()});
 el('installNative').onclick=async()=>{if(!promptEvent)return;const p=promptEvent;promptEvent=null;el('installNative').hidden=true;try{await p.prompt();if((await p.userChoice).outcome==='accepted')dismiss()}catch{}};
 window.addEventListener('appinstalled',dismiss);
 let seen=false;try{seen=localStorage.getItem(key)==='1'}catch{}if(!seen&&!standalone())guide();else if(!quickSeen())quick();
})();

(()=>{
 const b=document.getElementById('shareApp'),status=document.getElementById('shareAppStatus'),field=document.getElementById('shareAppLink');
 if(!b||!status||!field)return;
 const url=new URL('./',location.href).href;
 b.onclick=async()=>{
  status.hidden=true;field.hidden=true;
  if(typeof navigator.share==='function'){try{await navigator.share({title:document.title,url});return}catch(e){if(e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(url);status.textContent='App-Link kopiert.';status.hidden=false}
  catch{field.value=url;field.hidden=false;field.focus();field.select();status.textContent='Link markieren und kopieren.';status.hidden=false}
 };
})();

(()=>{const el=id=>document.getElementById(id),version='4',key='pftest-icon-confirmed',d=el('pfIconDialog');if(!d)return;const standalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;let confirmed='';try{confirmed=localStorage.getItem(key)||''}catch{}function render(){try{confirmed=localStorage.getItem(key)||confirmed}catch{}el('pfIconUpdate').hidden=confirmed===version;const pending=confirmed!==version&&standalone();el('pfIconStatus').textContent=pending?'Neues App-Icon verfügbar':'App-Icon · Version '+version;el('pfIconNote').textContent=pending?'Installiertes Icon bitte prüfen.':'Aktuelles Icon für Neuinstallationen.';el('pfIconDone').hidden=!pending;const note=el('moreUpdateNote');if(note){let badge=el('pfIconMenuNote');if(!badge){badge=document.createElement('small');badge.id='pfIconMenuNote';note.after(badge)}badge.textContent=pending?'Neues App-Icon verfügbar':''}}el('pfIconBackup').onclick=()=>window.pfOpenBackup?.();el('pfIconGuide').onclick=()=>d.showModal();el('pfIconClose').onclick=()=>d.close();el('pfIconCopy').onclick=async()=>{const url=new URL('./',location.href).href;try{await navigator.clipboard.writeText(url);el('pfIconCopyStatus').textContent='Link kopiert.'}catch{el('pfIconCopyStatus').textContent=url}};el('pfIconDone').onclick=async()=>{if(!await pfConfirm('Ist das neue Icon am Home-Bildschirm sichtbar und der Datenbestand vollständig?'))return;confirmed=version;try{localStorage.setItem(key,version)}catch{}render()};render();window.addEventListener('pageshow',render)})();
