'use strict';

const legacyKinds = {Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array,DataView};

function legacyBytes(value) {
 const bytes=new Uint8Array(value);
 let text='';
 for(let i=0;i<bytes.length;i+=0x4000)text+=String.fromCharCode(...bytes.subarray(i,i+0x4000));
 return btoa(text);
}
const legacyUnbytes = value => Uint8Array.from(atob(value),char=>char.charCodeAt(0)).buffer;
function legacyEncode(value) {
 if (value===null||typeof value==='string'||typeof value==='boolean'||Number.isFinite(value)) return ['value',value];
 if (value===undefined) return ['undefined'];
 if (typeof value==='bigint') return ['bigint',String(value)];
 if (value instanceof ArrayBuffer) return ['buffer',legacyBytes(value)];
 if (ArrayBuffer.isView(value)&&Object.hasOwn(legacyKinds,value.constructor.name)) {
  return ['view',value.constructor.name,legacyBytes(value.buffer.slice(value.byteOffset,value.byteOffset+value.byteLength))];
 }
 if (value instanceof Date&&Number.isFinite(value.getTime())) return ['date',value.toISOString()];
 if (Array.isArray(value)) return ['array',Array.from(value,legacyEncode)];
 if (value&&Object.getPrototypeOf(value)===Object.prototype) {
  return ['object',Object.entries(value).map(([key,item])=>[key,legacyEncode(item)])];
 }
 throw Error('Ein alter Datensatz verwendet einen nicht unterstützten Datentyp.');
}
function legacyDecode(node) {
 if(!Array.isArray(node))throw Error('Ungültiger Archivdatensatz.');
 const [type,value,extra]=node;
 switch(type){
  case 'value': if(value===null||['string','boolean','number'].includes(typeof value))return value; break;
  case 'undefined': return undefined;
  case 'bigint': return BigInt(value);
  case 'buffer': return legacyUnbytes(value);
  case 'view': if(Object.hasOwn(legacyKinds,value))return new legacyKinds[value](legacyUnbytes(extra)); break;
  case 'date': {const date=new Date(value);if(!isNaN(date.getTime()))return date;break}
  case 'array': if(Array.isArray(value))return value.map(legacyDecode); break;
  case 'object': if(Array.isArray(value))return Object.fromEntries(value.map(([key,item])=>[String(key),legacyDecode(item)])); break;
 }
 throw Error('Ungültiger Archivdatensatz.');
}
async function legacyHash(text) {
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}
function legacyOpen(name) {
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(name);
  request.onupgradeneeded=()=>request.transaction.abort();
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(Error('Kein lesbarer lokaler Hauptbestand.'));
 });
}
function legacyCollect(store) {
 const keys=store.getAllKeys(), records=store.getAll();
 return {records,rows:()=>keys.result.map((key,i)=>{
  if(typeof key!=='string')throw Error('Unbekannter Schlüssel im Altbestand.');
  return [key,legacyEncode(records.result[i])];
 })};
}
async function legacyRead(name) {
 const db=await legacyOpen(name);
 try {
  if (db.objectStoreNames.length!==1||!db.objectStoreNames.contains('state')) throw Error('Unbekannte Datenbankstruktur.');
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('state'), collect=legacyCollect(tx.objectStore('state'));
   tx.oncomplete=()=>{try{resolve({schema:db.version,rows:collect.rows()})}catch(error){reject(error)}};
   tx.onabort=()=>reject(Error('Der Altbestand konnte nicht gelesen werden.'));
  });
 } finally {db.close()}
}
async function legacyPack(database,rows,preferences) {
 const payload=JSON.stringify({database,rows,preferences});
 return JSON.stringify({format:'ProjektFinanzen-Altarchiv',formatVersion:1,schema:1,payload,sha256:await legacyHash(payload)});
}
async function legacyUnpack(text,database) {
 const header=JSON.parse(text);
 if(header?.format!=='ProjektFinanzen-Altarchiv'||header.formatVersion!==1||header.schema!==1||
     typeof header.payload!=='string'||await legacyHash(header.payload)!==header.sha256)throw Error('Die externe Sicherung ist ungültig oder beschädigt.');
 const {database:source,rows,preferences}=JSON.parse(header.payload);
 if(source!==database||!Array.isArray(rows)||!preferences||typeof preferences!=='object'||Array.isArray(preferences)||
     Object.values(preferences).some(value=>typeof value!=='string'))throw Error('Die Sicherung gehört nicht zu diesem Altbestand.');
 const restored=new Map();
 for(const [key,value] of rows){
  if(typeof key!=='string'||restored.has(key))throw Error('Ungültige Archivschlüssel.');
  const decoded=legacyDecode(value);
  if(JSON.stringify(legacyEncode(decoded))!==JSON.stringify(value))throw Error('Der Archivdatensatz ist nicht vollständig wiederherstellbar.');
  restored.set(key,decoded);
 }
 const main=restored.get('main');
 if(main?.version!==1||!Array.isArray(main.projects)||!Array.isArray(main.entries)||main.dataContext)throw Error('Unbekannter Finanzdatenbestand.');
 return {rows,preferences,restored,main,sha256:header.sha256};
}
