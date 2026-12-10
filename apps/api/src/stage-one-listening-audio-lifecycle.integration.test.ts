import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {Pool} from "pg";
import {randomUUID,scryptSync} from "node:crypto";
import {buildApp} from "./app.js";
import {loadConfig} from "./config.js";
import {runMigrations} from "./migrate.js";
import {createStageOneAudioReleaseRepository,createStageOneApprovedPlaybackGrant} from "./stage-one-listening-audio-release.js";
import type {StageOneListeningAudioStorage,StageOneAudioObjectMetadata,StageOneAudioUploadIntent} from "./stage-one-listening-audio-storage.js";

const databaseUrl=process.env.DATABASE_URL;
const integration=databaseUrl?describe:describe.skip;
const pool=databaseUrl?new Pool({connectionString:databaseUrl}):undefined;
const password="StageOneAudioLifecycle!2026";
const checks={
 script_approved:"passed",speaker_assignment_confirmed:"passed",
 wording_matches_approved_script:"passed",pronunciation_checked:"passed",
 intelligibility_phone_speaker:"passed",intelligibility_headphones:"passed",
 no_clipping_or_distortion:"passed",noise_floor_acceptable:"passed",
 leading_trailing_silence_checked:"passed",loudness_consistent:"passed",
 playback_profile_verified:"passed",transcript_timing_verified:"passed"
};
function passwordHash(value:string){
 const salt=Buffer.from(randomUUID().replaceAll("-","").slice(0,32),"hex");
 const derived=scryptSync(value,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024});
 return "scrypt$16384$8$1$"+salt.toString("base64url")+"$"+derived.toString("base64url");
}
class TestPrivateAudioStorage implements StageOneListeningAudioStorage{
 readonly backendId="private_test";
 uploaded=false;
 readonly objects=new Map<string,StageOneAudioObjectMetadata>();
 async createUploadIntent(input:Parameters<StageOneListeningAudioStorage["createUploadIntent"]>[0]):Promise<StageOneAudioUploadIntent>{
  return {objectKey:input.objectKey,url:"https://private.example.test/upload/"+encodeURIComponent(input.objectKey),method:"PUT",headers:{"content-type":input.contentType,"if-none-match":"*"},expiresAt:new Date(Date.now()+input.expiresInSeconds*1000).toISOString()};
 }
 async inspectObject(objectKey:string):Promise<StageOneAudioObjectMetadata|null>{
  return this.uploaded?this.objects.get(objectKey)??null:null;
 }
 async createPlaybackGrant(objectKey:string):Promise<{url:string;expiresAt:string}>{
  if(!this.objects.has(objectKey))throw new Error("Object is not present in private test storage.");
  return {url:"https://private.example.test/play/"+encodeURIComponent(objectKey),expiresAt:new Date(Date.now()+120000).toISOString()};
 }
}
integration("Stage 1 private recording-to-independent-QA lifecycle",()=>{
 beforeAll(async()=>{if(pool)await runMigrations(pool);});
 afterAll(async()=>{if(pool)await pool.end();});
 it("uploads, verifies, independently previews and approves a recording before allowing an approved playback grant",async()=>{
  if(!pool)return;
  const suffix=randomUUID(),scriptId="integration.stage1.audio.e2e."+suffix;
  const uploaderEmail="audio-uploader-"+suffix+"@example.test",reviewerEmail="audio-qa-"+suffix+"@example.test";
  const config=loadConfig({NODE_ENV:"test"}),storage=new TestPrivateAudioStorage();
  const app=await buildApp(config,async()=>true,pool,undefined,undefined,undefined,storage);
  const adminIds:string[]=[];
  try{
   await pool.query("INSERT INTO stage_one_listening_scripts(id,lesson_id,title,source_version,content) VALUES($1,$2,$3,$4,$5::jsonb)",[scriptId,"ml-en.stage1.integration","Private audio E2E fixture","integration-test",JSON.stringify({turns:[{speaker:"Gabroo",text:"Hello there."}]})]);
   const uploader=await pool.query<{id:string}>("INSERT INTO admin_accounts(email_normalized,password_hash,status) VALUES($1,$2,'active') RETURNING id",[uploaderEmail,passwordHash(password)]);
   const uploaderId=uploader.rows[0]!.id;adminIds.push(uploaderId);
   const reviewer=await pool.query<{id:string}>("INSERT INTO admin_accounts(email_normalized,password_hash,status) VALUES($1,$2,'active') RETURNING id",[reviewerEmail,passwordHash(password)]);
   const reviewerId=reviewer.rows[0]!.id;adminIds.push(reviewerId);
   await pool.query("INSERT INTO admin_account_roles(admin_account_id,admin_role_id) SELECT $1,id FROM admin_roles WHERE code='superadmin'",[uploaderId]);
   await pool.query("INSERT INTO admin_account_roles(admin_account_id,admin_role_id) SELECT $1,id FROM admin_roles WHERE code='audio_qa'",[reviewerId]);
   for(const role of ["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"]){
    await pool.query("INSERT INTO stage_one_listening_script_reviews(listening_script_id,reviewer_role,status,reviewer_admin_account_id,reviewed_at) VALUES($1,$2,'approved',$3,now())",[scriptId,role,uploaderId]);
   }
   await pool.query("INSERT INTO stage_one_listening_audio_assets(listening_script_id,profile,status) VALUES($1,'slow_clear','ready_to_record')",[scriptId]);
   const uploaderLogin=await app.inject({method:"POST",url:"/api/v1/admin/auth/login",payload:{email:uploaderEmail,password}});
   expect(uploaderLogin.statusCode).toBe(200);
   const uploaderHeaders={authorization:"Bearer "+uploaderLogin.json().access_token};
   const reviewerLogin=await app.inject({method:"POST",url:"/api/v1/admin/auth/login",payload:{email:reviewerEmail,password}});
   expect(reviewerLogin.statusCode).toBe(200);
   const reviewerHeaders={authorization:"Bearer "+reviewerLogin.json().access_token};
   const base="/api/v1/admin/educator/curriculum/listening-scripts/"+encodeURIComponent(scriptId)+"/audio/slow_clear";
   const uploadIntent=await app.inject({method:"POST",url:base+"/upload-intent",headers:uploaderHeaders});
   expect(uploadIntent.statusCode).toBe(200);
   expect(uploadIntent.json().upload_intent).toMatchObject({method:"PUT",headers:{"content-type":"audio/mp4","if-none-match":"*"}});
   const objectKey=uploadIntent.json().upload_intent.objectKey;
   expect(objectKey).toBe("stage-one/"+scriptId+"/slow_clear/revision-1.m4a");
   // Simulate the client PUT to private test storage; no external provider or network is used.
   storage.objects.set(objectKey,{objectKey,contentType:"audio/mp4",sizeBytes:48231,checksumSha256:"a".repeat(64),durationMs:4200});
   storage.uploaded=true;
   const finalize=await app.inject({method:"POST",url:base+"/finalize",headers:uploaderHeaders,payload:{recorded_by:"test-speaker-01"}});
   expect(finalize.statusCode).toBe(200);
   expect(finalize.json()).toMatchObject({asset:{status:"recorded_pending_qa",size_bytes:48231,checksum_sha256:"a".repeat(64),duration_ms:4200},qa_approved:false,learner_playback_enabled:false});
   const repository=createStageOneAudioReleaseRepository(pool);
   await expect(createStageOneApprovedPlaybackGrant({repository,storage,listeningScriptId:scriptId,profile:"slow_clear"})).rejects.toMatchObject({code:"AUDIO_NOT_QA_APPROVED"});
   const preview=await app.inject({method:"GET",url:base+"/qa-playback",headers:reviewerHeaders});
   expect(preview.statusCode).toBe(200);
   expect(preview.json()).toMatchObject({learner_playback_enabled:false});
   expect(preview.json().url).toContain("private.example.test/play/");
   expect(preview.json().expires_in_seconds).toBeGreaterThanOrEqual(30);
   expect(preview.json().expires_in_seconds).toBeLessThanOrEqual(120);
   const approval=await app.inject({method:"POST",url:base+"/qa-review",headers:reviewerHeaders,payload:{checks}});
   expect(approval.statusCode).toBe(200);
   expect(approval.json()).toMatchObject({asset:{status:"qa_approved",qa_status:"approved",qa_reviewer_admin_account_id:reviewerId},learner_playback_enabled:false});
   const playback=await createStageOneApprovedPlaybackGrant({repository,storage,listeningScriptId:scriptId,profile:"slow_clear"});
   expect(playback.url).toContain("private.example.test/play/");
   expect(Date.parse(playback.expiresAt)).toBeGreaterThan(Date.now());
   const finalAsset=await pool.query<{status:string;uploaded_by_admin_account_id:string;qa_reviewer_admin_account_id:string;checksum_sha256:string}>("SELECT status,uploaded_by_admin_account_id,qa_reviewer_admin_account_id,checksum_sha256 FROM stage_one_listening_audio_assets WHERE listening_script_id=$1 AND profile='slow_clear'",[scriptId]);
   expect(finalAsset.rows[0]).toMatchObject({status:"qa_approved",uploaded_by_admin_account_id:uploaderId,qa_reviewer_admin_account_id:reviewerId,checksum_sha256:"a".repeat(64)});
   const audit=await pool.query<{action:string;count:string}>("SELECT action,count(*)::text AS count FROM admin_audit_events WHERE resource_type='listening_script_audio' AND resource_id=$1 GROUP BY action ORDER BY action",[scriptId]);
   expect(audit.rows.map(row=>row.action)).toEqual(expect.arrayContaining(["curriculum.listening_audio.upload_intent_created","curriculum.listening_audio.upload_finalized","curriculum.listening_audio.qa_preview_granted","curriculum.listening_audio.qa_approved"]));
  }finally{
   await pool.query("DELETE FROM admin_audit_events WHERE resource_id=$1 AND resource_type IN ('listening_script_audio','listening_script')",[scriptId]);
   await pool.query("DELETE FROM stage_one_listening_audio_asset_revisions WHERE listening_script_id=$1",[scriptId]);
   await pool.query("DELETE FROM stage_one_listening_audio_assets WHERE listening_script_id=$1",[scriptId]);
   await pool.query("DELETE FROM stage_one_listening_script_reviews WHERE listening_script_id=$1",[scriptId]);
   await pool.query("DELETE FROM stage_one_listening_scripts WHERE id=$1",[scriptId]);
   if(adminIds.length){await pool.query("DELETE FROM admin_sessions WHERE admin_account_id=ANY($1::uuid[])",[adminIds]);await pool.query("DELETE FROM admin_account_roles WHERE admin_account_id=ANY($1::uuid[])",[adminIds]);await pool.query("DELETE FROM admin_accounts WHERE id=ANY($1::uuid[])",[adminIds]);}
   await app.close();
  }
 });
});
