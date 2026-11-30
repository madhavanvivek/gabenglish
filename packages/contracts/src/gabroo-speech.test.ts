import {describe,expect,it,vi} from "vitest";
import {
 GABROO_SPEECH_RATE_DEFAULT,
 GABROO_SPEECH_RATE_MAX,
 GABROO_SPEECH_RATE_MIN,
 applyGabrooSpeechRate,
 gabrooSpeechRateSchema,\n splitGabrooSpeechText,\n chunkGabrooSpeechSegments,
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
 it("stops before the next segment when the current playback is cancelled",async()=>{
  const segments=[{text:"Hello.",language:"en" as const},{text:"സുഖമാണോ?",language:"ml" as const}];
  let cancelled=false;
  const speak=vi.fn(async()=>{
   cancelled=true;
  });
  await expect(playGabrooSpeechSegments(segments,{speak},1,()=>cancelled)).resolves.toBe(0);
  expect(speak).toHaveBeenCalledOnce();
 });
 it("does not continue the queue after a native segment playback failure",async()=>{
  const segments=[{text:"First.",language:"en" as const},{text:"Second.",language:"en" as const}];
  const speak=vi.fn(async()=>{throw new Error("native audio route failed");});
  await expect(playGabrooSpeechSegments(segments,{speak},1)).rejects.toThrow("native audio route failed");
  expect(speak).toHaveBeenCalledOnce();
 });
 it("counts only fully completed segments before cancellation",async()=>{
  const segments=[{text:"First.",language:"en" as const},{text:"Second.",language:"en" as const}];
  let calls=0;
  const speak=vi.fn(async()=>{calls+=1;if(calls===2)cancelled=true;});
  let cancelled=false;
  await expect(playGabrooSpeechSegments(segments,{speak},1,()=>cancelled)).resolves.toBe(1);
  expect(speak).toHaveBeenCalledTimes(2);
 });
});


describe("Gabroo mixed-language speech segmentation",()=>{
 it("keeps Malayalam and English runs in their original order",()=>{
  expect(splitGabrooSpeechText("ഹലോ hello സുഖമാണോ")).toEqual([
   {text:"ഹലോ ",language:"ml"},
   {text:"hello ",language:"en"},
   {text:"സുഖമാണോ",language:"ml"}
  ]);
 });
 it("preserves leading punctuation and attaches separators to the preceding run",()=>{
  expect(splitGabrooSpeechText("“ഹലോ,” she said.")).toEqual([
   {text:"“ഹലോ,” ",language:"ml"},
   {text:"she said.",language:"en"}
  ]);
 });
 it("returns no empty segments for blank or punctuation-only input",()=>{
  expect(splitGabrooSpeechText("   …?! ")).toEqual([]);
  expect(splitGabrooSpeechText("")).toEqual([]);
 });
 it("classifies digits with English text and preserves emoji separators",()=>{
  expect(splitGabrooSpeechText("Level 2 😊 നല്ലത്")).toEqual([
   {text:"Level 2 😊 ",language:"en"},
   {text:"നല്ലത്",language:"ml"}
  ]);
 });
});

describe("Gabroo speech request chunking",()=>{
 it("splits at sentence boundaries without losing punctuation",()=>{
  const segments=[{text:"First sentence. Second sentence! Third.",language:"en" as const}];
  expect(chunkGabrooSpeechSegments(segments,100)).toEqual([
   {text:"First sentence.",language:"en"},
   {text:" Second sentence!",language:"en"},
   {text:" Third.",language:"en"}
  ]);
 });
 it("bounds long text by Unicode characters without splitting a surrogate pair",()=>{
  const text="😊".repeat(5);
  const chunks=chunkGabrooSpeechSegments([{text,language:"en"}],2);
  expect(chunks.map(chunk=>chunk.text).join("")).toBe(text);
  expect(chunks.every(chunk=>Array.from(chunk.text).length<=2)).toBe(true);
 });
 it.each([0, -1, 1.5, 4001])("rejects invalid chunk limits %s",limit=>{
  expect(()=>chunkGabrooSpeechSegments([{text:"Hello.",language:"en"}],limit)).toThrow();
 });
});
