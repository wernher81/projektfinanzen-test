const demoMode=new URLSearchParams(location.search).get('demo')==='1';
const demoContext='demo';
const demoTableMarker='ProjektFinanzen-DEMO';

function dataContextFields(){
  return demoMode?{dataContext:demoContext}:{};
}
function assertDataContext(isDemo){
  if(isDemo!==demoMode)throw Error(isDemo
    ?'Demodaten können nur im Demomodus geöffnet werden.'
    :'Im Demomodus können nur gekennzeichnete Demodateien geöffnet werden.');
}
function assertStateContext(value){
  if(value?.dataContext!==undefined && value.dataContext!==demoContext)throw Error('Unbekannter Datenbestand.');
  assertDataContext(value?.dataContext===demoContext);
}
function demoExportName(name){
  return demoMode&&!name.startsWith('DEMO-')?'DEMO-'+name:name;
}
function exportCsv(content){
  return '\ufeff'+(demoMode?demoTableMarker+'\n':'')+content;
}
function exportFormat(format){
  return demoMode?format+'-demo':format;
}
function demoReceipt(desc,date,cents,id){
  const canvas=document.createElement('canvas');
  canvas.width=820;canvas.height=440;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#162b23';ctx.font='bold 34px sans-serif';ctx.fillText('DEMO – fiktiver Beleg',38,65);
  ctx.font='27px sans-serif';
  ctx.fillText(desc,38,132);
  ctx.fillText('Belegnummer '+id,38,180);
  ctx.fillText('Datum '+date.split('-').reverse().join('.'),38,228);
  ctx.fillText('Gesamt EUR '+(cents/100).toFixed(2).replace('.',','),38,310);
  return {name:'DEMO-Beleg-'+id+'.png',data:canvas.toDataURL('image/png')};
}
function demoSeed(today=new Date()){
  const ym=(offset)=>new Date(today.getFullYear(),today.getMonth()+offset,1).toLocaleDateString('sv-SE').slice(0,7);
  const projects=[
    ['haus','Haus & Garten',null,1500000,'#527249'],
    ['mobil','Mobilität',null,800000,'#476b8b'],
    ['urlaub','Urlaub',null,350000,'#9b683c'],
    ['haushalt','Haushalt',null,120000,'#697c49','month'],
    ['freizeit','Freizeit',null,25000,'#80598c','month'],
    ['renovierung','Renovierung','haus'],['garten','Garten','haus'],
    ['auto','Auto','mobil'],['oeffi','Bus & Bahn','mobil'],
    ['sommer','Sommerreise','urlaub'],['wochenende','Wochenendtrip','urlaub'],
    ['einkauf','Lebensmittel','haushalt'],['nebenkosten','Nebenkosten','haushalt'],
    ['sport','Sport & Kultur','freizeit'],['ausfluege','Ausflüge','freizeit']
  ].map(([key,name,parent,cents,color,period='total'])=>({
    id:'demo-p-'+key,name,parent:parent?'demo-p-'+parent:null,color:color||'',
    ...(cents?{budget:{mode:'own',period,cents,...(period==='month'?{repeat:'year',month:ym(0)}:{})}}:{})
  }));

  const months=[
    [['renovierung','Material','Farbe und Abdeckvlies',12840],['auto','Werkstatt','Frühjahrsservice',36900],['sommer','Unterkunft','Anzahlung Ferienwohnung',46000],['ausfluege','Gastronomie','Jausenstation',3280],['oeffi','Öffis','Tageskarten Regionalbahn',2980],['garten','Garten','Saatgut und Blumenerde',5840]],
    [['garten','Garten','Hochbeet und Erde',24250],['auto','Tanken','Tankfüllung',7156],['sommer','Anreise','Bahntickets Sommerreise',17800],['sport','Kultur','Kinokarten',2780],['oeffi','Öffis','Stadttickets',1740],['renovierung','Material','Leisten und Schrauben',6245]],
    [['renovierung','Handwerk','Elektroarbeiten im Flur',73500],['auto','Werkstatt','Reifenwechsel',7900],['sommer','Unterkunft','Restzahlung Ferienwohnung',67500],['ausfluege','Ausflüge','Eintritt Naturpark',2400],['oeffi','Öffis','Wochenendticket',2090],['garten','Garten','Bewässerung und Zubehör',8790]],
    [['garten','Handwerk','Ausbesserung Terrassendielen',45200],['auto','Tanken','Tankfüllung Ausflug',6820],['sommer','Reise vor Ort','Fähre und Gepäck',5120],['sport','Kultur','Konzertkarten',6400],['oeffi','Öffis','Regionalticket',2160],['wochenende','Erstattung','Rückzahlung Hotelkaution',10000,'Ertrag']],
    [['renovierung','Material','Bodenbelag Arbeitszimmer',49500],['auto','Werkstatt','Bremsbeläge und Montage',28800],['wochenende','Unterkunft','Pension für zwei Nächte',18200],['ausfluege','Ausflüge','Familienkarte Museum',3400],['oeffi','Öffis','Bus zum Bahnhof',960],['garten','Erstattung','Rückgabe ungenutzter Pflastersteine',5120,'Ertrag']],
    [['garten','Garten','Winterabdeckung und Pflege',10790],['auto','Tanken','Tankfüllung',7240],['wochenende','Anreise','Zugtickets für Kurzurlaub',10600],['sport','Kultur','Theaterkarten',5800],['oeffi','Öffis','Straßenbahn und Bus',1820],['renovierung','Erstattung','Verkauf übrig gebliebener Regalbretter',4500,'Ertrag']]
  ];
  const entries=[];
  const creator={id:'demo-autor',name:'Demo-Haushalt'};
  const dateAt=(offset,day)=>ym(offset)+'-'+String(offset===0?Math.min(today.getDate(),day):day).padStart(2,'0');
  function add(date,[project,cat,desc,cents,kind='Ausgabe'],extra={}){
    const id='demo-b-'+(entries.length+1), stamp=date+'T10:00:00.000Z';
    entries.push({id,date,project:'demo-p-'+project,cat,desc,cents,kind,receipts:[],
      createdAt:stamp,updatedAt:stamp,creator,updatedBy:creator,...extra});
    return entries.at(-1);
  }
  const recurring=[
    ['demo-s-energie','nebenkosten','Energie','Stromabschlag',7850],
    ['demo-s-sport','sport','Sport','Fitnessstudio Monatsbeitrag',3490]
  ];
  for(const [index,items] of months.entries()){
    const offset=index-5;
    for(const [i,item] of items.entries()){
      const entry=add(dateAt(offset,3+i*3),item);
      if(i===2||index===2&&i===0)entry.receipts.push(demoReceipt(entry.desc,entry.date,entry.cents,entry.id));
    }
    for(const [recId,...part] of recurring){
      const date=dateAt(offset,1);
      add(date,part,{recId,recOccurrence:date});
    }
    const splitId='demo-split-'+index,date=dateAt(offset,7);
    add(date,['einkauf','Lebensmittel','Wocheneinkauf mit Haushaltswaren',7845+index*487],{splitId});
    add(date,['haushalt','Drogerie','Wocheneinkauf mit Haushaltswaren',2190+index*160],{splitId});
  }
  const series=recurring.map(([id,project,cat,desc,cents])=>({
    id,anchor:dateAt(-5,1),interval:'1',cursor:6,status:'active',mode:'auto',
    parts:[{project:'demo-p-'+project,cat,desc,cents,kind:'Ausgabe'}]
  }));
  series.push({id:'demo-s-netz',anchor:dateAt(0,1),interval:'1',cursor:0,status:'active',mode:'manual',
    parts:[{project:'demo-p-nebenkosten',cat:'Internet',desc:'Internet Monatsrechnung',cents:2990,kind:'Ausgabe'}]});
  const categories=[...new Set([...entries.map(x=>x.cat),'Internet'])].map(name=>({name,archived:false}));
  const companies=['Musterwerk Baumarkt','Talblick Mobilität','Gasthof Beispiel'];
  for(const entry of entries){
    if(entry.project==='demo-p-garten')entry.company=companies[0];
    if(entry.project==='demo-p-auto')entry.company=companies[1];
    if(entry.project==='demo-p-wochenende')entry.company=companies[2];
  }
  const sample=entries.find(entry=>entry.receipts.length);
  const documents=[{
    id:'demo-document',title:'Fiktiver Nachweis für eine Gartengarantie',
    company:companies[0],project:sample.project,category:sample.cat,bookingId:sample.id,
    type:'Rechnung',status:'Offen',receipts:[],rules:[
      {id:'demo-warranty',kind:'warranty',start:dateAt(-1,15),end:dateAt(0,27),months:0,reminder:30,done:false},
      {id:'demo-deposit',kind:'deposit',start:dateAt(-1,15),end:'',months:0,reminder:14,done:false,amount:2500,refunds:[]}
    ]
  }];
  return {version:1,dataContext:demoContext,projects,entries,categories,series,companies,documents};
}
