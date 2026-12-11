'use strict';

function makeSegments(selectId, groupId, labels={}, decorate){
  const select=$(selectId), group=$(groupId);
  const buttons=[...select.options].map(option=>{
    const button=action(labels[option.value]||option.textContent,()=>{
      select.value=option.value;
      select.dispatchEvent(new Event('change'));
    });
    button.dataset.value=option.value;
    if(decorate)decorate(button,option.value);
    return [option.value,button];
  });
  const sync=()=>{for(const [value,button] of buttons)button.setAttribute('aria-pressed',String(select.value===value));};
  select.addEventListener('change',sync);
  group.replaceChildren(...buttons.map(([,button])=>button));
  sync();
}

function paletteSwatch(button,palette){
  button.querySelector('.pf-swatches')?.remove();
  const probe=el('span'),root=document.documentElement;
  const previous=root.dataset.palette;
  root.dataset.palette=palette;
  const style=getComputedStyle(root);
  for(const name of ['surface','accent','ink']){
    const swatch=el('span',undefined,'pf-swatch');
    swatch.style.backgroundColor=style.getPropertyValue('--'+name).trim();
    probe.append(swatch);
  }
  root.dataset.palette=previous;
  probe.className='pf-swatches';
  probe.setAttribute('aria-hidden','true');
  button.prepend(probe);
}
const themeIcons={
  light:'M12 5V2m0 20v-3M5 12H2m20 0h-3M7 7 5 5m14 14-2-2m0-10 2-2M5 19l2-2m1-5a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  dark:'M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z',
  system:'M3 4h18v13H3zm9 13v4m-4 0h8'
};
makeSegments('themeChoice','themeChoices',{system:'Automatisch'},(button,value)=>{
  button.prepend(documentIcon('',themeIcons[value],()=>{}).firstElementChild);
});
makeSegments('paletteChoice','paletteChoices',{},paletteSwatch);
const refreshSwatches=()=>{
  for(const button of $('paletteChoices').querySelectorAll('button'))paletteSwatch(button,button.dataset.value);
};
$('themeChoice').addEventListener('change',refreshSwatches);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',refreshSwatches);
makeSegments('fontChoice','fontChoices');
makeSegments('reportMetric','reportMetrics');

function syncReportRange(){
  const range=$('reportRange'),year=$('reportYear'),period=$('reportPeriod'),part=$('reportPart');
  const years=[...year.options].map(option=>option.value);
  const key=years.join(',');
  if(range.dataset.years!==key){
    range.replaceChildren(...years.map(value=>{
      const group=el('optgroup');
      group.label=value;
      group.append(new Option(value+' · Gesamtjahr',value+':year:0'));
      for(let index=0;index<4;index++)group.append(new Option(value+' · '+(index+1)+'. Quartal',value+':quarter:'+index));
      for(const [index,name] of reportMonthNames.entries())group.append(new Option(value+' · '+name,value+':month:'+index));
      return group;
    }));
    range.dataset.years=key;
  }
  range.value=[year.value,period.value,period.value==='year'?0:part.value].join(':');
}
$('reportRange').onchange=()=>{
  const [year,period,part]=$('reportRange').value.split(':');
  $('reportYear').value=year;
  $('reportPeriod').value=period;
  reportParts();
  if(period!=='year')$('reportPart').value=part;
  renderReports();
};

const profile=$('pfAuthorName');
function profileInitials(){
  $('profileInitials').textContent=profile.value.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]||'').join('').toLocaleUpperCase('de-AT')||'–';
}
profile.addEventListener('input',profileInitials);
profileInitials();

$('backupSettingsOpen').onclick=()=>openDialog($('backupSettingsDialog'));
$('backupSettingsClose').onclick=()=>$('backupSettingsDialog').close();
$('backupRestoreOpen').onclick=async()=>{
  try{
    const rows=await readInternal(internalIndexKey)||[];
    const dialog=el('dialog'), list=el('div',undefined,'pf-manager-list');
    for(const row of rows){
      const label=new Date(row.createdAt).toLocaleString('de-AT')+' · '+internalLabels[row.reason];
      list.append(action(label,()=>{dialog.close();restoreInternalBackup(row.id);}));
    }
    if(!rows.length)list.append(el('p','Keine interne Sicherung vorhanden.'));
    const file=action('Sicherung aus Datei öffnen',()=>{dialog.close();$('restore').click();});
    dialog.append(el('h2','Wiederherstellen'),list,file,action('Schließen',()=>dialog.close()));
    document.body.append(dialog);
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    openDialog(dialog);
  }catch(error){pfAlert('Sicherungen konnten nicht gelesen werden. '+error.message);}
};
$('updateMessages').onclick=()=>$('openMessages').click();
const backupHealth=$('backupHealth');
function syncBackupHealth(){
  const error=$('internalBackupError').textContent.trim();
  backupHealth.textContent=error?'Sicherung fehlgeschlagen':
    $('internalBackupList').childElementCount?'Interne Sicherungen vorhanden':'Keine interne Sicherung vorhanden';
  backupHealth.dataset.error=String(Boolean(error));
}
const backupHealthObserver=new MutationObserver(syncBackupHealth);
for(const node of [$('internalBackupList'),$('internalBackupError')])
  backupHealthObserver.observe(node,{childList:true});
syncBackupHealth();
