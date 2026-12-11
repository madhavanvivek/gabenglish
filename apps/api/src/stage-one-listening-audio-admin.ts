import type {FastifyInstance} from "fastify";
import type {Pool} from "pg";
import {z} from "zod";
import type {AppConfig} from "./config.js";
import {authenticateAdmin} from "./admin.js";
import type {StageOneListeningAudioStorage} from "./stage-one-listening-audio-storage.js";
import {createStageOneAudioReleaseRepository,createStageOneRecordingUploadIntent,finalizeStageOneRecordingUpload,StageOneAudioReleaseError} from "./stage-one-listening-audio-release.js";
const paramsSchema=z.object({scriptId:z.string().min(2).max(160),profile:z.enum(["slow_clear","natural_paced"])}).strict();
const finalizeBodySchema=z.object({recorded_by:z.string().trim().min(1).max(160)}).strict();
function sendError(reply:any,requestId:string,status:number,code:string,message:string){return reply.code(status).send({error:{code,message,request_id:requestId}});}
function releaseErrorStatus(error:StageOneAudioReleaseError){
 switch(error.code){
  case "ASSET_NOT_FOUND":return 404;
  case "ASSET_NOT_RECORDABLE":case "STORAGE_BACKEND_MISMATCH":case "UPLOAD_FINALIZATION_CONFLICT":return 409;
  case "AUDIO_OBJECT_MISMATCH":return 422;
  default:return 502;
 }
}
/** Recording routes are superadmin-only until an audited recording-admin role exists. */
export async function registerStageOneAudioAdminRoutes(app:FastifyInstance,pool:Pool,config:AppConfig,storage?:StageOneListeningAudioStorage){
 const repository=createStageOneAudioReleaseRepository(pool);
 app.get("/api/v1/admin/educator/curriculum/listening-scripts/audio/recording-queue",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,config.AUTH_TOKEN_SECRET);
  if(!admin)return sendError(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!admin.roles.includes("superadmin"))return sendError(reply,request.id,403,"SUPERADMIN_REQUIRED","Only a superadmin can access the Stage 1 recording queue.");
  const result=await pool.query(
   "SELECT a.listening_script_id AS script_id,s.lesson_id,s.title,a.profile,a.status,a.recording_revision FROM stage_one_listening_audio_assets a JOIN stage_one_listening_scripts s ON s.id=a.listening_script_id WHERE a.status='ready_to_record' ORDER BY s.lesson_id,a.listening_script_id,a.profile LIMIT 100"
  );
  return {items:result.rows};
 });
 app.post("/api/v1/admin/educator/curriculum/listening-scripts/:scriptId/audio/:profile/upload-intent",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,config.AUTH_TOKEN_SECRET);
  if(!admin)return sendError(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!admin.roles.includes("superadmin"))return sendError(reply,request.id,403,"SUPERADMIN_REQUIRED","Only a superadmin can create Stage 1 recording upload intents.");
  if(!storage)return sendError(reply,request.id,503,"AUDIO_STORAGE_UNAVAILABLE","Private recording storage is not configured. No upload has been authorised.");
  const params=paramsSchema.safeParse(request.params);
  if(!params.success)return sendError(reply,request.id,400,"VALIDATION_ERROR","Check the listening script ID and recording profile.");
  try{
   const result=await createStageOneRecordingUploadIntent({repository,storage,listeningScriptId:params.data.scriptId,profile:params.data.profile});
   await pool.query("INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'curriculum.listening_audio.upload_intent_created','listening_script_audio',$2,$3,$4::jsonb)",
    [admin.id,params.data.scriptId,request.id,JSON.stringify({profile:params.data.profile,storage_backend:result.backendId,expires_at:result.intent.expiresAt})]);
   return {backend_id:result.backendId,upload_intent:result.intent,max_upload_bytes:8*1024*1024,message:"Short-lived create-only upload authorisation created. This does not approve or publish audio."};
  }catch(error){
   if(error instanceof StageOneAudioReleaseError)return sendError(reply,request.id,releaseErrorStatus(error),error.code,"The recording upload intent could not be created. Check editorial readiness and storage configuration.");
   throw error;
  }
 });
 app.post("/api/v1/admin/educator/curriculum/listening-scripts/:scriptId/audio/:profile/finalize",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,config.AUTH_TOKEN_SECRET);
  if(!admin)return sendError(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!admin.roles.includes("superadmin"))return sendError(reply,request.id,403,"SUPERADMIN_REQUIRED","Only a superadmin can finalise Stage 1 recordings.");
  if(!storage)return sendError(reply,request.id,503,"AUDIO_STORAGE_UNAVAILABLE","Private recording storage is not configured. No recording metadata has been saved.");
  const params=paramsSchema.safeParse(request.params),body=finalizeBodySchema.safeParse(request.body);
  if(!params.success||!body.success)return sendError(reply,request.id,400,"VALIDATION_ERROR","Provide a valid script, profile and recording speaker identifier.");
  try{
   const result=await finalizeStageOneRecordingUpload({repository,storage,listeningScriptId:params.data.scriptId,profile:params.data.profile,recordedBy:body.data.recorded_by,uploadedByAdminAccountId:admin.id,requestId:request.id});
   return {asset:{status:"recorded_pending_qa",profile:params.data.profile,storage_backend:result.backendId,size_bytes:result.sizeBytes,checksum_sha256:result.checksumSha256,duration_ms:result.durationMs,recorded_by:body.data.recorded_by},qa_approved:false,learner_playback_enabled:false,message:"Stored audio was inspected and recording metadata saved. Independent human audio QA is still required."};
  }catch(error){
   if(error instanceof StageOneAudioReleaseError)return sendError(reply,request.id,releaseErrorStatus(error),error.code,"The recording could not be finalised. Verify the uploaded object and recording slot state.");
   throw error;
  }
 });

 app.post("/api/v1/admin/educator/curriculum/listening-scripts/:scriptId/audio/:profile/reopen-for-recording",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,config.AUTH_TOKEN_SECRET);
  if(!admin)return sendError(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!admin.roles.includes("superadmin"))return sendError(reply,request.id,403,"SUPERADMIN_REQUIRED","Only a superadmin can reopen a recording for correction.");
  const params=paramsSchema.safeParse(request.params);
  if(!params.success)return sendError(reply,request.id,400,"VALIDATION_ERROR","Check the listening script ID and recording profile.");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const current=await client.query<{status:string;recording_revision:number}>(
    "SELECT status,recording_revision FROM stage_one_listening_audio_assets WHERE listening_script_id=$1 AND profile=$2 FOR UPDATE",
    [params.data.scriptId,params.data.profile]
   );
   const asset=current.rows[0];
   if(!asset){await client.query("ROLLBACK");return sendError(reply,request.id,404,"AUDIO_ASSET_NOT_FOUND","The recording slot was not found.");}
   if(asset.status!=="qa_changes_requested"){await client.query("ROLLBACK");return sendError(reply,request.id,409,"AUDIO_NOT_AWAITING_CORRECTION","Only a recording returned by QA can be reopened.");}
   if(!Number.isSafeInteger(asset.recording_revision)||asset.recording_revision<1||asset.recording_revision>=2147483647){
    await client.query("ROLLBACK");
    return sendError(reply,request.id,409,"AUDIO_REVISION_LIMIT_REACHED","This recording has reached the maximum supported revision. Contact support before attempting another recording.");
   }
   const archived=await client.query(
    `INSERT INTO stage_one_listening_audio_asset_revisions(
      listening_script_id,profile,recording_revision,status,storage_backend,object_key,content_type,size_bytes,
      checksum_sha256,duration_ms,recorded_by,recorded_at,uploaded_by_admin_account_id,qa_status,
      qa_reviewer_admin_account_id,qa_reviewed_at,qa_checks,qa_notes
     )
     SELECT listening_script_id,profile,recording_revision,status,storage_backend,object_key,content_type,size_bytes,
      checksum_sha256,duration_ms,recorded_by,recorded_at,uploaded_by_admin_account_id,qa_status,
      qa_reviewer_admin_account_id,qa_reviewed_at,qa_checks,qa_notes
     FROM stage_one_listening_audio_assets
     WHERE listening_script_id=$1 AND profile=$2 AND status='qa_changes_requested'
     RETURNING recording_revision`,
    [params.data.scriptId,params.data.profile]
   );
   if(archived.rowCount!==1){await client.query("ROLLBACK");return sendError(reply,request.id,409,"AUDIO_REVISION_ARCHIVE_FAILED","The previous recording attempt could not be archived.");}
   const updated=await client.query(
    `UPDATE stage_one_listening_audio_assets SET status='ready_to_record',recording_revision=recording_revision+1,
      object_key=NULL,content_type=NULL,size_bytes=NULL,checksum_sha256=NULL,duration_ms=NULL,recorded_by=NULL,
      recorded_at=NULL,uploaded_by_admin_account_id=NULL,qa_status='not_started',qa_reviewer_admin_account_id=NULL,
      qa_reviewed_at=NULL,qa_checks='{}'::jsonb,qa_notes=NULL,updated_at=now()
     WHERE listening_script_id=$1 AND profile=$2 AND status='qa_changes_requested'
     RETURNING recording_revision`,
    [params.data.scriptId,params.data.profile]
   );
   if(!updated.rows[0]){await client.query("ROLLBACK");return sendError(reply,request.id,409,"AUDIO_REVISION_REOPEN_FAILED","The recording slot could not be reopened.");}
   await client.query("INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'curriculum.listening_audio.reopened_for_recording','listening_script_audio',$2,$3,$4::jsonb)",
    [admin.id,params.data.scriptId,request.id,JSON.stringify({profile:params.data.profile,previous_revision:asset.recording_revision,new_revision:updated.rows[0].recording_revision})]);
   await client.query("COMMIT");
   return {asset:{status:"ready_to_record",profile:params.data.profile,recording_revision:updated.rows[0].recording_revision},previous_attempt_archived:true,message:"The failed recording attempt was archived. A new create-only upload intent can now be issued for the next revision."};
  }catch(cause){await client.query("ROLLBACK");throw cause;}finally{client.release();}
 });
}
