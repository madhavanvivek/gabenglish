import {describe,expect,it} from "vitest";
import {
 gabrooVoiceSessionStateSchema,
 GABROO_LOCAL_CAPTURE_MAX_MS,
 shouldStopGabrooLocalCapture,
 transitionGabrooVoiceSession,
 transitionGabrooVoiceSession as transition,
 type GabrooVoiceSessionEvent,
 type GabrooVoiceSessionState
} from "./gabroo-speech.js";

describe("Gabroo voice session state machine",()=>{
 it("accepts only the documented lifecycle states",()=>{
  for(const state of ["idle","requesting_permission","ready","listening","transcribing","generating","speaking","interrupted","error"]){
   expect(gabrooVoiceSessionStateSchema.parse(state)).toBe(state);
  }
  expect(gabrooVoiceSessionStateSchema.safeParse("recording_forever").success).toBe(false);
 });

 it("requires explicit learner consent before requesting microphone permission",()=>{
  expect(()=>transitionGabrooVoiceSession("idle",{type:"start",consentGranted:false})).toThrow("Explicit learner consent");
  expect(transitionGabrooVoiceSession("idle",{type:"start",consentGranted:true})).toBe("requesting_permission");
 });

 it("moves through the complete consented voice turn",()=>{
  let state:GabrooVoiceSessionState="idle";
  const events:GabrooVoiceSessionEvent[]=[
   {type:"start",consentGranted:true},
   {type:"permission_granted"},
   {type:"begin_capture"},
   {type:"capture_stopped"},
   {type:"transcript_ready"},
   {type:"response_ready"},
   {type:"playback_finished"}
  ];
  const expected:GabrooVoiceSessionState[]=[
   "requesting_permission","ready","listening","transcribing","generating","speaking","idle"
  ];
  events.forEach((event,index)=>{
   state=transitionGabrooVoiceSession(state,event);
   expect(state).toBe(expected[index]);
  });
 });

 it("does not enter listening until capture is explicitly started",()=>{
  const ready=transition("requesting_permission",{type:"permission_granted"});
  expect(ready).toBe("ready");
  expect(()=>transition(ready,{type:"capture_stopped"})).toThrow(/Invalid/);
  expect(transition(ready,{type:"begin_capture"})).toBe("listening");
 });

 it("fails closed when microphone permission is denied",()=>{
  expect(transitionGabrooVoiceSession("requesting_permission",{type:"permission_denied"})).toBe("error");
 });

 it("allows interruption during every active stage and requires explicit resume",()=>{
  const active:GabrooVoiceSessionState[]=["requesting_permission","ready","listening","transcribing","generating","speaking"];
  for(const state of active){
   expect(transitionGabrooVoiceSession(state,{type:"interrupt"})).toBe("interrupted");
  }
  let resumed=transitionGabrooVoiceSession("interrupted",{type:"resume"});
  expect(resumed).toBe("requesting_permission");
  resumed=transitionGabrooVoiceSession(resumed,{type:"permission_granted"});
  expect(resumed).toBe("ready");
  expect(transitionGabrooVoiceSession(resumed,{type:"begin_capture"})).toBe("listening");
 });

 it("allows recovery through reset from ready, interrupted or error states",()=>{
  expect(transitionGabrooVoiceSession("error",{type:"reset"})).toBe("idle");
  expect(transitionGabrooVoiceSession("interrupted",{type:"reset"})).toBe("idle");
  expect(transitionGabrooVoiceSession("ready",{type:"reset"})).toBe("idle");
  expect(()=>transitionGabrooVoiceSession("listening",{type:"reset"})).toThrow("Invalid Gabroo voice transition");
 });

 it("rejects out-of-order events instead of advancing a broken session",()=>{
  expect(()=>transitionGabrooVoiceSession("idle",{type:"permission_granted"})).toThrow("Invalid Gabroo voice transition");
  expect(()=>transitionGabrooVoiceSession("speaking",{type:"capture_stopped"})).toThrow("Invalid Gabroo voice transition");
  expect(()=>transitionGabrooVoiceSession("idle",{type:"response_ready"})).toThrow("Invalid Gabroo voice transition");
 });

 it("allows active sessions to fail closed",()=>{
  expect(transitionGabrooVoiceSession("listening",{type:"fail"})).toBe("error");
  expect(transitionGabrooVoiceSession("speaking",{type:"fail"})).toBe("error");
 });

 it("returns to permission-ready only after a stopped local capture is discarded",()=>{
  const listening=transition("ready",{type:"begin_capture"});
  const transcribing=transition(listening,{type:"capture_stopped"});
  expect(transcribing).toBe("transcribing");
  expect(transition(transcribing,{type:"capture_discarded"})).toBe("ready");
  expect(()=>transition("listening",{type:"capture_discarded"})).toThrow("Invalid Gabroo voice transition");
 });

 it("keeps the local microphone validation recording strictly time-bounded",()=>{
  expect(GABROO_LOCAL_CAPTURE_MAX_MS).toBe(15_000);
  expect(Number.isSafeInteger(GABROO_LOCAL_CAPTURE_MAX_MS)).toBe(true);
 });
 it("stops local microphone validation at the exact duration ceiling",()=>{
  expect(shouldStopGabrooLocalCapture(GABROO_LOCAL_CAPTURE_MAX_MS-1,true)).toBe(false);
  expect(shouldStopGabrooLocalCapture(GABROO_LOCAL_CAPTURE_MAX_MS,true)).toBe(true);
  expect(shouldStopGabrooLocalCapture(GABROO_LOCAL_CAPTURE_MAX_MS+1,true)).toBe(true);
 });
 it("does not stop a non-recording or invalid-duration capture",()=>{
  expect(shouldStopGabrooLocalCapture(GABROO_LOCAL_CAPTURE_MAX_MS,false)).toBe(false);
  expect(shouldStopGabrooLocalCapture(Number.NaN,true)).toBe(false);
  expect(shouldStopGabrooLocalCapture(Number.POSITIVE_INFINITY,true)).toBe(false);
  expect(shouldStopGabrooLocalCapture(-1,true)).toBe(false);
 });
});
