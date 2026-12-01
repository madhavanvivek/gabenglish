import {createGabrooRealtimeAudioSender,type GabrooRealtimeAudioSenderOptions} from "./gabroo-realtime-audio-sender";
import {GABROO_REALTIME_MAX_AUDIO_FRAME_BYTES,GABROO_REALTIME_PROTOCOL_VERSION,gabrooRealtimeServerMessageSchema,type GabrooRealtimeAudioFormat,type GabrooRealtimeServerMessage} from "@gabenglish/contracts";


export const GABROO_REALTIME_CONNECT_PATH="/api/v1/gabroo/realtime/connect";

export function toGabrooRealtimeWebSocketUrl(apiBaseUrl:string){
 let url:URL;
 try{url=new URL(apiBaseUrl);}catch{throw new Error("Gabenglish API URL is invalid.");}
 if(url.protocol==="https:")url.protocol="wss:";
 else if(url.protocol==="http:")url.protocol="ws:";
 else throw new Error("Gabroo realtime voice requires an HTTP(S) API URL.");
 url.pathname=url.pathname.replace(/\/$/,"")+GABROO_REALTIME_CONNECT_PATH;
 url.search="";
 url.hash="";
 return url.toString();
}

export function createGabrooRealtimeFrame(turnId:string,sessionId:string,sequence:number,payload:Uint8Array){
 if(!turnId.trim()||!sessionId.trim())throw new Error("A session and turn ID are required.");
 if(!Number.isSafeInteger(sequence)||sequence<0)throw new Error("Audio frame sequence must be a non-negative integer.");
 if(!(payload instanceof Uint8Array)||payload.byteLength===0||payload.byteLength>GABROO_REALTIME_MAX_AUDIO_FRAME_BYTES)throw new Error("Audio frame is empty or exceeds the transport limit.");
 const metadata={protocol_version:GABROO_REALTIME_PROTOCOL_VERSION,session_id:sessionId,turn_id:turnId,type:"audio.frame" as const,sequence,byte_length:payload.byteLength};
 const bytes=payload.slice();
 return {metadata,binary:bytes.buffer as ArrayBuffer};
}

export type GabrooRealtimeSocketCallbacks={
 onOpen?:()=>void;
 onMessage?:(message:GabrooRealtimeServerMessage)=>void;
 onInvalidMessage?:()=>void;
 onError?:()=>void;
 onClose?:(code:number,reason:string)=>void;
};

export function connectGabrooRealtimeSocket(input:{
 apiBaseUrl:string;
 sessionId:string;
 connectionTicket:string;
 callbacks?:GabrooRealtimeSocketCallbacks;
}){
 if(!input.sessionId.trim()||!/^[0-9a-f]{64}$/.test(input.connectionTicket))throw new Error("A valid realtime session ticket is required.");
 const url=toGabrooRealtimeWebSocketUrl(input.apiBaseUrl);
 const socket=new WebSocket(url,["gabroo.v1","ticket."+input.connectionTicket]);
 let sessionAccepted=false;
 let activeTurnId:string|undefined;
 const audioSendersByTurn=new Map<string,Set<{close:(reason?:string)=>void}>>();
 const closeAudioSenders=(reason:string,turnId?:string)=>{
  const entries=turnId?[...audioSendersByTurn.entries()].filter(([id])=>id===turnId):[...audioSendersByTurn.entries()];
  for(const [id,senders] of entries){
   for(const sender of senders)sender.close(reason);
   audioSendersByTurn.delete(id);
  }
 };
 socket.onopen=()=>{
  socket.send(JSON.stringify({protocol_version:GABROO_REALTIME_PROTOCOL_VERSION,session_id:input.sessionId,type:"session.ready"}));
  input.callbacks?.onOpen?.();
 };
 socket.onmessage=event=>{
  let payload:unknown;
  try{payload=JSON.parse(String(event.data));}catch{input.callbacks?.onInvalidMessage?.();socket.close(1008,"invalid_server_message");return;}
  const parsed=gabrooRealtimeServerMessageSchema.safeParse(payload);
  if(!parsed.success||parsed.data.session_id!==input.sessionId){input.callbacks?.onInvalidMessage?.();socket.close(1008,"invalid_server_message");return;}
  if(parsed.data.type==="session.accepted")sessionAccepted=true;
  if(parsed.data.type==="session.closed"||parsed.data.type==="session.interrupted"){
   sessionAccepted=false;activeTurnId=undefined;closeAudioSenders("session_ended");
  }
  if((parsed.data.type==="turn.completed"||parsed.data.type==="turn.failed")&&activeTurnId===parsed.data.turn_id){
   closeAudioSenders("turn_completed",parsed.data.turn_id);activeTurnId=undefined;
  }
  input.callbacks?.onMessage?.(parsed.data);
 };
 socket.onerror=()=>input.callbacks?.onError?.();
 socket.onclose=event=>{
  // A network loss can terminate the socket without a protocol-level
  // session.closed message. Revoke all local send permissions immediately.
  sessionAccepted=false;
  activeTurnId=undefined;
  closeAudioSenders("socket_closed");
  input.callbacks?.onClose?.(event.code,event.reason);
 };
 const sendControl=(message:Record<string,unknown>)=>{
  if(socket.readyState!==WebSocket.OPEN)throw new Error("Gabroo realtime connection is not open.");
  if(!sessionAccepted)throw new Error("Gabroo realtime session has not been accepted by the server.");
  socket.send(JSON.stringify({protocol_version:GABROO_REALTIME_PROTOCOL_VERSION,session_id:input.sessionId,...message}));
 };
 return {
  socket,
  startTurn(turnId:string,audio:GabrooRealtimeAudioFormat){
   if(!turnId.trim())throw new Error("A turn ID is required.");
   if(activeTurnId)throw new Error("A Gabroo voice turn is already active.");
   sendControl({type:"turn.start",turn_id:turnId,audio});
   activeTurnId=turnId;
  },
  sendAudioFrame(turnId:string,sequence:number,payload:Uint8Array){
   if(activeTurnId!==turnId)throw new Error("This Gabroo voice turn is not active.");
   const frame=createGabrooRealtimeFrame(turnId,input.sessionId,sequence,payload);
   sendControl(frame.metadata);
   if(socket.readyState!==WebSocket.OPEN)throw new Error("Gabroo realtime connection closed before the audio frame payload.");
   socket.send(frame.binary);
  },
  endTurn(turnId:string){
   if(activeTurnId!==turnId)throw new Error("This Gabroo voice turn is not active.");
   sendControl({type:"turn.end",turn_id:turnId});
  },
  async finishTurn(turnId:string,sender:{finish:()=>Promise<void>}){
   if(!turnId.trim())throw new Error("A turn ID is required to finish Gabroo audio.");
   if(activeTurnId!==turnId)throw new Error("This Gabroo voice turn is not active.");
   if(socket.readyState!==WebSocket.OPEN||!sessionAccepted)throw new Error("Gabroo realtime session is not ready to finish audio.");
   try{
    await sender.finish();
   }catch(error){
    // A failed drain means accepted audio may be missing; retire this socket so
    // the server cannot mistake a partial turn for a complete learner utterance.
    try{socket.close(1011,"audio_drain_failed");}catch{}
    throw error;
   }
   // Interruption/terminal events are expected cancellation paths, not transport
   // failures. Recheck ownership after draining so stale completion cannot end
   // a newer turn, while preserving the still-usable session socket.
   if(activeTurnId!==turnId)throw new Error("This Gabroo voice turn is no longer active.");
   sendControl({type:"turn.end",turn_id:turnId});
  },
  interrupt(turnId:string){
   if(activeTurnId!==turnId)return;
   sendControl({type:"tutor.interrupt",turn_id:turnId});
   closeAudioSenders("learner_interrupt",turnId);
   activeTurnId=undefined;
  },
  stop(){
   // A repeated UI stop tap or a late stop after server closure is harmless.
   if(!sessionAccepted||socket.readyState!==WebSocket.OPEN)return;
   sendControl({type:"session.stop"});
   closeAudioSenders("session_stopped");
   // Revoke local send permission immediately; do not allow a new turn to race
   // the server's terminal session.closed acknowledgement.
   sessionAccepted=false;
   activeTurnId=undefined;
  },
  createAudioSender(turnId:string,limits?:Pick<GabrooRealtimeAudioSenderOptions,"maxQueuedBytes"|"highWaterBytes"|"lowWaterBytes"|"drainTimeoutMs">){
   if(!turnId.trim())throw new Error("A turn ID is required for audio capture.");
   return createGabrooRealtimeAudioSender({
    ...limits,
    sendFrame:(sequence,payload)=>this.sendAudioFrame(turnId,sequence,payload),
    getBufferedAmount:()=>socket.bufferedAmount,
    isOpen:()=>socket.readyState===WebSocket.OPEN&&sessionAccepted&&activeTurnId===turnId
   });
   const sender=createGabrooRealtimeAudioSender({
    ...limits,
    sendFrame:(sequence,payload)=>this.sendAudioFrame(turnId,sequence,payload),
    getBufferedAmount:()=>socket.bufferedAmount,
    isOpen:()=>socket.readyState===WebSocket.OPEN&&sessionAccepted&&activeTurnId===turnId
   });
   const registered=audioSendersByTurn.get(turnId)??new Set();
   registered.add(sender);
   audioSendersByTurn.set(turnId,registered);
   return sender;
  },
  close(){closeAudioSenders("learner_stop");socket.close(1000,"learner_stop");}
 };
}

/**
 * Obtain the authenticated, consent-gated one-use ticket and resolve only after
 * the server accepts the session after the client sends `session.ready`.
 * The initial socket-open/connected event is not sufficient: callers only
 * receive a usable transport after `session.accepted`. This opens no microphone
 * and deliberately leaves audio capture to a separately validated native
 * streaming adapter.
 */
export async function openGabrooRealtimeSession(input:{
 consentGranted:true;
 ticketProvider:()=>Promise<{session_id:string;connection_ticket:string}>;
 callbacks?:GabrooRealtimeSocketCallbacks;
}){
 if(input.consentGranted!==true)throw new Error("Explicit learner consent is required.");
 const configuredApiBaseUrl=process.env.EXPO_PUBLIC_API_BASE_URL?.trim()??"";
 const apiBaseUrl=configuredApiBaseUrl.endsWith("/")?configuredApiBaseUrl.slice(0,-1):configuredApiBaseUrl;
 if(!apiBaseUrl)throw new Error("The Gabenglish API is not configured.");
 const ticket=await input.ticketProvider();
 return await new Promise<ReturnType<typeof connectGabrooRealtimeSocket>>((resolve,reject)=>{
  let settled=false;
  let timeout:ReturnType<typeof setTimeout>|undefined;
  let connection:ReturnType<typeof connectGabrooRealtimeSocket>|undefined;
  const fail=(message:string)=>{
   if(settled)return;
   settled=true;
   if(timeout)clearTimeout(timeout);
   try{connection?.close();}catch{}
   reject(new Error(message));
  };
  try{
   connection=connectGabrooRealtimeSocket({
    apiBaseUrl,sessionId:ticket.session_id,connectionTicket:ticket.connection_ticket,
    callbacks:{
     onOpen:()=>input.callbacks?.onOpen?.(),
     onMessage:message=>{
      if(message.type==="session.accepted"&&!settled&&connection){settled=true;if(timeout)clearTimeout(timeout);resolve(connection);}
      input.callbacks?.onMessage?.(message);
     },
     onInvalidMessage:()=>{input.callbacks?.onInvalidMessage?.();fail("Gabroo returned an invalid realtime message.");},
     onError:()=>{input.callbacks?.onError?.();fail("Could not establish the Gabroo realtime connection.");},
     onClose:(code,reason)=>{
      input.callbacks?.onClose?.(code,reason);
      if(!settled)fail("Gabroo realtime connection closed before it was ready.");
     }
    }
   });
   timeout=setTimeout(()=>fail("Gabroo realtime connection timed out. Please try again."),12_000);
  }catch(error){fail(error instanceof Error?error.message:"Could not open Gabroo realtime session.");}
 });
}
