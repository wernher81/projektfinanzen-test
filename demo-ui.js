async function switchDemoMode(enabled){
  if(!s)return;
  if(hasBookingDraft()&&!await pfConfirm('Den laufenden Entwurf verwerfen und den Bereich wechseln?'))return;
  await writeQueue;
  const target=new URL(location.href);
  if(enabled)target.searchParams.set('demo','1');
  else target.searchParams.delete('demo');
  location.assign(target);
}

$('welcomeDemo').onclick=() => switchDemoMode(true);
$('openDemo').onclick=() => switchDemoMode(true);
$('demoExit').onclick=() => switchDemoMode(false);
$('demoReset').onclick=async()=>{
  if(!demoMode||!s)return;
  if(!await pfConfirm('Demodaten zurücksetzen? Alle Änderungen und Entwürfe im Demomodus werden durch die Beispieldaten ersetzt.'))return;
  try{
    await replaceState(demoSeed(),s);
    resetBooking();
    showPage('overview');
    pfAlert('Die Beispieldaten wurden zurückgesetzt.');
  }catch(e){pfAlert(e.message)}
};

document.documentElement.toggleAttribute('data-demo',demoMode);
$('demoBanner').hidden=!demoMode;
$('demoBookingNote').hidden=!demoMode;
$('openDemo').hidden=demoMode;
$('welcomeDemo').hidden=demoMode;
