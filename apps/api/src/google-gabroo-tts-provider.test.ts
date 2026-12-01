import {describe,expect,it,vi} from "vitest";
import {createGoogleCloudGabrooTtsProvider,type GoogleTextToSpeechClient} from "./google-gabroo-tts-provider.js";

function makeCall(response:{audioContent?:Uint8Array|string|null}){
 let resolve!:(value:[{audioContent?:Uint8Array|string|null}])=>void;
 const promise= new Promise<[typeof response]>(r=>{resolve=r;}) as Promise<[typeof response]>&{cancel?:()=>void};
 const cancel=vi.fn();
 promise.cancel=cancel;
 return {promise,resolve,cancel};
}

describe("Google Cloud Gabroo TTS adapter",()=>{
 it("maps Malayalam male voice requests and MP3 audio into the shared contract",async()=>{
  const call=makeCall({audioContent:new Uint8Array([1,2,3])});
  const synthesizeSpeech=vi.fn(()=>call.promise);
  const client={synthesizeSpeech} as unknown as GoogleTextToSpeechClient;
  const provider=createGoogleCloudGabrooTtsProvider({client,voiceNames:{"ml-IN":"approved-ml-voice","en-IN":"approved-en-voice"}});
  call.resolve([{audioContent:new Uint8Array([1,2,3])}]);
  const result=await provider.synthesize({text:"നമസ്കാരം",language:"ml-IN",speakingRate:1.1,audioEncoding:"MP3",signal:new AbortController().signal});
  expect(synthesizeSpeech).toHaveBeenCalledWith({
   input:{text:"നമസ്കാരം"},
   voice:{languageCode:"ml-IN",ssmlGender:"MALE",name:"approved-ml-voice"},
   audioConfig:{audioEncoding:"MP3",speakingRate:1.1}
  });
  expect(result).toEqual({audio:new Uint8Array([1,2,3]),mimeType:"audio/mpeg"});
 });
 it("maps English OGG output using its explicitly approved voice",async()=>{
  const call=makeCall({audioContent:new Uint8Array([4,5])});
  const client={synthesizeSpeech:vi.fn(()=>call.promise)} as unknown as GoogleTextToSpeechClient;
  const provider=createGoogleCloudGabrooTtsProvider({client,voiceNames:{"ml-IN":"approved-ml-voice","en-IN":"approved-en-voice"}});
  const pending=provider.synthesize({text:"Hello",language:"en-IN",speakingRate:1,audioEncoding:"OGG_OPUS",signal:new AbortController().signal});
  call.resolve([{audioContent:new Uint8Array([4,5])}]);
  await expect(pending).resolves.toMatchObject({mimeType:"audio/ogg"});
  expect(client.synthesizeSpeech).toHaveBeenCalledWith(expect.objectContaining({
   voice:{languageCode:"en-IN",ssmlGender:"MALE",name:"approved-en-voice"},
   audioConfig:{audioEncoding:"OGG_OPUS",speakingRate:1}
  }));
 });
 it("cancels the Google request when the caller aborts",async()=>{
  const call=makeCall({});
  const client={synthesizeSpeech:vi.fn(()=>call.promise)} as unknown as GoogleTextToSpeechClient;
  const provider=createGoogleCloudGabrooTtsProvider({client,voiceNames:{"ml-IN":"approved-ml-voice","en-IN":"approved-en-voice"}});
  const controller=new AbortController();
  const pending=provider.synthesize({text:"Hello",language:"en-IN",speakingRate:1,audioEncoding:"MP3",signal:controller.signal});
  controller.abort();
  expect(call.cancel).toHaveBeenCalledTimes(1);
  call.resolve([{audioContent:new Uint8Array([1])}]);
  await expect(pending).rejects.toThrow("cancelled");
 });
 it("decodes base64 audio returned by the Google SDK",async()=>{
  const call=makeCall({audioContent:"AQIDBA=="});
  const client={synthesizeSpeech:vi.fn(()=>call.promise)} as unknown as GoogleTextToSpeechClient;
  const provider=createGoogleCloudGabrooTtsProvider({client,voiceNames:{"ml-IN":"approved-ml-voice","en-IN":"approved-en-voice"}});
  call.resolve([{audioContent:"AQIDBA=="}]);
  const result=await provider.synthesize({text:"Hello",language:"en-IN",speakingRate:1,audioEncoding:"MP3",signal:new AbortController().signal});
  expect([...result.audio]).toEqual([1,2,3,4]);
 });
 it("rejects a missing locale voice instead of allowing Google to select a default",async()=>{
  const synthesizeSpeech=vi.fn();
  const client={synthesizeSpeech} as unknown as GoogleTextToSpeechClient;
  const provider=createGoogleCloudGabrooTtsProvider({client,voiceNames:{"ml-IN":"approved-ml-voice","en-IN":""}});
  await expect(provider.synthesize({text:"Hello",language:"en-IN",speakingRate:1,audioEncoding:"MP3",signal:new AbortController().signal})).rejects.toThrow("explicitly approved Gabroo voice");
  expect(synthesizeSpeech).not.toHaveBeenCalled();
 });
 it("rejects empty audio from Google",async()=>{
  const call=makeCall({audioContent:new Uint8Array()});
  const client={synthesizeSpeech:vi.fn(()=>call.promise)} as unknown as GoogleTextToSpeechClient;
  const provider=createGoogleCloudGabrooTtsProvider({client,voiceNames:{"ml-IN":"approved-ml-voice","en-IN":"approved-en-voice"}});
  const pending=provider.synthesize({text:"Hello",language:"en-IN",speakingRate:1,audioEncoding:"MP3",signal:new AbortController().signal});
  call.resolve([{audioContent:new Uint8Array()}]);
  await expect(pending).rejects.toThrow("empty speech audio");
 });
});
