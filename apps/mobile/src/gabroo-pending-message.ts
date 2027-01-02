import * as SecureStore from "expo-secure-store";

export type PendingGabrooMessage = {
 conversationId:string;
 text:string;
 requestId:string;
 /** Provider-independent receipt reference used to bind an explicitly reviewed transcript to one send attempt. */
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
type PendingManifest=PendingManifestV2|PendingManifestV3;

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

function isRequestId(value:unknown):value is string{
 return typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function isManifest(value:unknown):value is PendingManifest{
 if(!value||typeof value!=="object")return false;
 const item=value as Partial<PendingManifest>;
 const validChunks=Number.isInteger(item.chunks)&&Number(item.chunks)>0&&Number(item.chunks)<=MAX_CHUNKS;
 if(item.format==="gabroo-pending-message-v2")return isRequestId(item.requestId)&&validChunks;
 return item.format==="gabroo-pending-message-v3"&&isRequestId(item.requestId)&&typeof item.storageId==="string"&&/^[a-z0-9.-]{1,128}$/i.test(item.storageId)&&validChunks;
}

function isPendingMessage(value:unknown):value is PendingGabrooMessage{
 if(!value||typeof value!=="object")return false;
 const item=value as Partial<PendingGabrooMessage>;
 return typeof item.conversationId==="string"&&item.conversationId.trim().length>0&&typeof item.text==="string"&&item.text.trim().length>0&&isRequestId(item.requestId)&&(item.voiceReceiptId===undefined||(typeof item.voiceReceiptId==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.voiceReceiptId)));
}

function manifestStorageId(manifest:PendingManifest){
 return manifest.format==="gabroo-pending-message-v3"?manifest.storageId:manifest.requestId;
}

function chunkKey(key:string,storageId:string,index:number,format:"gabroo-pending-message-v2"|"gabroo-pending-message-v3"="gabroo-pending-message-v3"){
 return key+(format==="gabroo-pending-message-v2"?".v2.":".v3.")+storageId+"."+index;
}

async function removeChunks(key:string,storageId:string,count:number,format:"gabroo-pending-message-v2"|"gabroo-pending-message-v3"="gabroo-pending-message-v3"){
 await Promise.all(Array.from({length:count},(_,index)=>SecureStore.deleteItemAsync(chunkKey(key,storageId,index,format)).catch(()=>undefined)));
}

export async function savePendingGabrooMessage(key:string,message:PendingGabrooMessage){
 if(!key.trim()||!isPendingMessage(message))throw new Error("Pending Gabroo message is invalid.");
 const previousRaw=await SecureStore.getItemAsync(key);
 let previous:unknown=null;
 if(previousRaw){try{previous=JSON.parse(previousRaw) as unknown;}catch{/* replace a damaged previous manifest */}}
 const previousManifest=isManifest(previous)?previous:null;
 const serialized=JSON.stringify(message);
 const chunks=splitUtf8Chunks(serialized);
 // A fresh storage ID makes replacement atomic even when a retry reuses its request ID.
 const storageId=message.requestId+"."+Date.now().toString(36)+"."+Math.random().toString(36).slice(2,12);
 let written=0;
 try{
  for(let index=0;index<chunks.length;index++){
   await SecureStore.setItemAsync(chunkKey(key,storageId,index,"gabroo-pending-message-v3"),chunks[index]);
   written++;
  }
  const manifest:PendingManifestV3={format:"gabroo-pending-message-v3",requestId:message.requestId,storageId,chunks:chunks.length};
  await SecureStore.setItemAsync(key,JSON.stringify(manifest));
 }catch(error){
  await removeChunks(key,storageId,written,"gabroo-pending-message-v3");
  throw error;
 }
 if(previousManifest)await removeChunks(key,manifestStorageId(previousManifest),previousManifest.chunks,previousManifest.format);
}

export async function readPendingGabrooMessage(key:string):Promise<PendingGabrooMessage|null>{
 const raw=await SecureStore.getItemAsync(key);
 if(!raw)return null;
 let parsed:unknown;
 try{parsed=JSON.parse(raw) as unknown;}catch{return null;}
 if(isPendingMessage(parsed))return parsed;
 if(!isManifest(parsed))return null;
 const storageId=manifestStorageId(parsed);
 const chunks=await Promise.all(Array.from({length:parsed.chunks},(_,index)=>SecureStore.getItemAsync(chunkKey(key,storageId,index,parsed.format))));
 if(chunks.some(chunk=>chunk===null))return null;
 const payload=chunks.join("");
 try{
  const message=JSON.parse(payload) as unknown;
  return isPendingMessage(message)&&message.requestId===parsed.requestId?message:null;
 }catch{return null;}
}

export async function clearPendingGabrooMessage(key:string){
 const raw=await SecureStore.getItemAsync(key);
 let parsed:unknown=null;
 if(raw){try{parsed=JSON.parse(raw) as unknown;}catch{/* remove malformed manifest below */}}
 await SecureStore.deleteItemAsync(key);
 if(isManifest(parsed))await removeChunks(key,manifestStorageId(parsed),parsed.chunks,parsed.format);
}
