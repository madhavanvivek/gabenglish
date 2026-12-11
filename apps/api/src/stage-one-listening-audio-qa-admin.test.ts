import {createHmac} from "node:crypto";
import {describe,it,expect} from "vitest";
import {buildApp} from "./app.js";
import {loadConfig} from "./config.js";
const adminId="00000000-0000-4000-8000-000000000201",uploaderId="00000000-0000-4000-8000-000000000202";
const names=["script_approved","speaker_assignment_confirmed","wording_matches_approved_script","pronunciation_checked","intelligibility_phone_speaker","intelligibility_headphones","no_clipping_or_distortion","noise_floor_acceptable","leading_trailing_silence_checked","loudness_consistent","playback_profile_verified","transcript_timing_verified"];
const allPassed=Object.fromEntries(names.map(name=>[name,"passed"]));
function token(secret:string){const payload=Buffer.from(JSON.stringify({sub:adminId,sid:"00000000-0000-4000-8000-000000000203",exp:Math.floor(Date.now()/1000)+300,iss:"gabenglish-admin",aud:"gabenglish-console"})).toString("base64url");return "Bearer "+payload+"."+createHmac("sha256",secret).update(payload).digest("base64url");}
function poolFor(role:string,status="recorded_pending_qa",uploader= uploaderId,previewed=true,revision=1){
 return {
  query:async(sql:string)=>{
   if(sql.startsWith("UPDATE admin_sessions"))return {rows:[{admin_account_id:adminId}]};
   if(sql.includes("FROM stage_one_listening_audio_assets a JOIN stage_one_listening_scripts"))return {rows:[{script_id:"stage1.demo",lesson_id:"stage1.lesson",title:"A first conversation",profile:"slow_clear",status:"recorded_pending_qa",size_bytes:12000,content_type:"audio/mp4",duration_ms:42000,recorded_by:"Studio",recorded_at:"2026-12-09T10:00:00.000Z",uploader_email:"producer@example.test",qa_status:"not_started"}]};
   if(sql.includes("FROM stage_one_listening_audio_assets WHERE listening_script_id"))return {rows:[{status:"recorded_pending_qa",storage_backend:"private-test",object_key:"stage-one/stage1.demo/slow_clear/revision-1.m4a",content_type:"audio/mp4",size_bytes:12000,checksum_sha256:"a".repeat(64),recording_revision:revision,uploaded_by_admin_account_id:uploader}]};
   if(sql.includes("FROM admin_accounts a LEFT JOIN admin_account_roles"))return {rows:[{id:adminId,email_normalized:"qa@example.test",roles:[role]}]};
   return {rows:[]};
  },
  connect:async()=>({query:async(sql:string,values:unknown[]=[] )=>{
   if(sql.startsWith("SELECT status,storage_backend,object_key")){expect(sql).toContain("FOR SHARE");expect(sql).toContain("duration_ms");return {rows:[{status,storage_backend:"private-test",object_key:"stage-one/stage1.demo/slow_clear/revision-1.m4a",content_type:"audio/mp4",size_bytes:12000,checksum_sha256:"a".repeat(64),duration_ms:42000,recording_revision:revision,uploaded_by_admin_account_id:uploader}]};}
   if(sql.startsWith("SELECT status,uploaded_by_admin_account_id"))return {rows:[{status,uploaded_by_admin_account_id:uploader,checksum_sha256:"a".repeat(64),object_key:"stage-one/stage1.demo/slow_clear/revision-1.m4a",recording_revision:revision}]};
   if(sql.startsWith("SELECT EXISTS(SELECT 1 FROM admin_audit_events")){expect(sql).toContain("created_at>now()-interval '10 minutes'");expect(sql).toContain("expires_at");expect(sql).toContain("checksum_sha256");expect(sql).toContain("object_key");expect(sql).toContain("recording_revision");expect(sql).toContain("CASE WHEN details_redacted->>'expires_at' ~");expect(values).toHaveLength(6);return {rows:[{previewed}]};}
   if(sql.startsWith("UPDATE stage_one_listening_audio_assets SET status="))return {rows:[{status:values[2],qa_status:values[3],qa_reviewer_admin_account_id:values[4],qa_checks:JSON.parse(String(values[5])),qa_notes:values[6]}],rowCount:1};
   return {rows:[],rowCount:1};
  },release:()=>{}})
 } as any;
}
const path="/api/v1/admin/educator/curriculum/listening-scripts/ml-en.stage1.listen.demo/audio/slow_clear/qa-review";
describe("Stage 1 independent audio QA review route",()=>{
 it("requires an authenticated admin with the dedicated audio_qa role",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("educator"));
  const response=await app.inject({method:"POST",url:path,payload:{checks:allPassed}});
  expect(response.statusCode).toBe(401);await app.close();
 });
 it("rejects administrators without the audio_qa role",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("superadmin"));
  const response=await app.inject({method:"POST",url:path,headers:{authorization:token(config.AUTH_TOKEN_SECRET)},payload:{checks:allPassed}});
  expect(response.statusCode).toBe(403);expect(response.json().error.code).toBe("AUDIO_QA_ROLE_REQUIRED");await app.close();
 });
 it("requires a complete QA checklist and notes for failed checks",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("audio_qa"));
  const incomplete={...allPassed};delete (incomplete as Record<string,string>).pronunciation_checked;
  const invalid=await app.inject({method:"POST",url:path,headers:{authorization:token(config.AUTH_TOKEN_SECRET)},payload:{checks:incomplete}});
  expect(invalid.statusCode).toBe(400);
  const failed={...allPassed,pronunciation_checked:"failed"};
  const missingNotes=await app.inject({method:"POST",url:path,headers:{authorization:token(config.AUTH_TOKEN_SECRET)},payload:{checks:failed}});
  expect(missingNotes.statusCode).toBe(400);expect(missingNotes.json().error.code).toBe("QA_NOTES_REQUIRED");await app.close();
 });
 it("prevents the recording uploader from approving their own audio",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("audio_qa","recorded_pending_qa",adminId));
  const response=await app.inject({method:"POST",url:path,headers:{authorization:token(config.AUTH_TOKEN_SECRET)},payload:{checks:allPassed}});
  expect(response.statusCode).toBe(403);expect(response.json().error.code).toBe("INDEPENDENT_QA_REVIEW_REQUIRED");await app.close();
 });
 it("records independent approval only when every required QA check passes",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("audio_qa"));
  const response=await app.inject({method:"POST",url:path,headers:{authorization:token(config.AUTH_TOKEN_SECRET)},payload:{checks:allPassed}});
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({asset:{status:"qa_approved",qa_status:"approved",qa_reviewer_admin_account_id:adminId},learner_playback_enabled:false});
  await app.close();
 });
 it("returns failed QA recordings for correction without enabling playback",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("audio_qa","recorded_pending_qa"));
  const checks={...allPassed,pronunciation_checked:"failed"};
  const response=await app.inject({method:"POST",url:path,headers:{authorization:token(config.AUTH_TOKEN_SECRET)},payload:{checks,notes:"Please re-record the pronunciation."}});
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({asset:{status:"qa_changes_requested",qa_status:"changes_requested",qa_notes:"Please re-record the pronunciation."},learner_playback_enabled:false});
  await app.close();
 });
 it("requires a new recording revision after QA requests corrections",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("audio_qa","qa_changes_requested"));
  const response=await app.inject({method:"POST",url:path,headers:{authorization:token(config.AUTH_TOKEN_SECRET)},payload:{checks:allPassed}});
  expect(response.statusCode).toBe(409);expect(response.json().error.code).toBe("AUDIO_NOT_AWAITING_QA");await app.close();
 });
 it("does not allow QA review after the asset has already been approved",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("audio_qa","qa_approved"));
  const response=await app.inject({method:"POST",url:path,headers:{authorization:token(config.AUTH_TOKEN_SECRET)},payload:{checks:allPassed}});
  expect(response.statusCode).toBe(409);expect(response.json().error.code).toBe("AUDIO_NOT_AWAITING_QA");await app.close();
 });
 it("serves a private-metadata-safe QA queue only to audio QA reviewers",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const denied=await buildApp(config,async()=>true,poolFor("educator"));
  const forbidden=await denied.inject({method:"GET",url:"/api/v1/admin/educator/curriculum/listening-scripts/audio/qa-queue",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(forbidden.statusCode).toBe(403);await denied.close();
  const app=await buildApp(config,async()=>true,poolFor("audio_qa"));
  const response=await app.inject({method:"GET",url:"/api/v1/admin/educator/curriculum/listening-scripts/audio/qa-queue",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  expect(response.json().items[0]).toMatchObject({script_id:"stage1.demo",profile:"slow_clear",status:"recorded_pending_qa",uploader_email:"producer@example.test"});
  expect(response.json().items[0]).not.toHaveProperty("object_key");
  expect(response.json().items[0]).not.toHaveProperty("checksum_sha256");
  await app.close();
 });

 it("issues a short-lived integrity-checked private preview grant only to an independent QA reviewer",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const storage={
   backendId:"private-test",
   createUploadIntent:async()=>{throw new Error("not used");},
   inspectObject:async(objectKey:string)=>({objectKey,contentType:"audio/mp4",sizeBytes:12000,checksumSha256:"a".repeat(64),durationMs:42000}),
   createPlaybackGrant:async()=>({url:"https://private.example.test/audio-preview",expiresAt:new Date(Date.now()+120000).toISOString()})
  };
  const app=await buildApp(config,async()=>true,poolFor("audio_qa"),undefined,undefined,undefined,storage as any);
  const response=await app.inject({method:"GET",url:"/api/v1/admin/educator/curriculum/listening-scripts/stage1.demo/audio/slow_clear/qa-playback",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({url:"https://private.example.test/audio-preview",learner_playback_enabled:false});
  expect(response.json().expires_in_seconds).toBeGreaterThanOrEqual(30);
  expect(response.json().expires_in_seconds).toBeLessThanOrEqual(120);
  await app.close();
 });

 it("prevents the recording uploader from obtaining an independent QA preview",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const storage={backendId:"private-test",createUploadIntent:async()=>{throw new Error("not used");},inspectObject:async()=>({objectKey:"stage-one/stage1.demo/slow_clear/revision-1.m4a",contentType:"audio/mp4",sizeBytes:12000,checksumSha256:"a".repeat(64),durationMs:42000}),createPlaybackGrant:async()=>({url:"https://private.example.test/audio-preview",expiresAt:new Date(Date.now()+120000).toISOString()})};
  const app=await buildApp(config,async()=>true,poolFor("audio_qa","recorded_pending_qa",adminId),undefined,undefined,undefined,storage as any);
  const response=await app.inject({method:"GET",url:"/api/v1/admin/educator/curriculum/listening-scripts/stage1.demo/audio/slow_clear/qa-playback",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(403);expect(response.json().error.code).toBe("INDEPENDENT_QA_REVIEW_REQUIRED");await app.close();
 });
 it("refuses preview when the stored audio checksum no longer matches the verified recording",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const storage={backendId:"private-test",createUploadIntent:async()=>{throw new Error("not used");},inspectObject:async()=>({objectKey:"stage-one/stage1.demo/slow_clear/revision-1.m4a",contentType:"audio/mp4",sizeBytes:12000,checksumSha256:"b".repeat(64),durationMs:42000}),createPlaybackGrant:async()=>({url:"https://private.example.test/audio-preview",expiresAt:new Date(Date.now()+120000).toISOString()})};
  const app=await buildApp(config,async()=>true,poolFor("audio_qa"),undefined,undefined,undefined,storage as any);
  const response=await app.inject({method:"GET",url:"/api/v1/admin/educator/curriculum/listening-scripts/stage1.demo/audio/slow_clear/qa-playback",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(409);expect(response.json().error.code).toBe("AUDIO_OBJECT_MISMATCH");await app.close();
 });

 it("refuses preview when the stored audio duration no longer matches the verified recording",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const storage={backendId:"private-test",createUploadIntent:async()=>{throw new Error("not used");},inspectObject:async(objectKey:string)=>({objectKey,contentType:"audio/mp4",sizeBytes:12000,checksumSha256:"a".repeat(64),durationMs:43000}),createPlaybackGrant:async()=>({url:"https://private.example.test/audio-preview",expiresAt:new Date(Date.now()+120000).toISOString()})};
  const app=await buildApp(config,async()=>true,poolFor("audio_qa"),undefined,undefined,undefined,storage as any);
  const response=await app.inject({method:"GET",url:"/api/v1/admin/educator/curriculum/listening-scripts/stage1.demo/audio/slow_clear/qa-playback",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(409);expect(response.json().error.code).toBe("AUDIO_OBJECT_MISMATCH");await app.close();
 });

 it.each([0,-1,1.5,Number.MAX_SAFE_INTEGER+1,Number.NaN])("blocks QA preview and approval when recording revision %s is invalid",async(revision)=>{
  const config=loadConfig({NODE_ENV:"test"});
  const storage={backendId:"private-test",createUploadIntent:async()=>{throw new Error("not used");},inspectObject:async(objectKey:string)=>({objectKey,contentType:"audio/mp4",sizeBytes:12000,checksumSha256:"a".repeat(64),durationMs:42000}),createPlaybackGrant:async()=>({url:"https://private.example.test/audio-preview",expiresAt:new Date(Date.now()+120000).toISOString()})};
  const previewApp=await buildApp(config,async()=>true,poolFor("audio_qa","recorded_pending_qa",uploaderId,true,revision),undefined,undefined,undefined,storage as any);
  const preview=await previewApp.inject({method:"GET",url:"/api/v1/admin/educator/curriculum/listening-scripts/stage1.demo/audio/slow_clear/qa-playback",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(preview.statusCode).toBe(409);expect(preview.json().error.code).toBe("AUDIO_OBJECT_MISMATCH");await previewApp.close();
  const reviewApp=await buildApp(config,async()=>true,poolFor("audio_qa","recorded_pending_qa",uploaderId,true,revision));
  const review=await reviewApp.inject({method:"POST",url:path,headers:{authorization:token(config.AUTH_TOKEN_SECRET)},payload:{checks:allPassed}});
  expect(review.statusCode).toBe(409);expect(review.json().error.code).toBe("AUDIO_OBJECT_MISMATCH");await reviewApp.close();
 });
 it("requires a current unexpired private preview before an independent QA decision",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("audio_qa","recorded_pending_qa",uploaderId,false));
  const response=await app.inject({method:"POST",url:path,headers:{authorization:token(config.AUTH_TOKEN_SECRET)},payload:{checks:allPassed}});
  expect(response.statusCode).toBe(409);expect(response.json().error.code).toBe("AUDIO_PREVIEW_REQUIRED");await app.close();
 });

});