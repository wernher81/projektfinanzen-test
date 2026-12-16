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
// Demo-Datensatz: 14 Monate eines fiktiven Haushalts (alle Firmen, Namen und Beträge erfunden).
// Enthält Gehalt (14 Gehälter), Abos, monatliche/vierteljährliche/jährliche Zahlungen, Einkäufe,
// Online-Bestellungen, Urlaub, Garantien und eine Kaution. Es werden nie Buchungen in der Zukunft erzeugt.
function demoSeed(today=new Date()){
  const todayText=today.toLocaleDateString('sv-SE');
  const monthStart=offset=>new Date(today.getFullYear(),today.getMonth()+offset,1);
  const ym=offset=>monthStart(offset).toLocaleDateString('sv-SE').slice(0,7);
  const calendarMonth=offset=>monthStart(offset).getMonth();
  const lastDay=offset=>new Date(today.getFullYear(),today.getMonth()+offset+1,0).getDate();
  const pad=n=>String(n).padStart(2,'0');
  const dateAt=(offset,day)=>{
    const date=ym(offset)+'-'+pad(Math.min(day,lastDay(offset)));
    return date>todayText?null:date;
  };
  const addMonths=(date,months)=>{
    const [y,m,d]=date.split('-').map(Number),t=new Date(Date.UTC(y,m-1+months,1));
    const last=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate();
    t.setUTCDate(Math.min(d,last));return t.toISOString().slice(0,10);
  };
  const seriesDate=(anchor,interval,n)=>{
    const [y,m,d]=anchor.split('-').map(Number);
    if(interval==='7d')return new Date(Date.UTC(y,m-1,d+7*n)).toISOString().slice(0,10);
    return addMonths(anchor,Number(interval)*n);
  };
  const jitter=(index,span)=>Math.round(((index*37+11)%17)/16*span);

  const projects=[
    ['einkommen','Einkommen'],
    ['wohnen','Wohnen',null,135000,'#527249','month'],
    ['miete','Miete & Betriebskosten','wohnen'],['energie','Strom & Heizung','wohnen'],
    ['telefon','Internet & Mobilfunk','wohnen'],['einrichten','Einrichtung & Geräte','wohnen'],
    ['haushalt','Haushalt',null,70000,'#697c49','month'],
    ['einkauf','Lebensmittel','haushalt'],['drogerie','Drogerie & Haushaltswaren','haushalt'],
    ['online','Online-Bestellungen','haushalt'],['gesundheit','Gesundheit','haushalt'],
    ['mobil','Mobilität',null,45000,'#476b8b','month'],
    ['auto','Auto','mobil'],['oeffi','Bus & Bahn','mobil'],
    ['abos','Abos & Versicherungen',null,36000,'#80598c','month'],
    ['abo','Abos','abos'],['versicherung','Versicherungen','abos'],
    ['freizeit','Freizeit',null,30000,'#9b683c','month'],
    ['gastro','Essen gehen','freizeit'],['sport','Sport & Kultur','freizeit'],['geschenke','Geschenke & Spenden','freizeit'],
    ['urlaub','Urlaub',null,420000,'#2f7f8f'],
    ['sommer','Sommerurlaub','urlaub'],['kurztrip','Kurztrip','urlaub']
  ].map(([key,name,parent,cents,color,period='total'])=>({
    id:'demo-p-'+key,name,parent:parent?'demo-p-'+parent:null,color:color||'',
    ...(cents?{budget:{mode:'own',period,cents,...(period==='month'?{repeat:'year',month:ym(0)}:{})}}:{})
  }));

  const entries=[];
  const creator={id:'demo-autor',name:'Demo-Haushalt'};
  const special={};
  function add(date,[project,cat,desc,cents,kind='Ausgabe',company],extra={}){
    if(!date)return null;
    const id='demo-b-'+(entries.length+1),stamp=date+'T10:00:00.000Z';
    const entry={id,date,project:'demo-p-'+project,cat,desc,cents,kind,...(company?{company}:{}),receipts:[],
      createdAt:stamp,updatedAt:stamp,creator,updatedBy:creator,...extra};
    entries.push(entry);
    return entry;
  }
  function addReceipt(entry,key){
    if(!entry)return null;
    entry.receipts.push(demoReceipt(entry.desc,entry.date,entry.cents,entry.id));
    if(key)special[key]=entry;
    return entry;
  }

  const FRISCH='Frischmarkt Beispiel',BAECKER='Bäckerei Mustermann',DROGERIE='Drogerie Muster',TANKEN='Talblick Mobilität';
  const TECH='TechHaus Online',MODE='ModeHaus Online',MOEBEL='MöbelWelt Online',GASTHOF='Gasthof Beispiel';
  const fixed=[
    ['demo-s-gehalt','einkommen','Gehalt','Gehalt Arbeitgeber Muster GmbH',298000,'Ertrag','Arbeitgeber Muster GmbH','1',-13,27],
    ['demo-s-miete','miete','Miete','Miete inklusive Betriebskosten',89000,'Ausgabe','Vermieter Muster','1',-13,3],
    ['demo-s-strom','energie','Strom','Stromabschlag',7800,'Ausgabe','Energie Beispiel','1',-13,5],
    ['demo-s-heizung','energie','Heizung','Fernwärme Abschlag',9500,'Ausgabe','Energie Beispiel','1',-13,5],
    ['demo-s-mobil','telefon','Mobilfunk','Mobilfunk Tarif',1990,'Ausgabe','Funkwerk Beispiel','1',-13,12],
    ['demo-s-sport','sport','Sport','Fitnessstudio Monatsbeitrag',3490,'Ausgabe','FitPlus Studio','1',-13,1],
    ['demo-s-stream','abo','Streaming','Streaming-Abo',1299,'Ausgabe','StreamBox','1',-13,14],
    ['demo-s-musik','abo','Musik','Musik-Abo Familie',1699,'Ausgabe','MusikPlus','1',-13,9],
    ['demo-s-cloud','abo','Software','Cloudspeicher 200 GB',299,'Ausgabe','CloudBox','1',-13,18],
    ['demo-s-news','abo','Zeitung','Digitale Tageszeitung',1490,'Ausgabe','Zeitung Digital','1',-13,20],
    ['demo-s-spende','geschenke','Spenden','Dauerauftrag Hilfsorganisation',1000,'Ausgabe','Hilfswerk Beispiel','1',-13,15],
    ['demo-s-kfz','versicherung','Versicherung','Kfz-Versicherung Quartal',31260,'Ausgabe','Versicherung Beispiel','3',-12,1],
    ['demo-s-haushaltsv','versicherung','Versicherung','Haushalts- und Haftpflichtversicherung Jahr',21840,'Ausgabe','Versicherung Beispiel','12',-9,15],
    ['demo-s-oeffi','oeffi','Jahreskarte','Jahreskarte Region',109500,'Ausgabe','Verkehrsverbund Beispiel','12',-12,2],
    ['demo-s-vignette','auto','Gebühren','Autobahnvignette Jahr',10680,'Ausgabe','Autobahnbetreiber Beispiel','12',-11,6],
    ['demo-s-domain','abo','Software','Domain und Webspace Jahr',4800,'Ausgabe','Webwerk Beispiel','12',-8,11],
    ['demo-s-wasser','miete','Nebenkosten','Wasser, Kanal und Müll Quartal',14200,'Ausgabe','Gemeinde Beispielstadt','3',-11,20]
  ];
  const series=[];
  for(const [id,project,cat,desc,cents,kind,company,interval,startOffset,day] of fixed){
    const anchor=ym(startOffset)+'-'+pad(Math.min(day,lastDay(startOffset)));
    let n=0;
    while(n<400&&seriesDate(anchor,interval,n)<=todayText){
      const date=seriesDate(anchor,interval,n);
      add(date,[project,cat,desc,cents,kind,company],{recId:id,recOccurrence:date});
      n++;
    }
    series.push({id,anchor,interval,cursor:n,status:'active',mode:'auto',
      parts:[{project:'demo-p-'+project,cat,desc,cents,kind,company}]});
  }
  // Manuell zu bestätigende Serie: die aktuelle Rechnung ist fällig, aber noch nicht gebucht.
  {
    const anchor=ym(-13)+'-'+pad(Math.min(1,lastDay(-13)));
    let n=0;
    while(n<400&&seriesDate(anchor,'1',n)<=todayText)n++;
    for(let i=0;i<n-1;i++){const date=seriesDate(anchor,'1',i);
      add(date,['telefon','Internet','Internet Monatsrechnung',3990+(i>=6?400:0),'Ausgabe','Netzwerk Beispiel'],{recId:'demo-s-netz',recOccurrence:date});}
    series.push({id:'demo-s-netz',anchor,interval:'1',cursor:Math.max(0,n-1),status:'active',mode:'manual',
      parts:[{project:'demo-p-telefon',cat:'Internet',desc:'Internet Monatsrechnung',cents:4390,kind:'Ausgabe',company:'Netzwerk Beispiel'}]});
  }

  for(let index=0,offset=-13;offset<=0;index++,offset++){
    const cm=calendarMonth(offset),at=day=>dateAt(offset,day);
    // Lebensmittel und Drogerie: Wocheneinkäufe, ein Einkauf mit Drogerieanteil als Splittbuchung
    add(at(3),['einkauf','Lebensmittel','Wocheneinkauf',6850+jitter(index,2400),'Ausgabe',FRISCH]);
    add(at(10),['einkauf','Lebensmittel','Wocheneinkauf',5420+jitter(index+3,2100),'Ausgabe',FRISCH]);
    const splitId='demo-split-'+index,splitDate=at(17);
    add(splitDate,['einkauf','Lebensmittel','Wocheneinkauf mit Haushaltswaren',7650+jitter(index+5,2500),'Ausgabe',FRISCH],{splitId});
    add(splitDate,['drogerie','Haushaltswaren','Wocheneinkauf mit Haushaltswaren',2190+jitter(index+7,1500),'Ausgabe',FRISCH],{splitId});
    add(at(24),['einkauf','Lebensmittel','Wocheneinkauf',5980+jitter(index+9,2200),'Ausgabe',FRISCH]);
    add(at(6),['einkauf','Lebensmittel','Brot und Gebäck',620+jitter(index,520),'Ausgabe',BAECKER]);
    add(at(21),['einkauf','Lebensmittel','Brot und Gebäck',690+jitter(index+2,480),'Ausgabe',BAECKER]);
    add(at(13),['drogerie','Drogerie','Drogerieeinkauf',1890+jitter(index+4,2300),'Ausgabe',DROGERIE]);
    // Auto
    add(at(9),['auto','Tanken','Tankfüllung',6200+jitter(index,1700),'Ausgabe',TANKEN]);
    add(at(23),['auto','Tanken','Tankfüllung',6500+jitter(index+6,1600),'Ausgabe',TANKEN]);
    if(index%3===1)add(at(16),['auto','Parken','Parkgebühren Innenstadt',480+jitter(index,900),'Ausgabe']);
    // Essen gehen, Freizeit
    add(at(8),['gastro','Gastronomie','Mittagessen',1450+jitter(index,2300),'Ausgabe',GASTHOF]);
    add(at(15),['gastro','Gastronomie','Pizzeria am Wochenende',1980+jitter(index+2,1400),'Ausgabe']);
    add(at(26),['gastro','Café','Kaffee und Kuchen',680+jitter(index+8,900),'Ausgabe']);
    if(index%2===0)add(at(19),['sport','Kultur','Kino',2780+jitter(index,600),'Ausgabe']);
    if(index%4===3)add(at(22),['sport','Kultur','Konzertkarten',6400+jitter(index,3200),'Ausgabe']);
    // Gesundheit
    if(index%2===1)add(at(11),['gesundheit','Apotheke','Apotheke',1290+jitter(index,2200),'Ausgabe','Apotheke Beispiel']);
    if(index===4)addReceipt(add(at(18),['gesundheit','Arzt','Zahnarzt Selbstbehalt',8500,'Ausgabe','Praxis Beispiel']));
    // Saisonale Posten nach Kalendermonat
    if(cm===5)add(at(10),['einkommen','Gehalt','Urlaubszuschuss (13. Gehalt)',292000,'Ertrag','Arbeitgeber Muster GmbH']);
    if(cm===10)add(at(25),['einkommen','Gehalt','Weihnachtsremuneration (14. Gehalt)',288000,'Ertrag','Arbeitgeber Muster GmbH']);
    if(cm===8)add(at(14),['einkommen','Sonstiges','Gutschrift Arbeitnehmerveranlagung',61840,'Ertrag','Finanzamt Beispielstadt']);
    if(cm===11)add(at(2),['einkommen','Zinsen','Zinsen Sparkonto',3280,'Ertrag','Sparkasse Beispiel']);
    if(cm===3){
      add(at(2),['sommer','Unterkunft','Anzahlung Ferienwohnung',42000,'Ausgabe','Ferienhaus Beispiel']);
      add(at(15),['auto','Reifen','Sommerreifen Wechsel',7900,'Ausgabe',TANKEN]);
    }
    if(cm===4)addReceipt(add(at(14),['auto','Werkstatt','Jahresservice und Pickerl',38900,'Ausgabe',TANKEN]));
    if(cm===7){
      addReceipt(add(at(3),['sommer','Unterkunft','Restzahlung Ferienwohnung',64000,'Ausgabe','Ferienhaus Beispiel']));
      add(at(2),['sommer','Anreise','Bahntickets Sommerurlaub',17800,'Ausgabe','Verkehrsverbund Beispiel']);
      add(at(6),['sommer','Verpflegung','Restaurant am Hafen',5840,'Ausgabe']);
      add(at(8),['sommer','Ausflüge','Bootstour',4800,'Ausgabe']);
      add(at(11),['sommer','Verpflegung','Lebensmittel Urlaub',6230,'Ausgabe']);
    }
    if(cm===9||cm===10)add(at(12),['auto','Reifen','Winterreifen Wechsel und Einlagerung',9800,'Ausgabe',TANKEN]);
    if(cm===10)add(at(18),['kurztrip','Unterkunft','Pension für zwei Nächte',18200,'Ausgabe',GASTHOF]);
    if(cm===10)add(at(18),['kurztrip','Anreise','Zugtickets Kurztrip',10600,'Ausgabe','Verkehrsverbund Beispiel']);
    if(cm===11){
      add(at(8),['geschenke','Geschenke','Weihnachtsgeschenke Spielwaren',7490,'Ausgabe','Spielwelt Online']);
      add(at(12),['geschenke','Geschenke','Weihnachtsgeschenke Bücher',4380,'Ausgabe','Buchhandlung Beispiel']);
    }
    if(cm===1)add(at(14),['geschenke','Geschenke','Blumen und Geschenk',3490,'Ausgabe']);
  }

  // Online-Bestellungen und größere Anschaffungen, teils mit Beleg
  const rel=(offset,day)=>dateAt(offset,day);
  addReceipt(add(rel(-12,12),['einrichten','Möbel','Bestellung Schreibtischlampe und Regal #ST-20418',12980,'Ausgabe',MOEBEL]));
  addReceipt(add(rel(-11,5),['online','Elektronik','Bestellung Staubsaugerroboter #TH-77120',24900,'Ausgabe',TECH]),'roboter');
  add(rel(-10,18),['online','Kleidung','Bestellung Laufschuhe #SP-55031',11990,'Ausgabe','Sportwelt Online']);
  addReceipt(add(rel(-9,14),['online','Kleidung','Bestellung Winterjacke #MO-90231',18990,'Ausgabe',MODE]));
  addReceipt(add(rel(-12,20),['einrichten','Haushaltsgeräte','Kaffeemaschine',34900,'Ausgabe','Elektro Mustermarkt']),'kaffee');
  addReceipt(add(rel(-8,20),['einrichten','Haushaltsgeräte','Waschmaschine',52900,'Ausgabe','Elektro Mustermarkt']),'waschmaschine');
  add(rel(-7,9),['online','Haushalt','Bestellung Küchenhelfer #HA-30871',4990,'Ausgabe',TECH]);
  add(rel(-6,11),['einrichten','Möbel','Bestellung Balkonmöbel #GA-30871',17990,'Ausgabe',MOEBEL]);
  addReceipt(add(rel(-5,16),['online','Elektronik','Bestellung Kopfhörer #TH-80944',14900,'Ausgabe',TECH]));
  addReceipt(add(rel(-4,8),['online','Elektronik','Bestellung Laptop #TH-81722',89900,'Ausgabe',TECH]),'laptop');
  add(rel(-3,22),['online','Kleidung','Bestellung Sommerkleidung #MO-91577',9480,'Ausgabe',MODE]);
  add(rel(-3,28),['online','Retoure','Rückerstattung Retoure #MO-91577',3290,'Ertrag',MODE]);
  add(rel(-2,10),['online','Bücher','Bestellung Bücher #BU-20991',4380,'Ausgabe','Buchhandlung Beispiel']);
  add(rel(-2,25),['online','Haushalt','Bestellung Bettwäsche #HA-31502',5990,'Ausgabe',MOEBEL]);
  add(rel(-1,6),['online','Elektronik','Bestellung Ladekabel und Hülle #TH-82210',2480,'Ausgabe',TECH]);
  add(rel(0,4),['online','Kleidung','Bestellung Winterstiefel #MO-92044',12990,'Ausgabe',MODE]);
  add(rel(-6,14),['einkommen','Sonstiges','Verkauf Kleinanzeigen Fahrrad',14000,'Ertrag']);

  entries.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
  entries.forEach((entry,index)=>{entry.id='demo-b-'+(index+1);});
  const categories=[...new Set([...entries.map(x=>x.cat),'Internet'])].map(name=>({name,archived:false}));
  const companies=[...new Set([...entries.map(x=>x.company),...series.flatMap(r=>r.parts.map(x=>x.company))].filter(Boolean))].sort();
  const documents=[];
  const rule=(id,kind,start,months,reminder,notes)=>({id,kind,start,end:addMonths(start,months),months:0,reminder,done:false,notes});
  const link=(key,id,title,company,project,category,rules)=>{
    const entry=special[key];if(!entry)return;
    documents.push({id,title,company,project:entry.project,category,bookingId:entry.id,type:'Rechnung',status:'Offen',receipts:[],rules});
  };
  link('waschmaschine','demo-doc-waschmaschine','Waschmaschine Kaufbeleg','Elektro Mustermarkt','','Haushaltsgeräte',
    [rule('demo-rule-waschmaschine','legal',special.waschmaschine?.date||'',24,30,'Gewährleistung 24 Monate ab Kauf')]);
  link('kaffee','demo-doc-kaffee','Kaffeemaschine Kaufbeleg','Elektro Mustermarkt','','Haushaltsgeräte',
    [rule('demo-rule-kaffee','warranty',special.kaffee?.date||'',12,30,'Garantie 12 Monate, läuft bald ab')]);
  link('laptop','demo-doc-laptop','Laptop Rechnung und Herstellergarantie',TECH,'','Elektronik',
    [rule('demo-rule-laptop','warranty',special.laptop?.date||'',36,60,'Herstellergarantie 36 Monate')]);
  link('roboter','demo-doc-roboter','Staubsaugerroboter Rechnung',TECH,'','Elektronik',
    [rule('demo-rule-roboter','warranty',special.roboter?.date||'',24,30,'Garantie 24 Monate')]);
  const depositStart=ym(-13)+'-01';
  documents.push({id:'demo-doc-kaution',title:'Mietvertrag mit Kaution',company:'Vermieter Muster',project:'demo-p-miete',category:'Miete',
    bookingId:'',type:'Vertrag',status:'Offen',receipts:[],rules:[
      {id:'demo-rule-kaution',kind:'deposit',start:depositStart,end:'',months:0,reminder:30,done:false,amount:267000,refunds:[],notes:'Drei Monatsmieten, Rückgabe nach Auszug'}
    ]});
  return {version:1,dataContext:demoContext,projects,entries,categories,series,companies,documents};
}
