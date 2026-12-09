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

function refreshCompanies() {
  if (!s) return;
  const names = companyOptions();
  $('companyNames').replaceChildren(...names.map(name=>new Option(name,name)));
  for (const id of ['pickCompany','bookingCompany','reportCompany','documentCompany']) {
    const select = $(id);
    if (!select) continue;
    const value = select.value;
    select.replaceChildren(new Option(id==='pickCompany'?'Firma auswählen':'Alle Firmen',''),...names.map(name=>new Option(name,name)));
    select.value = names.includes(value)?value:'';
  }
  if ($('companyDialog').open) drawCompanyManager();
}

function drawCompanyManager() {
  $('companyRows').replaceChildren(...companyOptions().map(name=>{
    const row = el('div',undefined,'row');
    const used = companyRecords().some(record=>catKey(record.company||'')===catKey(name));
    row.append(el('strong',name));
    row.append(action('Umbenennen / zusammenführen',async()=>{
      const answer = await pfPrompt('Neuer Firmenname',name);
      if (answer===null||!answer.trim()||answer.trim()===name) return;
      const clean = answer.trim().slice(0,160);
      const target = companyOptions().find(option=>option!==name&&catKey(option)===catKey(clean));
      if (target&&!await pfConfirm('„'+name+'“ mit „'+target+'“ zusammenführen?')) return;
      for (const record of companyRecords()) {
        if (catKey(record.company||'')===catKey(name)) record.company=target||clean;
      }
      if (catKey($('company').value)===catKey(name)) $('company').value=target||clean;
      s.companies=[...new Set([...(s.companies||[]).filter(option=>catKey(option)!==catKey(name)),target||clean])];
      await save();
    }));
    if (!used) row.append(action('Löschen',async()=>{
      if (!await pfConfirm('Unbenutzte Firma „'+name+'“ löschen?')) return;
      s.companies=(s.companies||[]).filter(option=>catKey(option)!==catKey(name));
      await save();
    }));
    return row;
  }));
}

$('companyAdd').onclick=async()=>{
  const answer=await pfPrompt('Firmenname');
  if (answer===null||!answer.trim()) return;
  const name=canonicalCompany(answer);
  if (companyOptions().some(option=>catKey(option)===catKey(name))) return pfAlert('Diese Firma ist bereits vorhanden.');
  (s.companies||=[]).push(name);
  await save();
};
$('manageCompanies').onclick=()=>{if(s){drawCompanyManager();$('companyDialog').showModal();}};
$('companyClose').onclick=()=>$('companyDialog').close();
$('pickCompany').onchange=()=>{if($('pickCompany').value)$('company').value=$('pickCompany').value;$('pickCompany').value='';};
$('bookingCompany').onchange=()=>render('bookings');
$('reportCompany').onchange=renderReports;
