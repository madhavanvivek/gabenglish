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
   const result=await finalizeStageOneRecordingUpload({repository,storage,listeningScriptId:params.data.scriptId,profile:params.data.profile,recordedBy:body.data.recorded_by,uploadedByAdminAccountId:admin.id});
   await pool.query("INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'curriculum.listening_audio.upload_finalized','listening_script_audio',$2,$3,$4::jsonb)",
    [admin.id,params.data.scriptId,request.id,JSON.stringify({profile:params.data.profile,storage_backend:result.backendId,size_bytes:result.sizeBytes,checksum_sha256:result.checksumSha256,duration_ms:result.durationMs})]);
   return {asset:{status:"recorded_pending_qa",profile:params.data.profile,storage_backend:result.backendId,size_bytes:result.sizeBytes,checksum_sha256:result.checksumSha256,duration_ms:result.durationMs,recorded_by:body.data.recorded_by},qa_approved:false,learner_playback_enabled:false,message:"Stored audio was inspected and recording metadata saved. Independent human audio QA is still required."};
  }catch(error){
   if(error instanceof StageOneAudioReleaseError)return sendError(reply,request.id,releaseErrorStatus(error),error.code,"The recording could not be finalised. Verify the uploaded object and recording slot state.");
   throw error;
  }
 });
}
