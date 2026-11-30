import {z} from "zod";
import {gabrooSpeechRateSchema,type GabrooSpeechRate} from "./gabroo-speech.js";

export const GABROO_TTS_MAX_TEXT_CHARS=4000;
export const GABROO_TTS_MAX_AUDIO_BYTES=10*1024*1024;
export const GABROO_TTS_DEFAULT_TIMEOUT_MS=15_000;
export const GABROO_TTS_MAX_TIMEOUT_MS=60_000;
export const GABROO_TTS_AUDIO_ENCODINGS=["MP3","OGG_OPUS","LINEAR16"] as const;
export const GABROO_TTS_MIME_TYPES=["audio/mpeg","audio/ogg","audio/wav"] as const;

export const gabrooTtsStatusSchema=z.object({
 available:z.boolean(),
 supported_languages:z.array(z.enum(["ml-IN","en-IN"])).min(1),
 supported_audio_encodings:z.array(z.enum(GABROO_TTS_AUDIO_ENCODINGS)).min(1)
}).strict();
export type GabrooTtsStatus=z.infer<typeof gabrooTtsStatusSchema>;

export const gabrooTtsRequestSchema=z.object({
 text:z.string().trim().min(1).max(GABROO_TTS_MAX_TEXT_CHARS),
 language:z.enum(["ml-IN","en-IN"]),
 speakingRate:gabrooSpeechRateSchema.default(1),
 audioEncoding:z.enum(GABROO_TTS_AUDIO_ENCODINGS).default("MP3")
}).strict();
export type GabrooTtsRequest=z.input<typeof gabrooTtsRequestSchema>;
export type GabrooTtsValidatedRequest=z.output<typeof gabrooTtsRequestSchema>;

export interface GabrooSpeechSynthesisProvider {
 synthesize(input:GabrooTtsValidatedRequest&{signal:AbortSignal}):Promise<{
  audio:Uint8Array;
  mimeType:typeof GABROO_TTS_MIME_TYPES[number];
 }>;
}

export type GabrooTtsErrorCode=
 |"INVALID_REQUEST"|"PROVIDER_UNAVAILABLE"|"PROVIDER_TIMEOUT"
 |"PROVIDER_FAILED"|"INVALID_AUDIO"|"INVALID_TIMEOUT";

export class GabrooTtsError extends Error {
 constructor(public readonly code:GabrooTtsErrorCode,message:string){
  super(message);
  this.name="GabrooTtsError";
 }
}

/**
 * Provider-neutral synthesis boundary. The server injects its configured
 * provider; credentials and provider SDKs never enter the shared contract.
 * Audio is returned in memory and is not persisted by this function.
 */
export async function synthesizeGabrooSpeech(input:{
 request:GabrooTtsRequest;
 provider?:GabrooSpeechSynthesisProvider;
 signal?:AbortSignal;
 timeoutMs?:number;
}):Promise<{audio:Uint8Array;mimeType:typeof GABROO_TTS_MIME_TYPES[number];speakingRate:GabrooSpeechRate}>{
 const parsed=gabrooTtsRequestSchema.safeParse(input.request);
 if(!parsed.success)throw new GabrooTtsError("INVALID_REQUEST","The speech request is invalid.");
 if(!input.provider)throw new GabrooTtsError("PROVIDER_UNAVAILABLE","Gabroo speech synthesis is not configured.");
 const timeoutMs=input.timeoutMs??GABROO_TTS_DEFAULT_TIMEOUT_MS;
 if(!Number.isSafeInteger(timeoutMs)||timeoutMs<=0||timeoutMs>GABROO_TTS_MAX_TIMEOUT_MS){
  throw new GabrooTtsError("INVALID_TIMEOUT","The speech synthesis timeout is invalid.");
 }
 if(input.signal?.aborted)throw new GabrooTtsError("PROVIDER_FAILED","Speech synthesis was cancelled.");
 const controller=new AbortController();
 let timedOut=false;
 let timeout:ReturnType<typeof setTimeout>|undefined;
 let rejectCancellation:(reason:GabrooTtsError)=>void=()=>{};
 const cancellationPromise=new Promise<never>((_,reject)=>{rejectCancellation=reject;});
 const abort=()=>{controller.abort();rejectCancellation(new GabrooTtsError("PROVIDER_FAILED","Speech synthesis was cancelled."));};
 input.signal?.addEventListener("abort",abort,{once:true});
 const timeoutPromise=new Promise<never>((_,reject)=>{
  timeout=setTimeout(()=>{
   timedOut=true;controller.abort();
   reject(new GabrooTtsError("PROVIDER_TIMEOUT","Speech synthesis took too long."));
  },timeoutMs);
 });
 try{
  const raw=await Promise.race([
   cancellationPromise,
   input.provider.synthesize({...parsed.data,signal:controller.signal}),
   timeoutPromise
  ]);
  if(controller.signal.aborted)throw new GabrooTtsError(
   input.signal?.aborted?"PROVIDER_FAILED":"PROVIDER_TIMEOUT",
   input.signal?.aborted?"Speech synthesis was cancelled.":"Speech synthesis took too long."
  );
  if(!(raw.audio instanceof Uint8Array)||raw.audio.byteLength===0
   ||raw.audio.byteLength>GABROO_TTS_MAX_AUDIO_BYTES
   ||!GABROO_TTS_MIME_TYPES.includes(raw.mimeType)){
   throw new GabrooTtsError("INVALID_AUDIO","The speech provider returned invalid audio.");
  }
  return {...raw,speakingRate:parsed.data.speakingRate};
 }catch(error){
  if(error instanceof GabrooTtsError)throw error;
  if(input.signal?.aborted)throw new GabrooTtsError("PROVIDER_FAILED","Speech synthesis was cancelled.");
  if(timedOut)throw new GabrooTtsError("PROVIDER_TIMEOUT","Speech synthesis took too long.");
  throw new GabrooTtsError("PROVIDER_FAILED","Gabroo could not generate speech.");
 }finally{
  if(timeout)clearTimeout(timeout);
  input.signal?.removeEventListener("abort",abort);
 }
}
