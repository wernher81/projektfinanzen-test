/* Local suggestions derived from saved bookings, never automatically applied. */
function suggestionKey(value){return String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
function rankSuggestions(entries,description,kind,projects,categories,now=Date.now()){
 const key=suggestionKey(description);if(key.length<3)return [];
 const activeProjects=new Set(projects.filter(p=>!p.archived).map(p=>p.id));
 const activeCats=new Set(categories.filter(c=>!c.archived).map(c=>c.name));
 const groups=new Map(),seen=new Set();
 for(const x of entries){if(x.kind!==kind||(!x.project&&!x.cat)|| (x.project&&!activeProjects.has(x.project))||(x.cat&&!activeCats.has(x.cat)))continue;
 const other=suggestionKey(x.desc);if(!other)continue;
 const match=other===key?3:(Math.min(key.length,other.length)>=4&&(other.startsWith(key+' ')||key.startsWith(other+' ')))?1:0;if(!match)continue;
 const pair=JSON.stringify([x.project||'',x.cat||'']);const unique=JSON.stringify([x.splitId||x.id,pair]);if(seen.has(unique))continue;seen.add(unique);
 const time=Date.parse(x.date),age=Number.isFinite(time)?Math.max(0,(now-time)/86400000):365;
 const g=groups.get(pair)||{project:x.project||'',cat:x.cat||'',count:0,score:0};g.count++;g.score+=match*(1+1/(1+age/90));groups.set(pair,g);
 }
 return [...groups.values()].sort((a,b)=>b.score-a.score||b.count-a.count).slice(0,3);
}
function refreshSuggestions(){const root=$('bookingSuggestions');root.replaceChildren();root.hidden=true;if(!s||editing||splitActive||$('new').hidden)return;
 const choices=rankSuggestions(s.entries,$('desc').value,$('kind').value,s.projects,categoryList()).filter(x=>(!$('project').value||$('project').value===x.project)&&(!$('cat').value||$('cat').value===x.cat)&&((x.project&&!$('project').value)||(x.cat&&!$('cat').value)));
 if(!choices.length)return;root.hidden=false;root.append(el('small','Vorschläge aus bisherigen Buchungen'));
 for(const x of choices){const b=action([x.project?path(x.project):'Nicht zugeordnet',x.cat||'Ohne Kategorie'].join(' · ')+' ('+x.count+')',()=>{if(!$('project').value&&x.project)$('project').value=x.project;if(!$('cat').value&&x.cat)$('cat').value=x.cat;refreshSuggestions();});root.append(b);}
}
for(const id of ['desc','kind','project','cat','pickcat'])for(const event of ['input','change'])$(id).addEventListener(event,refreshSuggestions);
$('splitToggle').addEventListener('click',refreshSuggestions);
