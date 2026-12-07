'use strict';
const exNorm=x=>String(x??'').trim().toLowerCase().replace(/\s+/g,' ');
const exCopy=x=>JSON.parse(JSON.stringify(x));
function exFingerprint(x){return JSON.stringify([x.date,x.kind,x.cents,exNorm(x.desc)])}
function exComparable(x){return JSON.stringify([x.date,x.kind,x.cents,x.desc,x.cat,x.project||'',x.splitId||'',receiptsOf(x).map(r=>[r.name,r.data])])}
function exPlan(local,incoming){
 const next=exCopy(local), map=new Map(), conflicts=[], stats={added:0,identical:0,skipped:0};
 const source=new Map(incoming.projects.map(p=>[p.id,p]));
 function project(id){if(!id)return '';if(map.has(id))return map.get(id);const p=source.get(id),parent=project(p.parent);let q=next.projects.find(a=>a.id===id);if(q&&(q.name!==p.name||(q.parent||'')!==parent))q=null;if(!q)q=next.projects.find(a=>exNorm(a.name)===exNorm(p.name)&&(a.parent||'')===parent);if(!q){q={...p,id:next.projects.some(a=>a.id===id)?uid():id,parent:parent||null};delete q.budget;delete q.budgets;next.projects.push(q)}map.set(id,q.id);return q.id}
 const groups=new Map();for(const x of incoming.entries){const key=x.splitId?'s:'+x.splitId:'e:'+x.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(x)}
 for(const group of groups.values()){
  const rows=group.map(x=>{const y={...x,project:project(x.project)};delete y.recId;delete y.recOccurrence;return y});
  const matches=rows.map(x=>next.entries.find(y=>y.id===x.id));
  if(matches.every((y,i)=>y&&exComparable(y)===exComparable(rows[i]))){stats.identical+=rows.length;continue}
  const suspect=rows.some((x,i)=>matches[i]||next.entries.some(y=>exFingerprint(y)===exFingerprint(x)))||!!(rows[0].splitId&&next.entries.some(y=>y.splitId===rows[0].splitId));
  if(suspect){conflicts.push({rows,matches});continue}
  next.entries.push(...rows);stats.added+=rows.length;
 }
 return {next,stats,conflicts};
}
let exBusy=false;
$('exchangeExport').onclick=async()=>{try{if(!s)return;const from=$('exchangeFrom').value,to=$('exchangeTo').value;if(from&&to&&from>to)throw Error('Ungültiger Zeitraum');const ids=new Set(s.entries.filter(x=>(!from||x.date>=from)&&(!to||x.date<=to)).map(x=>x.splitId||x.id));const entries=exCopy(s.entries.filter(x=>ids.has(x.splitId||x.id)));const projects=exCopy(s.projects);for(const p of projects){delete p.budget;delete p.budgets}const payload=JSON.stringify({version:1,projects,entries});download(backupFilename('Austausch'),JSON.stringify({format:'ProjektFinanzen-exchange',formatVersion:1,sha256:await backupHash(payload),payload}),'application/json')}catch(e){pfAlert(e.message)}};
$('exchangeImport').onchange=async()=>{if(exBusy)return;exBusy=true;try{const f=$('exchangeImport').files[0];if(!f||!s)return;const envelope=JSON.parse(await f.text());if(envelope.format!=='ProjektFinanzen-exchange'||envelope.formatVersion!==1||typeof envelope.payload!=='string'||await backupHash(envelope.payload)!==envelope.sha256)throw Error('Austauschdatei ungültig');const incoming=backupValidate(JSON.parse(envelope.payload));const old=exCopy(s), plan=exPlan(old,incoming);for(const c of plan.conflicts){const detail=c.rows.map(x=>`${x.date} · ${x.desc} · ${money(x.cents)} · ${x.kind}`).join('\n');if(c.matches.some(Boolean)||c.rows.some(x=>plan.next.entries.some(y=>y.id===x.id||(x.splitId&&y.splitId===x.splitId)))){pfAlert('Geänderte oder teilweise vorhandene Buchung(en) werden sicherheitshalber übersprungen:\n'+detail);plan.stats.skipped+=c.rows.length;continue}if(await pfConfirm('Mögliches Duplikat:\n'+detail+'\nTrotzdem als zusätzliche Buchung übernehmen?')){plan.next.entries.push(...c.rows);plan.stats.added+=c.rows.length}else plan.stats.skipped+=c.rows.length}
 const st=plan.stats;if(!await pfConfirm(`${st.added} neu, ${st.identical} identisch, ${st.skipped} übersprungen. Import durchführen?`))return;if(!st.added)return;backupValidate(plan.next);const safety=await backupPack(old);download(backupFilename('Vor-Import'),safety,'application/json');if(!await pfConfirm('Sicherheitskopie in Dateien/iCloud speichern. Danach Import bestätigen.'))return;if(JSON.stringify(s)!==JSON.stringify(old))throw Error('Daten inzwischen geändert');await new Promise((resolve,reject)=>{const t=db.transaction('state','readwrite'),store=t.objectStore('state');store.put(old,'beforeExchange');store.put(plan.next,'main');t.oncomplete=resolve;t.onabort=()=>reject(t.error||Error('Import abgebrochen'));t.onerror=()=>reject(t.error||Error('Import fehlgeschlagen'))});s=plan.next;editing=null;resetBooking();render();backupStatus();pfAlert('Import abgeschlossen.');}catch(e){pfAlert('Import fehlgeschlagen: '+e.message)}finally{exBusy=false;$('exchangeImport').value=''}};
