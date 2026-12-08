const welcomeSeenKey='pftest-welcome-seen';

function welcomeOnStartup(firstDatabaseOpen){
  if(!firstDatabaseOpen)return false;
  try{
    if(localStorage.getItem(welcomeSeenKey)
      ||localStorage.getItem('pftest-install-guide-seen')
      ||localStorage.getItem('pftest-quick-guide-seen'))return false;
    localStorage.setItem(welcomeSeenKey,'1');
  }catch{
    // The creation of the database still limits automatic opening to the first start.
  }
  showPage('welcome');
  return true;
}

$('openWelcome').onclick=()=>{
  showPage('welcome');
  $('welcomeStart').focus({preventScroll:true});
};
$('welcomeStart').onclick=()=>{
  showPage('overview');
  document.querySelector('nav [data-page="overview"]').focus({preventScroll:true});
};
$('welcomeInstall').onclick=()=>$('openInstallGuide').click();
$('welcomePrivacy').onclick=()=>{
  const dialog=el('dialog');
  const content=$('privacyCard');
  for(const child of content.children)dialog.append(child.cloneNode(true));
  dialog.firstElementChild.id='welcomePrivacyTitle';
  dialog.setAttribute('aria-labelledby','welcomePrivacyTitle');
  dialog.append(action('Schließen',()=>dialog.close()));
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
};

for(const [name,selector] of [
  ['projects','nav [data-page="overview"] svg'],
  ['offline','#openInstallGuide svg']
]){
  document.querySelector(`[data-welcome-symbol="${name}"]`).append(document.querySelector(selector).cloneNode(true));
}
