import {afterEach,describe,expect,it,vi} from "vitest";
import {connectGabrooRealtimeSocket,createGabrooRealtimeFrame,openGabrooRealtimeSession,toGabrooRealtimeWebSocketUrl} from "./gabroo-realtime-transport";

describe("Gabroo realtime mobile transport helpers",()=>{
 it("converts HTTPS API origins to secure WebSocket URLs",()=>{
  expect(toGabrooRealtimeWebSocketUrl("https://api.example.com/")).toBe("wss://api.example.com/api/v1/gabroo/realtime/connect");
 });
 it("preserves a configured API path prefix and converts local HTTP for development",()=>{
  expect(toGabrooRealtimeWebSocketUrl("http://10.0.2.2:4000/gabenglish")).toBe("ws://10.0.2.2:4000/gabenglish/api/v1/gabroo/realtime/connect");
 });
 it("rejects non-HTTP API URLs",()=>{
  expect(()=>toGabrooRealtimeWebSocketUrl("file:///tmp/api")).toThrow("HTTP(S)");
 });
 it("creates exact-length frame metadata and an isolated binary payload",()=>{
  const source=new Uint8Array([1,2,3,4]);
  const frame=createGabrooRealtimeFrame("turn-1","session-1",3,source);
  source[0]=99;
  expect(frame.metadata).toMatchObject({protocol_version:1,session_id:"session-1",turn_id:"turn-1",type:"audio.frame",sequence:3,byte_length:4});
  expect(Array.from(new Uint8Array(frame.binary))).toEqual([1,2,3,4]);
 });
 it("rejects empty, oversized and invalid-sequence frames",()=>{
  expect(()=>createGabrooRealtimeFrame("turn-1","session-1",0,new Uint8Array())).toThrow("empty or exceeds");
  expect(()=>createGabrooRealtimeFrame("turn-1","session-1",-1,new Uint8Array([1]))).toThrow("sequence");
  expect(()=>createGabrooRealtimeFrame("turn-1","session-1",0,new Uint8Array(64*1024+1))).toThrow("empty or exceeds");
 });


 it("connects the bounded PCM sender to ordered WebSocket frames",async()=>{
  const sent:Array<string|ArrayBuffer>=[];
  class MockSocket{
   static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
   readyState=1;bufferedAmount=0;
   onopen:(()=>void)|null=null;onmessage:((event:{data:string})=>void)|null=null;
   onerror:(()=>void)|null=null;onclose:((event:{code:number;reason:string})=>void)|null=null;
   constructor(readonly url:string,readonly protocols:string[]){}
   send(value:string|ArrayBuffer){sent.push(value);}
   close(){this.readyState=3;}
  }
  vi.stubGlobal("WebSocket",Object.assign(MockSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3}));
  const connection=connectGabrooRealtimeSocket({
   apiBaseUrl:"https://api.example.com",sessionId:"session-test",connectionTicket:"b".repeat(64)
  });
  expect(()=>connection.startTurn("turn-test",{codec:"pcm_s16le",sample_rate_hz:16_000,channels:1})).toThrow("not been accepted");
  connection.socket.onopen?.(new Event("open"));
  connection.socket.onmessage?.({data:JSON.stringify({protocol_version:1,session_id:"session-test",type:"session.accepted",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1},max_frame_bytes:65536,max_turn_ms:120000})} as MessageEvent);
  expect(()=>connection.createAudioSender("turn-test")).toThrow("not active");
  connection.startTurn("turn-test",{codec:"pcm_s16le",sample_rate_hz:16_000,channels:1});
  const sender=connection.createAudioSender("turn-test");
  const samples=new Float32Array(1_600);
  const data=samples.buffer.slice(samples.byteOffset,samples.byteOffset+samples.byteLength);
  await sender.enqueue({data,encoding:"float32",sampleRate:16_000,channels:1});
  const frameMessages=sent.filter(value=>typeof value==="string").map(value=>JSON.parse(value as string)).filter(value=>value.type==="audio.frame");
  expect(frameMessages.map(value=>value.sequence)).toEqual([0]);
  expect(sent.filter(value=>value instanceof ArrayBuffer)).toHaveLength(1);
  expect(sender.nextSequence).toBe(1);
  let drained=false;
  await connection.finishTurn("turn-test",{finish:async()=>{drained=true;}});
  const endMessage=sent.filter(value=>typeof value==="string").map(value=>JSON.parse(value as string)).find(value=>value.type==="turn.end");
  expect(drained).toBe(true);
  expect(endMessage).toMatchObject({turn_id:"turn-test",type:"turn.end"});
  connection.close();
 });

 it("revokes realtime send permission after the server closes or interrupts a session",()=>{
  const sent:string[]=[];
  class MockSocket{
   static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
   readyState=1;bufferedAmount=0;
   onopen:(()=>void)|null=null;onmessage:((event:{data:string})=>void)|null=null;
   onerror:(()=>void)|null=null;onclose:((event:{code:number;reason:string})=>void)|null=null;
   constructor(readonly url:string,readonly protocols:string[]){}
   send(value:string|ArrayBuffer){if(typeof value==="string")sent.push(value);}
   close(){this.readyState=3;}
  }
  vi.stubGlobal("WebSocket",Object.assign(MockSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3}));
  const connection=connectGabrooRealtimeSocket({apiBaseUrl:"https://api.example.com",sessionId:"session-test",connectionTicket:"d".repeat(64)});
  const accepted={protocol_version:1,session_id:"session-test",type:"session.accepted",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1},max_frame_bytes:65536,max_turn_ms:120000};
  connection.socket.onmessage?.({data:JSON.stringify(accepted)} as MessageEvent);
  connection.startTurn("turn-test",{codec:"pcm_s16le",sample_rate_hz:16000,channels:1});
  connection.socket.onmessage?.({data:JSON.stringify({protocol_version:1,session_id:"session-test",type:"session.closed",reason:"learner_stop"})} as MessageEvent);
  expect(()=>connection.startTurn("turn-next",{codec:"pcm_s16le",sample_rate_hz:16000,channels:1})).toThrow("not been accepted");
  expect(sent.map(value=>JSON.parse(value).type)).toEqual(["turn.start"]);
  connection.close();
 });

 it("revokes the active turn when the server closes an idle session by timeout",()=>{
  const sent:string[]=[];
  const received:string[]=[];
  class MockSocket{
   static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
   readyState=1;bufferedAmount=0;
   onopen:(()=>void)|null=null;onmessage:((event:{data:string})=>void)|null=null;
   onerror:(()=>void)|null=null;onclose:((event:{code:number;reason:string})=>void)|null=null;
   constructor(readonly url:string,readonly protocols:string[]){}
   send(value:string|ArrayBuffer){if(typeof value==="string")sent.push(value);}
   close(){this.readyState=3;}
  }
  vi.stubGlobal("WebSocket",Object.assign(MockSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3}));
  const connection=connectGabrooRealtimeSocket({
   apiBaseUrl:"https://api.example.com",sessionId:"session-timeout",connectionTicket:"8".repeat(64),
   callbacks:{onMessage:message=>received.push(message.type)}
  });
  connection.socket.onmessage?.({data:JSON.stringify({
   protocol_version:1,session_id:"session-timeout",type:"session.accepted",
   audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1},max_frame_bytes:65536,max_turn_ms:120000
  })} as MessageEvent);
  connection.startTurn("turn-before-timeout",{codec:"pcm_s16le",sample_rate_hz:16000,channels:1});
  connection.socket.onmessage?.({data:JSON.stringify({
   protocol_version:1,session_id:"session-timeout",type:"session.closed",reason:"timeout"
  })} as MessageEvent);
  expect(received).toEqual(["session.accepted","session.closed"]);
  expect(()=>connection.startTurn("turn-after-timeout",{codec:"pcm_s16le",sample_rate_hz:16000,channels:1})).toThrow("not been accepted");
  expect(sent.map(value=>JSON.parse(value).type)).toEqual(["turn.start"]);
  connection.close();
 });

 it("closes the turn audio sender on learner interruption and blocks later microphone buffers",async()=>{
  class MockSocket{
   static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
   readyState=1;bufferedAmount=0;
   onopen:(()=>void)|null=null;onmessage:((event:{data:string})=>void)|null=null;
   onerror:(()=>void)|null=null;onclose:((event:{code:number;reason:string})=>void)|null=null;
   constructor(readonly url:string,readonly protocols:string[]){}
   send(_value:string|ArrayBuffer){}
   close(){this.readyState=3;}
  }
  vi.stubGlobal("WebSocket",Object.assign(MockSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3}));
  const connection=connectGabrooRealtimeSocket({apiBaseUrl:"https://api.example.com",sessionId:"session-audio-cancel",connectionTicket:"a".repeat(64)});
  connection.socket.onmessage?.({data:JSON.stringify({
   protocol_version:1,session_id:"session-audio-cancel",type:"session.accepted",
   audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1},max_frame_bytes:65536,max_turn_ms:120000
  })} as MessageEvent);
  connection.startTurn("turn-audio-cancel",{codec:"pcm_s16le",sample_rate_hz:16000,channels:1});
  const sender=connection.createAudioSender("turn-audio-cancel");
  const samples=new Float32Array(1600);
  await sender.enqueue({data:samples.buffer,encoding:"float32",sampleRate:16000,channels:1});
  expect(sender.isClosed).toBe(false);
  connection.interrupt("turn-audio-cancel");
  expect(sender.isClosed).toBe(true);
  await expect(sender.enqueue({data:samples.buffer,encoding:"float32",sampleRate:16000,channels:1})).rejects.toThrow(/closed: learner_interrupt/);
  connection.close();
 });

 it("closes registered audio senders on server turn completion and failure",async()=>{
  for(const terminalType of ["turn.completed","turn.failed"] as const){
   class MockSocket{
    static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
    readyState=1;bufferedAmount=0;
    onopen:(()=>void)|null=null;onmessage:((event:{data:string})=>void)|null=null;
    onerror:(()=>void)|null=null;onclose:((event:{code:number;reason:string})=>void)|null=null;
    constructor(readonly url:string,readonly protocols:string[]){}
    send(_value:string|ArrayBuffer){}
    close(){this.readyState=3;}
   }
   vi.stubGlobal("WebSocket",Object.assign(MockSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3}));
   const sessionId="session-server-terminal";
   const turnId="turn-server-terminal";
   const connection=connectGabrooRealtimeSocket({apiBaseUrl:"https://api.example.com",sessionId,connectionTicket:"b".repeat(64)});
   connection.socket.onmessage?.({data:JSON.stringify({
    protocol_version:1,session_id:sessionId,type:"session.accepted",
    audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1},max_frame_bytes:65536,max_turn_ms:120000
   })} as MessageEvent);
   connection.startTurn(turnId,{codec:"pcm_s16le",sample_rate_hz:16000,channels:1});
   const sender=connection.createAudioSender(turnId);
   const samples=new Float32Array(1600);
   await sender.enqueue({data:samples.buffer,encoding:"float32",sampleRate:16000,channels:1});
   const terminal=terminalType==="turn.completed"
    ?{protocol_version:1,session_id:sessionId,turn_id:turnId,type:terminalType}
    :{protocol_version:1,session_id:sessionId,turn_id:turnId,type:terminalType,code:"RECOGNITION_FAILED",message:"Try again"};
   connection.socket.onmessage?.({data:JSON.stringify(terminal)} as MessageEvent);
   expect(sender.isClosed).toBe(true);
   await expect(sender.enqueue({data:samples.buffer,encoding:"float32",sampleRate:16000,channels:1})).rejects.toThrow(/closed: turn_completed/);
   connection.close();
   vi.unstubAllGlobals();
  }
 });

 it("revokes accepted session and active turn immediately on an unexpected socket close",()=>{
  class MockSocket{
   static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
   readyState=1;bufferedAmount=0;
   onopen:(()=>void)|null=null;onmessage:((event:{data:string})=>void)|null=null;
   onerror:(()=>void)|null=null;onclose:((event:{code:number;reason:string})=>void)|null=null;
   constructor(readonly url:string,readonly protocols:string[]){}
   send(_value:string|ArrayBuffer){}
   close(){this.readyState=3;}
  }
  vi.stubGlobal("WebSocket",Object.assign(MockSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3}));
  const connection=connectGabrooRealtimeSocket({apiBaseUrl:"https://api.example.com",sessionId:"session-network-loss",connectionTicket:"f".repeat(64)});
  connection.socket.onmessage?.({data:JSON.stringify({
   protocol_version:1,session_id:"session-network-loss",type:"session.accepted",
   audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1},max_frame_bytes:65536,max_turn_ms:120000
  })} as MessageEvent);
  connection.startTurn("turn-interrupted-by-network", {codec:"pcm_s16le",sample_rate_hz:16000,channels:1});
  // Simulate an abnormal remote close before a session.closed protocol event.
  connection.socket.onclose?.({code:1006,reason:"network_lost"} as CloseEvent);
  expect(()=>connection.startTurn("turn-after-network-loss",{codec:"pcm_s16le",sample_rate_hz:16000,channels:1})).toThrow("not been accepted");
  expect(()=>connection.sendAudioFrame("turn-interrupted-by-network",0,new Uint8Array([1,2]))).toThrow("not active");
  connection.close();
 });

 it("allows only one active voice turn and releases it on a terminal turn event",()=>{
  const sent:string[]=[];
  class MockSocket{
   static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
   readyState=1;bufferedAmount=0;
   onopen:(()=>void)|null=null;onmessage:((event:{data:string})=>void)|null=null;
   onerror:(()=>void)|null=null;onclose:((event:{code:number;reason:string})=>void)|null=null;
   constructor(readonly url:string,readonly protocols:string[]){}
   send(value:string|ArrayBuffer){if(typeof value==="string")sent.push(value);}
   close(){this.readyState=3;}
  }
  vi.stubGlobal("WebSocket",Object.assign(MockSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3}));
  const connection=connectGabrooRealtimeSocket({apiBaseUrl:"https://api.example.com",sessionId:"session-test",connectionTicket:"e".repeat(64)});
  const accepted={protocol_version:1,session_id:"session-test",type:"session.accepted",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1},max_frame_bytes:65536,max_turn_ms:120000};
  connection.socket.onmessage?.({data:JSON.stringify(accepted)} as MessageEvent);
  const audio={codec:"pcm_s16le" as const,sample_rate_hz:16000 as const,channels:1 as const};
  connection.startTurn("turn-one",audio);
  expect(()=>connection.startTurn("turn-two",audio)).toThrow("already active");
  expect(()=>connection.sendAudioFrame("turn-two",0,new Uint8Array([1,2]))).toThrow("not active");
  connection.socket.onmessage?.({data:JSON.stringify({protocol_version:1,session_id:"session-test",turn_id:"turn-one",type:"turn.failed",code:"RECOGNITION_FAILED",message:"Try again"})} as MessageEvent);
  connection.startTurn("turn-two",audio);
  expect(sent.map(value=>JSON.parse(value).type)).toEqual(["turn.start","turn.start"]);
  connection.close();
 });

 it("rejects stale turn completion before draining queued audio",async()=>{
  const sent:string[]=[];
  class MockSocket{
   static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
   readyState=1;bufferedAmount=0;
   onopen:(()=>void)|null=null;onmessage:((event:{data:string})=>void)|null=null;
   onerror:(()=>void)|null=null;onclose:((event:{code:number;reason:string})=>void)|null=null;
   constructor(readonly url:string,readonly protocols:string[]){}
   send(value:string|ArrayBuffer){if(typeof value==="string")sent.push(value);}
   close(){this.readyState=3;}
  }
  vi.stubGlobal("WebSocket",Object.assign(MockSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3}));
  const connection=connectGabrooRealtimeSocket({apiBaseUrl:"https://api.example.com",sessionId:"session-test",connectionTicket:"f".repeat(64)});
  let drained=false;
  await expect(connection.finishTurn("stale-turn",{finish:async()=>{drained=true;}})).rejects.toThrow("not active");
  expect(drained).toBe(false);
  expect(sent).toEqual([]);
  expect(connection.socket.readyState).toBe(1);
  connection.close();
 });

 it("does not end a turn interrupted while audio is draining",async()=>{
  const sent:string[]=[];
  class MockSocket{
   static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
   readyState=1;bufferedAmount=0;
   onopen:(()=>void)|null=null;onmessage:((event:{data:string})=>void)|null=null;
   onerror:(()=>void)|null=null;onclose:((event:{code:number;reason:string})=>void)|null=null;
   constructor(readonly url:string,readonly protocols:string[]){}
   send(value:string|ArrayBuffer){if(typeof value==="string")sent.push(value);}
   close(){this.readyState=3;}
  }
  vi.stubGlobal("WebSocket",Object.assign(MockSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3}));
  const connection=connectGabrooRealtimeSocket({apiBaseUrl:"https://api.example.com",sessionId:"session-test",connectionTicket:"9".repeat(64)});
  connection.socket.onmessage?.({data:JSON.stringify({protocol_version:1,session_id:"session-test",type:"session.accepted",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1},max_frame_bytes:65536,max_turn_ms:120000})} as MessageEvent);
  connection.startTurn("turn-active",{codec:"pcm_s16le",sample_rate_hz:16000,channels:1});
  let releaseDrain!:()=>void;
  const drain=new Promise<void>(resolve=>{releaseDrain=resolve;});
  const finishing=connection.finishTurn("turn-active",{finish:()=>drain});
  await Promise.resolve();
  connection.interrupt("turn-active");
  releaseDrain();
  await expect(finishing).rejects.toThrow("no longer active");
  const types=sent.map(value=>JSON.parse(value).type);
  expect(types).toContain("tutor.interrupt");
  expect(types).not.toContain("turn.end");
  expect(connection.socket.readyState).toBe(1);
  connection.startTurn("turn-after-interrupt",{codec:"pcm_s16le",sample_rate_hz:16000,channels:1});
  expect(sent.map(value=>JSON.parse(value).type)).toEqual(["turn.start","tutor.interrupt","turn.start"]);
  connection.close();
 });

 it("does not send turn.end when audio draining fails",async()=>{
  const sent:string[]=[];
  class MockSocket{
   static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
   readyState=1;bufferedAmount=0;
   onopen:(()=>void)|null=null;onmessage:((event:{data:string})=>void)|null=null;
   onerror:(()=>void)|null=null;onclose:((event:{code:number;reason:string})=>void)|null=null;
   constructor(readonly url:string,readonly protocols:string[]){}
   send(value:string|ArrayBuffer){if(typeof value==="string")sent.push(value);}
   close(){this.readyState=3;}
  }
  vi.stubGlobal("WebSocket",Object.assign(MockSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3}));
  const connection=connectGabrooRealtimeSocket({apiBaseUrl:"https://api.example.com",sessionId:"session-test",connectionTicket:"c".repeat(64)});
  connection.socket.onmessage?.({data:JSON.stringify({protocol_version:1,session_id:"session-test",type:"session.accepted",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1},max_frame_bytes:65536,max_turn_ms:120000})} as MessageEvent);
  connection.startTurn("turn-test",{codec:"pcm_s16le",sample_rate_hz:16000,channels:1});
  await expect(connection.finishTurn("turn-test",{finish:async()=>{throw new Error("audio drain failed");}})).rejects.toThrow(/audio drain failed/);
  expect(sent.map(value=>JSON.parse(value).type)).not.toContain("turn.end");
 });
 
 it("treats repeated session stop calls as an idempotent terminal action",()=>{
  const sent:string[]=[];
  class MockSocket{
   static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
   readyState=1;bufferedAmount=0;
   onopen:(()=>void)|null=null;onmessage:((event:{data:string})=>void)|null=null;
   onerror:(()=>void)|null=null;onclose:((event:{code:number;reason:string})=>void)|null=null;
   constructor(readonly url:string,readonly protocols:string[]){}
   send(value:string|ArrayBuffer){if(typeof value==="string")sent.push(value);}
   close(){this.readyState=3;}
  }
  vi.stubGlobal("WebSocket",Object.assign(MockSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3}));
  const connection=connectGabrooRealtimeSocket({apiBaseUrl:"https://api.example.com",sessionId:"session-stop-repeat",connectionTicket:"6".repeat(64)});
  connection.socket.onmessage?.({data:JSON.stringify({
   protocol_version:1,session_id:"session-stop-repeat",type:"session.accepted",
   audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1},max_frame_bytes:65536,max_turn_ms:120000
  })} as MessageEvent);
  expect(()=>{connection.stop();connection.stop();}).not.toThrow();
  expect(sent.map(value=>JSON.parse(value).type)).toEqual(["session.stop"]);
  connection.close();
 });

 it("revokes local turn permission immediately when the learner stops a session",()=>{
  const sent:string[]=[];
  class MockSocket{
   static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
   readyState=1;bufferedAmount=0;
   onopen:(()=>void)|null=null;onmessage:((event:{data:string})=>void)|null=null;
   onerror:(()=>void)|null=null;onclose:((event:{code:number;reason:string})=>void)|null=null;
   constructor(readonly url:string,readonly protocols:string[]){}
   send(value:string|ArrayBuffer){if(typeof value==="string")sent.push(value);}
   close(){this.readyState=3;}
  }
  vi.stubGlobal("WebSocket",Object.assign(MockSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3}));
  const connection=connectGabrooRealtimeSocket({apiBaseUrl:"https://api.example.com",sessionId:"session-stop",connectionTicket:"7".repeat(64)});
  connection.socket.onmessage?.({data:JSON.stringify({
   protocol_version:1,session_id:"session-stop",type:"session.accepted",
   audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1},max_frame_bytes:65536,max_turn_ms:120000
  })} as MessageEvent);
  connection.startTurn("turn-before-stop",{codec:"pcm_s16le",sample_rate_hz:16000,channels:1});
  connection.stop();
  expect(()=>connection.startTurn("turn-after-stop",{codec:"pcm_s16le",sample_rate_hz:16000,channels:1})).toThrow("not been accepted");
  expect(sent.map(value=>JSON.parse(value).type)).toEqual(["turn.start","session.stop"]);
  connection.close();
 });

 it("rejects an expired ticket before opening a WebSocket",async()=>{
  const constructor=vi.fn();
  vi.stubGlobal("WebSocket",constructor);
  vi.stubEnv("EXPO_PUBLIC_API_BASE_URL","https://api.example.com");
  await expect(openGabrooRealtimeSession({
   consentGranted:true,
   ticketProvider:async()=>({
    session_id:"00000000-0000-4000-8000-000000000002",
    connection_ticket:"a".repeat(64),
    expires_at:"2026-11-30T23:59:59.999Z",
    expires_in_seconds:60,
    single_use:true,
    transport:"websocket_handshake_pending"
   })
  })).rejects.toThrow("Invalid realtime session ticket.");
  expect(constructor).not.toHaveBeenCalled();
 });
 afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
 it("uses the one-use ticket and waits for server session confirmation",async()=>{
  const sent:string[]=[];
  class MockWebSocket{
   static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
   readyState=0;
   onopen:(()=>void)|null=null;
   onmessage:((event:{data:string})=>void)|null=null;
   onerror:(()=>void)|null=null;
   onclose:((event:{code:number;reason:string})=>void)|null=null;
   constructor(readonly url:string,readonly protocols:string[]){}
   send(value:string|ArrayBuffer){sent.push(typeof value==="string"?value:"binary");}
   close(code=1000,reason=""){this.readyState=3;this.onclose?.({code,reason});}
   open(){
    this.readyState=1;this.onopen?.();
    this.onmessage?.({data:JSON.stringify({protocol_version:1,session_id:"00000000-0000-4000-8000-000000000002",type:"session.connected"})});
   }
   accept(){
    this.onmessage?.({data:JSON.stringify({protocol_version:1,session_id:"00000000-0000-4000-8000-000000000002",type:"session.accepted",audio:{codec:"pcm_s16le",sample_rate_hz:16000,channels:1},max_frame_bytes:65536,max_turn_ms:120000})});
   }
  }
  let instance:MockWebSocket|undefined;
  class CapturingWebSocket extends MockWebSocket{
   constructor(url:string,protocols:string[]){super(url,protocols);instance=this;}
  }
  vi.stubGlobal("WebSocket",Object.assign(CapturingWebSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3}));
  vi.stubEnv("EXPO_PUBLIC_API_BASE_URL","https://api.example.com");
  const connected=openGabrooRealtimeSession({
   consentGranted:true,
   ticketProvider:async()=>({session_id:"00000000-0000-4000-8000-000000000002",connection_ticket:"a".repeat(64),expires_at:new Date(Date.now()+60_000).toISOString(),expires_in_seconds:60,single_use:true,transport:"websocket_handshake_pending"})
  });
  await Promise.resolve();
  instance?.open();
  let resolved=false;
  void connected.then(()=>{resolved=true;});
  await Promise.resolve();
  expect(resolved).toBe(false);
  instance?.accept();
  const session=await connected;
  expect(resolved).toBe(true);
  expect(instance?.url).toBe("wss://api.example.com/api/v1/gabroo/realtime/connect");
  expect(instance?.protocols).toEqual(["gabroo.v1","ticket."+"a".repeat(64)]);
  expect(sent).toHaveLength(1);
  expect(JSON.parse(sent[0])).toMatchObject({session_id:"00000000-0000-4000-8000-000000000002",type:"session.ready"});
  session.close();
 });
});
