import type {Pool} from "pg";
import type {StageOneAudioContentType,StageOneAudioPlaybackGrant,StageOneAudioUploadIntent,StageOneListeningAudioStorage} from "./stage-one-listening-audio-storage.js";
import {validateStageOneAudioObjectMetadata,validateStageOneAudioPlaybackGrant,validateStageOneAudioUploadIntent} from "./stage-one-listening-audio-storage.js";
export type StageOneAudioProfile="slow_clear"|"natural_paced";
export type StageOneAudioReleaseAsset={listening_script_id:string;profile:StageOneAudioProfile;status:string;storage_backend:string|null;object_key:string|null;content_type:string|null;size_bytes:string|number|null;checksum_sha256:string|null;duration_ms:number|null;recording_revision:number;};
export interface StageOneAudioReleaseRepository{getAsset(listeningScriptId:string,profile:StageOneAudioProfile):Promise<StageOneAudioReleaseAsset|undefined>;}
export interface StageOneAudioRecordingRepository extends StageOneAudioReleaseRepository{
 saveVerifiedRecording(input:{listeningScriptId:string;profile:StageOneAudioProfile;recordingRevision:number;backendId:string;objectKey:string;contentType:StageOneAudioContentType;sizeBytes:number;checksumSha256:string;durationMs:number;recordedBy:string;uploadedByAdminAccountId:string;requestId:string}):Promise<boolean>;
}
export class StageOneAudioReleaseError extends Error{
 constructor(readonly code:"ASSET_NOT_FOUND"|"ASSET_NOT_RECORDABLE"|"STORAGE_BACKEND_MISMATCH"|"UPLOAD_INTENT_INVALID"|"AUDIO_NOT_QA_APPROVED"|"AUDIO_OBJECT_MISMATCH"|"PLAYBACK_GRANT_INVALID"|"UPLOAD_FINALIZATION_CONFLICT"){
  super(code);this.name="StageOneAudioReleaseError";
 }
}
export function createStageOneAudioReleaseRepository(pool:Pool):StageOneAudioRecordingRepository{
 return {
  async getAsset(listeningScriptId,profile){
   const result=await pool.query<StageOneAudioReleaseAsset>(`SELECT listening_script_id,profile,status,storage_backend,object_key,content_type,size_bytes,checksum_sha256,duration_ms,recording_revision
    FROM stage_one_listening_audio_assets WHERE listening_script_id=$1 AND profile=$2`,[listeningScriptId,profile]);
   return result.rows[0];
  },
  async saveVerifiedRecording(input){
   const client=await pool.connect();
   try{
    await client.query("BEGIN");
    const result=await client.query(`UPDATE stage_one_listening_audio_assets SET status='recorded_pending_qa',
     storage_backend=$3,object_key=$4,content_type=$5,size_bytes=$6,checksum_sha256=$7,duration_ms=$8,
     recorded_by=$9,recorded_at=now(),uploaded_by_admin_account_id=$10,updated_at=now()
     WHERE listening_script_id=$1 AND profile=$2 AND status='ready_to_record'
       AND (storage_backend IS NULL OR storage_backend=$3) AND object_key IS NULL
       AND recording_revision=$11
     RETURNING listening_script_id`,
    [input.listeningScriptId,input.profile,input.backendId,input.objectKey,input.contentType,input.sizeBytes,
     input.checksumSha256,input.durationMs,input.recordedBy,input.uploadedByAdminAccountId,input.recordingRevision]);
    if(result.rowCount!==1){await client.query("ROLLBACK");return false;}
    await client.query("INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'curriculum.listening_audio.upload_finalized','listening_script_audio',$2,$3,$4::jsonb)",
     [input.uploadedByAdminAccountId,input.listeningScriptId,input.requestId,JSON.stringify({profile:input.profile,recording_revision:input.recordingRevision,storage_backend:input.backendId,size_bytes:input.sizeBytes,checksum_sha256:input.checksumSha256,duration_ms:input.durationMs})]);
    await client.query("COMMIT");
    return true;
   }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
  }
 };
}
const STAGE_ONE_AUDIO_UPLOAD_MAX_BYTES=8*1024*1024,STAGE_ONE_AUDIO_UPLOAD_TTL_SECONDS=5*60;
function objectKeyFor(id:string,profile:StageOneAudioProfile,revision:number){return `stage-one/${id}/${profile}/revision-${revision}.m4a`;}
export async function createStageOneRecordingUploadIntent(input:{repository:StageOneAudioReleaseRepository;storage:StageOneListeningAudioStorage;listeningScriptId:string;profile:StageOneAudioProfile;now?:number}):Promise<{backendId:string;intent:StageOneAudioUploadIntent}>{
 const asset=await input.repository.getAsset(input.listeningScriptId,input.profile);
 if(!asset)throw new StageOneAudioReleaseError("ASSET_NOT_FOUND");
 if(asset.status!=="ready_to_record"||asset.object_key)throw new StageOneAudioReleaseError("ASSET_NOT_RECORDABLE");
 if(!Number.isSafeInteger(asset.recording_revision)||asset.recording_revision<1)throw new StageOneAudioReleaseError("ASSET_NOT_RECORDABLE");
 if(!/^[a-z][a-z0-9_-]{1,47}$/.test(input.storage.backendId)||(asset.storage_backend&&asset.storage_backend!==input.storage.backendId))
  throw new StageOneAudioReleaseError("STORAGE_BACKEND_MISMATCH");
 if(!/^[a-z0-9][a-z0-9._-]{1,159}$/.test(input.listeningScriptId))throw new StageOneAudioReleaseError("ASSET_NOT_RECORDABLE");
 const objectKey=objectKeyFor(input.listeningScriptId,input.profile,asset.recording_revision),contentType:StageOneAudioContentType="audio/mp4";
 const intent=await input.storage.createUploadIntent({objectKey,contentType,maxBytes:STAGE_ONE_AUDIO_UPLOAD_MAX_BYTES,expiresInSeconds:STAGE_ONE_AUDIO_UPLOAD_TTL_SECONDS,writeOnce:true});
 if(!validateStageOneAudioUploadIntent(intent,{objectKey,contentType},input.now??Date.now()))throw new StageOneAudioReleaseError("UPLOAD_INTENT_INVALID");
 return {backendId:input.storage.backendId,intent};
}
/** Finalises only a create-only uploaded object whose stored bytes pass independent metadata inspection. */
export async function finalizeStageOneRecordingUpload(input:{
 repository:StageOneAudioRecordingRepository;storage:StageOneListeningAudioStorage;listeningScriptId:string;
 profile:StageOneAudioProfile;recordedBy:string;uploadedByAdminAccountId:string;requestId:string;
}):Promise<{backendId:string;objectKey:string;sizeBytes:number;checksumSha256:string;durationMs:number}>{
 const asset=await input.repository.getAsset(input.listeningScriptId,input.profile);
 if(!asset)throw new StageOneAudioReleaseError("ASSET_NOT_FOUND");
 if(asset.status!=="ready_to_record"||asset.object_key)throw new StageOneAudioReleaseError("ASSET_NOT_RECORDABLE");
 if(!Number.isSafeInteger(asset.recording_revision)||asset.recording_revision<1)throw new StageOneAudioReleaseError("ASSET_NOT_RECORDABLE");
 if(!/^[a-z][a-z0-9_-]{1,47}$/.test(input.storage.backendId)||(asset.storage_backend&&asset.storage_backend!==input.storage.backendId))
  throw new StageOneAudioReleaseError("STORAGE_BACKEND_MISMATCH");
 if(!/^[a-z0-9][a-z0-9._-]{1,159}$/.test(input.listeningScriptId))throw new StageOneAudioReleaseError("ASSET_NOT_RECORDABLE");
 const objectKey=objectKeyFor(input.listeningScriptId,input.profile,asset.recording_revision),contentType:StageOneAudioContentType="audio/mp4";
 const metadata=await input.storage.inspectObject(objectKey);
 if(!metadata||!validateStageOneAudioObjectMetadata(metadata,{objectKey,contentType,maxBytes:STAGE_ONE_AUDIO_UPLOAD_MAX_BYTES}))
  throw new StageOneAudioReleaseError("AUDIO_OBJECT_MISMATCH");
 const recordedBy=input.recordedBy.trim();
 if(!recordedBy||recordedBy.length>160)throw new StageOneAudioReleaseError("ASSET_NOT_RECORDABLE");
 const saved=await input.repository.saveVerifiedRecording({
  listeningScriptId:input.listeningScriptId,profile:input.profile,backendId:input.storage.backendId,
  objectKey,contentType,recordingRevision:asset.recording_revision,sizeBytes:metadata.sizeBytes,checksumSha256:metadata.checksumSha256,
  durationMs:metadata.durationMs,recordedBy,uploadedByAdminAccountId:input.uploadedByAdminAccountId,requestId:input.requestId
 });
 if(!saved)throw new StageOneAudioReleaseError("UPLOAD_FINALIZATION_CONFLICT");
 return {backendId:input.storage.backendId,objectKey,sizeBytes:metadata.sizeBytes,checksumSha256:metadata.checksumSha256,durationMs:metadata.durationMs};
}
export async function createStageOneApprovedPlaybackGrant(input:{repository:StageOneAudioReleaseRepository;storage:StageOneListeningAudioStorage;listeningScriptId:string;profile:StageOneAudioProfile;now?:number}):Promise<StageOneAudioPlaybackGrant>{
 const asset=await input.repository.getAsset(input.listeningScriptId,input.profile);
 if(!asset)throw new StageOneAudioReleaseError("ASSET_NOT_FOUND");
 if(asset.status!=="qa_approved"||!Number.isSafeInteger(asset.recording_revision)||asset.recording_revision<1||!asset.storage_backend||!asset.object_key||!asset.content_type||!asset.size_bytes||!asset.checksum_sha256||!Number.isSafeInteger(asset.duration_ms)||Number(asset.duration_ms)<=0)
  throw new StageOneAudioReleaseError("AUDIO_NOT_QA_APPROVED");
 if(!/^[a-z][a-z0-9_-]{1,47}$/.test(input.storage.backendId)||asset.storage_backend!==input.storage.backendId)
  throw new StageOneAudioReleaseError("AUDIO_OBJECT_MISMATCH");
 const inspected=await input.storage.inspectObject(asset.object_key);
 const expected={objectKey:asset.object_key,contentType:asset.content_type as StageOneAudioContentType,maxBytes:Number(asset.size_bytes)};
 if(!inspected||!validateStageOneAudioObjectMetadata(inspected,expected)||inspected.sizeBytes!==Number(asset.size_bytes)||inspected.checksumSha256!==asset.checksum_sha256||inspected.durationMs!==Number(asset.duration_ms))
  throw new StageOneAudioReleaseError("AUDIO_OBJECT_MISMATCH");
 const grant=await input.storage.createPlaybackGrant(asset.object_key,120);
 if(!validateStageOneAudioPlaybackGrant(grant,input.now??Date.now()))throw new StageOneAudioReleaseError("PLAYBACK_GRANT_INVALID");
 return grant;
}
