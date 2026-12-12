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


describe("Gabroo sequential speech queue",()=>{
 const segments=[
  {text:"Hello",language:"en" as const},
  {text:"നമസ്കാരം",language:"ml" as const},
  {text:"How are you?",language:"en" as const}
 ];
 it("plays mixed-language segments sequentially at the validated rate",async()=>{
  const played:string[]=[];
  const completed=await playGabrooSpeechSegments(segments,{speak:async(segment,rate)=>{played.push(segment.text);expect(rate).toBe(1.25);}},1.25);
  expect(completed).toBe(3);
  expect(played).toEqual(["Hello","നമസ്കാരം","How are you?"]);
 });
 it("does not start another segment after playback is cancelled",async()=>{
  const played:string[]=[];
  let cancelled=false;
  const completed=await playGabrooSpeechSegments(segments,{speak:async segment=>{played.push(segment.text);cancelled=true;}},1,()=>cancelled);
  expect(completed).toBe(1);
  expect(played).toEqual(["Hello"]);
 });
 it("does not invoke the speech adapter when cancellation is already active",async()=>{
  const speak=vi.fn(async()=>undefined);
  const completed=await playGabrooSpeechSegments(segments,{speak},1,()=>true);
  expect(completed).toBe(0);
  expect(speak).not.toHaveBeenCalled();
 });
 it("stops the queue and propagates a failed segment instead of speaking later segments",async()=>{
  const played:string[]=[];
  await expect(playGabrooSpeechSegments(segments,{speak:async segment=>{played.push(segment.text);if(segment.language==="ml")throw new Error("Malayalam voice unavailable");}},1)).rejects.toThrow("Malayalam voice unavailable");
  expect(played).toEqual(["Hello","നമസ്കാരം"]);
 });
});
