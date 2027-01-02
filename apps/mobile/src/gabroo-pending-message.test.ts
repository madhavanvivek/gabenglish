import {beforeEach,describe,expect,it,vi} from "vitest";

const secureStoreState=vi.hoisted(()=>({store:new Map<string,string>(),failNextWrite:false,failAfterWrites:null as number|null}));
const store=secureStoreState.store;
vi.mock("expo-secure-store",()=>({
 getItemAsync:async(key:string)=>secureStoreState.store.get(key)??null,
 setItemAsync:async(key:string,value:string)=>{
  if(secureStoreState.failNextWrite){secureStoreState.failNextWrite=false;throw new Error("Simulated secure storage write failure.");}
  if(secureStoreState.failAfterWrites!==null){
   if(secureStoreState.failAfterWrites===0){secureStoreState.failAfterWrites=null;throw new Error("Simulated secure storage write failure.");}
   secureStoreState.failAfterWrites--;
  }
  secureStoreState.store.set(key,value);
 },
 deleteItemAsync:async(key:string)=>{secureStoreState.store.delete(key);}
}));

import {clearPendingGabrooMessage,readPendingGabrooMessage,savePendingGabrooMessage} from "./gabroo-pending-message";

const key="gabroo_pending_message_v1_test-user";
const requestId="123e4567-e89b-42d3-a456-426614174000";

beforeEach(()=>{store.clear();secureStoreState.failNextWrite=false;secureStoreState.failAfterWrites=null;});

describe("Gabroo pending message secure storage",()=>{
 it("rejects invalid pending messages before writing secure storage",async()=>{
  await expect(savePendingGabrooMessage(key,{conversationId:" ",text:"Hello Gabroo",requestId})).rejects.toThrow("Pending Gabroo message is invalid.");
  await expect(savePendingGabrooMessage("  ",{conversationId:"conversation-123",text:"Hello Gabroo",requestId})).rejects.toThrow("Pending Gabroo message is invalid.");
  expect(store.size).toBe(0);
 });

 it("round-trips a validated voice receipt with its pending transcript",async()=>{
  const message={conversationId:"conversation-123",text:"I would like to practise ordering tea.",requestId,voiceReceiptId:"323e4567-e89b-42d3-a456-426614174000"};
  await savePendingGabrooMessage(key,message);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
 });

 it("rejects a malformed voice receipt before writing secure storage",async()=>{
  const message={conversationId:"conversation-123",text:"Please help me practise.",requestId,voiceReceiptId:"not-a-receipt"};
  await expect(savePendingGabrooMessage(key,message)).rejects.toThrow("Pending Gabroo message is invalid.");
  expect(store.size).toBe(0);
 });

 it("round-trips a long message through bounded secure-store chunks",async()=>{
  const message={conversationId:"conversation-123",text:"മലയാളം English ".repeat(700),requestId};
  await savePendingGabrooMessage(key,message);
  const manifest=JSON.parse(store.get(key)??"{}");
  expect(manifest.format).toBe("gabroo-pending-message-v3");
  expect(manifest.chunks).toBeGreaterThan(1);
  expect(manifest.chunks).toBeLessThanOrEqual(64);
  expect([...store.entries()].filter(([name])=>name.includes(".v3.")).every(([,value])=>new TextEncoder().encode(value).length<=900)).toBe(true);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
 });


 it("keeps multi-byte emoji and Malayalam chunks within the UTF-8 byte budget",async()=>{
  const message={conversationId:"conversation-123",text:"😀മലയാളം".repeat(900),requestId};
  await savePendingGabrooMessage(key,message);
  const chunks=[...store.entries()].filter(([name])=>name.includes(".v3.")).map(([,value])=>value);
  expect(chunks.length).toBeGreaterThan(1);
  expect(chunks.every(value=>new TextEncoder().encode(value).length<=900)).toBe(true);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
 });

 it("removes trailing chunks when the same pending request is shortened",async()=>{
  const long={conversationId:"conversation-123",text:"A".repeat(2400),requestId};
  await savePendingGabrooMessage(key,long);
  const before=JSON.parse(store.get(key)??"{}") as {chunks:number};
  expect(before.chunks).toBeGreaterThan(1);
  const shorter={...long,text:"Short retry text"};
  await savePendingGabrooMessage(key,shorter);
  const after=JSON.parse(store.get(key)??"{}") as {chunks:number};
  expect(after.chunks).toBe(1);
  expect([...store.keys()].filter(name=>name.includes(".v3."+requestId+"."))).toHaveLength(1);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(shorter);
 });

 it("keeps the old message readable when replacing the same request fails midway",async()=>{
  const previous={conversationId:"conversation-123",text:"Previously saved message",requestId};
  await savePendingGabrooMessage(key,previous);
  secureStoreState.failNextWrite=true;
  const replacement={...previous,text:"A replacement with the same request ID"};
  await expect(savePendingGabrooMessage(key,replacement)).rejects.toThrow("Simulated secure storage write failure.");
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(previous);
  expect([...store.keys()].filter(name=>name.includes(".v3."+requestId+".")).length).toBeGreaterThan(0);
 });

 it("cleans partially written replacement chunks and preserves the previous message",async()=>{
  const previous={conversationId:"conversation-123",text:"Previously saved message",requestId};
  await savePendingGabrooMessage(key,previous);
  const previousManifest=JSON.parse(store.get(key)??"{}") as {storageId:string};
  const replacement={...previous,text:"A replacement message that spans multiple secure storage chunks. ".repeat(40)};
  secureStoreState.failAfterWrites=1;
  await expect(savePendingGabrooMessage(key,replacement)).rejects.toThrow("Simulated secure storage write failure.");
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(previous);
  const chunkKeys=[...store.keys()].filter(name=>name.includes(".v3."));
  expect(chunkKeys).toEqual([key+".v3."+previousManifest.storageId+".0"]);
 });

 it("cleans newly written chunks when committing the replacement manifest fails",async()=>{
  const previous={conversationId:"conversation-123",text:"Previously saved message",requestId};
  await savePendingGabrooMessage(key,previous);
  const previousManifest=JSON.parse(store.get(key)??"{}") as {storageId:string};
  const replacement={...previous,text:"Replacement that fits in one secure storage chunk"};
  // The first write stores the replacement chunk; the second write is the manifest commit.
  secureStoreState.failAfterWrites=1;
  await expect(savePendingGabrooMessage(key,replacement)).rejects.toThrow("Simulated secure storage write failure.");
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(previous);
  expect([...store.keys()].filter(name=>name.includes(".v3."))).toEqual([key+".v3."+previousManifest.storageId+".0"]);
 });

 it("reads and clears legacy v2 chunk manifests during migration",async()=>{
  const message={conversationId:"conversation-123",text:"Legacy Malayalam സന്ദേശം",requestId};
  store.set(key,JSON.stringify({format:"gabroo-pending-message-v2",requestId,chunks:1}));
  store.set(key+".v2."+requestId+".0",JSON.stringify(message));
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
  await clearPendingGabrooMessage(key);
  expect(store.size).toBe(0);
 });

 it("clears the manifest and all message chunks",async()=>{
  await savePendingGabrooMessage(key,{conversationId:"conversation-123",text:"Please help me practise English.",requestId});
  await clearPendingGabrooMessage(key);
  expect(store.size).toBe(0);
  await expect(readPendingGabrooMessage(key)).resolves.toBeNull();
 });

 it("rejects an incomplete chunk set instead of restoring a partial message",async()=>{
  store.set(key,JSON.stringify({format:"gabroo-pending-message-v2",requestId,chunks:2}));
  store.set(key+".v2."+requestId+".0",JSON.stringify({conversationId:"conversation-123"}));
  await expect(readPendingGabrooMessage(key)).resolves.toBeNull();
 });

 it("rejects manifests with invalid request identifiers without reading arbitrary chunks",async()=>{
  store.set(key,JSON.stringify({format:"gabroo-pending-message-v2",requestId:"not-a-uuid",chunks:1}));
  await expect(readPendingGabrooMessage(key)).resolves.toBeNull();
 });

 it.each([0,65,1.5])("rejects manifests with invalid chunk count %s",async(chunks)=>{
  store.set(key,JSON.stringify({format:"gabroo-pending-message-v2",requestId,chunks}));
  await expect(readPendingGabrooMessage(key)).resolves.toBeNull();
 });

 it("returns no pending message when a manifest chunk is missing",async()=>{
  store.set(key,JSON.stringify({format:"gabroo-pending-message-v2",requestId,chunks:2}));
  store.set(key+".v3."+requestId+".0",JSON.stringify({conversationId:"conversation-123"}));
  await expect(readPendingGabrooMessage(key)).resolves.toBeNull();
 });

 it("rejects a corrupted payload even when every manifest chunk exists",async()=>{
  const message={conversationId:"conversation-123",text:"A message that should restore",requestId};
  await savePendingGabrooMessage(key,message);
  const manifest=JSON.parse(store.get(key)??"{}") as {requestId:string;storageId:string;chunks:number};
  expect(manifest.chunks).toBe(1);
  store.set(key+".v3."+manifest.storageId+".0","{not valid JSON");
  await expect(readPendingGabrooMessage(key)).resolves.toBeNull();
 });

 it("rejects messages that exceed the secure-storage chunk limit without writing a manifest",async()=>{
  const oversized={conversationId:"conversation-123",text:"x".repeat(900*64+1),requestId};
  await expect(savePendingGabrooMessage(key,oversized)).rejects.toThrow("Pending Gabroo message exceeds secure storage capacity.");
  expect(store.has(key)).toBe(false);
  expect(store.size).toBe(0);
 });

 it("rejects malformed pending messages with an empty conversation id",async()=>{
  store.set(key,JSON.stringify({conversationId:"  ",text:"Hello Gabroo",requestId}));
  await expect(readPendingGabrooMessage(key)).resolves.toBeNull();
 });

 it("reads legacy single-item pending messages during upgrade",async()=>{
  const message={conversationId:"conversation-123",text:"Hello Gabroo",requestId};
  store.set(key,JSON.stringify(message));
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(message);
 });

 it("preserves the previous pending message when replacement chunk storage fails",async()=>{
  const previous={conversationId:"conversation-123",text:"Previously saved message",requestId};
  await savePendingGabrooMessage(key,previous);
  const nextId="323e4567-e89b-42d3-a456-426614174000";
  const next={conversationId:"conversation-123",text:"Replacement message",requestId:nextId};
  secureStoreState.failNextWrite=true;
  await expect(savePendingGabrooMessage(key,next)).rejects.toThrow("Simulated secure storage write failure.");
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(previous);
 });

 it("replaces old chunks without leaving the old request behind",async()=>{
  await savePendingGabrooMessage(key,{conversationId:"conversation-123",text:"First pending message",requestId});
  const nextId="223e4567-e89b-42d3-a456-426614174000";
  const next={conversationId:"conversation-123",text:"Second pending message",requestId:nextId};
  await savePendingGabrooMessage(key,next);
  expect([...store.keys()].some(name=>name.includes(requestId))).toBe(false);
  await expect(readPendingGabrooMessage(key)).resolves.toEqual(next);
 });
});
