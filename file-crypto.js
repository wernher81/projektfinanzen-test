// Format prototype for an opt-in feature. No production import, export or UI
// calls this module. Keep version 1 backup and exchange readers unchanged.
const PROFILE='ProjektFinanzen AES-256-GCM v1';
const ITERATIONS=600_000;
const textEncoder=new TextEncoder();
const encode=bytes=>bytes.toBase64 ? bytes.toBase64() : encodeChunks(bytes);

function encodeChunks(bytes){
  const blocks=[];
  for(let i=0;i<bytes.length;i+=0x4000)blocks.push(String.fromCharCode(...bytes.subarray(i,i+0x4000)));
  return btoa(blocks.join(''));
}

function decode(value){
  if(typeof value!=='string')throw Error('Ungültiger Verschlüsselungscontainer.');
  return Uint8Array.from(atob(value),char=>char.charCodeAt(0));
}

async function derive(password,salt){
  if(typeof password!=='string'||!password.length)throw Error('Passphrase fehlt.');
  const material=await crypto.subtle.importKey('raw',textEncoder.encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ITERATIONS},material,
    {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}

function parameters(iv,purpose){
  if(!['backup','exchange'].includes(purpose))throw Error('Ungültiger Dateityp.');
  return {name:'AES-GCM',iv,tagLength:128,additionalData:textEncoder.encode(PROFILE+'\n'+purpose)};
}

export async function encryptFile(payload,password,purpose){
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const algorithm=parameters(iv,purpose);
  const key=await derive(password,salt);
  const content=await crypto.subtle.encrypt(algorithm,key,textEncoder.encode(payload));
  return {profile:PROFILE,purpose,salt:encode(salt),iv:encode(iv),content:encode(new Uint8Array(content))};
}

export async function decryptFile(file,password,purpose){
  if(file?.profile!==PROFILE||file.purpose!==purpose)throw Error('Unbekannter Verschlüsselungscontainer.');
  const salt=decode(file.salt),iv=decode(file.iv),content=decode(file.content);
  if(salt.length!==16||iv.length!==12||content.length<16)throw Error('Ungültiger Verschlüsselungscontainer.');
  const algorithm=parameters(iv,purpose),key=await derive(password,salt);
  const plain=await crypto.subtle.decrypt(algorithm,key,content);
  return new TextDecoder('utf-8',{fatal:true}).decode(plain);
}
