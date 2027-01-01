import * as SecureStore from "expo-secure-store";

export type PendingGabrooMessage = {
 conversationId:string;
 text:string;
 requestId:string;
 voiceReceiptId?:string;
};

type PendingManifestV2 = {
 format:"gabroo-pending-message-v2";
 requestId:string;
 chunks:number;
};
type PendingManifestV3 = {
 format:"gabroo-pending-message-v3";
 requestId:string;
 storageId:string;
 chunks:number;
};
type PendingManifest = PendingManifestV2|PendingManifestV3;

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
 const item=value as {format?:unknown;requestId?:unknown;chunks?:unknown;storageId?:unknown};
 const validRequest=typeof item.requestId==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.requestId);
 const validChunks=Number.isInteger(item.chunks)&&Number(item.chunks)>0&&Number(item.chunks)<=MAX_CHUNKS;
 if(item.format==="gabroo-pending-message-v2")return validRequest&&validChunks;
 return item.format==="gabroo-pending-message-v3"&&validRequest&&validChunks&&typeof item.storageId==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.storageId);
}

function isPendingMessage(value:unknown):value is PendingGabrooMessage{
 if(!value||typeof value!=="object")return false;
 const item=value as Partial<PendingGabrooMessage>;
 return typeof item.conversationId==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.conversationId)&&typeof item.text==="string"&&item.text.trim().length>0&&item.text.length<=12000&&typeof item.requestId==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.requestId)&&(item.voiceReceiptId===undefined||(typeof item.voiceReceiptId==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.voiceReceiptId)));
}

function chunkKey(key:string,storageId:string,index:number,version:"v2"|"v3"="v3"){
 return key+"."+version+"."+storageId+"."+index;
}

function createStorageId(){
 return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{
  const random=Math.random()*16|0;
  return(c==="x"?random:(random&3|8)).toString(16);
 });
}

function manifestStorageId(manifest:PendingManifest){
 return manifest.format==="gabroo-pending-message-v3"?manifest.storageId:manifest.requestId;
}

function manifestVersion(manifest:PendingManifest):"v2"|"v3"{
 return manifest.format==="gabroo-pending-message-v3"?"v3":"v2";
}

async function savePendingGabrooMessageUnlocked(key:string,message:PendingGabrooMessage){
 if(!isPendingMessage(message))throw new Error("Pending Gabroo message is invalid.");
 const previousRaw=await SecureStore.getItemAsync(key);
 let previous:unknown=null;
 if(previousRaw){try{previous=JSON.parse(previousRaw) as unknown;}catch{/* replace a damaged previous manifest */}}
 const previousManifest=isManifest(previous)?previous:null;
 const serialized=JSON.stringify(message);
 const chunks=splitUtf8Chunks(serialized);
 // Every write gets a fresh storage generation, even when the request ID is unchanged.
 // The old manifest therefore remains readable until the complete replacement is published.
 const storageId=createStorageId();
 try{
  for(let index=0;index<chunks.length;index++){
   await SecureStore.setItemAsync(chunkKey(key,storageId,index),chunks[index]);
  }
  const manifest:PendingManifestV3={format:"gabroo-pending-message-v3",requestId:message.requestId,storageId,chunks:chunks.length};
  await SecureStore.setItemAsync(key,JSON.stringify(manifest));
 }catch(error){
  await Promise.all(Array.from({length:chunks.length},(_,index)=>
   SecureStore.deleteItemAsync(chunkKey(key,storageId,index)).catch(()=>undefined)
  ));
  throw error;
 }
 if(previousManifest){
  await Promise.all(Array.from({length:previousManifest.chunks},(_,index)=>
   SecureStore.deleteItemAsync(chunkKey(key,manifestStorageId(previousManifest),index,manifestVersion(previousManifest))).catch(()=>undefined)
  ));
 }
}


async function readPendingGabrooMessageUnlocked(key:string):Promise<PendingGabrooMessage|null>{
 const raw=await SecureStore.getItemAsync(key);
 if(!raw)return null;
 let parsed:unknown;
 try{parsed=JSON.parse(raw) as unknown;}catch{return null;}
 if(isPendingMessage(parsed))return parsed;
 if(!isManifest(parsed))return null;
 const chunks=await Promise.all(Array.from({length:parsed.chunks},(_,index)=>SecureStore.getItemAsync(chunkKey(key,manifestStorageId(parsed),index,manifestVersion(parsed)))));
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
  await Promise.all(Array.from({length:parsed.chunks},(_,index)=>SecureStore.deleteItemAsync(chunkKey(key,manifestStorageId(parsed),index,manifestVersion(parsed))).catch(()=>undefined)));
 }
}


/** A delayed recovery read must not replace a conversation selected after loading began. */
export function canRestorePendingGabrooMessage(input:{
 loadRequestId:number;
 currentLoadRequestId:number;
 conversationActionGeneration:number;
 currentConversationActionGeneration:number;
 messagePersistenceInFlight:boolean;
}):boolean{
 return input.loadRequestId===input.currentLoadRequestId&&
  input.conversationActionGeneration===input.currentConversationActionGeneration&&
  !input.messagePersistenceInFlight;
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

/** A voice receipt rejection is terminal for this saved request; ordinary network/provider errors remain retryable. */
export function isTerminalGabrooVoiceReceiptError(status:number|undefined,voiceReceiptId:string|undefined):boolean{
 return status===410&&typeof voiceReceiptId==="string"&&voiceReceiptId.length>0;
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
