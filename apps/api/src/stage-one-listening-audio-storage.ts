/**
 * Provider-neutral storage boundary for Stage 1 listening recordings.
 * Implementations must keep objects private, issue short-lived HTTPS grants,
 * and inspect metadata from the stored bytes rather than caller input.
 */
export const STAGE_ONE_AUDIO_CONTENT_TYPES=[
 "audio/mp4","audio/m4a","audio/aac","audio/wav","audio/x-wav","audio/ogg","audio/webm"
] as const;
export type StageOneAudioContentType=typeof STAGE_ONE_AUDIO_CONTENT_TYPES[number];
export type StageOneAudioUploadIntentInput={
 objectKey:string;contentType:StageOneAudioContentType;maxBytes:number;expiresInSeconds:number;
 /** The signed PUT must be create-only and reject overwriting an existing object. */
 writeOnce:true;
};
export type StageOneAudioUploadIntent={
 objectKey:string;url:string;method:"PUT";headers:Record<string,string>;expiresAt:string;
};
export type StageOneAudioObjectMetadata={
 objectKey:string;contentType:string;sizeBytes:number;checksumSha256:string;
 /** Duration independently probed from the stored audio bytes, in milliseconds. */
 durationMs:number;
};
export type StageOneAudioPlaybackGrant={url:string;expiresAt:string};
export interface StageOneListeningAudioStorage{
 readonly backendId:string;
 createUploadIntent(input:StageOneAudioUploadIntentInput):Promise<StageOneAudioUploadIntent>;
 inspectObject(objectKey:string):Promise<StageOneAudioObjectMetadata|null>;
 createPlaybackGrant(objectKey:string,expiresInSeconds:number):Promise<StageOneAudioPlaybackGrant>;
}
const MAX_PLAYBACK_GRANT_SECONDS=5*60,MIN_GRANT_SECONDS=30;
function secureHttpsUrl(value:string):boolean{
 try{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password&&!url.hash;}catch{return false;}
}
function validExpiry(value:string,now:number,maxSeconds:number):boolean{
 const expiry=Date.parse(value);return Number.isFinite(expiry)&&expiry>now&&expiry<=now+maxSeconds*1000;
}
export function validateStageOneAudioUploadIntent(intent:StageOneAudioUploadIntent,expected:Pick<StageOneAudioUploadIntentInput,"objectKey"|"contentType">,now=Date.now()):boolean{
 if(!intent||typeof intent!=="object"||!intent.headers||typeof intent.headers!=="object"||Array.isArray(intent.headers))return false;
 const headerEntries=Object.entries(intent.headers);
 if(headerEntries.some(([,value])=>typeof value!=="string"))return false;
 const normalizedHeaderNames=headerEntries.map(([key])=>key.toLowerCase());
 if(new Set(normalizedHeaderNames).size!==normalizedHeaderNames.length)return false;
 const expiry=Date.parse(intent.expiresAt),ttl=(expiry-now)/1000;
 const headers=Object.fromEntries(headerEntries.map(([key,value])=>[key.toLowerCase(),value]));
 return intent.objectKey===expected.objectKey&&intent.method==="PUT"&&secureHttpsUrl(intent.url)
  &&Number.isFinite(ttl)&&ttl>=MIN_GRANT_SECONDS&&ttl<=5*60
  &&headers["content-type"]?.toLowerCase()===expected.contentType
  &&headers["if-none-match"]==="*";
}
export function validateStageOneAudioObjectMetadata(metadata:StageOneAudioObjectMetadata,expected:Pick<StageOneAudioUploadIntentInput,"objectKey"|"contentType"|"maxBytes">):boolean{
 if(!metadata||typeof metadata!=="object")return false;
 return metadata.objectKey===expected.objectKey&&metadata.contentType===expected.contentType
  &&Number.isSafeInteger(metadata.sizeBytes)&&metadata.sizeBytes>0&&metadata.sizeBytes<=expected.maxBytes
  &&typeof metadata.checksumSha256==="string"&&/^[a-f0-9]{64}$/.test(metadata.checksumSha256)
  &&Number.isSafeInteger(metadata.durationMs)&&metadata.durationMs>0;
}
export function validateStageOneAudioPlaybackGrant(grant:StageOneAudioPlaybackGrant,now=Date.now()):boolean{
 if(!grant||typeof grant!=="object"||typeof grant.url!=="string"||typeof grant.expiresAt!=="string")return false;
 return secureHttpsUrl(grant.url)&&validExpiry(grant.expiresAt,now,MAX_PLAYBACK_GRANT_SECONDS)
  &&Date.parse(grant.expiresAt)>=now+MIN_GRANT_SECONDS*1000;
}
