import {describe,expect,it,vi} from "vitest";
import {
 GABROO_SPEECH_RATE_DEFAULT,
 GABROO_SPEECH_RATE_MAX,
 GABROO_SPEECH_RATE_MIN,
 applyGabrooSpeechRate,
 gabrooSpeechRateSchema,
 playGabrooSpeechSegments,
 type GabrooAudioPlayback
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

import {isGabrooPermissionRequestCurrent} from "./gabroo-speech.js";

describe("Gabroo microphone permission request guard",()=>{
 const current={
  requestRun:4,
  currentRun:4,
  appActive:true,
  screenFocused:true,
  consentGranted:true
 };
 it("accepts the original request while the app, route and consent remain active",()=>{
  expect(isGabrooPermissionRequestCurrent(current)).toBe(true);
 });
 it.each([
  ["superseded request",{currentRun:5}],
  ["backgrounded app",{appActive:false}],
  ["blurred Gabroo route",{screenFocused:false}],
  ["withdrawn in-app consent",{consentGranted:false}]
 ] as const)("rejects a stale request after %s",(_reason,change)=>{
  expect(isGabrooPermissionRequestCurrent({...current,...change})).toBe(false);
 });
});


describe("Gabroo segmented speech cancellation",()=>{
 const segments=[
  {text:"ഹലോ",language:"ml" as const},
  {text:"hello",language:"en" as const},
  {text:"സുഖമാണോ",language:"ml" as const}
 ];
 it("stops before starting playback when the run is already stale",async()=>{
  const speak=vi.fn(async()=>undefined);
  await expect(playGabrooSpeechSegments(segments,{speak},1,()=>true)).resolves.toBe(0);
  expect(speak).not.toHaveBeenCalled();
 });
 it("finishes the current segment but does not start another after cancellation",async()=>{
  let cancelled=false;
  const spoken:string[]=[];
  const speak=vi.fn(async(segment:{text:string})=>{
   spoken.push(segment.text);
   cancelled=true;
  });
  await expect(playGabrooSpeechSegments(segments,{speak},1,()=>cancelled)).resolves.toBe(1);
  expect(spoken).toEqual(["ഹലോ"]);
  expect(speak).toHaveBeenCalledOnce();
 });
});


import {isGabrooCaptureUiCurrent} from "./gabroo-speech.js";

describe("Gabroo capture UI lifecycle guard",()=>{
 const current={appActive:true,screenFocused:true,conversationActive:true};
 it("allows capture UI updates for the active foreground conversation",()=>{
  expect(isGabrooCaptureUiCurrent(current)).toBe(true);
 });
 it.each([
  ["backgrounded app",{appActive:false}],
  ["blurred route",{screenFocused:false}],
  ["inactive conversation",{conversationActive:false}]
 ] as const)("rejects capture UI updates after %s",(_reason,change)=>{
  expect(isGabrooCaptureUiCurrent({...current,...change})).toBe(false);
 });
});


import {isGabrooRecognitionRequestCurrent} from "./gabroo-speech.js";

describe("Gabroo recognition request lifecycle guard",()=>{
 const current={requestRun:8,currentRun:8,appActive:true,screenFocused:true,conversationActive:true};
 it("accepts a response for the current foreground conversation",()=>{
  expect(isGabrooRecognitionRequestCurrent(current)).toBe(true);
 });
 it.each([
  ["superseded upload",{currentRun:9}],
  ["backgrounded app",{appActive:false}],
  ["blurred route",{screenFocused:false}],
  ["conversation exit",{conversationActive:false}]
 ] as const)("rejects a late response after %s",(_reason,change)=>{
  expect(isGabrooRecognitionRequestCurrent({...current,...change})).toBe(false);
 });
 it("rejects the in-flight response after the learner manually cancels the upload",()=>{
  const cancelledRun={...current,currentRun:current.currentRun+1};
  expect(isGabrooRecognitionRequestCurrent(cancelledRun)).toBe(false);
 });
});

import {canStartGabrooRecognitionUpload} from "./gabroo-speech.js";

describe("Gabroo recognition upload consent gate",()=>{
 const ready={hasLocalRecording:true,consentGranted:true,providerAvailable:true,uploadInProgress:false};
 it("allows a learner-consented upload when a local recording and provider are ready",()=>{
  expect(canStartGabrooRecognitionUpload(ready)).toBe(true);
 });
 it.each([
  ["no local recording",{hasLocalRecording:false}],
  ["consent withdrawn after a failed attempt",{consentGranted:false}],
  ["provider unavailable",{providerAvailable:false}],
  ["another upload is already in progress",{uploadInProgress:true}]
 ] as const)("blocks upload when %s",(_reason,change)=>{
  expect(canStartGabrooRecognitionUpload({...ready,...change})).toBe(false);
 });
});

import {canSubmitGabrooReviewedTranscript} from "./gabroo-speech.js";

describe("Gabroo reviewed transcript submission gate",()=>{
 const ready={hasTranscript:true,reviewedText:"  Hello Gabroo  ",conversationActive:true,screenFocused:true,sendInProgress:false};
 it("allows an explicitly reviewed transcript in the active foreground conversation",()=>{
  expect(canSubmitGabrooReviewedTranscript(ready)).toBe(true);
 });
 it.each([
  ["no recognised transcript",{hasTranscript:false}],
  ["blank learner-edited text",{reviewedText:"  \n "}],
  ["conversation inactive",{conversationActive:false}],
  ["screen not focused",{screenFocused:false}],
  ["another send is in progress",{sendInProgress:true}]
 ] as const)("blocks submission when %s",(_reason,change)=>{
  expect(canSubmitGabrooReviewedTranscript({...ready,...change})).toBe(false);
 });
});
