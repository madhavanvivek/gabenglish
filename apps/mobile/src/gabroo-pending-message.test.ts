import {beforeEach,describe,expect,it,vi} from "vitest";

const store=vi.hoisted(()=>new Map<string,string>());
const failOnSetKey=vi.hoisted(()=>({value:null as string|null}));
const readGate=vi.hoisted(()=>({key:null as string|null,wait:null as (()=>Promise<void>)|null,onStart:null as (()=>void)|null}));
vi.mock("expo-secure-store",()=>({
 getItemAsync:async(key:string)=>{const value=store.get(key)??null;if(readGate.key===key){const wait=readGate.wait;readGate.key=null;readGate.onStart?.();await wait?.();}return value;},
 setItemAsync:async(key:string,value:string)=>{if(failOnSetKey.value===key)throw new Error("SecureStore write failed");store.set(key,value);},
 deleteItemAsync:async(key:string)=>{store.delete(key);}
}));

import {clearPendingGabrooMessage,isPendingGabrooVoiceMessage,readPendingGabrooMessage,savePendingGabrooMessage,shouldShowPendingGabrooVoiceRecovery} from "./gabroo-pending-message";

const key="gabroo_pending_message_v1_test-user";
const requestId="123e4567-e89b-42d3-a456-426614174000";

beforeEach(()=>{store.clear();failOnSetKey.value=null;readGate.key=null;readGate.wait=null;readGate.onStart=null;});

describe("Gabroo pending message secure storage",()=>{
 it("round-trips a long message through bounded secure-store chunks",async()=>{
  const message={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"മലയാളം English ".repeat(700),requestId};
  await savePendingGabrooMessage(key,message);
  const manifest=JSON.parse(store.get(key)??"{}");
  expect(manifest.format).toBe("gabroo-pending-message-v2");
  expect(manifest.chunks).toBeGreaterThan(1);
  expect(manifest.chunks).toBeLessThanOrEqual(64);
  expect([...store.entries()].filter(([name])=>name.includes(".v2.")).every(([,value])=>new TextEncoder().encode(value).length<=900)).toBe(true);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
 });


 it("identifies voice-origin pending messages so text send cannot bypass transcript review",()=>{
  expect(isPendingGabrooVoiceMessage({conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"I am learning English.",requestId,voiceReceiptId:"323e4567-e89b-42d3-a456-426614174000"})).toBe(true);
  expect(isPendingGabrooVoiceMessage({conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"Hello Gabroo",requestId})).toBe(false);
  expect(isPendingGabrooVoiceMessage(null)).toBe(false);
 });

 it("keeps saved voice recovery visible unless the normal recognition review path is available",()=>{
  const pending={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"I am learning English.",requestId,voiceReceiptId:"323e4567-e89b-42d3-a456-426614174000"};
  expect(shouldShowPendingGabrooVoiceRecovery(pending,false,true)).toBe(true);
  expect(shouldShowPendingGabrooVoiceRecovery(pending,true,false)).toBe(true);
  expect(shouldShowPendingGabrooVoiceRecovery(pending,true,null)).toBe(true);
  expect(shouldShowPendingGabrooVoiceRecovery(pending,true,true)).toBe(false);
  expect(shouldShowPendingGabrooVoiceRecovery({conversationId:pending.conversationId,text:pending.text,requestId},false,true)).toBe(false);
  expect(shouldShowPendingGabrooVoiceRecovery(null,false,null)).toBe(false);
 });


 it("persists a voice receipt across secure pending-message recovery",async()=>{
  const message={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"I am learning English.",requestId,voiceReceiptId:"323e4567-e89b-42d3-a456-426614174000"};
  await savePendingGabrooMessage(key,message);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
 });

 it("keeps multi-byte emoji and Malayalam chunks within the UTF-8 byte budget",async()=>{
  const message={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"😀മലയാളം".repeat(900),requestId};
  await savePendingGabrooMessage(key,message);
  const chunks=[...store.entries()].filter(([name])=>name.includes(".v2.")).map(([,value])=>value);
  expect(chunks.length).toBeGreaterThan(1);
  expect(chunks.every(value=>new TextEncoder().encode(value).length<=900)).toBe(true);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
 });

 it("clears the manifest and all message chunks",async()=>{
  await savePendingGabrooMessage(key,{conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"Please help me practise English.",requestId});
  await clearPendingGabrooMessage(key);
  expect(store.size).toBe(0);
  await expect(readPendingGabrooMessage(key)).resolves.toBeNull();
 });

 it("reads legacy single-item pending messages during upgrade",async()=>{
  const message={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"Hello Gabroo",requestId};
  store.set(key,JSON.stringify(message));
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
 });

 it("replaces old chunks without leaving the old request behind",async()=>{
  await savePendingGabrooMessage(key,{conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"First pending message",requestId});
  const nextId="223e4567-e89b-42d3-a456-426614174000";
  const next={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"Second pending message",requestId:nextId};
  await savePendingGabrooMessage(key,next);
  expect([...store.keys()].some(name=>name.includes(requestId))).toBe(false);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(next);
 });
 it("rejects manifests with an invalid request ID before reading chunk keys",async()=>{
  store.set(key,JSON.stringify({format:"gabroo-pending-message-v2",requestId:"../../unexpected",chunks:1}));
  await expect(readPendingGabrooMessage(key)).resolves.toBeNull();
  expect([...store.keys()]).toEqual([key]);
 });

 it("rejects persisted messages with invalid conversation IDs or oversized text",async()=>{
  const invalidConversation={conversationId:"not-a-uuid",text:"Hello Gabroo",requestId};
  store.set(key,JSON.stringify(invalidConversation));
  await expect(readPendingGabrooMessage(key)).resolves.toBeNull();
  const oversized={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"x".repeat(12001),requestId};
  store.set(key,JSON.stringify(oversized));
  await expect(readPendingGabrooMessage(key)).resolves.toBeNull();
 });

 it("rejects an incomplete or invalid chunk payload without treating it as retryable",async()=>{
  store.set(key,JSON.stringify({format:"gabroo-pending-message-v2",requestId,chunks:1}));
  store.set(key+".v2."+requestId+".0",JSON.stringify({conversationId:"bad",text:"Hello Gabroo",requestId}));
  await expect(readPendingGabrooMessage(key)).resolves.toBeNull();
 });

 it("keeps the previous recoverable message if publishing a replacement manifest fails",async()=>{
  const previous={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"The earlier message is still pending.",requestId};
  await savePendingGabrooMessage(key,previous);
  const replacement={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"A replacement message.",requestId:"223e4567-e89b-42d3-a456-426614174000"};
  failOnSetKey.value=key;
  await expect(savePendingGabrooMessage(key,replacement)).rejects.toThrow("SecureStore write failed");
  failOnSetKey.value=null;
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(previous);
 });

 it("does not clear a newer pending request when an older send finishes late",async()=>{
  const newer={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"A newer pending message.",requestId:"223e4567-e89b-42d3-a456-426614174000"};
  await savePendingGabrooMessage(key,newer);
  await clearPendingGabrooMessage(key,requestId);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(newer);
 });

 it("keeps the previous recoverable message if writing a replacement chunk fails",async()=>{
  const previous={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"The earlier message is still pending.",requestId};
  await savePendingGabrooMessage(key,previous);
  const replacementId="323e4567-e89b-42d3-a456-426614174000";
  const replacement={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"A replacement message that must not displace the earlier one.",requestId:replacementId};
  failOnSetKey.value=key+".v2."+replacementId+".0";
  await expect(savePendingGabrooMessage(key,replacement)).rejects.toThrow("SecureStore write failed");
  failOnSetKey.value=null;
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(previous);
 });

 it("serializes a late cleanup against a newer save for the same account",async()=>{
  const previous={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"An older request.",requestId};
  const newer={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"A newer request.",requestId:"223e4567-e89b-42d3-a456-426614174000"};
  await savePendingGabrooMessage(key,previous);
  let markStarted!:()=>void;
  const started=new Promise<void>(resolve=>{markStarted=resolve;});
  let releaseRead!:()=>void;
  const blockedRead=new Promise<void>(resolve=>{releaseRead=resolve;});
  readGate.key=key;
  readGate.wait=()=>blockedRead;
  readGate.onStart=markStarted;
  const clearing=clearPendingGabrooMessage(key,requestId);
  await started;
  const saving=savePendingGabrooMessage(key,newer);
  releaseRead();
  await Promise.all([clearing,saving]);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(newer);
 });

 it("rejects invalid messages before writing secure storage",async()=>{
  const invalid=[
   {conversationId:"not-a-conversation",text:"Hello Gabroo",requestId},
   {conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"   ",requestId},
   {conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"x".repeat(12001),requestId},
   {conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"Hello Gabroo",requestId:"not-a-request"}
  ];
  for(const message of invalid){
   await expect(savePendingGabrooMessage(key,message)).rejects.toThrow("Pending Gabroo message is invalid.");
  }
  expect(store.size).toBe(0);
 });

 it("continues accepting writes after a queued storage operation rejects",async()=>{
  await expect(savePendingGabrooMessage(key,{conversationId:"bad",text:"Invalid",requestId})).rejects.toThrow("Pending Gabroo message is invalid.");
  const valid={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"A later valid message.",requestId};
  await expect(savePendingGabrooMessage(key,valid)).resolves.toBeUndefined();
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(valid);
 });

 
 it("removes partial replacement chunks when a later chunk write fails",async()=>{
  const previous={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"The earlier message remains recoverable.",requestId};
  await savePendingGabrooMessage(key,previous);
  const replacementId="423e4567-e89b-42d3-a456-426614174000";
  const replacement={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"മലയാളം English ".repeat(300),requestId:replacementId};
  failOnSetKey.value=key+".v2."+replacementId+".1";
  await expect(savePendingGabrooMessage(key,replacement)).rejects.toThrow("SecureStore write failed");
  failOnSetKey.value=null;
  expect([...store.keys()].some(name=>name.includes(replacementId))).toBe(false);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(previous);
 });
 
 it("does not overwrite an existing request when the same ID is reused with edited text",async()=>{
  const previous={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"The reviewed transcript is unchanged.",requestId};
  await savePendingGabrooMessage(key,previous);
  const changed={...previous,text:"A different transcript must use a new request ID."};
  await expect(savePendingGabrooMessage(key,changed)).rejects.toThrow("Pending Gabroo request ID cannot be reused for different content.");
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(previous);
 });
 

 it("cleans stale trailing chunks during an exact idempotent retry",async()=>{
  const message={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"A short recovered transcript.",requestId};
  await savePendingGabrooMessage(key,message);
  store.set(key+".v2."+requestId+".1","orphaned chunk from an interrupted retry");
  await expect(savePendingGabrooMessage(key,message)).resolves.toBeUndefined();
  expect(store.has(key+".v2."+requestId+".1")).toBe(false);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
 });

 it("does not overwrite a pending voice request when its receipt ID changes",async()=>{
  const original={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"The reviewed transcript is unchanged.",requestId,voiceReceiptId:"323e4567-e89b-42d3-a456-426614174000"};
  await savePendingGabrooMessage(key,original);
  const changed={...original,voiceReceiptId:"423e4567-e89b-42d3-a456-426614174000"};
  await expect(savePendingGabrooMessage(key,changed)).rejects.toThrow("Pending Gabroo request ID cannot be reused for different content.");
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(original);
 });

 it("allows an exact idempotent save for an already persisted request",async()=>{
  const message={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"The same reviewed transcript.",requestId};
  await savePendingGabrooMessage(key,message);
  await expect(savePendingGabrooMessage(key,message)).resolves.toBeUndefined();
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
 });

});