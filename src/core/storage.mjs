import {serialize,deserialize} from './world.mjs';
export const SAVE_KEY='terra-seed.world.v1';
export function saveWorld(store,state){store.setItem(SAVE_KEY,serialize(state));}
export function loadWorld(store){const json=store.getItem(SAVE_KEY);return json===null?null:deserialize(json);}

/** Chunked browser persistence. One atomic IndexedDB transaction replaces all
 * chunks and the manifest; a failed write leaves the previous commit intact.
 * Legacy localStorage is read, never deleted, if no chunked record exists. */
const DB_NAME='terra-seed-world',STORE='snapshot';
export const CHUNK_LENGTH=262144; // UTF-16 code units, not bytes
function checksum(s){
  let n=2166136261;
  for(let i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619);
  return n>>>0;
}
export function encodeChunks(json,chunkLength=CHUNK_LENGTH){
  if(typeof json!=='string'||!Number.isSafeInteger(chunkLength)||chunkLength<=0)throw new Error('Invalid chunk input');
  const chunks=[];for(let i=0;i<json.length;i+=chunkLength)chunks.push(json.slice(i,i+chunkLength));
  return {manifest:{format:1,count:chunks.length,length:json.length,checksum:checksum(json)},chunks};
}
export function decodeChunks(manifest,chunks){
  if(manifest?.format!==1||!Number.isSafeInteger(manifest.count)||manifest.count<1||manifest.count!==chunks.length||
    !Number.isSafeInteger(manifest.length)||manifest.length<1||!Array.from(chunks).every(c=>typeof c==='string'&&c.length>0))throw new Error('Invalid or incomplete saved chunks');
  const json=chunks.join('');
  if(json.length!==manifest.length||checksum(json)!==manifest.checksum)throw new Error('Saved chunks failed integrity check');
  return json;
}
function openDatabase(api){
  return new Promise((resolve,reject)=>{
    const request=api.open(DB_NAME,1);
    request.onupgradeneeded=()=>request.result.createObjectStore(STORE);
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error??new Error('Cannot open world storage'));
    request.onblocked=()=>reject(new Error('World storage upgrade blocked by another tab'));
  });
}
function transactionDone(tx){
  return new Promise((resolve,reject)=>{
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error??new Error('World storage transaction aborted'));
    tx.onerror=()=>reject(tx.error??new Error('World storage transaction failed'));
  });
}
export async function saveWorldChunked(api,state){
  // Serialize before yielding: a consistent snapshot even while simulation runs.
  const {manifest,chunks}=encodeChunks(serialize(state));
  if(!api)throw new Error('IndexedDB unavailable');
  const db=await openDatabase(api);
  try{
    const tx=db.transaction(STORE,'readwrite'),done=transactionDone(tx),os=tx.objectStore(STORE);
    try{os.clear();chunks.forEach((chunk,i)=>os.put(chunk,'chunk:'+i));os.put(manifest,'manifest');}
    catch(err){tx.abort();await done.catch(()=>{});throw err;}
    await done;
  }finally{db.close();}
}
export async function loadWorldChunked(api,legacyStore){
  if(!api)return loadWorld(legacyStore);
  const db=await openDatabase(api);
  try{
    const tx=db.transaction(STORE,'readonly'),done=transactionDone(tx),os=tx.objectStore(STORE);
    let manifest,legacy=false,chunks=[];
    const request=os.get('manifest');
    request.onsuccess=()=>{
      manifest=request.result;
      if(manifest===undefined){legacy=true;return;}
      // Reject malformed counts before allocating/requesting arbitrary chunks.
      if(manifest?.format!==1||!Number.isSafeInteger(manifest.count)||manifest.count<1||
         !Number.isSafeInteger(manifest.length)||manifest.count!==Math.ceil(manifest.length/CHUNK_LENGTH))return;
      for(let i=0;i<manifest.count;i++){const r=os.get('chunk:'+i);r.onsuccess=()=>{chunks[i]=r.result;};}
    };
    await done;
    return legacy?loadWorld(legacyStore):deserialize(decodeChunks(manifest,chunks));
  }finally{db.close();}
}
