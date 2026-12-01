import {describe,it,expect} from "vitest";
import {advanceGabrooRealtimeHandshake,createGabrooRealtimeReservationRelease,createGabrooRealtimeTimeoutCloser,getGabrooRealtimeTimeoutReason,hasGabrooRealtimeSessionExpired,parseGabrooRealtimeUpgrade,pcm16MonoToWav,GABROO_REALTIME_PATH,GABROO_REALTIME_SUBPROTOCOL} from "./gabroo-realtime-websocket.js";

function request(input:{url?:string;origin?:string;protocols?:string}={}){
 return {
  url:input.url??GABROO_REALTIME_PATH,
  headers:{
   ...(input.origin?{origin:input.origin}:{}),
   ...(input.protocols?{"sec-websocket-protocol":input.protocols}:{})
  }
 } as any;
}
const ticket="a".repeat(64);
const protocols=GABROO_REALTIME_SUBPROTOCOL+", ticket."+ticket;
const origins=["https://gabenglish.example","http://localhost:8081"];


describe("Gabroo realtime PCM conversion",()=>{
 it("wraps complete mono PCM16 samples in a valid WAV header",()=>{
  const pcm=new Uint8Array([0x01,0x00,0xff,0x7f]);
  const wav=pcm16MonoToWav(pcm,16000);
  expect(wav.subarray(0,4).toString("ascii")).toBe("RIFF");
  expect(wav.readUInt32LE(4)).toBe(40);
  expect(wav.subarray(8,12).toString("ascii")).toBe("WAVE");
  expect(wav.subarray(12,16).toString("ascii")).toBe("fmt ");
  expect(wav.readUInt16LE(20)).toBe(1);
  expect(wav.readUInt16LE(22)).toBe(1);
  expect(wav.readUInt32LE(24)).toBe(16000);
  expect(wav.readUInt32LE(28)).toBe(32000);
  expect(wav.readUInt16LE(32)).toBe(2);
  expect(wav.readUInt16LE(34)).toBe(16);
  expect(wav.readUInt32LE(40)).toBe(4);
  expect(wav.subarray(44)).toEqual(Buffer.from(pcm));
 });
 it("rejects empty and incomplete PCM16 samples",()=>{
  expect(()=>pcm16MonoToWav(new Uint8Array())).toThrow("complete 16-bit");
  expect(()=>pcm16MonoToWav(new Uint8Array([0x01]))).toThrow("complete 16-bit");
  expect(()=>pcm16MonoToWav(new Uint8Array([0x01,0x00]),8000)).toThrow("sample rate is not supported");
 });
});

describe("Gabroo realtime WebSocket upgrade validation",()=>{
 it("accepts a valid one-time ticket in the subprotocol header without a query string",()=>{
  expect(parseGabrooRealtimeUpgrade(request({protocols}),origins)).toEqual({ok:true,ticket});
 });
 it("accepts native clients that omit Origin when they present the capability ticket",()=>{
  expect(parseGabrooRealtimeUpgrade(request({protocols}),origins).ok).toBe(true);
 });
 it("rejects a browser origin that is not explicitly allowed",()=>{
  expect(parseGabrooRealtimeUpgrade(request({origin:"https://attacker.example",protocols}),origins)).toMatchObject({ok:false,status:403,reason:"origin_denied"});
 });
 it("allows only configured origins, compared by normalized origin",()=>{
  expect(parseGabrooRealtimeUpgrade(request({origin:"https://gabenglish.example/",protocols}),origins).ok).toBe(true);
 });
 it("rejects credentials in the URL query string",()=>{
  expect(parseGabrooRealtimeUpgrade(request({url:GABROO_REALTIME_PATH+"?ticket="+ticket,protocols}),origins)).toMatchObject({ok:false,status:400,reason:"query_not_allowed"});
 });
 it("rejects missing protocol version or ticket",()=>{
  expect(parseGabrooRealtimeUpgrade(request({protocols:GABROO_REALTIME_SUBPROTOCOL}),origins)).toMatchObject({ok:false,status:401,reason:"ticket_required"});
 });
 it("rejects duplicate or ambiguous ticket subprotocols",()=>{
  expect(parseGabrooRealtimeUpgrade(request({protocols:protocols+", ticket."+"b".repeat(64)}),origins)).toMatchObject({ok:false,status:401,reason:"ticket_required"});
  expect(parseGabrooRealtimeUpgrade(request({protocols:protocols+", unexpected"}),origins)).toMatchObject({ok:false,status:401,reason:"ticket_required"});
 });
 it("rejects malformed ticket values",()=>{
  expect(parseGabrooRealtimeUpgrade(request({protocols:GABROO_REALTIME_SUBPROTOCOL+", ticket.not-a-ticket"}),origins)).toMatchObject({ok:false,status:401,reason:"ticket_required"});
 });
 it("rejects an unexpected upgrade path",()=>{
  expect(parseGabrooRealtimeUpgrade(request({url:"/other",protocols}),origins)).toMatchObject({ok:false,status:404,reason:"not_found"});
 });
});


describe("Gabroo realtime maximum session duration",()=>{
 const maximumSessionMs=15*60*1000;
 it("keeps a session valid immediately before its absolute deadline",()=>{
  expect(hasGabrooRealtimeSessionExpired(10_000,10_000+maximumSessionMs-1)).toBe(false);
 });
 it("expires a session exactly at its absolute deadline",()=>{
  expect(hasGabrooRealtimeSessionExpired(10_000,10_000+maximumSessionMs)).toBe(true);
 });
 it("keeps a session expired after its deadline",()=>{
  expect(hasGabrooRealtimeSessionExpired(10_000,10_000+maximumSessionMs+1)).toBe(true);
 });
});

describe("Gabroo realtime heartbeat timeout policy",()=>{
 const idleTimeoutMs=60_000;
 const connectedAt=10_000;
 it("keeps an active session open immediately before the idle boundary",()=>{
  const now=50_000;
  expect(getGabrooRealtimeTimeoutReason(connectedAt,now,now,now+idleTimeoutMs-1)).toBeUndefined();
 });
 it("expires when the last pong reaches the exact idle boundary",()=>{
  const now=100_000;
  expect(getGabrooRealtimeTimeoutReason(connectedAt,now-idleTimeoutMs,now,now)).toBe("idle_timeout");
 });
 it("expires when learner activity reaches the exact idle boundary",()=>{
  const now=100_000;
  expect(getGabrooRealtimeTimeoutReason(connectedAt,now,now-idleTimeoutMs,now)).toBe("idle_timeout");
 });
 it("prioritizes the absolute session deadline over idle timeout",()=>{
  const now=connectedAt+15*60*1000;
  expect(getGabrooRealtimeTimeoutReason(connectedAt,now-idleTimeoutMs,now-idleTimeoutMs,now)).toBe("session_timeout");
 });
 it("does not time out when pong and activity are both recent",()=>{
  const now=100_000;
  expect(getGabrooRealtimeTimeoutReason(connectedAt,now-1,now-1,now)).toBeUndefined();
 });
});

describe("Gabroo realtime timeout closure",()=>{
 it("emits only one close when session and idle timeout paths race",()=>{
  const closeReasons:string[]=[];
  const close=createGabrooRealtimeTimeoutCloser(reason=>closeReasons.push(reason));
  close("session_timeout");
  close("idle_timeout");
  expect(closeReasons).toEqual(["session_timeout"]);
 });
 it("allows exactly one timeout reason to win",()=>{
  const closeReasons:string[]=[];
  const close=createGabrooRealtimeTimeoutCloser(reason=>closeReasons.push(reason));
  close("idle_timeout");
  close("session_timeout");
  expect(closeReasons).toEqual(["idle_timeout"]);
 });
});

describe("Gabroo realtime session-ready handshake",()=>{
 it("accepts session.ready exactly once",()=>{
  const result=advanceGabrooRealtimeHandshake("awaiting_ready","session.ready");
  expect(result).toEqual({state:"ready",accepted:true,close:false});
 });
 it("rejects audio/control messages before session.ready",()=>{
  for(const type of ["turn.start","audio.frame","turn.end","session.stop"]){
   expect(advanceGabrooRealtimeHandshake("awaiting_ready",type).close).toBe(true);
  }
 });
 it("rejects a duplicate session.ready message",()=>{
  expect(advanceGabrooRealtimeHandshake("ready","session.ready")).toEqual({state:"ready",accepted:false,close:true});
 });
 it("allows normal messages after the handshake",()=>{
  expect(advanceGabrooRealtimeHandshake("ready","turn.start")).toEqual({state:"ready",accepted:false,close:false});
 });
});


describe("Gabroo realtime reservation release lifecycle",()=>{
 it("shares one release promise across concurrent close and shutdown cleanup",async()=>{
  let releaseCount=0;
  let resolveRelease!:()=>void;
  const release=createGabrooRealtimeReservationRelease(()=>{
   releaseCount+=1;
   return new Promise<void>(resolve=>{resolveRelease=resolve;});
  });

  const closePath=release();
  const shutdownPath=release();
  expect(releaseCount).toBe(1);
  expect(shutdownPath).toBe(closePath);

  resolveRelease();
  await Promise.all([closePath,shutdownPath]);
  expect(releaseCount).toBe(1);
  expect(release()).toBe(closePath);
 });

 it("does not start a duplicate release after the first release rejects",async()=>{
  let releaseCount=0;
  const release=createGabrooRealtimeReservationRelease(async()=>{
   releaseCount+=1;
   throw new Error("database unavailable");
  });
  const first=release();
  const second=release();
  await expect(first).rejects.toThrow("database unavailable");
  await expect(second).rejects.toThrow("database unavailable");
  expect(releaseCount).toBe(1);
 });
});
