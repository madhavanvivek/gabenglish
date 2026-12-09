/**
 * Provider-neutral storage boundary for Stage 1 listening recordings.
 *
 * Implementations must keep objects private, issue short-lived HTTPS grants,
 * and calculate metadata from the stored bytes (not caller-supplied metadata).
 * No storage vendor is selected or configured by this contract.
 */
export const STAGE_ONE_AUDIO_CONTENT_TYPES=[
 "audio/mp4","audio/m4a","audio/aac","audio/wav","audio/x-wav","audio/ogg","audio/webm"
] as const;

export type StageOneAudioContentType=typeof STAGE_ONE_AUDIO_CONTENT_TYPES[number];

export type StageOneAudioUploadIntentInput={
 objectKey:string;
 contentType:StageOneAudioContentType;
 maxBytes:number;
 expiresInSeconds:number;
};

export type StageOneAudioUploadIntent={
 objectKey:string;
 url:string;
 method:"PUT";
 headers:Record<string,string>;
 expiresAt:string;
};

export type StageOneAudioObjectMetadata={
 objectKey:string;
 contentType:string;
 sizeBytes:number;
 checksumSha256:string;
};

export type StageOneAudioPlaybackGrant={
 url:string;
 expiresAt:string;
};

export interface StageOneListeningAudioStorage{
 /** Stable identifier persisted in stage_one_listening_audio_assets.storage_backend. */
 readonly backendId:string;
 createUploadIntent(input:StageOneAudioUploadIntentInput):Promise<StageOneAudioUploadIntent>;
 inspectObject(objectKey:string):Promise<StageOneAudioObjectMetadata|null>;
 createPlaybackGrant(objectKey:string,expiresInSeconds:number):Promise<StageOneAudioPlaybackGrant>;
}

const MAX_UPLOAD_GRANT_SECONDS=15*60;
const MAX_PLAYBACK_GRANT_SECONDS=5*60;
const MIN_GRANT_SECONDS=30;

function secureHttpsUrl(value:string):boolean{
 try{
  const url=new URL(value);
  return url.protocol==="https:"&&!url.username&&!url.password&&!url.hash;
 }catch{return false;}
}

function validExpiry(value:string,now:number,maxSeconds:number):boolean{
 const expiry=Date.parse(value);
 return Number.isFinite(expiry)&&expiry>now&&expiry<=now+maxSeconds*1000;
}

export function validateStageOneAudioUploadIntent(
 intent:StageOneAudioUploadIntent,
 expected:Pick<StageOneAudioUploadIntentInput,"objectKey"|"contentType">,
 now=Date.now()
):boolean{
 const expiry=Date.parse(intent.expiresAt);
 const ttl=(expiry-now)/1000;
 const headers=Object.fromEntries(Object.entries(intent.headers).map(([key,value])=>[key.toLowerCase(),value]));
 return intent.objectKey===expected.objectKey
  &&intent.method==="PUT"
  &&secureHttpsUrl(intent.url)
  &&Number.isFinite(ttl)
  &&ttl>=MIN_GRANT_SECONDS
  &&ttl<=MAX_UPLOAD_GRANT_SECONDS
  &&headers["content-type"]?.toLowerCase()===expected.contentType;
}

export function validateStageOneAudioObjectMetadata(
 metadata:StageOneAudioObjectMetadata,
 expected:Pick<StageOneAudioUploadIntentInput,"objectKey"|"contentType"|"maxBytes">
):boolean{
 return metadata.objectKey===expected.objectKey
  &&metadata.contentType===expected.contentType
  &&Number.isSafeInteger(metadata.sizeBytes)
  &&metadata.sizeBytes>0
  &&metadata.sizeBytes<=expected.maxBytes
  &&/^[a-f0-9]{64}$/.test(metadata.checksumSha256);
}

export function validateStageOneAudioPlaybackGrant(grant:StageOneAudioPlaybackGrant,now=Date.now()):boolean{
 return secureHttpsUrl(grant.url)&&validExpiry(grant.expiresAt,now,MAX_PLAYBACK_GRANT_SECONDS)
  &&Date.parse(grant.expiresAt)>=now+MIN_GRANT_SECONDS*1000;
}
