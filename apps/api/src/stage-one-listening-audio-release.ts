import type {Pool} from "pg";
import type {
 StageOneAudioContentType,
 StageOneAudioPlaybackGrant,
 StageOneAudioUploadIntent,
 StageOneListeningAudioStorage
} from "./stage-one-listening-audio-storage.js";
import {
 validateStageOneAudioObjectMetadata,
 validateStageOneAudioPlaybackGrant,
 validateStageOneAudioUploadIntent
} from "./stage-one-listening-audio-storage.js";

export type StageOneAudioProfile="slow_clear"|"natural_paced";
export type StageOneAudioReleaseAsset={
 listening_script_id:string;
 profile:StageOneAudioProfile;
 status:string;
 storage_backend:string|null;
 object_key:string|null;
 content_type:string|null;
 size_bytes:string|number|null;
 checksum_sha256:string|null;
};

export interface StageOneAudioReleaseRepository {
 getAsset(listeningScriptId:string,profile:StageOneAudioProfile):Promise<StageOneAudioReleaseAsset|undefined>;
}

export class StageOneAudioReleaseError extends Error {
 constructor(readonly code:"ASSET_NOT_FOUND"|"ASSET_NOT_RECORDABLE"|"STORAGE_BACKEND_MISMATCH"|"UPLOAD_INTENT_INVALID"|"AUDIO_NOT_QA_APPROVED"|"AUDIO_OBJECT_MISMATCH"|"PLAYBACK_GRANT_INVALID"){
  super(code);
  this.name="StageOneAudioReleaseError";
 }
}

/** PostgreSQL read adapter. It never mutates release or QA state. */
export function createStageOneAudioReleaseRepository(pool:Pool):StageOneAudioReleaseRepository {
 return {
  async getAsset(listeningScriptId,profile){
   const result=await pool.query<StageOneAudioReleaseAsset>(
    `SELECT listening_script_id,profile,status,storage_backend,object_key,content_type,
      size_bytes,checksum_sha256
     FROM stage_one_listening_audio_assets
     WHERE listening_script_id=$1 AND profile=$2`,
    [listeningScriptId,profile]
   );
   return result.rows[0];
  }
 };
}

const STAGE_ONE_AUDIO_UPLOAD_MAX_BYTES=8*1024*1024;
const STAGE_ONE_AUDIO_UPLOAD_TTL_SECONDS=5*60;

/**
 * Creates an admin-side upload intent only for a DB slot already cleared by
 * all three script editors. The key is server-derived; clients never choose it.
 * The calling HTTP route must enforce an authenticated audio-recording admin role.
 */
export async function createStageOneRecordingUploadIntent(input:{
 repository:StageOneAudioReleaseRepository;
 storage:StageOneListeningAudioStorage;
 listeningScriptId:string;
 profile:StageOneAudioProfile;
 now?:number;
}):Promise<{backendId:string;intent:StageOneAudioUploadIntent}>{
 const asset=await input.repository.getAsset(input.listeningScriptId,input.profile);
 if(!asset)throw new StageOneAudioReleaseError("ASSET_NOT_FOUND");
 if(asset.status!=="ready_to_record")throw new StageOneAudioReleaseError("ASSET_NOT_RECORDABLE");
 if(!/^[a-z][a-z0-9_-]{1,47}$/.test(input.storage.backendId)){
  throw new StageOneAudioReleaseError("STORAGE_BACKEND_MISMATCH");
 }
 if(asset.storage_backend&&asset.storage_backend!==input.storage.backendId){
  throw new StageOneAudioReleaseError("STORAGE_BACKEND_MISMATCH");
 }
 if(!/^[a-z0-9][a-z0-9._-]{1,159}$/.test(input.listeningScriptId)){
  throw new StageOneAudioReleaseError("ASSET_NOT_RECORDABLE");
 }
 const objectKey=`stage-one/${input.listeningScriptId}/${input.profile}.m4a`;
 const contentType:StageOneAudioContentType="audio/mp4";
 const intent=await input.storage.createUploadIntent({
  objectKey,contentType,maxBytes:STAGE_ONE_AUDIO_UPLOAD_MAX_BYTES,
  expiresInSeconds:STAGE_ONE_AUDIO_UPLOAD_TTL_SECONDS
 });
 if(!validateStageOneAudioUploadIntent(intent,{objectKey,contentType},input.now??Date.now())){
  throw new StageOneAudioReleaseError("UPLOAD_INTENT_INVALID");
 }
 return {backendId:input.storage.backendId,intent};
}

/**
 * Re-checks the database release gate and the actual stored object immediately
 * before issuing a short-lived playback grant. No caller-supplied URL is trusted.
 */
export async function createStageOneApprovedPlaybackGrant(input:{
 repository:StageOneAudioReleaseRepository;
 storage:StageOneListeningAudioStorage;
 listeningScriptId:string;
 profile:StageOneAudioProfile;
 now?:number;
}):Promise<StageOneAudioPlaybackGrant>{
 const asset=await input.repository.getAsset(input.listeningScriptId,input.profile);
 if(!asset)throw new StageOneAudioReleaseError("ASSET_NOT_FOUND");
 if(asset.status!=="qa_approved"||!asset.storage_backend||!asset.object_key||!asset.content_type||
  !asset.size_bytes||!asset.checksum_sha256){
  throw new StageOneAudioReleaseError("AUDIO_NOT_QA_APPROVED");
 }
 if(!/^[a-z][a-z0-9_-]{1,47}$/.test(input.storage.backendId)||
  asset.storage_backend!==input.storage.backendId){
  throw new StageOneAudioReleaseError("AUDIO_OBJECT_MISMATCH");
 }
 const inspected=await input.storage.inspectObject(asset.object_key);
 const expected={
  objectKey:asset.object_key,
  contentType:asset.content_type as StageOneAudioContentType,
  maxBytes:Number(asset.size_bytes)
 };
 if(!inspected||!validateStageOneAudioObjectMetadata(inspected,expected)||
  inspected.sizeBytes!==Number(asset.size_bytes)||inspected.checksumSha256!==asset.checksum_sha256){
  throw new StageOneAudioReleaseError("AUDIO_OBJECT_MISMATCH");
 }
 const grant=await input.storage.createPlaybackGrant(asset.object_key,120);
 if(!validateStageOneAudioPlaybackGrant(grant,input.now??Date.now())){
  throw new StageOneAudioReleaseError("PLAYBACK_GRANT_INVALID");
 }
 return grant;
}
