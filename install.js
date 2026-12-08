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
 const platformButtons=[...d.querySelectorAll('[data-platform]')];
 const icons={
  browser:'M4 5h16v14H4z M4 9h16 M7 7h.1 M10 7h.1',
  share:'M12 15V3m-4 4 4-4 4 4 M7 11H4v10h16V11h-3',
  add:'M4 4h16v16H4z M12 8v8m-4-4h8',
  menu:'M5 6h14M5 12h14M5 18h14',
  install:'M12 3v12m-5-5 5 5 5-5 M4 20h16'
 };
 const steps={
  ios:[
   ['browser','In Safari öffnen','Öffne den ProjektFinanzen-Link in Safari. Aus einer anderen App kannst du den Link kopieren.'],
   ['share','Teilen antippen','Tippe auf das Teilen-Symbol. Es kann im Menü „…“ stehen.'],
   ['add','Zum Home-Bildschirm','Wähle „Zum Home-Bildschirm“ und bestätige mit „Hinzufügen“. Öffne die App über das neue Symbol.']
  ],
  android:[
   ['browser','In Chrome öffnen','Rufe ProjektFinanzen in Chrome auf.'],
   ['menu','Browsermenü öffnen','Tippe auf die drei Punkte und wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.'],
   ['install','Bestätigen','Bestätige die Installation und starte die App über das Symbol auf dem Startbildschirm.']
  ],
  windows:[
   ['browser','In Edge oder Chrome öffnen','Rufe ProjektFinanzen in einem aktuellen Browser auf.'],
   ['menu','Installation auswählen','In Edge findest du die Funktion unter „Apps“. In Chrome nutze das Installationssymbol in der Adressleiste oder den Eintrag im Browsermenü.'],
   ['install','Installieren und starten','Bestätige die Installation. Danach findest du ProjektFinanzen im Startmenü.']
  ]
 };
 function showSteps(platform){
  platformButtons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.platform===platform)));
  el('installPlatform').textContent=standalone()?'Die App läuft bereits im eigenständigen Modus.':'Wähle die Anleitung für dein Gerät.';
  el('installSteps').replaceChildren(...steps[platform].map(([icon,title,text])=>{
   const item=document.createElement('li'),copy=document.createElement('div'),heading=document.createElement('strong');
   item.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[icon]}"/></svg>`;
   heading.textContent=title;copy.append(heading,text);item.append(copy);
   return item;
  }));
 }
 platformButtons.forEach(button=>button.onclick=()=>showSteps(button.dataset.platform));
 function guide(){
  showSteps(ios?'ios':android?'android':'windows');
  el('installNative').hidden=!promptEvent||standalone();
  if(!d.open)d.showModal();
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
