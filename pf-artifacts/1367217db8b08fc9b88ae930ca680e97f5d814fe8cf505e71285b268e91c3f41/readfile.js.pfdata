/* 0.8.40 Ein Knopf „Datei einlesen“: erkennt Backup, Austauschdatei und Excel/CSV am Dateikopf und
   übergibt die Datei an den jeweils vorhandenen, bewährten Importweg (Prüfungen, Sicherheitskopie und Bestätigungen bleiben unverändert). */
(()=>{
 const input=$('readFile');if(!input)return;
 const status=$('readFileStatus');
 const say=text=>{if(status)status.textContent=text};
 async function kind(file){
  const name=(file.name||'').toLowerCase();
  const head=new Uint8Array(await file.slice(0,4).arrayBuffer());
  if(head[0]===0x50&&head[1]===0x4b)return 'table';              /* ZIP = xlsx */
  if(/\.(csv|txt)$/.test(name))return 'table';
  const text=await file.text();
  const trimmed=text.replace(/^﻿/,'').trimStart();
  if(trimmed[0]==='{'){
   let json;try{json=JSON.parse(trimmed)}catch{return 'unknown'}
   const f=String(json?.format||'');
   if(f.startsWith('ProjektFinanzen-backup'))return 'backup';
   if(f.startsWith('ProjektFinanzen-exchange'))return 'exchange';
   if(json&&!json.format&&Array.isArray(json.projects)&&Array.isArray(json.entries))return 'backup';
   return 'unknown';
  }
  if(/[;,\t]/.test(trimmed.split('\n')[0]||''))return 'table';
  return 'unknown';
 }
 function hand(id,file){
  const target=$(id),dt=new DataTransfer();dt.items.add(file);
  target.files=dt.files;target.dispatchEvent(new Event('change',{bubbles:true}));
 }
 function choose(file){
  return new Promise(resolve=>{
   const dialog=el('dialog');dialog.className='pf-form-dialog';dialog.id='readDialog';
   const form=el('form');
   const verify=el('button','Nur prüfen (keine Änderung)');verify.type='button';verify.id='readVerify';
   const restore=el('button','Wiederherstellen (ersetzt lokale Daten)','pf-primary');restore.type='button';restore.id='readRestore';
   const cancel=el('button','Abbrechen');cancel.type='button';cancel.id='readCancel';
   const done=value=>{dialog.close();resolve(value)};
   verify.onclick=()=>done('verify');restore.onclick=()=>done('restore');cancel.onclick=()=>done(null);
   dialog.addEventListener('cancel',()=>resolve(null));
   const actions=el('div',undefined,'pf-dialog-actions');actions.append(cancel);
   form.append(el('h2','Backup erkannt'),el('p','Datei: '+file.name),el('p','Du kannst die Datei zuerst nur prüfen. Beim Wiederherstellen fragt die App danach noch einmal nach und legt vorher eine Sicherheitskopie an.'),verify,restore,actions);
   dialog.append(form);document.body.append(dialog);
   dialog.addEventListener('close',()=>dialog.remove(),{once:true});
   dialog.showModal();
  });
 }
 input.onchange=async()=>{
  const file=input.files[0];
  try{
   if(!file||!s)return;
   say('');
   const type=await kind(file);
   if(type==='backup'){
    const action=await choose(file);
    if(action==='verify')hand('backupVerify',file);
    else if(action==='restore')hand('restore',file);
   }else if(type==='exchange')hand('exchangeImport',file);
   else if(type==='table')hand('importcsv',file);
   else{say('Dateityp nicht erkannt.');pfAlert('Dateityp nicht erkannt. Erlaubt sind Backup- und Austauschdateien (.json) sowie Excel / CSV (.xlsx, .csv).')}
  }catch(error){pfAlert('Datei konnte nicht gelesen werden: '+error.message)}
  finally{input.value=''}
 };
 for(const b of document.querySelectorAll('[data-read-file]'))b.onclick=()=>input.click();
})();
