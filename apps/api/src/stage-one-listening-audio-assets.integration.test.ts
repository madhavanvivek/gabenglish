import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {Pool} from "pg";
import {randomUUID} from "node:crypto";
import {runMigrations} from "./migrate.js";

const databaseUrl=process.env.DATABASE_URL;
const integration=databaseUrl?describe:describe.skip;
const pool=databaseUrl?new Pool({connectionString:databaseUrl}):undefined;
const roles=["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"] as const;
const checks=[
 "script_approved","speaker_assignment_confirmed","wording_matches_approved_script",
 "pronunciation_checked","intelligibility_phone_speaker","intelligibility_headphones",
 "no_clipping_or_distortion","noise_floor_acceptable","leading_trailing_silence_checked",
 "loudness_consistent","playback_profile_verified","transcript_timing_verified"
];
integration("Stage 1 listening audio asset lifecycle constraints",()=>{
 beforeAll(async()=>{if(pool)await runMigrations(pool);});
 afterAll(async()=>{if(pool)await pool.end();});

 it("requires editorial approvals, complete audio provenance and independent QA before release",async()=>{
  if(!pool)return;
  const suffix=randomUUID();
  const scriptId="integration.stage1.audio."+suffix;
  const blockedScriptId="integration.stage1.audio.blocked."+suffix;
  const email="audio-uploader-"+suffix+"@example.test";
  const qaEmail="audio-qa-"+suffix+"@example.test";
  let uploaderId:string|undefined,qaReviewerId:string|undefined;
  try{
   await pool.query(
    "INSERT INTO stage_one_listening_scripts(id,lesson_id,title,source_version,content) VALUES($1,$2,$3,$4,$5::jsonb),($6,$2,$7,$4,$5::jsonb)",
    [scriptId,"ml-en.stage1.integration","Audio lifecycle fixture","integration-test","{}",
     blockedScriptId,"Blocked audio fixture"]
   );
   const uploader=await pool.query<{id:string}>(
    "INSERT INTO admin_accounts(email_normalized,status) VALUES($1,'active') RETURNING id",[email]
   );
   uploaderId=uploader.rows[0]!.id;
   const reviewer=await pool.query<{id:string}>(
    "INSERT INTO admin_accounts(email_normalized,status) VALUES($1,'active') RETURNING id",[qaEmail]
   );
   qaReviewerId=reviewer.rows[0]!.id;
   for(const role of roles){
    await pool.query(
     "INSERT INTO stage_one_listening_script_reviews(listening_script_id,reviewer_role,status,reviewer_admin_account_id,reviewed_at) VALUES($1,$2,'approved',$3,now())",
     [scriptId,role,uploaderId]
    );
    await pool.query(
     "INSERT INTO stage_one_listening_script_reviews(listening_script_id,reviewer_role) VALUES($1,$2)",
     [blockedScriptId,role]
    );
   }

   await expect(pool.query(
    "INSERT INTO stage_one_listening_audio_assets(listening_script_id,profile,status) VALUES($1,'slow_clear','ready_to_record')",
    [blockedScriptId]
   )).rejects.toThrow(/requires all three editorial approvals/);

   await pool.query(
    "INSERT INTO stage_one_listening_audio_assets(listening_script_id,profile,status) VALUES($1,'slow_clear','ready_to_record')",
    [scriptId]
   );
   const audio={
    storage_backend:"s3_compatible",
    object_key:"stage-one/"+suffix+"/slow-clear.m4a",
    content_type:"audio/mp4",
    size_bytes:48231,
    checksum_sha256:"a".repeat(64),
    duration_ms:4200,
    recorded_by:"speaker-01",
    recorded_at:"2026-12-08T10:00:00.000Z",
    uploaded_by_admin_account_id:uploaderId
   };
   await pool.query(
    `UPDATE stage_one_listening_audio_assets SET status='recorded_pending_qa',
      storage_backend=$3,object_key=$4,content_type=$5,size_bytes=$6,checksum_sha256=$7,
      duration_ms=$8,recorded_by=$9,recorded_at=$10,uploaded_by_admin_account_id=$11
     WHERE listening_script_id=$1 AND profile=$2`,
    [scriptId,"slow_clear",audio.storage_backend,audio.object_key,audio.content_type,audio.size_bytes,
     audio.checksum_sha256,audio.duration_ms,audio.recorded_by,audio.recorded_at,audio.uploaded_by_admin_account_id]
   );
   const invalid=Object.fromEntries(checks.map(check=>[check,"passed"]));
   await expect(pool.query(
    "UPDATE stage_one_listening_audio_assets SET status='qa_approved',qa_status='approved',qa_reviewer_admin_account_id=$3,qa_reviewed_at=now(),qa_checks=$4::jsonb WHERE listening_script_id=$1 AND profile=$2",
    [scriptId,"slow_clear",qaReviewerId,JSON.stringify(invalid)]
   )).rejects.toThrow();

   const qaChecks=Object.fromEntries(checks.map(check=>[check,"passed"]));
   await pool.query(
    "UPDATE stage_one_listening_audio_assets SET status='qa_approved',qa_status='approved',qa_reviewer_admin_account_id=$3,qa_reviewed_at=now(),qa_checks=$4::jsonb WHERE listening_script_id=$1 AND profile=$2",
    [scriptId,"slow_clear",qaReviewerId,JSON.stringify(qaChecks)]
   );
   const released=await pool.query<{status:string;qa_status:string}>(
    "SELECT status,qa_status FROM stage_one_listening_audio_assets WHERE listening_script_id=$1 AND profile='slow_clear'",
    [scriptId]
   );
   expect(released.rows[0]).toEqual({status:"qa_approved",qa_status:"approved"});

   await expect(pool.query(
    "UPDATE stage_one_listening_script_reviews SET status='pending',reviewer_admin_account_id=NULL,reviewed_at=NULL WHERE listening_script_id=$1 AND reviewer_role=$2",
    [scriptId,roles[0]]
   )).rejects.toThrow(/Cannot reset editorial approval while a recording slot has advanced/);
  }finally{
   await pool.query("DELETE FROM stage_one_listening_audio_assets WHERE listening_script_id=ANY($1::text[])",[[scriptId,blockedScriptId]]);
   await pool.query("DELETE FROM stage_one_listening_script_reviews WHERE listening_script_id=ANY($1::text[])",[[scriptId,blockedScriptId]]);
   await pool.query("DELETE FROM stage_one_listening_scripts WHERE id=ANY($1::text[])",[[scriptId,blockedScriptId]]);
   if(uploaderId)await pool.query("DELETE FROM admin_accounts WHERE id=$1",[uploaderId]);
   if(qaReviewerId)await pool.query("DELETE FROM admin_accounts WHERE id=$1",[qaReviewerId]);
  }
 });
});
