'use strict';

function companyRecords() {
  return [...s.entries,...(s.series||[]).flatMap(series=>series.parts),...(s.documents||[])];
}

function companyOptions() {
  const values = [...(s.companies||[]),...companyRecords().map(record=>record.company)];
  const names = new Map();
  for (const name of values) if (name) names.set(catKey(name),name);
  return [...names.values()].sort((a,b)=>a.localeCompare(b,'de-AT'));
}

function canonicalCompany(value) {
  const name = value.trim().slice(0,160);
  return companyOptions().find(option=>catKey(option)===catKey(name))||name;
}

function companyPicker(form,value=''){
  const label=el('label','Geschäft / Firma'), line=el('div',undefined,'category-line pf-company-line');
  const input=el('input');
  input.id='documentCompanyInput';
  label.htmlFor=input.id;
  input.setAttribute('list','companyNames');
  input.placeholder='Optional';
  input.maxLength=160;
  input.value=value;
  const control=el('div',undefined,'category-picker');
  const arrow=el('span','⌄');
  arrow.setAttribute('aria-hidden','true');
  const select=el('select');
  select.setAttribute('aria-label','Vorhandene Firma auswählen');
  select.add(new Option('Firma auswählen',''));
  for(const name of companyOptions())select.add(new Option(name,name));
  select.onchange=()=>{if(select.value)input.value=select.value;select.value='';};
  control.append(arrow,select);
  line.append(input,control);
  form.append(label,line);
  return input;
}

function refreshCompanies() {
  if (!s) return;
  const names = companyOptions();
  $('companyNames').replaceChildren(...names.map(name=>new Option(name,name)));
  for (const id of ['pickCompany','pickOcrCompany','bookingCompany','reportCompany','documentCompany']) {
    const select = $(id);
    if (!select) continue;
    const value = select.value;
    select.replaceChildren(new Option(id.startsWith('pick')?'Firma auswählen':'Alle Firmen',''),...names.map(name=>new Option(name,name)));
    select.value = names.includes(value)?value:'';
  }
  if ($('companyDialog').open) drawCompanyManager();
}

async function companyChange(name,target,merge){
  const clean=target.trim().slice(0,160);
  if(!clean||clean===name)return;
  const match=companyOptions().find(option=>option!==name&&catKey(option)===catKey(clean));
  if(!merge&&match)return pfAlert('Diese Firma ist bereits vorhanden. Bitte „Zusammenführen“ verwenden.');
  if(merge&&!match)return pfAlert('Die Zielfirma ist nicht mehr verfügbar.');
  if(merge&&!await pfConfirm('„'+name+'“ mit „'+match+'“ zusammenführen?'))return;
  const next=match||clean;
  for(const record of companyRecords())if(catKey(record.company||'')===catKey(name))record.company=next;
  if(catKey($('company').value)===catKey(name))$('company').value=next;
  s.companies=[...new Set([...(s.companies||[]).filter(option=>catKey(option)!==catKey(name)),next])];
  await save();
}
function drawCompanyManager() {
  const names=companyOptions();
  const query=catKey($('companyManagerSearch').value);
  $('companyRows').replaceChildren(...names.filter(name=>catKey(name).includes(query)).map(name=>{
    return action(name,()=>{
      const dialog=el('dialog');
      dialog.append(el('h3',name),action('Umbenennen',async()=>{
        const answer=await pfPrompt('Neuer Firmenname',name);
        if(answer!==null){await companyChange(name,answer,false);dialog.close();}
      }));
      const targets=names.filter(option=>option!==name);
      if(targets.length){
        const select=el('select');
        select.setAttribute('aria-label','Zielfirma');
        for(const target of targets)select.add(new Option(target,target));
        dialog.append(select,action('Zusammenführen',async()=>{
          await companyChange(name,select.value,true);
          dialog.close();
        }));
      }
      if(!companyRecords().some(record=>catKey(record.company||'')===catKey(name)))dialog.append(action('Löschen',async()=>{
        if(!await pfConfirm('Unbenutzte Firma „'+name+'“ löschen?'))return;
        if(companyRecords().some(record=>catKey(record.company||'')===catKey(name)))return pfAlert('Firma wird verwendet.');
        s.companies=(s.companies||[]).filter(option=>catKey(option)!==catKey(name));
        if(await save())dialog.close();
      }));
      dialog.append(action('Schließen',()=>dialog.close()));
      openActionMenu(dialog);
    });
  }));
}
$('companyManagerSearch').oninput=drawCompanyManager;

$('companyAdd').onclick=async()=>{
  const answer=await pfPrompt('Firmenname');
  if (answer===null||!answer.trim()) return;
  const name=canonicalCompany(answer);
  if (companyOptions().some(option=>catKey(option)===catKey(name))) return pfAlert('Diese Firma ist bereits vorhanden.');
  (s.companies||=[]).push(name);
  await save();
};
$('manageCompanies').onclick=()=>{if(s){drawCompanyManager();openDialog($('companyDialog'));}};
$('companyClose').onclick=()=>$('companyDialog').close();
for(const [selectId,inputId] of [['pickCompany','company'],['pickOcrCompany','ocrCompany']]){
  const select=$(selectId);
  select.onchange=()=>{if(select.value)$(inputId).value=select.value;select.value='';};
}
$('bookingCompany').onchange=()=>render('bookings');
$('reportCompany').onchange=renderReports;
