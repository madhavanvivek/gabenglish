import {describe,expect,it,vi} from "vitest";
import {
 GABROO_SPEECH_RATE_DEFAULT,
 GABROO_SPEECH_RATE_MAX,
 GABROO_SPEECH_RATE_MIN,
 applyGabrooSpeechRate,
 gabrooSpeechRateSchema,
 type GabrooAudioPlayback,
 transitionGabrooVoiceSession,
 playGabrooSpeechSegments,
 splitGabrooSpeechText,
 type GabrooSpeechSegment
} from "./gabroo-speech.js";

describe("Gabroo speech playback contract",()=>{
 it("defines the learner-friendly default and supported range",()=>{
  expect(GABROO_SPEECH_RATE_DEFAULT).toBe(1);
  expect(GABROO_SPEECH_RATE_MIN).toBe(0.75);
  expect(GABROO_SPEECH_RATE_MAX).toBe(1.5);
 });
 it.each([0.75,0.8,0.95,1,1.25,1.5])("accepts supported playback rate %s",rate=>{
  expect(gabrooSpeechRateSchema.parse(rate)).toBe(rate);
 });
 it.each([0.7,1.03,1.51,NaN,Infinity])("rejects unsupported playback rate %s",rate=>{
  expect(gabrooSpeechRateSchema.safeParse(rate).success).toBe(false);
 });
 it("applies the saved rate to the active provider-neutral player",async()=>{
  const setPlaybackRate=vi.fn(async(_rate:number)=>undefined);
  const player:GabrooAudioPlayback={setPlaybackRate};
  await expect(applyGabrooSpeechRate(player,0.85)).resolves.toBe(0.85);
  expect(setPlaybackRate).toHaveBeenCalledOnce();
  expect(setPlaybackRate).toHaveBeenCalledWith(0.85);
 });
 it("does not touch the player when the saved preference is invalid",async()=>{
  const setPlaybackRate=vi.fn(async(_rate:number)=>undefined);
  const player:GabrooAudioPlayback={setPlaybackRate};
  await expect(applyGabrooSpeechRate(player,1.03)).rejects.toThrow();
  expect(setPlaybackRate).not.toHaveBeenCalled();
 });
 it("surfaces player failures instead of claiming playback speed changed",async()=>{
  const player:GabrooAudioPlayback={setPlaybackRate:async()=>{throw new Error("audio unavailable");}};
  await expect(applyGabrooSpeechRate(player,1.2)).rejects.toThrow("audio unavailable");
 });
});


describe("Gabroo voice-session lifecycle",()=>{
 it("requires explicit consent before entering the permission flow",()=>{
  expect(()=>transitionGabrooVoiceSession("idle",{type:"start",consentGranted:false})).toThrow("Explicit learner consent");
  expect(transitionGabrooVoiceSession("idle",{type:"start",consentGranted:true})).toBe("requesting_permission");
 });
 it("moves through capture, transcript review, response, and playback in order",()=>{
  let state=transitionGabrooVoiceSession("idle",{type:"start",consentGranted:true});
  state=transitionGabrooVoiceSession(state,{type:"permission_granted"});
  expect(state).toBe("ready");
  state=transitionGabrooVoiceSession(state,{type:"begin_capture"});
  state=transitionGabrooVoiceSession(state,{type:"capture_stopped"});
  state=transitionGabrooVoiceSession(state,{type:"transcript_ready"});
  state=transitionGabrooVoiceSession(state,{type:"response_ready"});
  state=transitionGabrooVoiceSession(state,{type:"playback_finished"});
  expect(state).toBe("idle");
 });
 it("interrupts an active session and requires an explicit resume",()=>{
  const listening=transitionGabrooVoiceSession("ready",{type:"begin_capture"});
  expect(transitionGabrooVoiceSession(listening,{type:"interrupt"})).toBe("interrupted");
  expect(transitionGabrooVoiceSession("interrupted",{type:"resume"})).toBe("requesting_permission");
 });
 it("rejects out-of-order events instead of silently advancing",()=>{
  expect(()=>transitionGabrooVoiceSession("idle",{type:"begin_capture"})).toThrow("Invalid Gabroo voice transition");
  expect(()=>transitionGabrooVoiceSession("ready",{type:"response_ready"})).toThrow("Invalid Gabroo voice transition");
 });
 it("allows a failed session to reset before a new attempt",()=>{
  const failed=transitionGabrooVoiceSession("requesting_permission",{type:"permission_denied"});
  expect(failed).toBe("error");
  expect(transitionGabrooVoiceSession(failed,{type:"reset"})).toBe("idle");
 });
});

describe("Gabroo sequential speech cancellation",()=>{
 it("does not start the next language segment after cancellation during playback",async()=>{
  const segments:GabrooSpeechSegment[]=[
   {text:"നമസ്കാരം",language:"ml"},
   {text:"hello",language:"en"},
  ];
  let cancelled=false;
  const speak=vi.fn(async()=>{
   cancelled=true;
  });
  const completed=await playGabrooSpeechSegments(segments,{speak},1,()=>cancelled);
  expect(completed).toBe(1);
  expect(speak).toHaveBeenCalledOnce();
  expect(speak).toHaveBeenCalledWith(segments[0],1);
 });
});


describe("Gabroo mixed-language speech segmentation",()=>{
 it("preserves Malayalam, English, punctuation, and spaces in playback order",()=>{
  expect(splitGabrooSpeechText("Hi, നമസ്കാരം! How are you?")).toEqual([
   {text:"Hi, ",language:"en"},
   {text:"നമസ്കാരം! ",language:"ml"},
   {text:"How are you?",language:"en"},
  ]);
 });
 it("keeps leading punctuation attached to the first spoken segment",()=>{
  expect(splitGabrooSpeechText("—Hello!")).toEqual([{text:"—Hello!",language:"en"}]);
 });
 it("returns no empty segments for punctuation-only text",()=>{
  expect(splitGabrooSpeechText("…!?")).toEqual([]);
 });
});
