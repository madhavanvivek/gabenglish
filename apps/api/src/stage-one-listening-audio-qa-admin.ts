import type {FastifyInstance} from "fastify";
import type {Pool} from "pg";
import {z} from "zod";
import type {AppConfig} from "./config.js";
import {authenticateAdmin} from "./admin.js";
import type {StageOneListeningAudioStorage} from "./stage-one-listening-audio-storage.js";
import {validateStageOneAudioObjectMetadata,validateStageOneAudioPlaybackGrant} from "./stage-one-listening-audio-storage.js";
const checkNames=["script_approved","speaker_assignment_confirmed","wording_matches_approved_script","pronunciation_checked","intelligibility_phone_speaker","intelligibility_headphones","no_clipping_or_distortion","noise_floor_acceptable","leading_trailing_silence_checked","loudness_consistent","playback_profile_verified","transcript_timing_verified"] as const;
const checkSchema=z.object({
 script_approved:z.enum(["passed","failed"]),
 speaker_assignment_confirmed:z.enum(["passed","failed"]),
 wording_matches_approved_script:z.enum(["passed","failed"]),
 pronunciation_checked:z.enum(["passed","failed"]),
 intelligibility_phone_speaker:z.enum(["passed","failed"]),
 intelligibility_headphones:z.enum(["passed","failed"]),
 no_clipping_or_distortion:z.enum(["passed","failed"]),
 noise_floor_acceptable:z.enum(["passed","failed"]),
 leading_trailing_silence_checked:z.enum(["passed","failed"]),
 loudness_consistent:z.enum(["passed","failed"]),
 playback_profile_verified:z.enum(["passed","failed"]),
 transcript_timing_verified:z.enum(["passed","failed"])
}).strict();
const paramsSchema=z.object({scriptId:z.string().min(2).max(160),profile:z.enum(["slow_clear","natural_paced"])}).strict();
const bodySchema=z.object({checks:checkSchema,notes:z.string().trim().max(2000).optional()}).strict();
function error(reply:any,requestId:string,status:number,code:string,message:string){return reply.code(status).send({error:{code,message,request_id:requestId}});}
/** Final human QA decision. The reviewer must be an independently assigned audio_qa admin. */
export async function registerStageOneAudioQaAdminRoutes(app:FastifyInstance,pool:Pool,config:AppConfig,storage?:StageOneListeningAudioStorage){
 app.get("/api/v1/admin/educator/curriculum/listening-scripts/audio/qa-queue",async(request,reply)=>{
  const reviewer=await authenticateAdmin(request,pool,config.AUTH_TOKEN_SECRET);
  if(!reviewer)return error(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!reviewer.roles.includes("audio_qa"))return error(reply,request.id,403,"AUDIO_QA_ROLE_REQUIRED","An assigned audio QA reviewer role is required.");
  const result=await pool.query(
   "SELECT a.listening_script_id AS script_id,s.lesson_id,s.title,a.profile,a.status,a.size_bytes,a.content_type,a.duration_ms,a.recorded_by,a.recorded_at,u.email_normalized AS uploader_email,a.qa_status FROM stage_one_listening_audio_assets a JOIN stage_one_listening_scripts s ON s.id=a.listening_script_id LEFT JOIN admin_accounts u ON u.id=a.uploaded_by_admin_account_id WHERE a.status='recorded_pending_qa' AND a.uploaded_by_admin_account_id<>$1 ORDER BY a.recorded_at ASC,a.listening_script_id ASC,a.profile ASC LIMIT 100",
   [reviewer.id]
  );
  return {items:result.rows};
 });


 app.get("/api/v1/admin/educator/curriculum/listening-scripts/:scriptId/audio/:profile/qa-playback",async(request,reply)=>{
  const reviewer=await authenticateAdmin(request,pool,config.AUTH_TOKEN_SECRET);
  if(!reviewer)return error(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!reviewer.roles.includes("audio_qa"))return error(reply,request.id,403,"AUDIO_QA_ROLE_REQUIRED","An assigned audio QA reviewer role is required.");
  if(!storage)return error(reply,request.id,503,"AUDIO_STORAGE_UNAVAILABLE","Private audio storage is not configured.");
  const params=paramsSchema.safeParse(request.params);
  if(!params.success)return error(reply,request.id,400,"VALIDATION_ERROR","Provide a valid script and recording profile.");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   // Hold a shared row lock while the object is inspected and the grant is audited.
   // A concurrent correction/re-recording cannot swap the asset revision mid-preview.
   const result=await client.query<{status:string;storage_backend:string|null;object_key:string|null;content_type:string|null;size_bytes:string|number|null;checksum_sha256:string|null;duration_ms:number|null;recording_revision:number;uploaded_by_admin_account_id:string|null}>(
    "SELECT status,storage_backend,object_key,content_type,size_bytes,checksum_sha256,duration_ms,recording_revision,uploaded_by_admin_account_id FROM stage_one_listening_audio_assets WHERE listening_script_id=$1 AND profile=$2 FOR SHARE",
    [params.data.scriptId,params.data.profile]
   );
   const asset=result.rows[0];
   if(!asset){await client.query("ROLLBACK");return error(reply,request.id,404,"AUDIO_ASSET_NOT_FOUND","The recording slot was not found.");}
   if(asset.status!=="recorded_pending_qa"){await client.query("ROLLBACK");return error(reply,request.id,409,"AUDIO_NOT_AWAITING_QA","Only recordings awaiting independent QA can be previewed.");}
   if(!asset.uploaded_by_admin_account_id||asset.uploaded_by_admin_account_id===reviewer.id){await client.query("ROLLBACK");return error(reply,request.id,403,"INDEPENDENT_QA_REVIEW_REQUIRED","The recording uploader cannot preview as its independent QA reviewer.");}
   if(!Number.isSafeInteger(asset.recording_revision)||asset.recording_revision<1||asset.storage_backend!==storage.backendId||!asset.object_key||!asset.content_type||!asset.size_bytes||!asset.checksum_sha256){await client.query("ROLLBACK");return error(reply,request.id,409,"AUDIO_OBJECT_MISMATCH","The stored recording metadata is incomplete.");}
   const metadata=await storage.inspectObject(asset.object_key);
   if(!metadata||!validateStageOneAudioObjectMetadata(metadata,{objectKey:asset.object_key,contentType:asset.content_type as any,maxBytes:Number(asset.size_bytes)})||metadata.sizeBytes!==Number(asset.size_bytes)||metadata.checksumSha256!==asset.checksum_sha256||metadata.durationMs!==Number(asset.duration_ms)){await client.query("ROLLBACK");return error(reply,request.id,409,"AUDIO_OBJECT_MISMATCH","The stored recording failed independent integrity verification.");}
   const grant=await storage.createPlaybackGrant(asset.object_key,120);
   if(!validateStageOneAudioPlaybackGrant(grant)){await client.query("ROLLBACK");return error(reply,request.id,502,"PLAYBACK_GRANT_INVALID","Private audio storage returned an invalid preview grant.");}
   await client.query("INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'curriculum.listening_audio.qa_preview_granted','listening_script_audio',$2,$3,$4::jsonb)",[reviewer.id,params.data.scriptId,request.id,JSON.stringify({profile:params.data.profile,checksum_sha256:asset.checksum_sha256,object_key:asset.object_key,recording_revision:asset.recording_revision,expires_at:grant.expiresAt})]);
   await client.query("COMMIT");
   return {url:grant.url,expires_at:grant.expiresAt,expires_in_seconds:Math.max(0,Math.floor((Date.parse(grant.expiresAt)-Date.now())/1000)),learner_playback_enabled:false};
  }catch(cause){await client.query("ROLLBACK");throw cause;}finally{client.release();}
 });
 app.post("/api/v1/admin/educator/curriculum/listening-scripts/:scriptId/audio/:profile/qa-review",async(request,reply)=>{
  const reviewer=await authenticateAdmin(request,pool,config.AUTH_TOKEN_SECRET);
  if(!reviewer)return error(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!reviewer.roles.includes("audio_qa"))return error(reply,request.id,403,"AUDIO_QA_ROLE_REQUIRED","An assigned audio QA reviewer role is required.");
  const params=paramsSchema.safeParse(request.params),body=bodySchema.safeParse(request.body);
  if(!params.success||!body.success)return error(reply,request.id,400,"VALIDATION_ERROR","Provide a valid script, profile and all twelve audio QA check results.");
  const checks=body.data.checks,allPassed=checkNames.every(name=>checks[name]==="passed");
  if(!allPassed&&!body.data.notes)return error(reply,request.id,400,"QA_NOTES_REQUIRED","Explain the failed checks before returning audio for correction.");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const current=await client.query<{status:string;uploaded_by_admin_account_id:string|null;checksum_sha256:string|null;object_key:string|null;recording_revision:number}>(
    "SELECT status,uploaded_by_admin_account_id,checksum_sha256,object_key,recording_revision FROM stage_one_listening_audio_assets WHERE listening_script_id=$1 AND profile=$2 FOR UPDATE",
    [params.data.scriptId,params.data.profile]
   );
   const asset=current.rows[0];
   if(!asset){await client.query("ROLLBACK");return error(reply,request.id,404,"AUDIO_ASSET_NOT_FOUND","The recording slot was not found.");}
   if(asset.status!=="recorded_pending_qa"){
    await client.query("ROLLBACK");return error(reply,request.id,409,"AUDIO_NOT_AWAITING_QA","Only a recorded asset awaiting QA can be reviewed.");
   }
   if(!asset.uploaded_by_admin_account_id||asset.uploaded_by_admin_account_id===reviewer.id){
    await client.query("ROLLBACK");return error(reply,request.id,403,"INDEPENDENT_QA_REVIEW_REQUIRED","The audio QA reviewer must be different from the recording uploader.");
   }
   if(!Number.isSafeInteger(asset.recording_revision)||asset.recording_revision<1){
    await client.query("ROLLBACK");return error(reply,request.id,409,"AUDIO_OBJECT_MISMATCH","The recording revision is invalid; QA cannot approve this asset.");
   }
   const preview=await client.query<{previewed:boolean}>(
    "SELECT EXISTS(SELECT 1 FROM admin_audit_events WHERE admin_account_id=$1 AND action='curriculum.listening_audio.qa_preview_granted' AND resource_id=$2 AND details_redacted->>'profile'=$3 AND details_redacted->>'checksum_sha256'=$4 AND details_redacted->>'object_key'=$5 AND details_redacted->>'recording_revision'=$6 AND created_at>now()-interval '10 minutes' AND CASE WHEN details_redacted->>'expires_at' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T' THEN (details_redacted->>'expires_at')::timestamptz>now() ELSE false END) AS previewed",
    [reviewer.id,params.data.scriptId,params.data.profile,asset.checksum_sha256,asset.object_key,String(asset.recording_revision)]
   );
   if(!preview.rows[0]?.previewed){
    await client.query("ROLLBACK");return error(reply,request.id,409,"AUDIO_PREVIEW_REQUIRED","Load the private recording preview before submitting the independent QA decision.");
   }
   const status=allPassed?"qa_approved":"qa_changes_requested",qaStatus=allPassed?"approved":"changes_requested";
   const notes=allPassed?(body.data.notes??null):body.data.notes!;
   const updated=await client.query(
    "UPDATE stage_one_listening_audio_assets SET status=$3,qa_status=$4,qa_reviewer_admin_account_id=$5,qa_reviewed_at=now(),qa_checks=$6::jsonb,qa_notes=$7,updated_at=now() WHERE listening_script_id=$1 AND profile=$2 RETURNING status,qa_status,qa_reviewer_admin_account_id,qa_reviewed_at,qa_checks,qa_notes",
    [params.data.scriptId,params.data.profile,status,qaStatus,reviewer.id,JSON.stringify(checks),notes]
   );
   await client.query("INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,$2,'listening_script_audio',$3,$4,$5::jsonb)",
    [reviewer.id,allPassed?"curriculum.listening_audio.qa_approved":"curriculum.listening_audio.qa_changes_requested",params.data.scriptId,request.id,JSON.stringify({profile:params.data.profile,failed_checks:checkNames.filter(name=>checks[name]==="failed")})]);
   await client.query("COMMIT");
   return {asset:updated.rows[0],learner_playback_enabled:false,message:allPassed?"Independent audio QA approved. Playback remains subject to the separate learner release workflow.":"Audio QA returned this recording for corrections. It is not available to learners."};
  }catch(cause){await client.query("ROLLBACK");throw cause;}finally{client.release();}
 });
}
