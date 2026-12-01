import {describe,it,expect,vi} from "vitest";
import {WebSocket} from "ws";
import {buildApp} from "./app.js";
import {loadConfig} from "./config.js";
import {GABROO_REALTIME_PATH,GABROO_REALTIME_SUBPROTOCOL} from "./gabroo-realtime-websocket.js";

const USER_ID="00000000-0000-4000-8000-000000000001";
const SESSION_ID="00000000-0000-4000-8000-000000000002";
const TICKET="b".repeat(64);
function pool(entitlementAvailability:boolean[]=[]){
 const consumed=new Set<string>();
 let sessionSequence=0;
 let entitlementCalls=0;
 let reservationActive=false;
 return {
  query:async(sql:string,params?:unknown[])=>{
   if(sql.includes("INSERT INTO gabroo_realtime_connection_reservations")){
    if(reservationActive)return {rows:[]};
    reservationActive=true;
    return {rows:[{reservation_id:params?.[1]}]};
   }
   if(sql.includes("DELETE FROM gabroo_realtime_connection_reservations")){
    reservationActive=false;
    return {rows:[]};
   }
   if(sql.includes("UPDATE gabroo_realtime_session_tickets SET consumed_at=now() WHERE token_digest")){
    const digest=String(params?.[0]??"");
    if(consumed.has(digest))return {rows:[]};
    consumed.add(digest);
    sessionSequence+=1;
    const sessionId=sessionSequence===1?SESSION_ID:"00000000-0000-4000-8000-000000000003";
    return {rows:[{session_id:sessionId,user_id:USER_ID}]};
   }
   if(sql.includes("active_subscription_entitlements")){const available=entitlementAvailability[entitlementCalls++]??true;return {rows:available?[{id:"entitlement-1"}]:[]};}
   if(sql.includes("SELECT id FROM users WHERE id=$1"))return {rows:[{id:USER_ID}]};
   return {rows:[]};
  },
  connect:async()=>({query:async()=>({rows:[]}),release:()=>{}}),
  get reservationIsActive(){return reservationActive;}
 } as any;
}
function nextMessage(client:WebSocket){
 return new Promise<any>((resolve,reject)=>{
  client.once("message",data=>{try{resolve(JSON.parse(data.toString()));}catch(error){reject(error);}});
  client.once("error",reject);
 });
}

async function acceptSession(client:WebSocket){
 const accepted=nextMessage(client);
 client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,type:"session.ready"}));
 expect(await accepted).toMatchObject({protocol_version:1,session_id:SESSION_ID,type:"session.accepted",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1}});
}

describe("Gabroo realtime WebSocket handshake",()=>{
 it("consumes the one-time ticket, establishes an owner-scoped control session and closes cleanly",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const database=pool();
  const app=await buildApp(config,async()=>true,database);
  await app.listen({host:"127.0.0.1",port:0});
  const address=app.server.address();
  if(!address||typeof address==="string")throw new Error("Test server did not bind a TCP port");
  const client=new WebSocket("ws://127.0.0.1:"+address.port+GABROO_REALTIME_PATH,[GABROO_REALTIME_SUBPROTOCOL,"ticket."+TICKET],{headers:{Origin:"http://localhost:8081"}});
  const connected=nextMessage(client);
  await new Promise<void>((resolve,reject)=>{client.once("open",resolve);client.once("error",reject);});
  expect(await connected).toMatchObject({protocol_version:1,session_id:SESSION_ID,type:"session.connected"});
  expect(database.reservationIsActive).toBe(true);
  await acceptSession(client);
  const accepted=nextMessage(client);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-1",type:"turn.start",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1}}));
  expect(await accepted).toMatchObject({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-1",type:"turn.accepted",max_turn_ms:120000});
  const framePayload=Buffer.from([0,1,2,3,4,5,6,7]);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-1",type:"audio.frame",sequence:0,byte_length:framePayload.byteLength}));
  client.send(framePayload);
  const turnFailed=nextMessage(client);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-1",type:"turn.end"}));
  expect(await turnFailed).toMatchObject({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-1",type:"turn.failed",code:"TRANSPORT_NOT_READY"});
  const retryAccepted=nextMessage(client);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-retry",type:"turn.start",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1}}));
  expect(await retryAccepted).toMatchObject({type:"turn.accepted",turn_id:"turn-retry"});
  const closed=nextMessage(client);
  const ended=new Promise<void>(resolve=>client.once("close",()=>resolve()));
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,type:"session.stop"}));
  expect(await closed).toMatchObject({protocol_version:1,session_id:SESSION_ID,type:"session.closed",reason:"learner_stop"});
  await ended;
  await vi.waitFor(()=>expect(database.reservationIsActive).toBe(false));
  await app.close();
 });
 it("releases the active learner lease during API shutdown",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const database=pool();
  const app=await buildApp(config,async()=>true,database);
  await app.listen({host:"127.0.0.1",port:0});
  const address=app.server.address();
  if(!address||typeof address==="string")throw new Error("Test server did not bind a TCP port");
  const client=new WebSocket("ws://127.0.0.1:"+address.port+GABROO_REALTIME_PATH,[GABROO_REALTIME_SUBPROTOCOL,"ticket."+TICKET],{headers:{Origin:"http://localhost:8081"}});
  const connected=nextMessage(client);
  await new Promise<void>((resolve,reject)=>{client.once("open",resolve);client.once("error",reject);});
  expect(await connected).toMatchObject({type:"session.connected",session_id:SESSION_ID});
  expect(database.reservationIsActive).toBe(true);
  const shutdownMessage=nextMessage(client);
  const clientClosed=new Promise<{code:number;reason:string}>(resolve=>client.once("close",(code,reason)=>resolve({code,reason:reason.toString()})));
  const shutdown=app.close();
  expect(await shutdownMessage).toMatchObject({protocol_version:1,session_id:SESSION_ID,type:"session.closed",reason:"server_shutdown"});
  await expect(clientClosed).resolves.toEqual({code:1012,reason:"server_shutdown"});
  await shutdown;
  expect(database.reservationIsActive).toBe(false);
 });
 it("rejects and drains an upgrade already waiting on ticket consumption during API shutdown",async()=>{
  let releaseTicketLookup!:()=>void;
  let ticketLookupStarted!:()=>void;
  const ticketLookupGate=new Promise<void>(resolve=>{releaseTicketLookup=resolve;});
  const ticketLookupStartedPromise=new Promise<void>(resolve=>{ticketLookupStarted=resolve;});
  const config=loadConfig({NODE_ENV:"test"});
  const database=pool();
  const originalQuery=database.query;
  database.query=async(sql:string,params?:unknown[])=>{
   if(sql.includes("UPDATE gabroo_realtime_session_tickets SET consumed_at=now() WHERE token_digest")){
    ticketLookupStarted();
    await ticketLookupGate;
   }
   return originalQuery(sql,params);
  };
  const app=await buildApp(config,async()=>true,database);
  await app.listen({host:"127.0.0.1",port:0});
  const address=app.server.address();
  if(!address||typeof address==="string")throw new Error("Test server did not bind a TCP port");
  const client=new WebSocket("ws://127.0.0.1:"+address.port+GABROO_REALTIME_PATH,[GABROO_REALTIME_SUBPROTOCOL,"ticket."+TICKET],{headers:{Origin:"http://localhost:8081"}});
  const rejected=new Promise<number>((resolve,reject)=>{
   client.once("unexpected-response",(_request,response)=>{response.resume();resolve(response.statusCode??0);});
   client.once("error",reject);
  });
  await ticketLookupStartedPromise;
  const upgradeListenerCount=app.server.listenerCount("upgrade");
  const shutdown=app.close();
  await vi.waitFor(()=>expect(app.server.listenerCount("upgrade")).toBe(upgradeListenerCount-1));
  releaseTicketLookup();
  expect(await rejected).toBe(503);
  await shutdown;
  expect(database.reservationIsActive).toBe(false);
 },15000);
 it("rejects a second simultaneous realtime connection for the same learner",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,pool());
  await app.listen({host:"127.0.0.1",port:0});
  const address=app.server.address();
  if(!address||typeof address==="string")throw new Error("Test server did not bind a TCP port");
  const url="ws://127.0.0.1:"+address.port+GABROO_REALTIME_PATH;
  const first=new WebSocket(url,[GABROO_REALTIME_SUBPROTOCOL,"ticket."+TICKET],{headers:{Origin:"http://localhost:8081"}});
  const connected=nextMessage(first);
  await new Promise<void>((resolve,reject)=>{first.once("open",resolve);first.once("error",reject);});
  expect(await connected).toMatchObject({type:"session.connected",session_id:SESSION_ID});
  const secondTicket="c".repeat(64);
  const second=new WebSocket(url,[GABROO_REALTIME_SUBPROTOCOL,"ticket."+secondTicket],{headers:{Origin:"http://localhost:8081"}});
  const rejected=new Promise<number>((resolve,reject)=>{
   second.once("unexpected-response",(_request,response)=>{response.resume();resolve(response.statusCode??0);});
   second.once("error",reject);
  });
  expect(await rejected).toBe(503);
  const ended=new Promise<void>(resolve=>first.once("close",()=>resolve()));
  first.close(1000,"test_complete");
  await ended;

  const reconnectTicket="d".repeat(64);
  const reconnected=new WebSocket(url,[GABROO_REALTIME_SUBPROTOCOL,"ticket."+reconnectTicket],{headers:{Origin:"http://localhost:8081"}});
  const reconnectedMessage=nextMessage(reconnected);
  await new Promise<void>((resolve,reject)=>{reconnected.once("open",resolve);reconnected.once("error",reject);});
  expect(await reconnectedMessage).toMatchObject({type:"session.connected",session_id:"00000000-0000-4000-8000-000000000003"});
  const reconnectedEnded=new Promise<void>(resolve=>reconnected.once("close",()=>resolve()));
  reconnected.close(1000,"test_complete");
  await reconnectedEnded;
  await app.close();
 });

 it("releases the learner connection reservation when subscription validation rejects an upgrade",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,pool([false,true]));
  await app.listen({host:"127.0.0.1",port:0});
  const address=app.server.address();
  if(!address||typeof address==="string")throw new Error("Test server did not bind a TCP port");
  const url="ws://127.0.0.1:"+address.port+GABROO_REALTIME_PATH;
  const rejectedClient=new WebSocket(url,[GABROO_REALTIME_SUBPROTOCOL,"ticket."+"e".repeat(64)],{headers:{Origin:"http://localhost:8081"}});
  const rejected=new Promise<number>((resolve,reject)=>{
   rejectedClient.once("unexpected-response",(_request,response)=>{response.resume();resolve(response.statusCode??0);});
   rejectedClient.once("error",reject);
  });
  expect(await rejected).toBe(403);

  const retry=new WebSocket(url,[GABROO_REALTIME_SUBPROTOCOL,"ticket."+"f".repeat(64)],{headers:{Origin:"http://localhost:8081"}});
  const connected=nextMessage(retry);
  await new Promise<void>((resolve,reject)=>{retry.once("open",resolve);retry.once("error",reject);});
  expect(await connected).toMatchObject({type:"session.connected",session_id:"00000000-0000-4000-8000-000000000003"});
  const ended=new Promise<void>(resolve=>retry.once("close",()=>resolve()));
  retry.close(1000,"test_complete");
  await ended;
  await app.close();
 });

 it("closes a session when audio frame sequence numbers are not contiguous",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,pool());
  await app.listen({host:"127.0.0.1",port:0});
  const address=app.server.address();
  if(!address||typeof address==="string")throw new Error("Test server did not bind a TCP port");
  const client=new WebSocket("ws://127.0.0.1:"+address.port+GABROO_REALTIME_PATH,[GABROO_REALTIME_SUBPROTOCOL,"ticket."+TICKET],{headers:{Origin:"http://localhost:8081"}});
  const connected=nextMessage(client);
  await new Promise<void>((resolve,reject)=>{client.once("open",resolve);client.once("error",reject);});
  await connected;
  await acceptSession(client);
  const accepted=nextMessage(client);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-sequence",type:"turn.start",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1}}));
  await accepted;
  const ended=new Promise<number>(resolve=>client.once("close",code=>resolve(code)));
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-sequence",type:"audio.frame",sequence:1,byte_length:4}));
  expect(await ended).toBe(1008);
  await app.close();
 });

 it("returns a learner-review transcript after recognition without submitting a conversation turn",async()=>{
  const received:{mimeType?:string;language?:string;audioBytes?:number}={};
  const provider={transcribe:async(input:{audio:Uint8Array;mimeType:string;language:string;signal:AbortSignal})=>{
   received.mimeType=input.mimeType;received.language=input.language;received.audioBytes=input.audio.byteLength;
   return {text:"ഹലോ, how are you?",languageDetected:"mixed" as const};
  }};
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,pool(),undefined,undefined,undefined,undefined,provider as any);
  await app.listen({host:"127.0.0.1",port:0});
  const address=app.server.address();
  if(!address||typeof address==="string")throw new Error("Test server did not bind a TCP port");
  const client=new WebSocket("ws://127.0.0.1:"+address.port+GABROO_REALTIME_PATH,[GABROO_REALTIME_SUBPROTOCOL,"ticket."+TICKET],{headers:{Origin:"http://localhost:8081"}});
  const connected=nextMessage(client);
  await new Promise<void>((resolve,reject)=>{client.once("open",resolve);client.once("error",reject);});
  await connected;
  await acceptSession(client);
  const accepted=nextMessage(client);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-stt",type:"turn.start",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1}}));
  await accepted;
  const pcm=Buffer.from([0,0,1,0,2,0,3,0]);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-stt",type:"audio.frame",sequence:0,byte_length:pcm.byteLength}));
  client.send(pcm);
  const transcript=nextMessage(client);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-stt",type:"turn.end"}));
  expect(await transcript).toMatchObject({type:"transcript.final",turn_id:"turn-stt",text:"ഹലോ, how are you?",language_detected:"mixed",review_required:true});
  expect(received).toMatchObject({mimeType:"audio/wav",language:"ml-en",audioBytes:52});
  const nextAccepted=nextMessage(client);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-after-stt",type:"turn.start",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1}}));
  expect(await nextAccepted).toMatchObject({type:"turn.accepted",turn_id:"turn-after-stt"});
  const closed=new Promise<void>(resolve=>client.once("close",()=>resolve()));
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,type:"session.stop"}));
  await closed;
  await app.close();
 });

 it("rejects an empty realtime turn before invoking speech recognition",async()=>{
  let recognitionCalls=0;
  const provider={transcribe:async()=>{recognitionCalls+=1;return {text:"unexpected",languageDetected:"en" as const};}};
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,pool(),undefined,undefined,undefined,undefined,provider as any);
  await app.listen({host:"127.0.0.1",port:0});
  const address=app.server.address();
  if(!address||typeof address==="string")throw new Error("Test server did not bind a TCP port");
  const client=new WebSocket("ws://127.0.0.1:"+address.port+GABROO_REALTIME_PATH,[GABROO_REALTIME_SUBPROTOCOL,"ticket."+TICKET],{headers:{Origin:"http://localhost:8081"}});
  const connected=nextMessage(client);
  await new Promise<void>((resolve,reject)=>{client.once("open",resolve);client.once("error",reject);});
  await connected;
  await acceptSession(client);
  const accepted=nextMessage(client);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-empty",type:"turn.start",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1}}));
  await accepted;
  const failed=nextMessage(client);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-empty",type:"turn.end"}));
  expect(await failed).toMatchObject({type:"turn.failed",turn_id:"turn-empty",code:"TURN_LIMIT"});
  expect(recognitionCalls).toBe(0);
  const closed=new Promise<void>(resolve=>client.once("close",()=>resolve()));
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,type:"session.stop"}));
  await closed;
  await app.close();
 });

 it("aborts in-flight speech recognition when the learner interrupts after turn.end",async()=>{
  let startedResolve!:()=>void;
  let abortedResolve!:()=>void;
  const started=new Promise<void>(resolve=>{startedResolve=resolve;});
  const aborted=new Promise<void>(resolve=>{abortedResolve=resolve;});
  const provider={transcribe:async(input:{audio:Uint8Array;mimeType:string;language:string;signal:AbortSignal})=>{
   startedResolve();
   return await new Promise<never>((_resolve,reject)=>{
    if(input.signal.aborted){abortedResolve();reject(new Error("aborted"));return;}
    input.signal.addEventListener("abort",()=>{abortedResolve();reject(new Error("aborted"));},{once:true});
   });
  }};
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,pool(),undefined,undefined,undefined,undefined,provider as any);
  await app.listen({host:"127.0.0.1",port:0});
  const address=app.server.address();
  if(!address||typeof address==="string")throw new Error("Test server did not bind a TCP port");
  const client=new WebSocket("ws://127.0.0.1:"+address.port+GABROO_REALTIME_PATH,[GABROO_REALTIME_SUBPROTOCOL,"ticket."+TICKET],{headers:{Origin:"http://localhost:8081"}});
  const connected=nextMessage(client);
  await new Promise<void>((resolve,reject)=>{client.once("open",resolve);client.once("error",reject);});
  await connected;
  await acceptSession(client);
  const accepted=nextMessage(client);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-interrupt",type:"turn.start",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1}}));
  await accepted;
  const pcm=Buffer.from([0,0,1,0,2,0,3,0]);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-interrupt",type:"audio.frame",sequence:0,byte_length:pcm.byteLength}));
  client.send(pcm);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-interrupt",type:"turn.end"}));
  await started;
  const secondTurnRejected=nextMessage(client);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-too-soon",type:"turn.start",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1}}));
  expect(await secondTurnRejected).toMatchObject({type:"turn.failed",turn_id:"turn-too-soon",code:"TURN_LIMIT"});
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-interrupt",type:"tutor.interrupt"}));
  await aborted;
  const closed=nextMessage(client);
  const ended=new Promise<void>(resolve=>client.once("close",()=>resolve()));
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,type:"session.stop"}));
  expect(await closed).toMatchObject({type:"session.closed",reason:"learner_stop"});
  await ended;
  await app.close();
 });
 it("aborts in-flight speech recognition and releases its lease during API shutdown",async()=>{
  let startedResolve!:()=>void;
  let abortedResolve!:()=>void;
  const started=new Promise<void>(resolve=>{startedResolve=resolve;});
  const aborted=new Promise<void>(resolve=>{abortedResolve=resolve;});
  const provider={transcribe:async(input:{audio:Uint8Array;mimeType:string;language:string;signal:AbortSignal})=>{
   startedResolve();
   return await new Promise<never>((_resolve,reject)=>{
    if(input.signal.aborted){abortedResolve();reject(new Error("aborted"));return;}
    input.signal.addEventListener("abort",()=>{abortedResolve();reject(new Error("aborted"));},{once:true});
   });
  }};
  const config=loadConfig({NODE_ENV:"test"});
  const database=pool();
  const app=await buildApp(config,async()=>true,database,undefined,undefined,undefined,undefined,provider as any);
  await app.listen({host:"127.0.0.1",port:0});
  const address=app.server.address();
  if(!address||typeof address==="string")throw new Error("Test server did not bind a TCP port");
  const client=new WebSocket("ws://127.0.0.1:"+address.port+GABROO_REALTIME_PATH,[GABROO_REALTIME_SUBPROTOCOL,"ticket."+TICKET],{headers:{Origin:"http://localhost:8081"}});
  const connected=nextMessage(client);
  await new Promise<void>((resolve,reject)=>{client.once("open",resolve);client.once("error",reject);});
  await connected;
  await acceptSession(client);
  const accepted=nextMessage(client);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-shutdown",type:"turn.start",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1}}));
  await accepted;
  const pcm=Buffer.from([0,0,1,0,2,0,3,0]);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-shutdown",type:"audio.frame",sequence:0,byte_length:pcm.byteLength}));
  client.send(pcm);
  client.send(JSON.stringify({protocol_version:1,session_id:SESSION_ID,turn_id:"turn-shutdown",type:"turn.end"}));
  await started;
  expect(database.reservationIsActive).toBe(true);
  const shutdownMessage=nextMessage(client);
  const clientClosed=new Promise<void>(resolve=>client.once("close",()=>resolve()));
  const shutdown=app.close();
  expect(await shutdownMessage).toMatchObject({protocol_version:1,session_id:SESSION_ID,type:"session.closed",reason:"server_shutdown"});
  await aborted;
  await clientClosed;
  await shutdown;
  expect(database.reservationIsActive).toBe(false);
 });


});
