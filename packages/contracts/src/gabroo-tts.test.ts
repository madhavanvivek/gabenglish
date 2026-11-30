import {describe,expect,it,vi} from "vitest";
import {
 GabrooTtsError,GABROO_TTS_MAX_AUDIO_BYTES,GABROO_TTS_MAX_TEXT_CHARS,gabrooTtsStatusSchema,synthesizeGabrooSpeech,
 type GabrooSpeechSynthesisProvider
} from "./gabroo-tts.js";

const request={text:"Hello! നമസ്കാരം",language:"ml-IN" as const};
const audio=new Uint8Array([1,2,3]);
const provider:GabrooSpeechSynthesisProvider={synthesize:async()=>({audio,mimeType:"audio/mpeg"})};

describe("Gabroo provider-neutral speech synthesis boundary",()=>{
 it("validates the request and returns generated audio without persisting it",async()=>{
  const synthesize=vi.fn(provider.synthesize);
  const result=await synthesizeGabrooSpeech({request,provider:{synthesize}});
  expect(result).toEqual({audio,mimeType:"audio/mpeg",speakingRate:1});
  expect(synthesize).toHaveBeenCalledWith(expect.objectContaining({
   text:request.text,language:"ml-IN",speakingRate:1,audioEncoding:"MP3",signal:expect.any(AbortSignal)
  }));
 });
 it("rejects blank, oversized and invalid speaking-rate requests before provider invocation",async()=>{
  const synthesize=vi.fn(provider.synthesize);
  const p={synthesize};
  await expect(synthesizeGabrooSpeech({request:{...request,text:"  "},provider:p})).rejects.toMatchObject({code:"INVALID_REQUEST"});
  await expect(synthesizeGabrooSpeech({request:{...request,text:"x".repeat(GABROO_TTS_MAX_TEXT_CHARS+1)},provider:p})).rejects.toMatchObject({code:"INVALID_REQUEST"});
  await expect(synthesizeGabrooSpeech({request:{...request,speakingRate:1.03},provider:p})).rejects.toMatchObject({code:"INVALID_REQUEST"});
  expect(synthesize).not.toHaveBeenCalled();
 });
 it("fails closed when no synthesis provider is configured",async()=>{
  await expect(synthesizeGabrooSpeech({request})).rejects.toMatchObject({code:"PROVIDER_UNAVAILABLE"});
 });
 it("rejects an already-cancelled request without calling the provider",async()=>{
  const controller=new AbortController();controller.abort();
  const synthesize=vi.fn(provider.synthesize);
  await expect(synthesizeGabrooSpeech({request,provider:{synthesize},signal:controller.signal})).rejects.toMatchObject({code:"PROVIDER_FAILED"});
  expect(synthesize).not.toHaveBeenCalled();
 });
 it("aborts the provider and returns a timeout error",async()=>{
  const synthesize=vi.fn(({signal}:{signal:AbortSignal})=>new Promise<never>((_,reject)=>{
   signal.addEventListener("abort",()=>reject(new Error("aborted")),{once:true});
  }));
  await expect(synthesizeGabrooSpeech({request,provider:{synthesize},timeoutMs:5})).rejects.toMatchObject({code:"PROVIDER_TIMEOUT"});
  expect(synthesize.mock.calls[0][0].signal.aborted).toBe(true);
 });
 it("rejects provider audio larger than the configured memory bound",async()=>{
  const oversized=new Uint8Array(GABROO_TTS_MAX_AUDIO_BYTES+1);
  await expect(synthesizeGabrooSpeech({request,provider:{synthesize:async()=>({audio:oversized,mimeType:"audio/mpeg" as const})}})).rejects.toMatchObject({code:"INVALID_AUDIO"});
 });
 it("rejects malformed provider audio",async()=>{
  await expect(synthesizeGabrooSpeech({request,provider:{synthesize:async()=>({audio:new Uint8Array(),mimeType:"audio/mpeg" as const})}})).rejects.toMatchObject({code:"INVALID_AUDIO"});
 });
 it("accepts a complete available speech status",()=>{
  expect(gabrooTtsStatusSchema.parse({available:true,supported_languages:["ml-IN","en-IN"],supported_audio_encodings:["MP3","OGG_OPUS","LINEAR16"]})).toMatchObject({available:true});
 });
 it("accepts an unavailable provider with supported format metadata",()=>{
  expect(gabrooTtsStatusSchema.parse({available:false,supported_languages:["ml-IN","en-IN"],supported_audio_encodings:["MP3","OGG_OPUS","LINEAR16"]})).toMatchObject({available:false});
 });
 it("rejects incomplete speech status instead of silently dropping capabilities",()=>{
  expect(gabrooTtsStatusSchema.safeParse({available:true,supported_languages:["ml-IN"]}).success).toBe(false);
 });
 it("rejects unknown speech languages and audio encodings",()=>{
  expect(gabrooTtsStatusSchema.safeParse({available:true,supported_languages:["fr-FR"],supported_audio_encodings:["WAV"]}).success).toBe(false);
 });
 it("rejects unexpected status fields",()=>{
  expect(gabrooTtsStatusSchema.safeParse({available:true,supported_languages:["ml-IN"],supported_audio_encodings:["MP3"],provider:"google"}).success).toBe(false);
 });

});
