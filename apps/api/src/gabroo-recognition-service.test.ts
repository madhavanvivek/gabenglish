import {describe,expect,it,vi} from "vitest";
import {GABROO_RECOGNITION_MAX_TIMEOUT_MS,GabrooRecognitionError,type GabrooSpeechRecognitionProvider} from "@gabenglish/contracts";
import {recognizeGabrooAudio} from "./gabroo-recognition-service.js";

const audio=new Uint8Array([1,2,3]);
const metadata={mimeType:"audio/mp4" as const,sizeBytes:3,language:"ml-en" as const};
const transcript={text:"നമസ്കാരം, how are you?",languageDetected:"mixed" as const};

describe("Gabroo recognition service consent boundary",()=>{
 it("refuses recognition without explicit learner consent",async()=>{
  const transcribe=vi.fn(async (_input:Parameters<GabrooSpeechRecognitionProvider["transcribe"]>[0])=>transcript);
  const provider:GabrooSpeechRecognitionProvider={transcribe};
  await expect(recognizeGabrooAudio({audio,metadata,consentGranted:false,provider})).rejects.toMatchObject({
   code:"CONSENT_REQUIRED"
  });
  expect(transcribe).not.toHaveBeenCalled();
 });

 it("does not treat missing consent as consent",async()=>{
  const transcribe=vi.fn(async (_input:Parameters<GabrooSpeechRecognitionProvider["transcribe"]>[0])=>transcript);
  const provider:GabrooSpeechRecognitionProvider={transcribe};
  await expect(recognizeGabrooAudio({
   audio,metadata,consentGranted:undefined as unknown as boolean,provider
  })).rejects.toMatchObject({code:"CONSENT_REQUIRED"});
  expect(transcribe).not.toHaveBeenCalled();
 });

 it("passes validated audio to the injected provider only after consent",async()=>{
  const transcribe=vi.fn(async (_input:Parameters<GabrooSpeechRecognitionProvider["transcribe"]>[0])=>transcript);
  const provider:GabrooSpeechRecognitionProvider={transcribe};
  await expect(recognizeGabrooAudio({audio,metadata,consentGranted:true,provider})).resolves.toEqual(transcript);
  expect(transcribe).toHaveBeenCalledTimes(1);
  expect(transcribe.mock.calls[0]?.[0]).toMatchObject({
   audio,mimeType:"audio/mp4",language:"ml-en"
  });
 });

 it("does not store or auto-confirm the provider transcript",async()=>{
  const provider:GabrooSpeechRecognitionProvider={transcribe:async()=>transcript};
  const result=await recognizeGabrooAudio({audio,metadata,consentGranted:true,provider});
  expect(result).toEqual(transcript);
  expect(result).not.toHaveProperty("confirmed");
  expect(result).not.toHaveProperty("edited");
 });

 it("returns provider-unavailable without invoking external work",async()=>{
  await expect(recognizeGabrooAudio({audio,metadata,consentGranted:true})).rejects.toBeInstanceOf(GabrooRecognitionError);
  await expect(recognizeGabrooAudio({audio,metadata,consentGranted:true})).rejects.toMatchObject({
   code:"PROVIDER_UNAVAILABLE"
  });
 });

 it("rejects mismatched audio metadata before provider invocation",async()=>{
  const transcribe=vi.fn(async (_input:Parameters<GabrooSpeechRecognitionProvider["transcribe"]>[0])=>transcript);
  const provider:GabrooSpeechRecognitionProvider={transcribe};
  await expect(recognizeGabrooAudio({
   audio,metadata:{...metadata,sizeBytes:4},consentGranted:true,provider
  })).rejects.toMatchObject({code:"INVALID_AUDIO"});
  expect(transcribe).not.toHaveBeenCalled();
 });
});


describe("Gabroo recognition target-language forwarding",()=>{
 it.each(["ml-IN","en-IN"] as const)("forwards the selected %s language unchanged to the recognition provider",async language=>{
  const transcribe=vi.fn(async (_input:Parameters<GabrooSpeechRecognitionProvider["transcribe"]>[0])=>transcript);
  const provider:GabrooSpeechRecognitionProvider={transcribe};
  await expect(recognizeGabrooAudio({
   audio,
   metadata:{...metadata,language},
   consentGranted:true,
   provider
  })).resolves.toEqual(transcript);
  expect(transcribe).toHaveBeenCalledTimes(1);
  expect(transcribe.mock.calls[0]?.[0]).toMatchObject({
   audio,
   mimeType:"audio/mp4",
   language
  });
 });
});


describe("Gabroo recognition cancellation boundary",()=>{
 it("forwards request cancellation to the provider and rejects the pending transcript",async()=>{
  const requestController=new AbortController();
  let providerSignal:AbortSignal|undefined;
  const transcribe=vi.fn((input:Parameters<GabrooSpeechRecognitionProvider["transcribe"]>[0])=>{
   providerSignal=input.signal;
   return new Promise<never>((_resolve,reject)=>{
    input.signal.addEventListener("abort",()=>reject(new Error("provider aborted")),{once:true});
   });
  });
  const provider:GabrooSpeechRecognitionProvider={transcribe};
  const pending=recognizeGabrooAudio({
   audio,metadata,consentGranted:true,provider,signal:requestController.signal
  });
  expect(transcribe).toHaveBeenCalledTimes(1);
  expect(providerSignal?.aborted).toBe(false);
  requestController.abort();
  await expect(pending).rejects.toMatchObject({code:"PROVIDER_FAILED"});
  expect(providerSignal?.aborted).toBe(true);
 });

 it("rejects promptly when a provider ignores the cancellation signal",async()=>{
  const requestController=new AbortController();
  let providerSignal:AbortSignal|undefined;
  const transcribe=vi.fn((_input:Parameters<GabrooSpeechRecognitionProvider["transcribe"]>[0])=>{
   providerSignal=_input.signal;
   return new Promise<typeof transcript>(()=>{});
  });
  const provider:GabrooSpeechRecognitionProvider={transcribe};
  const pending=recognizeGabrooAudio({
   audio,metadata,consentGranted:true,provider,signal:requestController.signal
  });
  expect(transcribe).toHaveBeenCalledTimes(1);
  requestController.abort();
  await expect(pending).rejects.toMatchObject({code:"PROVIDER_FAILED"});
  expect(providerSignal?.aborted).toBe(true);
 });

 it("enforces the timeout when a provider ignores its abort signal",async()=>{
  let providerSignal:AbortSignal|undefined;
  const transcribe=vi.fn((_input:Parameters<GabrooSpeechRecognitionProvider["transcribe"]>[0])=>{
   providerSignal=_input.signal;
   return new Promise<typeof transcript>(()=>{});
  });
  const provider:GabrooSpeechRecognitionProvider={transcribe};
  await expect(recognizeGabrooAudio({
   audio,metadata,consentGranted:true,provider,timeoutMs:5
  })).rejects.toMatchObject({code:"PROVIDER_TIMEOUT"});
  expect(transcribe).toHaveBeenCalledTimes(1);
  expect(providerSignal?.aborted).toBe(true);
 });

 it.each([
  ["zero",0],
  ["fractional",1.5],
  ["above the supported maximum",GABROO_RECOGNITION_MAX_TIMEOUT_MS+1]
 ] as const)("rejects an invalid %s timeout before provider invocation",async(_label,timeoutMs)=>{
  const transcribe=vi.fn(async (_input:Parameters<GabrooSpeechRecognitionProvider["transcribe"]>[0])=>transcript);
  const provider:GabrooSpeechRecognitionProvider={transcribe};
  await expect(recognizeGabrooAudio({
   audio,metadata,consentGranted:true,provider,timeoutMs
  })).rejects.toMatchObject({code:"INVALID_TIMEOUT"});
  expect(transcribe).not.toHaveBeenCalled();
 });

 it("removes the request cancellation listener after recognition succeeds",async()=>{
  const requestController=new AbortController();
  let providerSignal:AbortSignal|undefined;
  const provider:GabrooSpeechRecognitionProvider={transcribe:async input=>{
   providerSignal=input.signal;
   return transcript;
  }};
  await expect(recognizeGabrooAudio({
   audio,metadata,consentGranted:true,provider,signal:requestController.signal
  })).resolves.toEqual(transcript);
  expect(providerSignal?.aborted).toBe(false);
  requestController.abort();
  expect(providerSignal?.aborted).toBe(false);
 });

 it("does not invoke the provider when the request is already cancelled",async()=>{
  const requestController=new AbortController();
  requestController.abort();
  const transcribe=vi.fn(async (_input:Parameters<GabrooSpeechRecognitionProvider["transcribe"]>[0])=>transcript);
  const provider:GabrooSpeechRecognitionProvider={transcribe};
  await expect(recognizeGabrooAudio({
   audio,metadata,consentGranted:true,provider,signal:requestController.signal
  })).rejects.toMatchObject({code:"PROVIDER_FAILED"});
  expect(transcribe).not.toHaveBeenCalled();
 });
});
