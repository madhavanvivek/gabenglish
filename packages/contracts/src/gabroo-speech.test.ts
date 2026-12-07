import {describe,expect,it,vi} from "vitest";
import {
 GABROO_SPEECH_RATE_DEFAULT,
 GABROO_SPEECH_RATE_MAX,
 GABROO_SPEECH_RATE_MIN,
 applyGabrooSpeechRate,
 gabrooSpeechRateSchema,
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

import {
 playGabrooSpeechSegments,
 splitGabrooSpeechText,
 type GabrooSpeechSegment
} from "./gabroo-speech.js";

describe("mixed-language Gabroo speech",()=>{
 it("splits Malayalam and English in order while preserving punctuation and spacing",()=>{
  expect(splitGabrooSpeechText("ഹായ്, Gabroo! സുഖമാണോ?")).toEqual([
   {text:"ഹായ്, ",language:"ml"},
   {text:"Gabroo! ",language:"en"},
   {text:"സുഖമാണോ?",language:"ml"}
  ]);
 });
 it("keeps consecutive words in one language run and assigns leading punctuation safely",()=>{
  expect(splitGabrooSpeechText("  നമസ്കാരം 123!")).toEqual([
   {text:"  നമസ്കാരം ",language:"ml"},
   {text:"123!",language:"en"}
  ]);
 });
 it("returns no segments for empty or punctuation-only input",()=>{
  expect(splitGabrooSpeechText("")).toEqual([]);
  expect(splitGabrooSpeechText("... — 🙂")).toEqual([]);
 });
 it("plays segments sequentially and stops before the next segment when cancelled",async()=>{
  const segments:GabrooSpeechSegment[]=[
   {text:"നമസ്കാരം",language:"ml"},
   {text:"Hello",language:"en"}
  ];
  let cancelled=false;
  const speak=vi.fn(async()=>{
   cancelled=true;
  });
  await expect(playGabrooSpeechSegments(segments,{speak},1,()=>cancelled)).resolves.toBe(1);
  expect(speak).toHaveBeenCalledOnce();
  expect(speak).toHaveBeenCalledWith(segments[0],1);
 });
 it("does not start playback when already cancelled",async()=>{
  const speak=vi.fn(async()=>undefined);
  await expect(playGabrooSpeechSegments([{text:"Hello",language:"en"}],{speak},1,()=>true)).resolves.toBe(0);
  expect(speak).not.toHaveBeenCalled();
 });
 it("stops the queue and propagates a segment playback error",async()=>{
  const speak=vi.fn(async()=>{throw new Error("device speech failed");});
  await expect(playGabrooSpeechSegments([{text:"Hello",language:"en"}],{speak},1)).rejects.toThrow("device speech failed");
  expect(speak).toHaveBeenCalledOnce();
 });
});
