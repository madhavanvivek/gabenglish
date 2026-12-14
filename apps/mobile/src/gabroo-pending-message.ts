import * as SecureStore from "expo-secure-store";

export type PendingGabrooMessage = {
 conversationId:string;
 text:string;
 requestId:string;
 voiceReceiptId?:string;
};

type PendingManifest = {
 format:"gabroo-pending-message-v2";
 requestId:string;
 chunks:number;
};

const CHUNK_SIZE_BYTES=900;
const MAX_CHUNKS=64;

function utf8Bytes(character:string){
 const point=character.codePointAt(0)??0;
 return point<=0x7f?1:point<=0x7ff?2:point<=0xffff?3:4;
}

function splitUtf8Chunks(value:string){
 const chunks:string[]=[];
 let current="";
 let bytes=0;
 for(const character of value){
  const size=utf8Bytes(character);
  if(bytes+size>CHUNK_SIZE_BYTES){chunks.push(current);current="";bytes=0;}
  current+=character;bytes+=size;
 }
 if(current)chunks.push(current);
 if(chunks.length===0||chunks.length>MAX_CHUNKS)throw new Error("Pending Gabroo message exceeds secure storage capacity.");
 return chunks;
}

function isManifest(value:unknown):value is PendingManifest{
 if(!value||typeof value!=="object")return false;
 const item=value as Partial<PendingManifest>;
 return item.format==="gabroo-pending-message-v2"&&typeof item.requestId==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.requestId)&&Number.isInteger(item.chunks)&&Number(item.chunks)>0&&Number(item.chunks)<=MAX_CHUNKS;
}

function isPendingMessage(value:unknown):value is PendingGabrooMessage{
 if(!value||typeof value!=="object")return false;
 const item=value as Partial<PendingGabrooMessage>;
 return typeof item.conversationId==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.conversationId)&&typeof item.text==="string"&&item.text.trim().length>0&&item.text.length<=12000&&typeof item.requestId==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.requestId)&&(item.voiceReceiptId===undefined||(typeof item.voiceReceiptId==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.voiceReceiptId)));
}

function chunkKey(key:string,requestId:string,index:number){
 return key+".v2."+requestId+"."+index;
}

async function removeTrailingPendingChunks(key:string,requestId:string,firstUnusedIndex:number){
 await Promise.all(Array.from({length:MAX_CHUNKS-firstUnusedIndex},(_,offset)=>SecureStore.deleteItemAsync(chunkKey(key,requestId,firstUnusedIndex+offset)).catch(()=>undefined)));
}

async function savePendingGabrooMessageUnlocked(key:string,message:PendingGabrooMessage){
 if(!isPendingMessage(message))throw new Error("Pending Gabroo message is invalid.");
 const previousRaw=await SecureStore.getItemAsync(key);
 let previous:unknown=null;
 if(previousRaw){try{previous=JSON.parse(previousRaw) as unknown;}catch{/* replace a damaged previous manifest */}}
 const previousManifest=isManifest(previous)?previous:null;
 const serialized=JSON.stringify(message);
 const existingMessage=await readPendingGabrooMessageUnlocked(key);
 if(existingMessage?.requestId===message.requestId){
  if(JSON.stringify(existingMessage)!==serialized)throw new Error("Pending Gabroo request ID cannot be reused for different content.");
  // Idempotent retries can still clean leftovers from an interrupted prior write.
  if(previousManifest?.requestId===message.requestId)await removeTrailingPendingChunks(key,message.requestId,previousManifest.chunks);
  return;
 }
 const chunks=splitUtf8Chunks(serialized);
 const manifest:PendingManifest={format:"gabroo-pending-message-v2",requestId:message.requestId,chunks:chunks.length};
 try{
  for(let index=0;index<chunks.length;index++){
   await SecureStore.setItemAsync(chunkKey(key,message.requestId,index),chunks[index]);
  }
  await SecureStore.setItemAsync(key,JSON.stringify(manifest));
 }catch(error){
  // The old manifest remains authoritative until the new one is published.
  // Remove any partial chunks from this failed attempt without masking the
  // original SecureStore error or disturbing the previously saved message.
  await Promise.all(Array.from({length:chunks.length},(_,index)=>SecureStore.deleteItemAsync(chunkKey(key,message.requestId,index)).catch(()=>undefined)));
  throw error;
 }
 if(previousManifest&&previousManifest.requestId!==message.requestId){
  await Promise.all(Array.from({length:previousManifest.chunks},(_,index)=>SecureStore.deleteItemAsync(chunkKey(key,previousManifest.requestId,index)).catch(()=>undefined)));
 }
 // A prior interrupted attempt using this same request ID may have left
 // chunks beyond the newly published manifest length.
 await removeTrailingPendingChunks(key,message.requestId,chunks.length);
}


async function readPendingGabrooMessageUnlocked(key:string):Promise<PendingGabrooMessage|null>{
 const raw=await SecureStore.getItemAsync(key);
 if(!raw)return null;
 let parsed:unknown;
 try{parsed=JSON.parse(raw) as unknown;}catch{return null;}
 if(isPendingMessage(parsed))return parsed;
 if(!isManifest(parsed))return null;
 const chunks=await Promise.all(Array.from({length:parsed.chunks},(_,index)=>SecureStore.getItemAsync(chunkKey(key,parsed.requestId,index))));
 if(chunks.some(chunk=>chunk===null))return null;
 const payload=chunks.join("");
 try{
  const message=JSON.parse(payload) as unknown;
  return isPendingMessage(message)&&message.requestId===parsed.requestId?message:null;
 }catch{return null;}
}


async function clearPendingGabrooMessageUnlocked(key:string,expectedRequestId?:string){
 const raw=await SecureStore.getItemAsync(key);
 let parsed:unknown=null;
 if(raw){try{parsed=JSON.parse(raw) as unknown;}catch{/* remove malformed manifest below */}}
 if(expectedRequestId){
  const storedRequestId=isManifest(parsed)||isPendingMessage(parsed)?parsed.requestId:null;
  if(storedRequestId!==expectedRequestId)return;
 }
 await SecureStore.deleteItemAsync(key);
 if(isManifest(parsed)){
  await Promise.all(Array.from({length:parsed.chunks},(_,index)=>SecureStore.deleteItemAsync(chunkKey(key,parsed.requestId,index)).catch(()=>undefined)));
 }
}

const storageOperations=new Map<string,Promise<void>>();

function withStorageKeyLock<T>(key:string,operation:()=>Promise<T>):Promise<T>{
 const previous=storageOperations.get(key)??Promise.resolve();
 const current=previous.catch(()=>undefined).then(operation);
 const settled=current.then(()=>undefined,()=>undefined);
 storageOperations.set(key,settled);
 void settled.then(()=>{if(storageOperations.get(key)===settled)storageOperations.delete(key);});
 return current;
}

export function isPendingGabrooVoiceMessage(message:PendingGabrooMessage|null|undefined):boolean{
 return typeof message?.voiceReceiptId==="string"&&message.voiceReceiptId.length>0;
}

export function savePendingGabrooMessage(key:string,message:PendingGabrooMessage){
 return withStorageKeyLock(key,()=>savePendingGabrooMessageUnlocked(key,message));
}

export function readPendingGabrooMessage(key:string){
 return withStorageKeyLock(key,()=>readPendingGabrooMessageUnlocked(key));
}

export function clearPendingGabrooMessage(key:string,expectedRequestId?:string){
 return withStorageKeyLock(key,()=>clearPendingGabrooMessageUnlocked(key,expectedRequestId));
}


export function shouldShowPendingGabrooVoiceRecovery(
 message:PendingGabrooMessage|null|undefined,
 microphonePermissionGranted:boolean,
 recognitionAvailable:boolean|null|undefined
):boolean{
 return isPendingGabrooVoiceMessage(message)&&(!microphonePermissionGranted||recognitionAvailable!==true);
}
