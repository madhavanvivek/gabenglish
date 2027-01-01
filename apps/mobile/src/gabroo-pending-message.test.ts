import {beforeEach,describe,expect,it,vi} from "vitest";

const store=vi.hoisted(()=>new Map<string,string>());
const failOnSetKey=vi.hoisted(()=>({value:null as string|null}));
const failOnDeleteKey=vi.hoisted(()=>({value:null as string|null}));
const readGate=vi.hoisted(()=>({key:null as string|null,wait:null as (()=>Promise<void>)|null,onStart:null as (()=>void)|null}));
vi.mock("expo-secure-store",()=>({
 getItemAsync:async(key:string)=>{const value=store.get(key)??null;if(readGate.key===key){const wait=readGate.wait;readGate.key=null;readGate.onStart?.();await wait?.();}return value;},
 setItemAsync:async(key:string,value:string)=>{if(failOnSetKey.value!==null&&(key===failOnSetKey.value||(key.startsWith(failOnSetKey.value)&&key.endsWith(".1"))))throw new Error("SecureStore write failed");store.set(key,value);},
 deleteItemAsync:async(key:string)=>{if(failOnDeleteKey.value===key)throw new Error("SecureStore delete failed");store.delete(key);}
}));

import {canRestorePendingGabrooMessage,clearPendingGabrooMessage,isTerminalGabrooVoiceReceiptError,readPendingGabrooMessage,savePendingGabrooMessage} from "./gabroo-pending-message";

const key="gabroo_pending_message_v1_test-user";
const requestId="123e4567-e89b-42d3-a456-426614174000";

beforeEach(()=>{store.clear();failOnSetKey.value=null;failOnDeleteKey.value=null;readGate.key=null;readGate.wait=null;readGate.onStart=null;});

describe("Gabroo terminal voice receipt recovery",()=>{
 it("clears a pending voice message after the server rejects its receipt as unavailable",()=>{
  expect(isTerminalGabrooVoiceReceiptError(410,"323e4567-e89b-42d3-a456-426614174000")).toBe(true);
 });
 it("keeps ordinary text messages and transient failures retryable",()=>{
  expect(isTerminalGabrooVoiceReceiptError(410,undefined)).toBe(false);
  expect(isTerminalGabrooVoiceReceiptError(503,"323e4567-e89b-42d3-a456-426614174000")).toBe(false);
  expect(isTerminalGabrooVoiceReceiptError(undefined,"323e4567-e89b-42d3-a456-426614174000")).toBe(false);
 });
});

describe("Gabroo pending message secure storage",()=>{
 it("round-trips a long message through bounded secure-store chunks",async()=>{
  const message={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"മലയാളം English ".repeat(700),requestId};
  await savePendingGabrooMessage(key,message);
  const manifest=JSON.parse(store.get(key)??"{}");
  expect(manifest.format).toBe("gabroo-pending-message-v3");
  expect(manifest.chunks).toBeGreaterThan(1);
  expect(manifest.chunks).toBeLessThanOrEqual(64);
  expect([...store.entries()].filter(([name])=>name.includes(".v3.")).every(([,value])=>new TextEncoder().encode(value).length<=900)).toBe(true);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
 });


 it("persists a voice receipt across secure pending-message recovery",async()=>{
  const message={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"I am learning English.",requestId,voiceReceiptId:"323e4567-e89b-42d3-a456-426614174000"};
  await savePendingGabrooMessage(key,message);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
 });

 it("keeps multi-byte emoji and Malayalam chunks within the UTF-8 byte budget",async()=>{
  const message={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"😀മലയാളം".repeat(900),requestId};
  await savePendingGabrooMessage(key,message);
  const chunks=[...store.entries()].filter(([name])=>name.includes(".v3.")).map(([,value])=>value);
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

 it("preserves a recoverable message when deleting its manifest fails",async()=>{
  const message={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"Please help me practise English.",requestId};
  await savePendingGabrooMessage(key,message);
  failOnDeleteKey.value=key;
  await expect(clearPendingGabrooMessage(key,requestId)).rejects.toThrow("SecureStore delete failed");
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
  failOnDeleteKey.value=null;
  await clearPendingGabrooMessage(key,requestId);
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

 it("removes obsolete trailing chunks when the same request is rewritten with shorter text",async()=>{
  const conversationId="123e4567-e89b-42d3-a456-426614174000";
  const previous={conversationId,text:"Long recoverable message ".repeat(100),requestId};
  await savePendingGabrooMessage(key,previous);
  const previousManifest=JSON.parse(store.get(key)??"{}");
  expect(previousManifest.chunks).toBeGreaterThan(1);
  const replacement={conversationId,text:"Short corrected message.",requestId};
  await savePendingGabrooMessage(key,replacement);
  const nextManifest=JSON.parse(store.get(key)??"{}");
  expect(nextManifest.chunks).toBe(1);
  expect([...store.keys()].some(name=>name.includes(".v3.")&&name.endsWith(".1"))).toBe(false);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(replacement);
 });
 it("rejects manifests with an invalid request ID before reading chunk keys",async()=>{
  store.set(key,JSON.stringify({format:"gabroo-pending-message-v2",requestId:"../../unexpected",chunks:1}));
  await expect(readPendingGabrooMessage(key)).resolves.toBeNull();
  expect([...store.keys()]).toEqual([key]);
 });

 it("reads and clears a valid legacy v2 chunk manifest after upgrading to v3 storage",async()=>{
  const message={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"A recoverable message saved before the v3 upgrade.",requestId};
  const serialized=JSON.stringify(message);
  store.set(key,JSON.stringify({format:"gabroo-pending-message-v2",requestId,chunks:1}));
  store.set(key+".v2."+requestId+".0",serialized);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
  await clearPendingGabrooMessage(key,requestId);
  expect(store.size).toBe(0);
 });

 it("rejects a v3 manifest with an invalid storage generation before reading chunks",async()=>{
  store.set(key,JSON.stringify({format:"gabroo-pending-message-v3",requestId,storageId:"../../unexpected",chunks:1}));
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

 it("preserves the previous message when a same-request rewrite fails after a chunk write",async()=>{
  const conversationId="123e4567-e89b-42d3-a456-426614174000";
  const previous={conversationId,text:"The original recoverable message. ".repeat(100),requestId};
  await savePendingGabrooMessage(key,previous);
  const previousManifest=JSON.parse(store.get(key)??"{}");
  const previousStorageId=previousManifest.storageId;
  expect(previousManifest.chunks).toBeGreaterThan(1);
  failOnSetKey.value=key+".v3.";
  const replacement={conversationId,text:"A shorter corrected message. ".repeat(60),requestId};
  await expect(savePendingGabrooMessage(key,replacement)).rejects.toThrow("SecureStore write failed");
  failOnSetKey.value=null;
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(previous);
  expect(store.has(key+".v3."+previousStorageId+".0")).toBe(true);
  expect([...store.keys()].filter(name=>name.startsWith(key+".v3.")&&name!==key+".v3."+previousStorageId+".0"&&!name.startsWith(key+".v3."+previousStorageId+".")).length).toBe(0);
 });

 it("keeps the previous recoverable message if writing a replacement chunk fails",async()=>{
  const previous={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"The earlier message is still pending.",requestId};
  await savePendingGabrooMessage(key,previous);
  const replacementId="323e4567-e89b-42d3-a456-426614174000";
  const replacement={conversationId:"123e4567-e89b-42d3-a456-426614174000",text:"A replacement message that must not displace the earlier one. ".repeat(60),requestId:replacementId};
  failOnSetKey.value=key+".v3.";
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

});


describe("Gabroo pending message restore generation",()=>{
 const current={loadRequestId:4,currentLoadRequestId:4,conversationActionGeneration:7,currentConversationActionGeneration:7,messagePersistenceInFlight:false};
 it("allows recovery while the original load and conversation selection are still current",()=>{
  expect(canRestorePendingGabrooMessage(current)).toBe(true);
 });
 it.each([
  ["a newer screen load",{currentLoadRequestId:5}],
  ["the learner selected another conversation",{currentConversationActionGeneration:8}],
  ["a message persistence operation started",{messagePersistenceInFlight:true}]
 ] as const)("rejects delayed recovery after %s",(_reason,override)=>{
  expect(canRestorePendingGabrooMessage({...current,...override})).toBe(false);
 });
});
