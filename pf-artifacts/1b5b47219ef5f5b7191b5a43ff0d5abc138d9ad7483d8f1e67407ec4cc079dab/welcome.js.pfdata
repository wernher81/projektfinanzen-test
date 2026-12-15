const welcomeSeenKey=(RELEASE_PROFILE.settingsPrefix+'welcome-seen');

function hasPriorAppUse(){
  try{
    return [(RELEASE_PROFILE.settingsPrefix+'install-guide-seen'),(RELEASE_PROFILE.settingsPrefix+'quick-guide-seen'),(RELEASE_PROFILE.settingsPrefix+'palette')].some(key=>localStorage.getItem(key)!==null)
      || Boolean(rememberedState()?.hasRecords);
  }catch{return false}
}

function welcomeOnStartup(firstDatabaseOpen,priorUse){
  if(!firstDatabaseOpen||priorUse)return false;
  try{
    if(localStorage.getItem(welcomeSeenKey))return false;
    localStorage.setItem(welcomeSeenKey,'1');
  }catch{
    // Database creation also limits automatic opening to the first start.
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
  openDialog(dialog);
};

for(const [name,selector] of [
  ['projects','nav [data-page="overview"] svg'],
  ['offline','#openInstallGuide svg']
]){
  document.querySelector(`[data-welcome-symbol="${name}"]`).append(document.querySelector(selector).cloneNode(true));
}
