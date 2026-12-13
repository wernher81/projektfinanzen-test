'use strict';
const {createHash}=require('node:crypto');
const {gzipSync}=require('node:zlib');

const PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR9sAAAAASUVORK5CYII=';
const date='2026-03-05';
const stamp=date+'T09:00:00.000Z';
const author={id:'review-author',name:'Testprofil Migration'};
const company='Beispiel GmbH';
const parent='alter-rahmen';
const subproject='alte-werkbank';
const attachment={name:'Muster-Originalbeleg.png',data:PNG,kind:'image/png'};
const project={id:parent,name:'Synthetische Testwerkstatt',budget:{mode:'own',period:'year',cents:10000}};
const entries=[
  {id:'kauf1',date,project:subproject,kind:'Ausgabe',cents:4200,desc:'Werkzeug',cat:'Material',company,splitId:'gruppe-eins',
   receipts:[attachment],createdAt:stamp,creator:author,updatedAt:stamp,updatedBy:author},
  {id:'kauf2',date,project:parent,kind:'Ausgabe',cents:699,desc:'Kleinteile',cat:'Material',company,splitId:'gruppe-eins'},
  {id:'erstattung',date,project:parent,kind:'Ertrag',cents:129,desc:'Rückerstattung',cat:'Material'}
];
const documents=[{
  id:'akten-eins',title:'Kassenbeleg',company,project:subproject,category:'Material',bookingId:'kauf1',
  type:'Kassenbon',status:'Offen',receipts:[attachment],
  rules:[
    {id:'garantie',kind:'warranty',start:date,end:'2027-03-05',reminder:30,done:false,notes:'Synthetische Garantie'},
    {id:'pfand',kind:'deposit',start:date,end:'2027-03-05',reminder:3,done:false,amount:200,
     refunds:[{id:'erste-rueckgabe',date,amount:129,bookingId:'erstattung'}]}
  ]
}];
const main={
  version:1,
  projects:[project,{id:subproject,name:'Werkbank Nr. 1',parent}],
  entries,
  categories:[{name:'Material',archived:false}],
  companies:[company],
  series:[{
    id:'serie-eins',anchor:date,end:'2027-03-05',interval:'1',status:'paused',mode:'manual',
    cursor:0,parts:[{kind:'Ausgabe',project:subproject,cents:799,desc:'Serientermin',cat:'Material',company}]
  }],
  documents
};
const preferences={
  'pftest-theme':'dark','pftest-palette':'forest','pftest-font-size':'large',
  'pftest-grouping':'month','pftest-sortDate':'desc','pftest-show-budgets':'true',
  'pftest-auto-update-check':'off','pfAuthorId':author.id,'pfAuthorName':author.name,
  'pftest-backup-settings':JSON.stringify({days:0,internalEnabled:false,internalLimit:10}),
  'pftest-welcome-seen':'1'
};
const payload=JSON.stringify({data:main,preferences});
const existingArchive=JSON.stringify({
  format:'ProjektFinanzen-backup',formatVersion:2,appVersion:'0.8.11',createdAt:stamp,
  sha256:createHash('sha256').update(payload).digest('hex'),payload
});
const bytes=Array.from(gzipSync(existingArchive));
const oldMetadata={id:'internal-backups:review-existing',reason:'manual',revision:'schema1-test-revision',
  appVersion:'0.8.11',dbVersion:1,createdAt:stamp,bytes:bytes.length};

async function seedSchemaOne(page,database='ProjektFinanzen_TEST'){
  await page.evaluate(({database,main,preferences,oldMetadata,bytes})=>new Promise((resolve,reject)=>{
    for (const [k,v] of Object.entries(preferences)) localStorage.setItem(k,v);
    const request=indexedDB.open(database,1);
    request.onupgradeneeded=()=>{
      const state=request.result.createObjectStore('state');
      state.add(main,'main');
      state.add('schema1-test-revision','revision');
      state.add([oldMetadata],'internal-backups:index');
      state.add({meta:oldMetadata,payload:new Uint8Array(bytes).buffer,compression:true},oldMetadata.id);
      state.add({description:'Erhalt zusätzlicher Altwerte prüfen'},'unbekannter-synthetischer-schluessel');
    };
    request.onsuccess=()=>{request.result.close();resolve();};
    request.onerror=()=>reject(request.error);
  }),{database,main,preferences,oldMetadata,bytes});
}

module.exports={PNG,main,preferences,oldMetadata,existingArchive,seedSchemaOne};
