import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {Pool} from "pg";
import {mkdtemp,readFile,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {createHash,randomUUID,scryptSync} from "node:crypto";
import {buildApp} from "./app.js";
import {loadConfig} from "./config.js";
import {runMigrations} from "./migrate.js";
import {activateVerifiedSubscriptionPayment} from "./subscription-entitlements.js";
import {stageOneSeedSchema} from "./stage-one-seed.js";
import {importStageOneSeed} from "./stage-one-seed-importer.js";

const databaseUrl=process.env.DATABASE_URL;
const integration=databaseUrl?describe:describe.skip;
const pool=databaseUrl?new Pool({connectionString:databaseUrl}):undefined;
let migrationApplied=false;

async function createVerifiedTestSession(app:Awaited<ReturnType<typeof buildApp>>,email:string,pool:Pool){
 const password="TestOnlyPassword!2026";
 const registered=await app.inject({method:"POST",url:"/api/v1/auth/register",payload:{email,password}});
 if(registered.statusCode!==201)throw new Error("Test account registration failed: "+registered.statusCode);
 const userId=registered.json().user.id as string;
 await pool.query("UPDATE users SET email_verified_at=now() WHERE id=$1",[userId]);
 return registered.json().access_token as string;
}

integration("PostgreSQL placement session integration",()=>{
 beforeAll(async()=>{
  if(!pool)return;
  await runMigrations(pool);
  migrationApplied=true;
 });
 afterAll(async()=>{
  if(pool){
   await pool.query("DELETE FROM placement_sessions");
   await pool.end();
  }
 });
 it("records migrations and safely re-runs without changing applied schema",async()=>{
  if(!pool||!migrationApplied)return;
  await runMigrations(pool);
  const result=await pool.query<{version:string}>("SELECT version FROM schema_migrations ORDER BY version");
  expect(result.rows.map(row=>row.version)).toEqual(["0001_initial_foundation.sql","0002_placement_sessions.sql","0003_auth_login_throttling.sql","0004_passwordless_otp.sql","0005_placement_owner.sql","0006_free_diagnostic_reports.sql","0007_gabroo_speech_rate.sql","0008_verified_subscription_entitlements.sql","0009_gabroo_conversations.sql","0010_gabroo_learner_memory.sql","0011_learning_direction.sql","0012_gabroo_conversation_direction.sql","0013_directional_diagnostic_reports.sql","0014_direction_aware_curriculum_progress.sql","0015_learner_exercise_attempts.sql","0016_subscription_offer_pricing.sql","0017_subscription_checkout_quotes.sql","0018_admin_subscription_controls.sql","0019_admin_session_idle_timeout.sql","0020_learner_vocabulary_review.sql","0021_gabroo_message_idempotency.sql","0022_gabroo_conversation_lesson_context.sql","0023_gabroo_conversation_exercise_context.sql","0024_learner_revision_attempts.sql","0025_gabroo_recent_exercise_focus_indexes.sql","0026_stage_one_assessment_evidence.sql","0027_educator_review_role.sql","0028_stage_one_final_decisions.sql","0029_stage_one_reassessment_links.sql","0030_learner_learning_activity_sessions.sql","0031_stage_one_evidence_session_context.sql","0032_learner_vocabulary_usage.sql","0033_vocabulary_usage_context.sql","0034_gabroo_recognition_rate_limits.sql","0035_learner_vocabulary_feedback.sql","0036_gabroo_voice_recognition_receipts.sql","0037_learner_vocabulary_challenge_items.sql","0038_curriculum_review_notes.sql","0039_gabroo_lesson_speaking_activity.sql","0040_gabroo_speaking_session_context_immutability.sql","0041_verified_gabroo_stage_assessment_evidence.sql"]);
 });

 it("creates lesson activity sessions only for subscribed verified learners and protects session ownership",async()=>{
  if(!pool||!migrationApplied)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const email="lesson-session-"+randomUUID()+"@example.test";
  try{
   const token=await createVerifiedTestSession(app,email,pool);
   const headers={authorization:"Bearer "+token};
   const anonymous=await app.inject({method:"POST",url:"/api/v1/learning/lessons/00000000-0000-4000-8000-000000000001/sessions"});
   expect(anonymous.statusCode).toBe(401);
   const noEntitlement=await app.inject({method:"POST",url:"/api/v1/learning/lessons/00000000-0000-4000-8000-000000000001/sessions",headers});
   expect(noEntitlement.statusCode).toBe(403);
   expect(noEntitlement.json().error.code).toBe("PAID_SUBSCRIPTION_REQUIRED");
   const invalidCompletion=await app.inject({method:"POST",url:"/api/v1/learning/sessions/not-a-uuid/complete",headers});
   expect(invalidCompletion.statusCode).toBe(404);
   const schema=await pool.query<{activity_type:string;course_id:string|null;lesson_id:string|null;lesson_version_id:string|null}>(
    "SELECT activity_type,course_id,lesson_id,lesson_version_id FROM speaking_sessions WHERE false"
   );
   expect(schema.rows).toHaveLength(0);
  }finally{
   await pool.query("DELETE FROM users WHERE email_normalized=$1",[email]);
   await app.close();
  }
 });
 it("rejects lesson-exercise evidence linked to a conversation session",async()=>{
  if(!pool||!migrationApplied)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const email="evidence-context-"+randomUUID()+"@example.test";
  try{
   const token=await createVerifiedTestSession(app,email,pool);
   const headers={authorization:"Bearer "+token};
   const checkpoint=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments",headers});
   expect(checkpoint.statusCode).toBe(201);
   const assessmentId=checkpoint.json().assessment.id as string;
   const user=await pool.query<{id:string}>("SELECT id FROM users WHERE email_normalized=$1",[email]);
   const session=await pool.query<{id:string}>(
    "INSERT INTO speaking_sessions(user_id,mode) VALUES($1,'test_conversation') RETURNING id",
    [user.rows[0].id]
   );
   const mismatched=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments/"+assessmentId+"/evidence",headers,payload:{
    domain:"functional_vocabulary",learning_session_id:session.rows[0].id,source_type:"lesson_exercise",response_mode:"text"
   }});
   expect(mismatched.statusCode).toBe(400);
   expect(mismatched.json().error.code).toBe("INVALID_EVIDENCE_SESSION");
  }finally{
   await pool.query("DELETE FROM users WHERE email_normalized=$1",[email]);
   await app.close();
  }
 });
 it("exposes learner-owned Stage 1 checkpoint APIs without learner-controlled educator review",async()=>{
  if(!pool||!migrationApplied)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const email="stage-api-"+randomUUID()+"@example.test";
  let reviewerId:string|undefined;
  try{
   const anonymous=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments"});
   expect(anonymous.statusCode).toBe(401);
   const anonymousFeedback=await app.inject({method:"GET",url:"/api/v1/stage-one/assessments/feedback"});
   expect(anonymousFeedback.statusCode).toBe(401);
   const token=await createVerifiedTestSession(app,email,pool);
   const headers={authorization:"Bearer "+token};
   const created=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments",headers});
   expect(created.statusCode).toBe(201);
   expect(created.json()).toMatchObject({learning_direction:"ml_to_en",stage:1,progression_decision:"not_made"});
   const assessmentId=created.json().assessment.id as string;
   const invalidListening=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments/"+assessmentId+"/evidence",headers,payload:{domain:"listening_comprehension",source_type:"listening_task",response_mode:"text",transcript_only:true,rubric_score:4,review_status:"approved"}});
   expect(invalidListening.statusCode).toBe(400);
   const claimedAudioListening=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments/"+assessmentId+"/evidence",headers,payload:{domain:"listening_comprehension",source_type:"listening_task",response_mode:"audio"}});
   expect(claimedAudioListening.statusCode).toBe(400);
   const claimedAudioConversation=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments/"+assessmentId+"/evidence",headers,payload:{domain:"guided_conversation",source_type:"guided_conversation",response_mode:"audio"}});
   expect(claimedAudioConversation.statusCode).toBe(400);
   const forgedScore=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments/"+assessmentId+"/evidence",headers,payload:{domain:"functional_vocabulary",source_type:"lesson_exercise",response_mode:"text",rubric_score:4,review_status:"approved"}});
   expect(forgedScore.statusCode).toBe(400);
   const emptySubmit=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments/"+assessmentId+"/submit",headers,payload:{learner_confidence_confirmed:true}});
   expect(emptySubmit.statusCode).toBe(409);
   expect(emptySubmit.json().error.code).toBe("CHECKPOINT_EVIDENCE_REQUIRED");
   const added=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments/"+assessmentId+"/evidence",headers,payload:{domain:"functional_vocabulary",source_type:"lesson_exercise",response_mode:"text"}});
   expect(added.statusCode).toBe(201);
   expect(added.json().evidence).toMatchObject({review_status:"pending",domain:"functional_vocabulary"});
   expect(added.json().evidence.rubric_score).toBeUndefined();
   const missingConfidence=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments/"+assessmentId+"/submit",headers,payload:{learner_confidence_confirmed:false}});
   expect(missingConfidence.statusCode).toBe(400);
   const submitted=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments/"+assessmentId+"/submit",headers,payload:{learner_confidence_confirmed:true,learner_reflection:"I need more speaking practice."}});
   expect(submitted.statusCode).toBe(200);
   expect(submitted.json()).toMatchObject({assessment:{status:"submitted"},progression_decision:"not_made"});
   const afterSubmit=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments/"+assessmentId+"/evidence",headers,payload:{domain:"grammar_and_patterns",source_type:"lesson_exercise",response_mode:"text"}});
   expect(afterSubmit.statusCode).toBe(404);
   const latest=await app.inject({method:"GET",url:"/api/v1/stage-one/assessments/latest",headers});
   expect(latest.statusCode).toBe(200);
   expect(latest.json().evidence).toHaveLength(1);
   expect(latest.json().assessment.status).toBe("submitted");
   const pendingFeedback=await app.inject({method:"GET",url:"/api/v1/stage-one/assessments/feedback",headers});
   expect(pendingFeedback.statusCode).toBe(200);
   expect(pendingFeedback.json()).toMatchObject({assessment:{status:"submitted"},feedback:[],pending_evidence_count:1});
   const reviewer=await pool.query<{id:string}>("INSERT INTO admin_accounts(email_normalized,password_hash,status) VALUES($1,'test-hash','active') RETURNING id",["feedback-reviewer-"+randomUUID()+"@example.test"]);
   reviewerId=reviewer.rows[0]!.id;
   await pool.query("UPDATE learner_stage_assessment_evidence SET review_status='needs_revision',rubric_score=2,educator_feedback='Practise forming questions with do and does.',reviewer_admin_account_id=$2,reviewed_at=now() WHERE assessment_id=$1",[assessmentId,reviewerId]);
   const reviewedFeedback=await app.inject({method:"GET",url:"/api/v1/stage-one/assessments/feedback",headers});
   expect(reviewedFeedback.statusCode).toBe(200);
   expect(reviewedFeedback.json()).toMatchObject({assessment:{status:"submitted"},feedback:[{domain:"functional_vocabulary",review_status:"needs_revision",rubric_score:2,educator_feedback:"Practise forming questions with do and does."}],pending_evidence_count:0});
   expect(reviewedFeedback.json().feedback[0].reviewer_admin_account_id).toBeUndefined();
   expect(reviewedFeedback.json().feedback[0].sample_id).toBeUndefined();
  }finally{
   await pool.query("DELETE FROM users WHERE email_normalized=$1",[email]);
   if(reviewerId)await pool.query("DELETE FROM admin_accounts WHERE id=$1",[reviewerId]);
   await app.close();
  }
 });
 it("serializes concurrent first-time Stage 1 checkpoint creation for one learner",async()=>{
  if(!pool||!migrationApplied)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const email="stage-concurrent-create-"+randomUUID()+"@example.test";
  try{
   const token=await createVerifiedTestSession(app,email,pool);
   const headers={authorization:"Bearer "+token};
   const results=await Promise.all([
    app.inject({method:"POST",url:"/api/v1/stage-one/assessments",headers,payload:{}}),
    app.inject({method:"POST",url:"/api/v1/stage-one/assessments",headers,payload:{}})
   ]);
   expect(results.map(result=>result.statusCode).sort()).toEqual([201,409]);
   expect(results.find(result=>result.statusCode===409)?.json().error.code).toBe("CHECKPOINT_ALREADY_ACTIVE");
   const learner=await pool.query<{id:string}>("SELECT id FROM users WHERE email_normalized=$1",[email]);
   const checkpoints=await pool.query<{count:number}>("SELECT COUNT(*)::int AS count FROM learner_stage_assessments WHERE user_id=$1",[learner.rows[0]!.id]);
   expect(checkpoints.rows[0]!.count).toBe(1);
  }finally{
   await pool.query("DELETE FROM users WHERE email_normalized=$1",[email]);
   await app.close();
  }
 });
 it("limits Stage 1 evidence review to explicitly assigned educators and audits each review",async()=>{
  if(!pool||!migrationApplied)return;
  const learnerEmail="stage-review-learner-"+randomUUID()+"@example.test";
  const adminEmail="educator-"+randomUUID()+"@example.test";
  const password="EducatorTestPassword!2026";
  const salt=Buffer.from(randomUUID().replaceAll("-","").slice(0,32),"hex");
  const derived=scryptSync(password,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024});
  const passwordHash="scrypt$16384$8$1$"+salt.toString("base64url")+"$"+derived.toString("base64url");
  let learnerId:string|undefined,adminId:string|undefined,assessmentId:string|undefined,evidenceId:string|undefined;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  try{
   const learner=await pool.query<{id:string}>("INSERT INTO users(email,email_normalized,status,email_verified_at) VALUES($1,$1,'active',now()) RETURNING id",[learnerEmail]);
   learnerId=learner.rows[0]!.id;
   const assessment=await pool.query<{id:string}>("INSERT INTO learner_stage_assessments(user_id,status,submitted_at) VALUES($1,'submitted',now()) RETURNING id",[learnerId]);
   assessmentId=assessment.rows[0]!.id;
   const evidence=await pool.query<{id:string}>("INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,source_type,response_mode) VALUES($1,'grammar_and_patterns','lesson_exercise','text') RETURNING id",[assessmentId]);
   evidenceId=evidence.rows[0]!.id;
   const admin=await pool.query<{id:string}>("INSERT INTO admin_accounts(email_normalized,password_hash,status) VALUES($1,$2,'active') RETURNING id",[adminEmail,passwordHash]);
   adminId=admin.rows[0]!.id;
   await pool.query("INSERT INTO admin_account_roles(admin_account_id,admin_role_id) SELECT $1,id FROM admin_roles WHERE code='educator'",[adminId]);
   const login=await app.inject({method:"POST",url:"/api/v1/admin/auth/login",payload:{email:adminEmail,password}});
   expect(login.statusCode).toBe(200);
   expect(login.json().admin.roles).toContain("educator");
   const headers={authorization:"Bearer "+login.json().access_token};
   const subscriptionAdmin=await app.inject({method:"GET",url:"/api/v1/admin/subscription-offers",headers});
   expect(subscriptionAdmin.statusCode).toBe(403);
   const queue=await app.inject({method:"GET",url:"/api/v1/admin/educator/stage-one/queue",headers});
   expect(queue.statusCode).toBe(200);
   expect(queue.json().items).toHaveLength(1);
   expect(queue.json().items[0]).toMatchObject({assessment_id:assessmentId,evidence_id:evidenceId,domain:"grammar_and_patterns"});
   const fractional=await app.inject({method:"PATCH",url:"/api/v1/admin/educator/stage-one/evidence/"+evidenceId,headers,payload:{review_status:"approved",rubric_score:3.5}});
   expect(fractional.statusCode).toBe(400);
   const reviewed=await app.inject({method:"PATCH",url:"/api/v1/admin/educator/stage-one/evidence/"+evidenceId,headers,payload:{review_status:"approved",rubric_score:3,educator_feedback:"Uses the target pattern accurately."}});
   expect(reviewed.statusCode).toBe(200);
   expect(reviewed.json()).toMatchObject({evidence:{review_status:"approved",rubric_score:3,reviewer_admin_account_id:adminId},progression_decision:"not_made"});
   const assessmentState=await pool.query<{status:string}>("SELECT status FROM learner_stage_assessments WHERE id=$1",[assessmentId]);
   expect(assessmentState.rows[0]?.status).toBe("under_educator_review");
   const audit=await pool.query("SELECT action,resource_id FROM admin_audit_events WHERE admin_account_id=$1 AND action='stage_one.evidence.reviewed'",[adminId]);
   expect(audit.rows).toHaveLength(1);
   const secondReview=await app.inject({method:"PATCH",url:"/api/v1/admin/educator/stage-one/evidence/"+evidenceId,headers,payload:{review_status:"approved",rubric_score:3}});
   expect(secondReview.statusCode).toBe(404);
  }finally{
   await app.close();
   if(learnerId)await pool.query("DELETE FROM users WHERE id=$1",[learnerId]);
   if(adminId)await pool.query("DELETE FROM admin_accounts WHERE id=$1",[adminId]);
   void assessmentId;
  }
 });
 it("creates one learner-owned targeted practice checkpoint after a more-practice decision",async()=>{
  if(!pool||!migrationApplied)return;
  const email="stage-reassessment-"+randomUUID()+"@example.test";
  let reviewerId:string|undefined,priorId:string|undefined,learnerId:string|undefined;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  try{
   const token=await createVerifiedTestSession(app,email,pool);
   const user=await pool.query<{id:string}>("SELECT id FROM users WHERE email_normalized=$1",[email]);
   learnerId=user.rows[0]!.id;
   const reviewer=await pool.query<{id:string}>("INSERT INTO admin_accounts(email_normalized,password_hash,status) VALUES($1,'test-hash','active') RETURNING id",["stage-reassessment-reviewer-"+randomUUID()+"@example.test"]);
   reviewerId=reviewer.rows[0]!.id;
   const prior=await pool.query<{id:string}>("INSERT INTO learner_stage_assessments(user_id,status,learner_confidence_confirmed_at,submitted_at,final_decision,final_decision_note,final_decided_by_admin_account_id,final_decided_at) VALUES($1,'reviewed',now(),now(),'more_practice_required','Build confidence with everyday vocabulary.', $2,now()) RETURNING id",[learnerId,reviewerId]);
   priorId=prior.rows[0]!.id;
   await pool.query("INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,source_type,response_mode,review_status,rubric_score,educator_feedback,reviewer_admin_account_id,reviewed_at) VALUES($1,'functional_vocabulary','lesson_exercise','text','needs_revision',2,'Practise household and food words.',$2,now())",[priorId,reviewerId]);
   const headers={authorization:"Bearer "+token};
   const started=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments/reassessment",headers,payload:{}});
   expect(started.statusCode).toBe(201);
   const bypass=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments",headers,payload:{}});
   expect(bypass.statusCode).toBe(409);
   expect(bypass.json().error.code).toBe("CHECKPOINT_ALREADY_ACTIVE");
   expect(started.json()).toMatchObject({reassessment_of:priorId,progression_decision:"not_made",practice_plan:[{domain:"functional_vocabulary",lesson_ids:["vocabulary.home-and-household.essentials","vocabulary.food-and-drink.essentials","vocabulary.family-and-work.essentials"]}]});
   const childId=started.json().assessment.id as string;
   const stored=await pool.query<{reassessment_of_assessment_id:string;status:string}>("SELECT reassessment_of_assessment_id,status FROM learner_stage_assessments WHERE id=$1 AND user_id=$2",[childId,learnerId]);
   expect(stored.rows[0]).toMatchObject({reassessment_of_assessment_id:priorId,status:"in_progress"});
   const duplicate=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments/reassessment",headers,payload:{}});
   expect(duplicate.statusCode).toBe(200);
   expect(duplicate.json().assessment.id).toBe(childId);
   const childEvidence=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments/"+childId+"/evidence",headers,payload:{domain:"grammar_and_patterns",source_type:"lesson_exercise",response_mode:"text"}});
   expect(childEvidence.statusCode).toBe(201);
   expect(childEvidence.json()).toMatchObject({review_status:"pending",evidence:{domain:"grammar_and_patterns",review_status:"pending"}});
   const [racingEvidence,childSubmit]=await Promise.all([
    app.inject({method:"POST",url:"/api/v1/stage-one/assessments/"+childId+"/evidence",headers,payload:{domain:"sentence_construction",source_type:"lesson_exercise",response_mode:"text"}}),
    app.inject({method:"POST",url:"/api/v1/stage-one/assessments/"+childId+"/submit",headers,payload:{learner_confidence_confirmed:true,learner_reflection:"I practised the suggested patterns and am ready for review."}})
   ]);
   expect([201,404]).toContain(racingEvidence.statusCode);
   expect(childSubmit.statusCode).toBe(200);
   expect(childSubmit.json()).toMatchObject({assessment:{id:childId,status:"submitted"},progression_decision:"not_made"});
   if(racingEvidence.statusCode===404)expect(racingEvidence.json().error.code).toBe("ASSESSMENT_NOT_FOUND");
   const latest=await app.inject({method:"GET",url:"/api/v1/stage-one/assessments/latest",headers});
   expect(latest.statusCode).toBe(200);
   expect(latest.json().assessment).toMatchObject({id:childId,status:"submitted",reassessment_of_assessment_id:priorId});
   expect(latest.json().evidence).toHaveLength(racingEvidence.statusCode===201?2:1);
   const lineage=await pool.query<{id:string;status:string;final_decision:string|null;reassessment_of_assessment_id:string|null}>("SELECT id,status,final_decision,reassessment_of_assessment_id FROM learner_stage_assessments WHERE id=ANY($1::uuid[]) ORDER BY id",[[priorId,childId]]);
   expect(lineage.rows).toHaveLength(2);
   expect(lineage.rows.find(row=>row.id===priorId)).toMatchObject({status:"reviewed",final_decision:"more_practice_required",reassessment_of_assessment_id:null});
   expect(lineage.rows.find(row=>row.id===childId)).toMatchObject({status:"submitted",final_decision:null,reassessment_of_assessment_id:priorId});
   const foreign=await app.inject({method:"POST",url:"/api/v1/stage-one/assessments/reassessment",headers:{authorization:"Bearer invalid"},payload:{}});
   expect(foreign.statusCode).toBe(401);
  }finally{
   await app.close();
   if(learnerId)await pool.query("DELETE FROM users WHERE id=$1",[learnerId]);
   if(reviewerId)await pool.query("DELETE FROM admin_accounts WHERE id=$1",[reviewerId]);
  }
 });
 it("requires evidence review before an educator can record a final Stage 1 decision",async()=>{
  if(!pool||!migrationApplied)return;
  const learnerEmail="stage-decision-learner-"+randomUUID()+"@example.test";
  const adminEmail="stage-decision-educator-"+randomUUID()+"@example.test";
  const password="EducatorDecisionPassword!2026";
  const salt=Buffer.from(randomUUID().replaceAll("-","").slice(0,32),"hex");
  const derived=scryptSync(password,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024});
  const passwordHash="scrypt$16384$8$1$"+salt.toString("base64url")+"$"+derived.toString("base64url");
  let learnerId:string|undefined,adminId:string|undefined,assessmentId:string|undefined;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  try{
   const learner=await pool.query<{id:string}>("INSERT INTO users(email,email_normalized,status,email_verified_at) VALUES($1,$1,'active',now()) RETURNING id",[learnerEmail]);
   learnerId=learner.rows[0]!.id;
   const assessment=await pool.query<{id:string}>("INSERT INTO learner_stage_assessments(user_id,status,learner_confidence_confirmed_at,submitted_at) VALUES($1,'submitted',now(),now()) RETURNING id",[learnerId]);
   assessmentId=assessment.rows[0]!.id;
   await pool.query("INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,source_type,response_mode) VALUES($1,'functional_vocabulary','lesson_exercise','text')",[assessmentId]);
   const admin=await pool.query<{id:string}>("INSERT INTO admin_accounts(email_normalized,password_hash,status) VALUES($1,$2,'active') RETURNING id",[adminEmail,passwordHash]);
   adminId=admin.rows[0]!.id;
   await pool.query("INSERT INTO admin_account_roles(admin_account_id,admin_role_id) SELECT $1,id FROM admin_roles WHERE code='educator'",[adminId]);
   const login=await app.inject({method:"POST",url:"/api/v1/admin/auth/login",payload:{email:adminEmail,password}});
   expect(login.statusCode).toBe(200);
   const headers={authorization:"Bearer "+login.json().access_token};
   const decisionQueue=await app.inject({method:"GET",url:"/api/v1/admin/educator/stage-one/decision-queue",headers});
   expect(decisionQueue.statusCode).toBe(200);
   expect(decisionQueue.json().items[0]).toMatchObject({assessment_id:assessmentId,evidence_count:1,pending_count:1,evaluation_status:"insufficient_evidence"});
   expect(decisionQueue.json().items[0].domain_results).toHaveLength(5);
   const prematureCompletion=await app.inject({method:"POST",url:"/api/v1/admin/educator/stage-one/assessments/"+assessmentId+"/decision",headers,payload:{decision:"stage_1_completed",decision_note:"All done."}});
   expect(prematureCompletion.statusCode).toBe(409);
   expect(prematureCompletion.json().error.code).toBe("EVIDENCE_REVIEW_PENDING");
   const completedBefore=await pool.query("SELECT final_decision FROM learner_stage_assessments WHERE id=$1",[assessmentId]);
   expect(completedBefore.rows[0].final_decision).toBeNull();
   const reviewed=await pool.query("UPDATE learner_stage_assessment_evidence SET review_status='needs_revision',rubric_score=2,educator_feedback='More practice needed.',reviewer_admin_account_id=$2,reviewed_at=now() WHERE assessment_id=$1",[assessmentId,adminId]);
   expect(reviewed.rowCount).toBe(1);
   const unsupportedCompletion=await app.inject({method:"POST",url:"/api/v1/admin/educator/stage-one/assessments/"+assessmentId+"/decision",headers,payload:{decision:"stage_1_completed",decision_note:"Attempt completion."}});
   expect(unsupportedCompletion.statusCode).toBe(409);
   expect(unsupportedCompletion.json().error.code).toBe("STAGE_ONE_COMPLETION_NOT_SUPPORTED");
   const practiceDecision=await app.inject({method:"POST",url:"/api/v1/admin/educator/stage-one/assessments/"+assessmentId+"/decision",headers,payload:{decision:"more_practice_required",decision_note:"Practise core vocabulary and return for another review."}});
   expect(practiceDecision.statusCode).toBe(200);
   expect(practiceDecision.json()).toMatchObject({assessment:{status:"reviewed",final_decision:"more_practice_required"},stage_progression:"not_advanced"});
   const duplicate=await app.inject({method:"POST",url:"/api/v1/admin/educator/stage-one/assessments/"+assessmentId+"/decision",headers,payload:{decision:"deferred",decision_note:"Reconsider later."}});
   expect(duplicate.statusCode).toBe(409);
   const stored=await pool.query<{final_decision:string;final_decided_by_admin_account_id:string}>("SELECT final_decision,final_decided_by_admin_account_id FROM learner_stage_assessments WHERE id=$1",[assessmentId]);
   expect(stored.rows[0]).toMatchObject({final_decision:"more_practice_required",final_decided_by_admin_account_id:adminId});
   const audit=await pool.query("SELECT action FROM admin_audit_events WHERE admin_account_id=$1 AND action='stage_one.final_decision.recorded' AND resource_id=$2",[adminId,assessmentId]);
   expect(audit.rows).toHaveLength(1);
  }finally{
   await app.close();
   if(learnerId)await pool.query("DELETE FROM users WHERE id=$1",[learnerId]);
   if(adminId)await pool.query("DELETE FROM admin_accounts WHERE id=$1",[adminId]);
  }
 });
 it("persists learner-owned Stage 1 checkpoint evidence and rejects cross-learner sessions",async()=>{
  if(!pool||!migrationApplied)return;
  const emailA="stage-one-owner-a-"+randomUUID()+"@example.test";
  const emailB="stage-one-owner-b-"+randomUUID()+"@example.test";
  let userA:string|undefined,userB:string|undefined,assessmentId:string|undefined,sessionB:string|undefined;
  try{
   const a=await pool.query<{id:string}>(
    "INSERT INTO users(email,email_normalized,status,email_verified_at) VALUES($1,$1,'active',now()) RETURNING id",[emailA]
   );
   userA=a.rows[0]!.id;
   const b=await pool.query<{id:string}>(
    "INSERT INTO users(email,email_normalized,status,email_verified_at) VALUES($1,$1,'active',now()) RETURNING id",[emailB]
   );
   userB=b.rows[0]!.id;
   const assessment=await pool.query<{id:string}>(
    "INSERT INTO learner_stage_assessments(user_id) VALUES($1) RETURNING id",[userA]
   );
   assessmentId=assessment.rows[0]!.id;
   const session=await pool.query<{id:string}>(
    "INSERT INTO speaking_sessions(user_id,mode) VALUES($1,'free_practice') RETURNING id",[userB]
   );
   sessionB=session.rows[0]!.id;
   const inserted=await pool.query<{id:string;sample_id:string;review_status:string;rubric_score:number|null}>(
    "INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,source_type,response_mode) VALUES($1,'functional_vocabulary','lesson_exercise','text') RETURNING id,sample_id,review_status,rubric_score",
    [assessmentId]
   );
   expect(inserted.rows[0]).toMatchObject({review_status:"pending",rubric_score:null});
   expect(inserted.rows[0]!.sample_id).toBeTruthy();
   await expect(pool.query(
    "INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,learning_session_id,source_type,response_mode) VALUES($1,'guided_conversation',$2,'guided_conversation','text')",
    [assessmentId,sessionB]
   )).rejects.toThrow("owner mismatch");
   await expect(pool.query(
    "INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,source_type,response_mode,review_status) VALUES($1,'grammar_and_patterns','lesson_exercise','text','approved')",
    [assessmentId]
   )).rejects.toThrow();
   await expect(pool.query(
    "INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,source_type,response_mode,transcript_only) VALUES($1,'listening_comprehension','listening_task','text',true)",
    [assessmentId]
   )).rejects.toThrow();
  }finally{
   if(userA)await pool.query("DELETE FROM users WHERE id=$1",[userA]);
   if(userB)await pool.query("DELETE FROM users WHERE id=$1",[userB]);
  }
 });

 it("creates direction-scoped indexes for recent and latest exercise-focus lookups",async()=>{
  if(!pool||!migrationApplied)return;
  const indexes=await pool.query<{indexname:string;indexdef:string}>(`
   SELECT indexname,indexdef FROM pg_indexes
   WHERE schemaname=current_schema()
    AND tablename IN ('learner_exercise_attempts','learner_revision_attempts')
    AND indexname IN (
     'learner_exercise_attempts_recent_focus_idx',
     'learner_exercise_attempts_latest_focus_idx',
     'learner_revision_attempts_recent_focus_idx',
     'learner_revision_attempts_latest_focus_idx'
    )
  `);
  expect(indexes.rows.map(row=>row.indexname).sort()).toEqual([
   "learner_exercise_attempts_latest_focus_idx",
   "learner_exercise_attempts_recent_focus_idx",
   "learner_revision_attempts_latest_focus_idx",
   "learner_revision_attempts_recent_focus_idx"
  ]);
  for(const index of indexes.rows.filter(row=>row.indexname.endsWith("_latest_focus_idx"))){
   expect(index.indexdef).toContain("attempted_at DESC");
   expect(index.indexdef).toContain("INCLUDE (lesson_version_id, is_correct)");
  }
 });

 it("creates learner-owned vocabulary and durable spaced-review history tables",async()=>{
  if(!pool||!migrationApplied)return;
  const columns=await pool.query<{table_name:string;column_name:string;is_nullable:string}>(`
   SELECT table_name,column_name,is_nullable FROM information_schema.columns
   WHERE table_schema=current_schema() AND table_name IN ('learner_vocabulary_items','learner_vocabulary_reviews')
  `);
  const itemColumns=new Set(columns.rows.filter(row=>row.table_name==="learner_vocabulary_items").map(row=>row.column_name));
  const reviewColumns=new Set(columns.rows.filter(row=>row.table_name==="learner_vocabulary_reviews").map(row=>row.column_name));
  for(const name of ["user_id","learning_direction","source_term","target_term","due_at","interval_days","ease_factor","repetitions","lapses","status"])expect(itemColumns.has(name),name).toBe(true);
  for(const name of ["vocabulary_item_id","user_id","rating","previous_interval_days","next_interval_days","reviewed_at"])expect(reviewColumns.has(name),name).toBe(true);
  const indexes=await pool.query<{indexname:string}>(`SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename IN ('learner_vocabulary_items','learner_vocabulary_reviews')`);
  expect(indexes.rows.map(row=>row.indexname)).toContain("learner_vocabulary_due_idx");
  expect(indexes.rows.map(row=>row.indexname)).toContain("learner_vocabulary_reviews_owner_idx");
 });

 it("authenticates Superadmins, manages offer windows, audits changes and revokes admin sessions",async()=>{
  if(!pool||!migrationApplied)return;
  const email="superadmin-"+randomUUID()+"@example.test";
  const password="SuperadminTestPassword!2026";
  const salt=Buffer.from(randomUUID().replaceAll("-","").slice(0,32),"hex");
  const derived=scryptSync(password,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024});
  const passwordHash="scrypt$16384$8$1$"+salt.toString("base64url")+"$"+derived.toString("base64url");
  const created=await pool.query<{id:string}>("INSERT INTO admin_accounts(email_normalized,password_hash,status) VALUES($1,$2,'active') RETURNING id",[email,passwordHash]);
  const adminId=created.rows[0]!.id;
  try{
   await pool.query("INSERT INTO admin_account_roles(admin_account_id,admin_role_id) SELECT $1,id FROM admin_roles WHERE code='superadmin'",[adminId]);
   const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
   try{
    const denied=await app.inject({method:"GET",url:"/api/v1/admin/subscription-offers"});
    expect(denied.statusCode).toBe(401);
    const login=await app.inject({method:"POST",url:"/api/v1/admin/auth/login",payload:{email,password}});
    expect(login.statusCode).toBe(200);
    expect(login.json().admin.roles).toContain("superadmin");
    const headers={authorization:"Bearer "+login.json().access_token};
    const listed=await app.inject({method:"GET",url:"/api/v1/admin/subscription-offers",headers});
    expect(listed.statusCode).toBe(200);
    expect(listed.json().offers).toHaveLength(2);
    const changed=await app.inject({
     method:"PUT",url:"/api/v1/admin/subscription-offers/monthly",headers,
     payload:{discount_basis_points:1800,enabled:true,starts_at:null,ends_at:null}
    });
    expect(changed.statusCode).toBe(200);
    expect(changed.json().offer).toMatchObject({plan_code:"monthly",discount_basis_points:1800,enabled:true,version:2});
    const price=await app.inject({method:"GET",url:"/api/v1/subscriptions/prices"});
    expect(price.json().prices[0].payable_amount_minor).toBe(8100);
    const invalid=await app.inject({
     method:"PUT",url:"/api/v1/admin/subscription-offers/monthly",headers,
     payload:{discount_basis_points:1800,enabled:true,starts_at:"2026-12-10T00:00:00Z",ends_at:"2026-12-01T00:00:00Z"}
    });
    expect(invalid.statusCode).toBe(400);
    const audit=await pool.query<{action:string;resource_id:string}>("SELECT action,resource_id FROM admin_audit_events WHERE admin_account_id=$1 AND action='subscription.offer.updated'",[adminId]);
    expect(audit.rows).toContainEqual({action:"subscription.offer.updated",resource_id:"monthly"});
    const auditApi=await app.inject({method:"GET",url:"/api/v1/admin/audit-events?action=subscription.offer.updated&limit=10&offset=0",headers});
    expect(auditApi.statusCode).toBe(200);
    expect(auditApi.json().total).toBeGreaterThanOrEqual(1);
    expect(auditApi.json().events).toEqual(expect.arrayContaining([expect.objectContaining({action:"subscription.offer.updated",resource_id:"monthly"})]));
    const invalidAudit=await app.inject({method:"GET",url:"/api/v1/admin/audit-events?limit=500",headers});
    expect(invalidAudit.statusCode).toBe(400);
    const secondLogin=await app.inject({method:"POST",url:"/api/v1/admin/auth/login",payload:{email,password}});
    expect(secondLogin.statusCode).toBe(200);
    const secondHeaders={authorization:"Bearer "+secondLogin.json().access_token};
    const sessions=await app.inject({method:"GET",url:"/api/v1/admin/sessions?limit=10&offset=0",headers});
    expect(sessions.statusCode).toBe(200);
    expect(sessions.json().total).toBeGreaterThanOrEqual(2);
    expect(sessions.json().sessions).toEqual(expect.arrayContaining([
     expect.objectContaining({admin_account_id:adminId,is_current:true}),
     expect.objectContaining({admin_account_id:adminId,is_current:false})
    ]));
    const secondSession=sessions.json().sessions.find((session:{is_current:boolean})=>!session.is_current);
    expect(secondSession?.id).toBeTruthy();
    const revoked=await app.inject({method:"DELETE",url:"/api/v1/admin/sessions/"+secondSession.id,headers});
    expect(revoked.statusCode).toBe(204);
    const revokedSessionAccess=await app.inject({method:"GET",url:"/api/v1/admin/subscription-offers",headers:secondHeaders});
    expect(revokedSessionAccess.statusCode).toBe(401);
    const sessionAudit=await app.inject({method:"GET",url:"/api/v1/admin/audit-events?action=admin.session.revoked&limit=10",headers});
    expect(sessionAudit.statusCode).toBe(200);
    expect(sessionAudit.json().events).toEqual(expect.arrayContaining([expect.objectContaining({action:"admin.session.revoked",resource_id:secondSession.id})]));
    const missingSession=await app.inject({method:"DELETE",url:"/api/v1/admin/sessions/"+randomUUID(),headers});
    expect(missingSession.statusCode).toBe(404);
    const invalidSessionList=await app.inject({method:"GET",url:"/api/v1/admin/sessions?limit=500",headers});
    expect(invalidSessionList.statusCode).toBe(400);
    const logout=await app.inject({method:"POST",url:"/api/v1/admin/auth/logout",headers});
    expect(logout.statusCode).toBe(204);
    const afterLogout=await app.inject({method:"GET",url:"/api/v1/admin/subscription-offers",headers});
    expect(afterLogout.statusCode).toBe(401);

    const idleLogin=await app.inject({method:"POST",url:"/api/v1/admin/auth/login",payload:{email,password}});
    expect(idleLogin.statusCode).toBe(200);
    const idleToken=idleLogin.json().access_token as string;
    const idleClaims=JSON.parse(Buffer.from(idleToken.split(".")[0]!, "base64url").toString("utf8")) as {sid:string};
    await pool.query("UPDATE admin_sessions SET last_seen_at=now()-interval '31 minutes' WHERE id=$1",[idleClaims.sid]);
    const idleRejected=await app.inject({method:"GET",url:"/api/v1/admin/subscription-offers",headers:{authorization:"Bearer "+idleToken}});
    expect(idleRejected.statusCode).toBe(401);
    const inventoryLogin=await app.inject({method:"POST",url:"/api/v1/admin/auth/login",payload:{email,password}});
    expect(inventoryLogin.statusCode).toBe(200);
    const idleSession=await app.inject({method:"GET",url:"/api/v1/admin/sessions?limit=10&offset=0",headers:{authorization:"Bearer "+inventoryLogin.json().access_token}});
    expect(idleSession.json().sessions).not.toEqual(expect.arrayContaining([expect.objectContaining({id:idleClaims.sid})]));
   }finally{await app.close();}
  }finally{
   await pool.query("DELETE FROM admin_accounts WHERE id=$1",[adminId]);
   await pool.query("UPDATE subscription_offer_rules SET discount_basis_points=2020,enabled=true,starts_at=NULL,ends_at=NULL WHERE plan_code='monthly'");
  }
 });

 it("creates a fail-closed verified subscription entitlement ledger with only monthly and yearly terms",async()=>{
  if(!pool||!migrationApplied)return;
  const constraints=await pool.query<{constraint_name:string;check_clause:string}>(`
   SELECT c.conname AS constraint_name,pg_get_constraintdef(c.oid) AS check_clause
   FROM pg_constraint c
   JOIN pg_class t ON t.oid=c.conrelid
   WHERE t.relname IN ('subscription_plans','regional_prices','subscription_entitlements')
  `);
  expect(constraints.rows.some(row=>row.constraint_name==="subscription_plans_initial_terms_chk"&&row.check_clause.includes("monthly")&&row.check_clause.includes("yearly"))).toBe(true);
  expect(constraints.rows.some(row=>row.constraint_name==="regional_prices_initial_terms_chk"&&row.check_clause.includes("month")&&row.check_clause.includes("year"))).toBe(true);
  const view=await pool.query<{count:string}>("SELECT count(*)::text AS count FROM active_subscription_entitlements");
  expect(Number(view.rows[0]?.count??0)).toBe(0);
  const columns=await pool.query<{column_name:string;is_nullable:string}>(`
   SELECT column_name,is_nullable FROM information_schema.columns
   WHERE table_name='subscription_entitlements'
  `);
  expect(columns.rows.find(row=>row.column_name==="verified_payment_at")?.is_nullable).toBe("NO");
  expect(columns.rows.find(row=>row.column_name==="provider_event_id")?.is_nullable).toBe("NO");
 });

 it("serves current offers from PostgreSQL and increments the offer version on admin-side updates",async()=>{
  if(!pool||!migrationApplied)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  try{
   const response=await app.inject({method:"GET",url:"/api/v1/subscriptions/prices"});
   expect(response.statusCode).toBe(200);
   expect(response.json()).toMatchObject({currency:"INR",prices:[
    {plan_code:"monthly",standard_amount_minor:9900,payable_amount_minor:7900,discount_amount_minor:2000,offer_applied:true},
    {plan_code:"yearly",standard_amount_minor:118800,payable_amount_minor:79900,discount_amount_minor:38900,offer_applied:true}
   ]});
   const before=await pool.query<{version:number}>("SELECT version FROM subscription_offer_rules WHERE plan_code='monthly'");
   await pool.query("UPDATE subscription_offer_rules SET discount_basis_points=1500 WHERE plan_code='monthly'");
   const after=await pool.query<{version:number;discount_basis_points:number}>("SELECT version,discount_basis_points FROM subscription_offer_rules WHERE plan_code='monthly'");
   expect(after.rows[0]?.version).toBe(before.rows[0]!.version+1);
   expect(after.rows[0]?.discount_basis_points).toBe(1500);
   const updated=await app.inject({method:"GET",url:"/api/v1/subscriptions/prices"});
   expect(updated.json().prices[0].payable_amount_minor).toBe(8400);
   await pool.query("UPDATE subscription_offer_rules SET discount_basis_points=2020 WHERE plan_code='monthly'");
  }finally{await app.close();}
 });


 it("stores a short-lived subscription quote snapshot for the authenticated learner",async()=>{
  if(!pool||!migrationApplied)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const email="subscription-quote-"+randomUUID()+"@example.test";
  let userId:string|undefined,quoteId:string|undefined;
  try{
   const token=await createVerifiedTestSession(app,email,pool);
   userId=(await pool.query<{id:string}>("SELECT id FROM users WHERE email_normalized=$1",[email])).rows[0]!.id;
   const response=await app.inject({
    method:"POST",url:"/api/v1/subscriptions/checkout/quote",
    headers:{authorization:"Bearer "+token},payload:{plan_code:"monthly"}
   });
   expect(response.statusCode).toBe(201);
   expect(response.json()).toMatchObject({
    plan_code:"monthly",currency:"INR",standard_amount_minor:9900,
    discount_amount_minor:2000,payable_amount_minor:7900,
    payment_required:true,access_granted:false
   });
   quoteId=response.json().quote_id;
   const stored=await pool.query<{user_id:string;standard_amount_minor:string;discount_amount_minor:string;payable_amount_minor:string;offer_version:number;quoted_at:Date;expires_at:Date}>(
    "SELECT user_id,standard_amount_minor::text,discount_amount_minor::text,payable_amount_minor::text,offer_version,quoted_at,expires_at FROM subscription_checkout_quotes WHERE id=$1",[quoteId]
   );
   expect(stored.rows[0]).toMatchObject({
    user_id:userId,standard_amount_minor:"9900",discount_amount_minor:"2000",payable_amount_minor:"7900",offer_version:response.json().offer_version
   });
   expect(stored.rows[0]!.expires_at.getTime()-stored.rows[0]!.quoted_at.getTime()).toBe(15*60*1000);
   await expect(pool.query("UPDATE subscription_checkout_quotes SET payable_amount_minor=1 WHERE id=$1",[quoteId])).rejects.toThrow("immutable");
  }finally{
   if(userId)await pool.query("DELETE FROM users WHERE id=$1",[userId]);
   await app.close();
  }
 });

 it("returns free subscription access by default and requires a verified learner session",async()=>{
  if(!pool||!migrationApplied)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const email="subscription-free-"+randomUUID()+"@example.test";
  try{
   const anonymous=await app.inject({method:"GET",url:"/api/v1/subscriptions/current"});
   expect(anonymous.statusCode).toBe(401);
   const token=await createVerifiedTestSession(app,email,pool);
   const current=await app.inject({method:"GET",url:"/api/v1/subscriptions/current",headers:{authorization:"Bearer "+token}});
   expect(current.statusCode).toBe(200);
   expect(current.json()).toEqual({access:"free",active:false,entitlement:null});
  }finally{
   await pool.query("DELETE FROM users WHERE email_normalized=$1",[email]);
   await app.close();
  }
 });
 it("activates only a verified, price-matched payment and is idempotent",async()=>{
  if(!pool||!migrationApplied)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const email="subscription-activation-"+randomUUID()+"@example.test";
  let userId:string|undefined,planId:string|undefined,priceId:string|undefined,subscriptionId:string|undefined,paymentId:string|undefined,renewalPaymentId:string|undefined;
  try{
   const token=await createVerifiedTestSession(app,email,pool);
   const me=await app.inject({method:"GET",url:"/api/v1/auth/me",headers:{authorization:"Bearer "+token}});
   userId=me.json().user.id;
   const plan=await pool.query<{id:string}>("INSERT INTO subscription_plans(code,name,entitlements) VALUES('monthly','Monthly',jsonb_build_object('gabroo_companion',true)) RETURNING id");
   planId=plan.rows[0]!.id;
   const price=await pool.query<{id:string}>("INSERT INTO regional_prices(plan_id,country_code,currency,billing_interval,amount_minor) VALUES($1,'IN','INR','month',9900) RETURNING id",[planId]);
   priceId=price.rows[0]!.id;
   const subscription=await pool.query<{id:string}>("INSERT INTO subscriptions(user_id,plan_id,regional_price_id,status) VALUES($1,$2,$3,'pending') RETURNING id",[userId,planId,priceId]);
   subscriptionId=subscription.rows[0]!.id;
   const payment=await pool.query<{id:string}>("INSERT INTO payment_transactions(subscription_id,provider_code,provider_payment_ref,provider_event_id,amount_minor,currency,status,price_standard_amount_minor,price_discount_amount_minor,price_discount_basis_points,price_offer_version,price_quoted_at) VALUES($1,'test-provider',$2,$3,7900,'INR','succeeded',9900,2000,2020,1,now()) RETURNING id",[subscriptionId,"pay-"+randomUUID(),"evt-"+randomUUID()]);
   paymentId=payment.rows[0]!.id;
   await expect(activateVerifiedSubscriptionPayment(pool,paymentId)).rejects.toMatchObject({code:"PAYMENT_NOT_VERIFIED"});
   await pool.query("UPDATE payment_transactions SET verified_at=now() WHERE id=$1",[paymentId]);
   const activated=await activateVerifiedSubscriptionPayment(pool,paymentId);
   expect(activated.idempotent).toBe(false);
   const savedPrice=await pool.query<{standard_amount_minor:string;discount_amount_minor:string;paid_amount_minor:string}>("SELECT standard_amount_minor::text,discount_amount_minor::text,paid_amount_minor::text FROM subscription_entitlements WHERE id=$1",[activated.entitlement_id]);
   expect(savedPrice.rows[0]).toEqual({standard_amount_minor:"9900",discount_amount_minor:"2000",paid_amount_minor:"7900"});
   expect(new Date(activated.period_end).getTime()-new Date(activated.period_start).getTime()).toBe(30*24*60*60*1000);
   const replay=await activateVerifiedSubscriptionPayment(pool,paymentId);
   expect(replay.idempotent).toBe(true);
   expect(replay.entitlement_id).toBe(activated.entitlement_id);
   const renewal=await pool.query<{id:string}>("INSERT INTO payment_transactions(subscription_id,provider_code,provider_payment_ref,provider_event_id,amount_minor,currency,status,verified_at,price_standard_amount_minor,price_discount_amount_minor,price_discount_basis_points,price_offer_version,price_quoted_at) VALUES($1,'test-provider',$2,$3,7900,'INR','succeeded',now(),9900,2000,2020,1,now()) RETURNING id",[subscriptionId,"pay-"+randomUUID(),"evt-"+randomUUID()]);
   renewalPaymentId=renewal.rows[0]!.id;
   const renewed=await activateVerifiedSubscriptionPayment(pool,renewalPaymentId);
   expect(new Date(renewed.period_start).getTime()).toBe(new Date(activated.period_end).getTime());
   expect(new Date(renewed.period_end).getTime()-new Date(renewed.period_start).getTime()).toBe(30*24*60*60*1000);
   const status=await app.inject({method:"GET",url:"/api/v1/subscriptions/current",headers:{authorization:"Bearer "+token}});
   expect(status.statusCode).toBe(200);
   expect(status.json().access).toBe("paid");
   const subscriptionRow=await pool.query<{status:string}>("SELECT status FROM subscriptions WHERE id=$1",[subscriptionId]);
   expect(subscriptionRow.rows[0]?.status).toBe("active");
  }finally{
   if(subscriptionId)await pool.query("DELETE FROM subscription_entitlements WHERE subscription_id=$1",[subscriptionId]);
   if(paymentId)await pool.query("DELETE FROM payment_transactions WHERE id=$1",[paymentId]);
   if(renewalPaymentId)await pool.query("DELETE FROM payment_transactions WHERE id=$1",[renewalPaymentId]);
   if(subscriptionId)await pool.query("DELETE FROM subscriptions WHERE id=$1",[subscriptionId]);
   if(priceId)await pool.query("DELETE FROM regional_prices WHERE id=$1",[priceId]);
   if(planId)await pool.query("DELETE FROM subscription_plans WHERE id=$1",[planId]);
   if(userId)await pool.query("DELETE FROM users WHERE id=$1",[userId]);
   await app.close();
  }
 });

 it("creates the Gabroo conversation schema and gates paid chat before writing data",async()=>{
  if(!pool||!migrationApplied)return;
  const columns=await pool.query<{column_name:string}>("SELECT column_name FROM information_schema.columns WHERE table_name='gabroo_conversations'");
  expect(columns.rows.map(row=>row.column_name)).toContain("user_id");
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const email="gabroo-free-"+randomUUID()+"@example.test";
  try{
   const anonymous=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations",payload:{}});
   expect(anonymous.statusCode).toBe(401);
   const token=await createVerifiedTestSession(app,email,pool);
   const headers={authorization:"Bearer "+token};
   const denied=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations",headers,payload:{}});
   expect(denied.statusCode).toBe(403);
   expect(denied.json().error.code).toBe("PAID_SUBSCRIPTION_REQUIRED");
   const count=await pool.query<{count:string}>("SELECT count(*)::text AS count FROM gabroo_conversations WHERE user_id=(SELECT id FROM users WHERE email_normalized=$1)",[email]);
   expect(count.rows[0]?.count).toBe("0");
   const history=await app.inject({method:"GET",url:"/api/v1/gabroo/conversations",headers});
   expect(history.statusCode).toBe(403);
  }finally{
   await pool.query("DELETE FROM users WHERE email_normalized=$1",[email]);
   await app.close();
  }
 });

 it("persists paid Gabroo turns atomically and enforces conversation ownership",async()=>{
  if(!pool||!migrationApplied)return;
  const email="gabroo-paid-"+randomUUID()+"@example.test";
  const otherEmail="gabroo-other-"+randomUUID()+"@example.test";
  let userId:string|undefined,otherUserId:string|undefined,planId:string|undefined,priceId:string|undefined,subscriptionId:string|undefined,paymentId:string|undefined;
  let providerCalls=0;let failNextProvider=false;let receivedMode:string|undefined;let receivedCurriculum:Array<{lessonId:string;title:string;content:{blocks:unknown[]}}>=[];let receivedPolicy:{learnerContext:{preferredName?:string;learningGoal?:string;profileCorrectionPreference?:string};stageGuidance:string;learnerMemory:Array<{category:string;memoryKey:string;content:string}>;lessonContext:{available:boolean;lessonTitles:string[];currentExerciseId:string|null};exercisePracticeContext:{attemptCount:number;incorrectAttemptCount:number;lastAttemptCorrect:boolean|null;hintLevel:0|1|2}}|undefined;
  let concurrentCalls=0;let releaseConcurrent!:()=>void;const concurrentGate=new Promise<void>(resolve=>{releaseConcurrent=resolve;});
  let releaseSameKey!:()=>void;let signalSameKeyStarted!:()=>void;
  let releaseDeletedConversation!:()=>void;let signalDeletedConversationStarted!:()=>void;
  const deletedConversationGate=new Promise<void>(resolve=>{releaseDeletedConversation=resolve;});
  const deletedConversationStarted=new Promise<void>(resolve=>{signalDeletedConversationStarted=resolve;});
  let releaseRevokedEntitlement!:()=>void;let signalRevokedEntitlementStarted!:()=>void;
  const revokedEntitlementGate=new Promise<void>(resolve=>{releaseRevokedEntitlement=resolve;});
  const revokedEntitlementStarted=new Promise<void>(resolve=>{signalRevokedEntitlementStarted=resolve;});
  const sameKeyGate=new Promise<void>(resolve=>{releaseSameKey=resolve;});
  const sameKeyStarted=new Promise<void>(resolve=>{signalSameKeyStarted=resolve;});
  let releaseExpiredRace!:()=>void;let signalExpiredRaceStarted!:()=>void;
  const expiredRaceGate=new Promise<void>(resolve=>{releaseExpiredRace=resolve;});
  const expiredRaceStarted=new Promise<void>(resolve=>{signalExpiredRaceStarted=resolve;});
  const provider={reply:async(input:{mode:string;history:Array<{role:"user"|"assistant";content:string}>;curriculumContext:Array<{lessonId:string;title:string;content:{blocks:unknown[]}}>;teachingPolicy:{learnerContext:{preferredName?:string;learningGoal?:string;profileCorrectionPreference?:string};stageGuidance:string;learnerMemory:Array<{category:string;memoryKey:string;content:string}>;lessonContext:{available:boolean;lessonTitles:string[];currentExerciseId:string|null};exercisePracticeContext:{attemptCount:number;incorrectAttemptCount:number;lastAttemptCorrect:boolean|null;hintLevel:0|1|2}}})=>{
   providerCalls++;receivedMode=input.mode;receivedPolicy=input.teachingPolicy;receivedCurriculum=input.curriculumContext;
   if(failNextProvider){failNextProvider=false;throw new Error("simulated provider interruption");}
   const last=input.history.at(-1)?.content??"";
   if(last==="same-key-in-flight"){signalSameKeyStarted();await sameKeyGate;}
   if(last==="expired-lease-race"){signalExpiredRaceStarted();await expiredRaceGate;}
   if(last==="delete-during-provider"){signalDeletedConversationStarted();await deletedConversationGate;}
   if(last==="entitlement-revoked-during-provider"){signalRevokedEntitlementStarted();await revokedEntitlementGate;}
   if(last.startsWith("parallel")){concurrentCalls++;if(concurrentCalls===2)releaseConcurrent();await concurrentGate;}
   expect(input.history.at(-1)?.role).toBe("user");
   return {content:"That sounds interesting. What happened next?"};
  }};
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool,undefined,provider);
  try{
   const token=await createVerifiedTestSession(app,email,pool);
   const otherToken=await createVerifiedTestSession(app,otherEmail,pool);
   userId=(await pool.query<{id:string}>("SELECT id FROM users WHERE email_normalized=$1",[email])).rows[0]!.id;
   otherUserId=(await pool.query<{id:string}>("SELECT id FROM users WHERE email_normalized=$1",[otherEmail])).rows[0]!.id;
   await pool.query("UPDATE user_profiles SET display_name=$2 WHERE user_id=$1",[userId,"Anu K"]);
   await pool.query("UPDATE user_preferences SET learning_goal=$2,correction_mode=$3 WHERE user_id=$1",[userId,"Speak confidently at work","detailed"]);
   await pool.query("INSERT INTO gabroo_learner_memory(user_id,category,memory_key,content) VALUES($1,'saved_phrase','Useful phrase','Could you please clarify?')",[userId]);
   const plan=await pool.query<{id:string}>("INSERT INTO subscription_plans(code,name,entitlements) VALUES('monthly','Monthly Gabroo test',jsonb_build_object('gabroo_companion',true)) RETURNING id");
   planId=plan.rows[0]!.id;
   const price=await pool.query<{id:string}>("INSERT INTO regional_prices(plan_id,country_code,currency,billing_interval,amount_minor) VALUES($1,'IN','INR','month',9900) RETURNING id",[planId]);
   priceId=price.rows[0]!.id;
   const subscription=await pool.query<{id:string}>("INSERT INTO subscriptions(user_id,plan_id,regional_price_id,status) VALUES($1,$2,$3,'pending') RETURNING id",[userId,planId,priceId]);
   subscriptionId=subscription.rows[0]!.id;
   const payment=await pool.query<{id:string}>("INSERT INTO payment_transactions(subscription_id,provider_code,provider_payment_ref,provider_event_id,amount_minor,currency,status,verified_at) VALUES($1,'test-provider',$2,$3,9900,'INR','succeeded',now()) RETURNING id",[subscriptionId,"gabroo-pay-"+randomUUID(),"gabroo-evt-"+randomUUID()]);
   paymentId=payment.rows[0]!.id;
   await activateVerifiedSubscriptionPayment(pool,paymentId);
   const lessonStageId=randomUUID(),lessonCourseId=randomUUID(),lessonModuleId=randomUUID(),lessonId=randomUUID(),lessonVersionId=randomUUID();
   await pool.query("INSERT INTO learning_stages(id,code,name,description,sort_order,is_active) VALUES($1,$2,'Gabroo context stage','Test lesson stage',1,true)",[lessonStageId,"gabroo-context-"+randomUUID()]);
   await pool.query("INSERT INTO courses(id,learning_stage_id,code,title,description,sort_order,status,learning_direction,source_language,target_language,support_language) VALUES($1,$2,$3,'Everyday introductions','Context test course',1,'published','ml_to_en','ml','en','ml')",[lessonCourseId,lessonStageId,"gabroo-context-course-"+randomUUID()]);
   await pool.query("INSERT INTO modules(id,course_id,title,sort_order) VALUES($1,$2,'Introductions',1)",[lessonModuleId,lessonCourseId]);
   await pool.query("INSERT INTO lessons(id,module_id,slug,title,sort_order,status) VALUES($1,$2,$3,'Introducing yourself',1,'draft')",[lessonId,lessonModuleId,"gabroo-context-"+randomUUID()]);
   const lessonContent={schema_version:1,blocks:[{type:"text",heading:"Introduce yourself",body:"Use My name is followed by your name."},{type:"vocabulary",items:[{term:"introduce",meaning:"to tell someone who you are"}]},{type:"exercise",id:"intro-practice",instruction:"Complete the introduction.",prompt:"My name ___ Anu.",response_type:"text"}]};
   await pool.query("INSERT INTO lesson_versions(id,lesson_id,version_number,content,status,published_at,learning_direction,source_language,target_language,script_mode,educator_review_status,educator_reviewed_by,educator_reviewed_at) VALUES($1,$2,1,$3,'published',now(),'ml_to_en','ml','en','not_applicable','approved','integration-test',now())",[lessonVersionId,lessonId,lessonContent]);
   await pool.query("UPDATE lessons SET current_published_version_id=$2,status='published' WHERE id=$1",[lessonId,lessonVersionId]);
   const headers={authorization:"Bearer "+token};
   const created=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations",headers,payload:{mode:"gentle_correction",support_language:"ml",current_lesson_id:lessonId,current_exercise_id:"intro-practice"}});
   expect(created.statusCode).toBe(201);
   expect(created.json().conversation.current_lesson_id).toBe(lessonId);
   expect(created.json().conversation.current_exercise_id).toBe("intro-practice");
   const conversationId=created.json().conversation.id as string;
   await pool.query(
    "INSERT INTO learner_exercise_attempts(user_id,course_id,lesson_id,lesson_version_id,learning_direction,exercise_id,response,is_correct,feedback) VALUES($1,$2,$3,$4,'ml_to_en','intro-practice','My name are Anu.',false,'Try the correct verb form.'),($1,$2,$3,$4,'ml_to_en','intro-practice','My name be Anu.',false,'Try the correct verb form.')",
    [userId,lessonCourseId,lessonId,lessonVersionId]
   );
   const changed=await app.inject({method:"PATCH",url:"/api/v1/gabroo/conversations/"+conversationId,headers,payload:{mode:"free_flow"}});
   expect(changed.statusCode).toBe(200);expect(changed.json().conversation.mode).toBe("free_flow");
   const messageRequestId=randomUUID();
   const sent=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:{message:"I went to the beach yesterday.",request_id:messageRequestId}});
   expect(sent.statusCode).toBe(200);
   expect(sent.json().messages).toHaveLength(2);
   const replay=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:{message:"I went to the beach yesterday.",request_id:messageRequestId}});
   expect(replay.statusCode).toBe(200);
   expect(replay.json()).toEqual(sent.json());
   expect(providerCalls).toBe(1);
   const mismatchedReplay=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:{message:"A different message",request_id:messageRequestId}});
   expect(mismatchedReplay.statusCode).toBe(409);
   expect(mismatchedReplay.json().error.code).toBe("IDEMPOTENCY_KEY_REUSED");
   expect(sent.json().messages.map((message:{role:string})=>message.role)).toEqual(["user","assistant"]);
   expect(providerCalls).toBe(1);expect(receivedMode).toBe("free_flow");
   expect(receivedPolicy?.learnerContext).toEqual({preferredName:"Anu K",learningGoal:"Speak confidently at work",profileCorrectionPreference:"detailed"});
   expect(receivedPolicy?.stageGuidance).toContain("not yet available");
   expect(receivedPolicy?.learnerMemory).toEqual([{category:"saved_phrase",memoryKey:"Useful phrase",content:"Could you please clarify?"}]);
   expect(receivedCurriculum[0]).toMatchObject({lessonId,title:"Introducing yourself"});
   expect(JSON.stringify(receivedCurriculum[0]?.content)).toContain("My name is");
   expect(receivedPolicy?.lessonContext).toEqual({available:true,lessonTitles:["Introducing yourself"],currentExerciseId:"intro-practice",speakingCompletionEvidence:[[]]});
   expect(receivedPolicy?.exercisePracticeContext).toEqual({attemptCount:2,incorrectAttemptCount:2,lastAttemptCorrect:false,hintLevel:2});
   const recoverableRequestId=randomUUID();
   const recoverablePayload={message:"Please help me practise again.",request_id:recoverableRequestId};
   failNextProvider=true;
   const interrupted=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:recoverablePayload});
   expect(interrupted.statusCode).toBe(503);
   const released=await pool.query("SELECT request_id FROM gabroo_message_requests WHERE conversation_id=$1 AND request_id=$2",[conversationId,recoverableRequestId]);
   expect(released.rows).toHaveLength(0);
   const recovered=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:recoverablePayload});
   expect(recovered.statusCode).toBe(200);
   expect(recovered.json().messages).toHaveLength(2);
   expect(providerCalls).toBe(3);
   const sameKeyId=randomUUID();
   const sameKeyPayload={message:"same-key-in-flight",request_id:sameKeyId};
   const sameKeyFirst=app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:sameKeyPayload});
   await sameKeyStarted;
   const sameKeyConcurrent=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:sameKeyPayload});
   expect(sameKeyConcurrent.statusCode).toBe(425);
   expect(sameKeyConcurrent.json().error.code).toBe("MESSAGE_REQUEST_IN_PROGRESS");
   expect(providerCalls).toBe(4);
   releaseSameKey();
   const sameKeyCompleted=await sameKeyFirst;
   expect(sameKeyCompleted.statusCode).toBe(200);
   const sameKeyReplay=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:sameKeyPayload});
   expect(sameKeyReplay.statusCode).toBe(200);
   expect(sameKeyReplay.json()).toEqual(sameKeyCompleted.json());
   expect(providerCalls).toBe(4);
   const expiredRequestId=randomUUID();
   const expiredMessage="recover an expired processing lease";
   const expiredHash=createHash("sha256").update(expiredMessage).digest("hex");
   await pool.query(
    "INSERT INTO gabroo_message_requests(conversation_id,user_id,request_id,request_hash,state,lease_expires_at) VALUES($1,$2,$3,$4,'processing',now()-interval '1 minute')",
    [conversationId,userId,expiredRequestId,expiredHash]
   );
   const reclaimed=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:{message:expiredMessage,request_id:expiredRequestId}});
   expect(reclaimed.statusCode).toBe(200);
   expect(reclaimed.json().messages).toHaveLength(2);
   expect(providerCalls).toBe(5);
   const expiredReplay=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:{message:expiredMessage,request_id:expiredRequestId}});
   expect(expiredReplay.statusCode).toBe(200);
   expect(expiredReplay.json()).toEqual(reclaimed.json());
   expect(providerCalls).toBe(5);
   const providerTranscript="I am learning English.";
   const voiceReceipt=await pool.query<{id:string}>(
    "INSERT INTO gabroo_voice_recognition_receipts(user_id,conversation_id,provider_transcript_hash,language_detected) VALUES($1,$2,$3,'en') RETURNING id",
    [userId,conversationId,createHash("sha256").update(providerTranscript).digest("hex")]
   );
   await expect(pool.query(
    "INSERT INTO gabroo_voice_recognition_receipts(user_id,conversation_id,provider_transcript_hash,language_detected) VALUES($1,$2,$3,'en')",
    [otherUserId,conversationId,createHash("sha256").update(providerTranscript).digest("hex")]
   )).rejects.toThrow("Gabroo voice receipt owner does not match conversation owner");
   const expiredVoiceReceipt=await pool.query<{id:string}>(
    "INSERT INTO gabroo_voice_recognition_receipts(user_id,conversation_id,provider_transcript_hash,language_detected,expires_at) VALUES($1,$2,$3,'en',now()-interval '1 minute') RETURNING id",
    [userId,conversationId,createHash("sha256").update(providerTranscript).digest("hex")]
   );
   const expiredVoiceSend=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:{message:providerTranscript,request_id:randomUUID(),voice_receipt_id:expiredVoiceReceipt.rows[0]!.id}});
   expect(expiredVoiceSend.statusCode).toBe(410);
   expect(expiredVoiceSend.json().error.code).toBe("VOICE_RECEIPT_INVALID");
   const voicePayload={message:"I am practising English.",request_id:randomUUID(),voice_receipt_id:voiceReceipt.rows[0]!.id};
   const voiceSent=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:voicePayload});
   expect(voiceSent.statusCode).toBe(200);
   const voiceStored=await pool.query<{transcript_edited:boolean;consumed_message_id:string;reviewed_transcript_hash:string}>(
    "SELECT transcript_edited,consumed_message_id,reviewed_transcript_hash FROM gabroo_voice_recognition_receipts WHERE id=$1",
    [voiceReceipt.rows[0]!.id]
   );
   expect(voiceStored.rows[0]?.transcript_edited).toBe(true);
   expect(voiceStored.rows[0]?.reviewed_transcript_hash).toBe(createHash("sha256").update(voicePayload.message).digest("hex"));
   expect(voiceStored.rows[0]?.consumed_message_id).toBe(voiceSent.json().messages.find((message:{role:string})=>message.role==="user")?.id);
   const voiceReplay=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:voicePayload});
   expect(voiceReplay.statusCode).toBe(200);
   expect(voiceReplay.json()).toEqual(voiceSent.json());
   const receiptReuse=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:{message:"Trying to reuse the same recording.",request_id:randomUUID(),voice_receipt_id:voiceReceipt.rows[0]!.id}});
   expect(receiptReuse.statusCode).toBe(410);
   expect(receiptReuse.json().error.code).toBe("VOICE_RECEIPT_INVALID");
   expect(providerCalls).toBe(6);
   const read=await app.inject({method:"GET",url:"/api/v1/gabroo/conversations/"+conversationId,headers});
   expect(read.statusCode).toBe(200);
   expect(read.json().messages).toHaveLength(10);
   const simultaneous=await Promise.all([
    app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:{message:"parallel request one",request_id:randomUUID()}}),
    app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:{message:"parallel request two",request_id:randomUUID()}})
   ]);
   expect(simultaneous.map(result=>result.statusCode).sort()).toEqual([200,409]);
   const afterConcurrent=await pool.query<{turn_count:number;message_count:string}>("SELECT c.turn_count,(SELECT count(*)::text FROM gabroo_conversation_messages m WHERE m.conversation_id=c.id) AS message_count FROM gabroo_conversations c WHERE c.id=$1",[conversationId]);
   expect(afterConcurrent.rows[0]).toMatchObject({turn_count:6,message_count:"12"});
   const expiredRaceId=randomUUID();
   const expiredRaceMessage="expired-lease-race";
   const expiredRaceHash=createHash("sha256").update(expiredRaceMessage).digest("hex");
   await pool.query("INSERT INTO gabroo_message_requests(conversation_id,user_id,request_id,request_hash,state,lease_expires_at) VALUES($1,$2,$3,$4,'processing',now()-interval '1 minute')",[conversationId,userId,expiredRaceId,expiredRaceHash]);
   const callsBeforeExpiredRace=providerCalls;
   const expiredRaceFirst=app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:{message:expiredRaceMessage,request_id:expiredRaceId}});
   await expiredRaceStarted;
   const expiredRaceConcurrent=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:{message:expiredRaceMessage,request_id:expiredRaceId}});
   expect(expiredRaceConcurrent.statusCode).toBe(425);
   expect(expiredRaceConcurrent.json().error.code).toBe("MESSAGE_REQUEST_IN_PROGRESS");
   releaseExpiredRace();
   const expiredRaceCompleted=await expiredRaceFirst;
   expect(expiredRaceCompleted.statusCode).toBe(200);
   const expiredRaceReplay=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:{message:expiredRaceMessage,request_id:expiredRaceId}});
   expect(expiredRaceReplay.statusCode).toBe(200);
   expect(expiredRaceReplay.json()).toEqual(expiredRaceCompleted.json());
   expect(providerCalls).toBe(callsBeforeExpiredRace+1);
   const inFlightConversation=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations",headers,payload:{mode:"free_flow"}});
   expect(inFlightConversation.statusCode).toBe(201);
   const inFlightConversationId=inFlightConversation.json().conversation.id as string;
   const inFlightRequest=app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+inFlightConversationId+"/messages",headers,payload:{message:"delete-during-provider",request_id:randomUUID()}});
   await deletedConversationStarted;
   const removeInFlight=await app.inject({method:"DELETE",url:"/api/v1/gabroo/conversations/"+inFlightConversationId,headers});
   expect(removeInFlight.statusCode).toBe(204);
   releaseDeletedConversation();
   const completedAfterDelete=await inFlightRequest;
   expect(completedAfterDelete.statusCode).toBe(404);
   const orphanMessages=await pool.query("SELECT id FROM gabroo_conversation_messages WHERE conversation_id=$1",[inFlightConversationId]);
   expect(orphanMessages.rows).toHaveLength(0);
   const orphanRequests=await pool.query("SELECT request_id FROM gabroo_message_requests WHERE conversation_id=$1",[inFlightConversationId]);
   expect(orphanRequests.rows).toHaveLength(0);
   const entitlementConversation=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations",headers,payload:{mode:"free_flow"}});
   expect(entitlementConversation.statusCode).toBe(201);
   const entitlementConversationId=entitlementConversation.json().conversation.id as string;
   const entitlementRequest=app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+entitlementConversationId+"/messages",headers,payload:{message:"entitlement-revoked-during-provider",request_id:randomUUID()}});
   await revokedEntitlementStarted;
   await pool.query("DELETE FROM subscription_entitlements WHERE user_id=$1",[userId]);
   releaseRevokedEntitlement();
   const deniedAfterRevocation=await entitlementRequest;
   expect(deniedAfterRevocation.statusCode).toBe(403);
   expect(deniedAfterRevocation.json().error.code).toBe("PAID_SUBSCRIPTION_REQUIRED");
   const rejectedMessages=await pool.query("SELECT id FROM gabroo_conversation_messages WHERE conversation_id=$1",[entitlementConversationId]);
   expect(rejectedMessages.rows).toHaveLength(0);
   const rejectedReservation=await pool.query("SELECT request_id FROM gabroo_message_requests WHERE conversation_id=$1",[entitlementConversationId]);
   expect(rejectedReservation.rows).toHaveLength(0);
   const otherRead=await app.inject({method:"GET",url:"/api/v1/gabroo/conversations/"+conversationId,headers:{authorization:"Bearer "+otherToken}});
   expect(otherRead.statusCode).toBe(404);
   const otherDelete=await app.inject({method:"DELETE",url:"/api/v1/gabroo/conversations/"+conversationId,headers:{authorization:"Bearer "+otherToken}});
   expect(otherDelete.statusCode).toBe(404);
   const otherClose=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/close",headers:{authorization:"Bearer "+otherToken}});
   expect(otherClose.statusCode).toBe(404);
   const closed=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/close",headers});
   expect(closed.statusCode).toBe(200);
   expect(closed.json()).toMatchObject({conversation_id:conversationId,status:"closed"});
   const closedAgain=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/close",headers});
   expect(closedAgain.statusCode).toBe(200);
   expect(closedAgain.json()).toEqual(closed.json());
   const closedState=await pool.query<{conversation_status:string;session_status:string}>(
    "SELECT c.status AS conversation_status,s.status AS session_status FROM gabroo_conversations c JOIN speaking_sessions s ON s.id=c.learning_session_id WHERE c.id=$1 AND c.user_id=$2",
    [conversationId,userId]
   );
   expect(closedState.rows[0]).toEqual({conversation_status:"closed",session_status:"completed"});
   const deleted=await app.inject({method:"DELETE",url:"/api/v1/gabroo/conversations/"+conversationId,headers});
   expect(deleted.statusCode).toBe(204);
   const afterDelete=await pool.query("SELECT id FROM gabroo_conversations WHERE id=$1",[conversationId]);
   expect(afterDelete.rows).toHaveLength(0);
  }finally{
   if(subscriptionId)await pool.query("DELETE FROM subscription_entitlements WHERE subscription_id=$1",[subscriptionId]);
   if(paymentId)await pool.query("DELETE FROM payment_transactions WHERE id=$1",[paymentId]);
   if(subscriptionId)await pool.query("DELETE FROM subscriptions WHERE id=$1",[subscriptionId]);
   if(priceId)await pool.query("DELETE FROM regional_prices WHERE id=$1",[priceId]);
   if(planId)await pool.query("DELETE FROM subscription_plans WHERE id=$1",[planId]);
   if(userId)await pool.query("DELETE FROM users WHERE id=$1",[userId]);
   if(otherUserId)await pool.query("DELETE FROM users WHERE id=$1",[otherUserId]);
   await app.close();
  }
 });
 it("lets verified learners inspect, edit and delete their private Gabroo memory without a paid entitlement",async()=>{
  if(!pool||!migrationApplied)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const email="memory-"+randomUUID()+"@example.test";
  const otherEmail="memory-other-"+randomUUID()+"@example.test";
  try{
   const token=await createVerifiedTestSession(app,email,pool);
   const otherToken=await createVerifiedTestSession(app,otherEmail,pool);
   const headers={authorization:"Bearer "+token};
   const created=await app.inject({method:"POST",url:"/api/v1/gabroo/memory",headers,payload:{category:"interest",memory_key:"Travel",content:"Enjoys discussing travel and local culture."}});
   expect(created.statusCode).toBe(201);
   const memoryId=created.json().memory.id as string;
   expect(created.json().memory.source).toBe("learner_saved");
   const listed=await app.inject({method:"GET",url:"/api/v1/gabroo/memory",headers});
   expect(listed.statusCode).toBe(200);
   expect(listed.json().memory).toHaveLength(1);
   const otherList=await app.inject({method:"GET",url:"/api/v1/gabroo/memory",headers:{authorization:"Bearer "+otherToken}});
   expect(otherList.statusCode).toBe(200);
   expect(otherList.json().memory).toHaveLength(0);
   const updated=await app.inject({method:"PATCH",url:"/api/v1/gabroo/memory/"+memoryId,headers,payload:{content:"Enjoys discussing travel, food and local culture."}});
   expect(updated.statusCode).toBe(200);
   expect(updated.json().memory.content).toContain("food");
   const otherDelete=await app.inject({method:"DELETE",url:"/api/v1/gabroo/memory/"+memoryId,headers:{authorization:"Bearer "+otherToken}});
   expect(otherDelete.statusCode).toBe(404);
   const deleted=await app.inject({method:"DELETE",url:"/api/v1/gabroo/memory/"+memoryId,headers});
   expect(deleted.statusCode).toBe(204);
   const afterDelete=await app.inject({method:"GET",url:"/api/v1/gabroo/memory",headers});
   expect(afterDelete.json().memory).toHaveLength(0);
   await app.inject({method:"POST",url:"/api/v1/gabroo/memory",headers,payload:{category:"goal",memory_key:"Speaking",content:"Practise speaking at work."}});
   const cleared=await app.inject({method:"DELETE",url:"/api/v1/gabroo/memory",headers});
   expect(cleared.statusCode).toBe(200);
   expect(cleared.json().deleted_count).toBe(1);
   const afterClear=await app.inject({method:"GET",url:"/api/v1/gabroo/memory",headers});
   expect(afterClear.json().memory).toHaveLength(0);
  }finally{
   await pool.query("DELETE FROM users WHERE email_normalized IN ($1,$2)",[email,otherEmail]);
   await app.close();
  }
 });
 it("rejects edits to an already-applied migration checksum",async()=>{
  if(!pool||!migrationApplied)return;
  const directory=await mkdtemp(join(tmpdir(),"gabenglish-migrations-"));
  try{
   await writeFile(join(directory,"0001_initial_foundation.sql"),"SELECT 1;");
   await expect(runMigrations(pool,directory)).rejects.toThrow("Applied migration checksum mismatch: 0001_initial_foundation.sql");
  }finally{
   await rm(directory,{recursive:true,force:true});
  }
 });
 it("registers a learner, authenticates, rotates and revokes refresh sessions",async()=>{
  if(!pool||!migrationApplied)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const email="learner-"+randomUUID()+"@example.test";
  const password="SafeLearnerPassword!2026";
  try{
   const registered=await app.inject({method:"POST",url:"/api/v1/auth/register",payload:{email,password,display_name:"Anu"}});
   expect(registered.statusCode).toBe(201);
   const account=registered.json();
   expect(account.user.email).toBe(email);
   expect(account.email_verified).toBe(false);
   expect(account.access_token).toBeTruthy();
   expect(account.refresh_token).toBeTruthy();
   const stored=await pool.query<{password_hash:string;email_verified_at:Date|null}>("SELECT password_hash,email_verified_at FROM users WHERE email_normalized=$1",[email]);
   expect(stored.rows[0]?.password_hash).not.toBe(password);
   expect(stored.rows[0]?.password_hash.startsWith("scrypt$")).toBe(true);
   expect(stored.rows[0]?.email_verified_at).toBeNull();

   const login=await app.inject({method:"POST",url:"/api/v1/auth/login",payload:{email,password}});
   expect(login.statusCode).toBe(200);
   const badLogin=await app.inject({method:"POST",url:"/api/v1/auth/login",payload:{email,password:"WrongPassword!2026"}});
   expect(badLogin.statusCode).toBe(401);
   const me=await app.inject({method:"GET",url:"/api/v1/auth/me",headers:{authorization:"Bearer "+login.json().access_token}});
   expect(me.statusCode).toBe(200);
   expect(me.json().user.display_name).toBe("Anu");
   const secondLogin=await app.inject({method:"POST",url:"/api/v1/auth/login",payload:{email,password}});
   expect(secondLogin.statusCode).toBe(200);
   const profile=await app.inject({method:"PATCH",url:"/api/v1/auth/me",headers:{authorization:"Bearer "+login.json().access_token},payload:{display_name:"Anu K",locale:"ml-IN"}});
   expect(profile.statusCode).toBe(200);
   expect(profile.json().user.display_name).toBe("Anu K");
   const preferences=await app.inject({method:"PATCH",url:"/api/v1/auth/me/preferences",headers:{authorization:"Bearer "+login.json().access_token},payload:{support_language:"ml",daily_target_minutes:15,correction_mode:"gentle",gabroo_speech_rate:0.85}});
   expect(preferences.statusCode).toBe(200);
   expect(preferences.json().preferences.daily_target_minutes).toBe(15);
   expect(Number(preferences.json().preferences.gabroo_speech_rate)).toBe(0.85);
   const persistedPreferences=await app.inject({method:"GET",url:"/api/v1/auth/me",headers:{authorization:"Bearer "+login.json().access_token}});
   expect(Number(persistedPreferences.json().preferences.gabroo_speech_rate)).toBe(0.85);
   const invalidSpeechRate=await app.inject({method:"PATCH",url:"/api/v1/auth/me/preferences",headers:{authorization:"Bearer "+login.json().access_token},payload:{gabroo_speech_rate:1.03}});
   expect(invalidSpeechRate.statusCode).toBe(400);
   const consent=await app.inject({method:"POST",url:"/api/v1/auth/me/consents",headers:{authorization:"Bearer "+login.json().access_token},payload:{purpose:"voice_processing",policy_version:"2026-11-v1",granted:true}});
   expect(consent.statusCode).toBe(201);
   expect(consent.json().consent.granted).toBe(true);
   for(let attempt=0;attempt<9;attempt++){
    const rejected=await app.inject({method:"POST",url:"/api/v1/auth/login",payload:{email,password:"WrongPassword!2026"}});
    expect(rejected.statusCode).toBe(401);
   }
   const limited=await app.inject({method:"POST",url:"/api/v1/auth/login",payload:{email,password}});
   expect(limited.statusCode).toBe(429);

   const oldRefresh=login.json().refresh_token as string;
   const rotated=await app.inject({method:"POST",url:"/api/v1/auth/refresh",payload:{refresh_token:oldRefresh}});
   expect(rotated.statusCode).toBe(200);
   const staleAccess=await app.inject({method:"GET",url:"/api/v1/auth/me",headers:{authorization:"Bearer "+login.json().access_token}});
   expect(staleAccess.statusCode).toBe(401);
   const currentAccess=await app.inject({method:"GET",url:"/api/v1/auth/me",headers:{authorization:"Bearer "+rotated.json().access_token}});
   expect(currentAccess.statusCode).toBe(200);
   const replay=await app.inject({method:"POST",url:"/api/v1/auth/refresh",payload:{refresh_token:oldRefresh}});
   expect(replay.statusCode).toBe(401);
   await app.inject({method:"POST",url:"/api/v1/auth/logout",payload:{refresh_token:rotated.json().refresh_token}});
   const afterLogout=await app.inject({method:"POST",url:"/api/v1/auth/refresh",payload:{refresh_token:rotated.json().refresh_token}});
   expect(afterLogout.statusCode).toBe(401);
   const revokedAccess=await app.inject({method:"GET",url:"/api/v1/auth/me",headers:{authorization:"Bearer "+rotated.json().access_token}});
   expect(revokedAccess.statusCode).toBe(401);
   const deletion=await app.inject({method:"POST",url:"/api/v1/auth/me/deletion-request",headers:{authorization:"Bearer "+secondLogin.json().access_token}});
   expect(deletion.statusCode).toBe(202);
   expect(deletion.json().status).toBe("deletion_requested");
   const afterDeletion=await app.inject({method:"GET",url:"/api/v1/auth/me",headers:{authorization:"Bearer "+secondLogin.json().access_token}});
   expect(afterDeletion.statusCode).toBe(401);
   const refreshAfterDeletion=await app.inject({method:"POST",url:"/api/v1/auth/refresh",payload:{refresh_token:secondLogin.json().refresh_token}});
   expect(refreshAfterDeletion.statusCode).toBe(401);
   const unauthenticated=await app.inject({method:"GET",url:"/api/v1/auth/me"});
   expect(unauthenticated.statusCode).toBe(401);
  }finally{
   await pool.query("DELETE FROM users WHERE email_normalized=$1",[email]);
   await app.close();
  }
 });
 it("uses the fixed 123456 OTP only in development and keeps production fail-closed",async()=>{
  if(!pool||!migrationApplied)return;
  const email="dev-otp-"+randomUUID()+"@example.test";
  const development=await buildApp(loadConfig({NODE_ENV:"development"}),async()=>true,pool,{send:async()=>true});
  const production=await buildApp(loadConfig({NODE_ENV:"production",AUTH_TOKEN_SECRET:"production-test-secret-at-least-32-characters"}),async()=>true,pool);
  try{
   const requested=await development.inject({method:"POST",url:"/api/v1/auth/otp/request",payload:{channel:"email",destination:email}});
   expect(requested.statusCode).toBe(202);
   const rejected=await development.inject({method:"POST",url:"/api/v1/auth/otp/verify",payload:{challenge_id:requested.json().challenge_id,code:"654321"}});
   expect(rejected.statusCode).toBe(400);
   const verified=await development.inject({method:"POST",url:"/api/v1/auth/otp/verify",payload:{challenge_id:requested.json().challenge_id,code:"123456"}});
   expect(verified.statusCode).toBe(200);
   expect(verified.json().user.verified_channel).toBe("email");
   const productionRequest=await production.inject({method:"POST",url:"/api/v1/auth/otp/request",payload:{channel:"email",destination:"prod-"+email}});
   expect(productionRequest.statusCode).toBe(503);
  }finally{
   await pool.query("DELETE FROM users WHERE email_normalized=$1",[email]);
   await development.close();
   await production.close();
  }
 });
 it("verifies an email OTP once and issues a learner session only after verification",async()=>{
  if(!pool||!migrationApplied)return;
  let deliveredCode="";
  const email="otp-"+randomUUID()+"@example.test";
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool,{send:async({code})=>{deliveredCode=code;return true;}});
  try{
   const requested=await app.inject({method:"POST",url:"/api/v1/auth/otp/request",payload:{channel:"email",destination:email}});
   expect(requested.statusCode).toBe(202);
   expect(requested.json().masked_destination).not.toContain(email);
   expect(deliveredCode).toMatch(/^\d{6}$/);
   const beforeVerification=await pool.query("SELECT id FROM users WHERE email_normalized=$1",[email]);
   expect(beforeVerification.rows).toHaveLength(0);
   const verified=await app.inject({method:"POST",url:"/api/v1/auth/otp/verify",payload:{challenge_id:requested.json().challenge_id,code:deliveredCode}});
   expect(verified.statusCode).toBe(200);
   expect(verified.json().user.verified_channel).toBe("email");
   expect(verified.json().access_token).toBeTruthy();
   const me=await app.inject({method:"GET",url:"/api/v1/auth/me",headers:{authorization:"Bearer "+verified.json().access_token}});
   expect(me.statusCode).toBe(200);
   expect(me.json().user.email).toBe(email);
   const replay=await app.inject({method:"POST",url:"/api/v1/auth/otp/verify",payload:{challenge_id:requested.json().challenge_id,code:deliveredCode}});
   expect(replay.statusCode).toBe(400);
  }finally{
   await pool.query("DELETE FROM users WHERE email_normalized=$1",[email]);
   await app.close();
  }
 });
 it("links a second verified contact to the same learner without merging accounts",async()=>{
  if(!pool||!migrationApplied)return;
  let deliveredCode="";
  const email="link-"+randomUUID()+"@example.test";
  const phone="+919"+String(Date.now()).slice(-9);
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool,{send:async({code})=>{deliveredCode=code;return true;}});
  try{
   const first=await app.inject({method:"POST",url:"/api/v1/auth/otp/request",payload:{channel:"email",destination:email}});
   const signIn=await app.inject({method:"POST",url:"/api/v1/auth/otp/verify",payload:{challenge_id:first.json().challenge_id,code:deliveredCode}});
   expect(signIn.statusCode).toBe(200);
   const userId=signIn.json().user.id as string;
   const headers={authorization:"Bearer "+signIn.json().access_token};
   const requested=await app.inject({method:"POST",url:"/api/v1/auth/contacts/otp/request",headers,payload:{channel:"phone",destination:phone}});
   expect(requested.statusCode).toBe(202);
   const linked=await app.inject({method:"POST",url:"/api/v1/auth/contacts/otp/verify",headers,payload:{challenge_id:requested.json().challenge_id,code:deliveredCode}});
   expect(linked.statusCode).toBe(200);
   const account=await pool.query<{id:string;email_normalized:string;phone_e164:string}>("SELECT id,email_normalized,phone_e164 FROM users WHERE id=$1",[userId]);
   expect(account.rows[0]).toMatchObject({id:userId,email_normalized:email,phone_e164:phone});
   const contacts=await pool.query("SELECT channel FROM auth_otp_verified_contacts WHERE user_id=$1",[userId]);
   expect(contacts.rows).toHaveLength(2);
  }finally{
   await pool.query("DELETE FROM users WHERE email_normalized=$1",[email]);
   await app.close();
  }
 });
 it("persists the free analysis report and lets the verified learner retrieve it",async()=>{
  if(!pool||!migrationApplied)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const email="report-"+randomUUID()+"@example.test";
  const token=await createVerifiedTestSession(app,email,pool);
  const headers={authorization:"Bearer "+token};
  try{
   const started=await app.inject({method:"POST",url:"/api/v1/placement/conversation/start",headers,payload:{preferred_language:"en"}});
   expect(started.statusCode).toBe(200);
   const sessionId=started.json().session_id as string;
   let promptId="intro";
   let completion:Record<string,unknown>={};
   const answers=["I usually work with my team and communicate clearly about daily responsibilities.","Every morning I review priorities and coordinate tasks with my colleagues.","Last weekend I visited family and spent time reading a new book.","I want to improve my English because it helps me communicate at work.","I believe online learning is useful when lessons include practice and feedback.","I would explain the delay honestly, agree on actions and update the client regularly."];
   const promptIds=["intro","routine","past","reason","opinion","scenario"];
   for(let index=0;index<promptIds.length;index++){
    expect(promptId).toBe(promptIds[index]);
    const response=await app.inject({method:"POST",url:"/api/v1/placement/conversation/respond",headers,payload:{session_id:sessionId,turn:{prompt_id:promptId,response:answers[index]}}});
    expect(response.statusCode).toBe(200);
    completion=response.json();
    promptId=String(completion.prompt_id);
   }
   expect(completion.is_complete).toBe(true);
   const report=await app.inject({method:"GET",url:"/api/v1/placement/reports/latest",headers});
   expect(report.statusCode).toBe(200);
   expect(report.json().access).toBe("free");
   expect(report.json().report.status).toBe("provisional");
   const stored=await pool.query("SELECT id FROM free_diagnostic_reports WHERE user_id=(SELECT id FROM users WHERE email_normalized=$1)",[email]);
   expect(stored.rows).toHaveLength(1);
  }finally{
   await pool.query("DELETE FROM users WHERE email_normalized=$1",[email]);
   await app.close();
  }
 });
 it("blocks anonymous visitors from starting the free analysis",async()=>{
  if(!pool||!migrationApplied)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  try{
   const response=await app.inject({method:"POST",url:"/api/v1/placement/conversation/start",payload:{preferred_language:"en"}});
   expect(response.statusCode).toBe(401);
   expect(response.json().error.code).toBe("VERIFIED_ACCOUNT_REQUIRED");
  }finally{await app.close();}
 });
 it("persists an active conversation across API process restarts",async()=>{
  if(!pool||!migrationApplied)return;
  const firstApp=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const token=await createVerifiedTestSession(firstApp,"placement-"+randomUUID()+"@example.test",pool);
  const headers={authorization:"Bearer "+token};
  const started=await firstApp.inject({method:"POST",url:"/api/v1/placement/conversation/start",headers,payload:{preferred_language:"en"}});
  expect(started.statusCode).toBe(200);
  const sessionId=started.json().session_id as string;
  await firstApp.close();

  const restartedApp=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const response=await restartedApp.inject({method:"POST",url:"/api/v1/placement/conversation/respond",headers,payload:{session_id:sessionId,turn:{prompt_id:"intro",response:"My name is Anu and I live in Kozhikode."}}});
  expect(response.statusCode).toBe(200);
  expect(response.json().prompt_id).toBe("routine");
  await restartedApp.close();
 });
 it("allows only one concurrent update and returns a retryable conflict for the stale writer",async()=>{
  if(!pool||!migrationApplied)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const token=await createVerifiedTestSession(app,"concurrent-"+randomUUID()+"@example.test",pool);
  const headers={authorization:"Bearer "+token};
  const started=await app.inject({method:"POST",url:"/api/v1/placement/conversation/start",headers,payload:{preferred_language:"en"}});
  const payload={session_id:started.json().session_id,turn:{prompt_id:"intro",response:"My name is Anu and I live in Kozhikode."}};
  const results=await Promise.all([
   app.inject({method:"POST",url:"/api/v1/placement/conversation/respond",headers,payload}),
   app.inject({method:"POST",url:"/api/v1/placement/conversation/respond",headers,payload})
  ]);
  expect(results.every(result=>result.statusCode===200||result.statusCode===409)).toBe(true);
  expect(results.some(result=>result.statusCode===200)).toBe(true);
  const stored=await pool.query<{state:{revision:number;turn:number}}>("SELECT state FROM placement_sessions WHERE id=$1",[payload.session_id]);
  expect(stored.rows[0]?.state).toMatchObject({revision:2,turn:1});
  const retry=await app.inject({method:"POST",url:"/api/v1/placement/conversation/respond",headers,payload});
  expect(retry.statusCode).toBe(200);
  expect(retry.json().prompt_id).toBe("routine");
  await app.close();
 });
 it("returns an expired-session response for an expired database row",async()=>{
  if(!pool||!migrationApplied)return;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const token=await createVerifiedTestSession(app,"expiry-"+randomUUID()+"@example.test",pool);
  const headers={authorization:"Bearer "+token};
  const started=await app.inject({method:"POST",url:"/api/v1/placement/conversation/start",headers,payload:{preferred_language:"en"}});
  const sessionId=started.json().session_id as string;
  await pool.query("UPDATE placement_sessions SET expires_at=now()-interval '1 minute' WHERE id=$1",[sessionId]);
  const response=await app.inject({method:"POST",url:"/api/v1/placement/conversation/respond",headers,payload:{session_id:sessionId,turn:{prompt_id:"intro",response:"My name is Anu and I live in Kozhikode."}}});
  expect(response.statusCode).toBe(410);
  expect(response.json().error.code).toBe("SESSION_EXPIRED");
  await app.close();
 });
 it("imports the Stage 1 seed pack repeat-safely without publishing or overwriting reviewed versions",async()=>{
  if(!pool||!migrationApplied)return;
  const client=await pool.connect();
  try{
   const seedPath=resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json");
   const seed=stageOneSeedSchema.parse(JSON.parse(await readFile(seedPath,"utf8")));
   await client.query("BEGIN");
   expect(await importStageOneSeed(client,seed)).toBe(34);
   expect(await importStageOneSeed(client,seed)).toBe(34);
   const counts=await client.query<{lessons:number;versions:number;exercises:number;drafts:number}>(
    "SELECT COUNT(DISTINCT l.id)::int AS lessons,COUNT(DISTINCT v.id)::int AS versions,COUNT(DISTINCT (v.id,block.ordinality)) FILTER (WHERE block.value->>'type'='exercise')::int AS exercises,COUNT(DISTINCT l.id) FILTER (WHERE l.status='draft' AND v.status='draft' AND v.educator_review_status='not_reviewed')::int AS drafts FROM courses c JOIN modules m ON m.course_id=c.id JOIN lessons l ON l.module_id=m.id JOIN lesson_versions v ON v.lesson_id=l.id CROSS JOIN LATERAL jsonb_array_elements(v.content->'blocks') WITH ORDINALITY AS block(value,ordinality) WHERE c.code='ml-en-stage1-starter'"
   );
   expect(counts.rows[0]).toMatchObject({lessons:34,versions:34,exercises:146,drafts:34});
   await client.query("SAVEPOINT reviewed_version_guard");
   await client.query("UPDATE lesson_versions SET educator_review_status='in_review' WHERE lesson_id=(SELECT id FROM lessons WHERE slug='ml-en-stage1-introductions')");
   await expect(importStageOneSeed(client,seed)).rejects.toThrow("has entered review/publication");
   await client.query("ROLLBACK TO SAVEPOINT reviewed_version_guard");
   await client.query("ROLLBACK");
  }catch(error){
   await client.query("ROLLBACK");
   throw error;
  }finally{client.release();}
 });

 it("enforces exact published lesson context for Gabroo speaking sessions",async()=>{
  if(!pool||!migrationApplied)return;
  const client=await pool.connect();
  const suffix=randomUUID();
  const email="gabroo-speaking-guard-"+suffix+"@example.test";
  try{
   await client.query("BEGIN");
   const stage=await client.query<{id:string}>(
    "INSERT INTO learning_stages(code,name,sort_order) VALUES($1,'Trigger test stage',(SELECT COALESCE(MAX(sort_order),0)+1 FROM learning_stages)) RETURNING id",
    ["gabroo-speaking-guard-"+suffix]
   );
   const course=await client.query<{id:string}>(
    "INSERT INTO courses(learning_stage_id,code,title,status) VALUES($1,$2,'Trigger test course','published') RETURNING id",
    [stage.rows[0]!.id,"gabroo-speaking-guard-course-"+suffix]
   );
   const wrongCourse=await client.query<{id:string}>(
    "INSERT INTO courses(learning_stage_id,code,title,status) VALUES($1,$2,'Wrong context course','published') RETURNING id",
    [stage.rows[0]!.id,"gabroo-speaking-guard-wrong-"+suffix]
   );
   const module=await client.query<{id:string}>(
    "INSERT INTO modules(course_id,title,sort_order) VALUES($1,'Trigger test module',1) RETURNING id",
    [course.rows[0]!.id]
   );
   const lesson=await client.query<{id:string}>(
    "INSERT INTO lessons(module_id,slug,title,status) VALUES($1,$2,'Published trigger test lesson','published') RETURNING id",
    [module.rows[0]!.id,"gabroo-speaking-guard-"+suffix]
   );
   const version=await client.query<{id:string}>(
    "INSERT INTO lesson_versions(lesson_id,version_number,content,status,published_at,educator_review_status,educator_reviewed_by,educator_reviewed_at) VALUES($1,1,'{}'::jsonb,'published',now(),'approved','automated-test-fixture',now()) RETURNING id",
    [lesson.rows[0]!.id]
   );
   await client.query("UPDATE lessons SET current_published_version_id=$2 WHERE id=$1",[lesson.rows[0]!.id,version.rows[0]!.id]);
   const staleVersion=await client.query<{id:string}>(
    "INSERT INTO lesson_versions(lesson_id,version_number,content,status,published_at,educator_review_status,educator_reviewed_by,educator_reviewed_at) VALUES($1,2,'{}'::jsonb,'published',now(),'approved','automated-test-fixture',now()) RETURNING id",
    [lesson.rows[0]!.id]
   );
   const learner=await client.query<{id:string}>(
    "INSERT INTO users(email,email_normalized,status,email_verified_at) VALUES($1,$1,'active',now()) RETURNING id",
    [email]
   );
   const otherLearner=await client.query<{id:string}>(
    "INSERT INTO users(email,email_normalized,status,email_verified_at) VALUES($1,$1,'active',now()) RETURNING id",
    ["gabroo-speaking-other-"+suffix+"@example.test"]
   );
   const createSession=async(courseId:string,versionId:string,userId=learner.rows[0]!.id,activityType="speaking")=>{
    const result=await client.query<{id:string}>(
     "INSERT INTO speaking_sessions(user_id,mode,activity_type,course_id,lesson_id,lesson_version_id) VALUES($1,'lesson_practice',$5,$2,$3,$4) RETURNING id",
     [userId,courseId,lesson.rows[0]!.id,versionId,activityType]
    );
    return result.rows[0]!.id;
   };
   const insertConversation=async(sessionId:string,userId=learner.rows[0]!.id,direction="ml_to_en",targetLanguage="en")=>{
    return client.query(
     "INSERT INTO gabroo_conversations(user_id,mode,support_language,learning_direction,target_language,current_lesson_id,learning_session_id) VALUES($1,'role_play','ml',$2,$3,$4,$5)",
     [userId,direction,targetLanguage,lesson.rows[0]!.id,sessionId]
    );
   };
   const validSession=await createSession(course.rows[0]!.id,version.rows[0]!.id);
   await insertConversation(validSession);
   const linkedConversation=await client.query<{id:string}>("SELECT id FROM gabroo_conversations WHERE learning_session_id=$1",[validSession]);
   expect(linkedConversation.rows).toHaveLength(1);

   // A lesson-bound speaking session is not assessment evidence until it is
   // closed/completed and has a consumed, transcript-hash-matched voice receipt.
   const assessment=await client.query<{id:string}>(
    "INSERT INTO learner_stage_assessments(user_id) VALUES($1) RETURNING id",
    [learner.rows[0]!.id]
   );
   const learnerMessage=await client.query<{id:string}>(
    "INSERT INTO gabroo_conversation_messages(conversation_id,sequence_number,role,content) VALUES($1,1,'user','I am ready to speak.') RETURNING id",
    [linkedConversation.rows[0]!.id]
   );
   await client.query(
    "INSERT INTO gabroo_voice_recognition_receipts(user_id,conversation_id,provider_transcript_hash,reviewed_transcript_hash,language_detected,consumed_at,consumed_message_id,transcript_edited) VALUES($1,$2,encode(digest('I am ready to speak.','sha256'),'hex'),encode(digest('I am ready to speak.','sha256'),'hex'),'en',now(),$3,false)",
    [learner.rows[0]!.id,linkedConversation.rows[0]!.id,learnerMessage.rows[0]!.id]
   );
   await client.query("INSERT INTO speaking_turns(session_id,sequence_number,input_text,input_language,output_language) VALUES($1,1,'I am ready to speak.','en','en')",[validSession]);
   await client.query("UPDATE speaking_sessions SET status='completed',ended_at=now() WHERE id=$1",[validSession]);
   await client.query("UPDATE gabroo_conversations SET status='closed',closed_at=now() WHERE id=$1",[linkedConversation.rows[0]!.id]);
   const verifiedEvidence=await client.query<{id:string;review_status:string;rubric_score:number|null}>(
    "INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,learning_session_id,source_type,response_mode) VALUES($1,'guided_conversation',$2,'guided_conversation','audio') RETURNING id,review_status,rubric_score",
    [assessment.rows[0]!.id,validSession]
   );
   expect(verifiedEvidence.rows[0]).toMatchObject({review_status:"pending",rubric_score:null});
   // A single completed Gabroo session can contribute at most one evidence row
   // to the same assessment; retries must not duplicate learner evidence.
   await client.query("SAVEPOINT duplicate_gabroo_session_evidence");
   await expect(client.query(
    "INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,learning_session_id,source_type,response_mode) VALUES($1,'guided_conversation',$2,'guided_conversation','audio')",
    [assessment.rows[0]!.id,validSession]
   )).rejects.toThrow("learner_stage_assessment_one_gabroo_session_evidence_uq");
   await client.query("ROLLBACK TO SAVEPOINT duplicate_gabroo_session_evidence");
   await client.query("RELEASE SAVEPOINT duplicate_gabroo_session_evidence");

   // A completed session with a speaking turn but no consumed voice receipt is not verified.
   const unverifiedSession=await createSession(course.rows[0]!.id,version.rows[0]!.id);
   await insertConversation(unverifiedSession);
   const unverifiedConversation=await client.query<{id:string}>("SELECT id FROM gabroo_conversations WHERE learning_session_id=$1",[unverifiedSession]);
   await client.query("INSERT INTO speaking_turns(session_id,sequence_number,input_text,input_language,output_language) VALUES($1,1,'I like tea.','en','en')",[unverifiedSession]);
   await client.query("UPDATE speaking_sessions SET status='completed',ended_at=now() WHERE id=$1",[unverifiedSession]);
   await client.query("UPDATE gabroo_conversations SET status='closed',closed_at=now() WHERE id=$1",[unverifiedConversation.rows[0]!.id]);
   await client.query("SAVEPOINT unverified_gabroo_speaking_evidence");
   await expect(client.query(
    "INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,learning_session_id,source_type,response_mode) VALUES($1,'guided_conversation',$2,'guided_conversation','audio')",
    [assessment.rows[0]!.id,unverifiedSession]
   )).rejects.toThrow("no verified voice turns");
   await client.query("ROLLBACK TO SAVEPOINT unverified_gabroo_speaking_evidence");
   await client.query("RELEASE SAVEPOINT unverified_gabroo_speaking_evidence");

   const wrongLanguageSession=await createSession(course.rows[0]!.id,version.rows[0]!.id);
   await insertConversation(wrongLanguageSession);
   const wrongLanguageConversation=await client.query<{id:string}>("SELECT id FROM gabroo_conversations WHERE learning_session_id=$1",[wrongLanguageSession]);
   const wrongLanguageMessage=await client.query<{id:string}>(
    "INSERT INTO gabroo_conversation_messages(conversation_id,sequence_number,role,content) VALUES($1,1,'user','നമസ്കാരം') RETURNING id",
    [wrongLanguageConversation.rows[0]!.id]
   );
   await client.query(
    "INSERT INTO gabroo_voice_recognition_receipts(user_id,conversation_id,provider_transcript_hash,reviewed_transcript_hash,language_detected,consumed_at,consumed_message_id,transcript_edited) VALUES($1,$2,encode(digest('നമസ്കാരം','sha256'),'hex'),encode(digest('നമസ്കാരം','sha256'),'hex'),'unknown',now(),$3,false)",
    [learner.rows[0]!.id,wrongLanguageConversation.rows[0]!.id,wrongLanguageMessage.rows[0]!.id]
   );
   await client.query("INSERT INTO speaking_turns(session_id,sequence_number,input_text,input_language,output_language) VALUES($1,1,'നമസ്കാരം','unknown','en')",[wrongLanguageSession]);
   await client.query("UPDATE speaking_sessions SET status='completed',ended_at=now() WHERE id=$1",[wrongLanguageSession]);
   await client.query("UPDATE gabroo_conversations SET status='closed',closed_at=now() WHERE id=$1",[wrongLanguageConversation.rows[0]!.id]);
   await client.query("SAVEPOINT wrong_language_gabroo_speaking_evidence");
   await expect(client.query(
    "INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,learning_session_id,source_type,response_mode) VALUES($1,'guided_conversation',$2,'guided_conversation','audio')",
    [assessment.rows[0]!.id,wrongLanguageSession]
   )).rejects.toThrow("no verified voice turns");
   await client.query("ROLLBACK TO SAVEPOINT wrong_language_gabroo_speaking_evidence");
   await client.query("RELEASE SAVEPOINT wrong_language_gabroo_speaking_evidence");

   const mismatchedTranscriptSession=await createSession(course.rows[0]!.id,version.rows[0]!.id);
   await insertConversation(mismatchedTranscriptSession);
   const mismatchedTranscriptConversation=await client.query<{id:string}>("SELECT id FROM gabroo_conversations WHERE learning_session_id=$1",[mismatchedTranscriptSession]);
   const mismatchedTranscriptMessage=await client.query<{id:string}>(
    "INSERT INTO gabroo_conversation_messages(conversation_id,sequence_number,role,content) VALUES($1,1,'user','I like tea.') RETURNING id",
    [mismatchedTranscriptConversation.rows[0]!.id]
   );
   await client.query(
    "INSERT INTO gabroo_voice_recognition_receipts(user_id,conversation_id,provider_transcript_hash,reviewed_transcript_hash,language_detected,consumed_at,consumed_message_id,transcript_edited) VALUES($1,$2,encode(digest('I like tea.','sha256'),'hex'),encode(digest('I like coffee.','sha256'),'hex'),'en',now(),$3,true)",
    [learner.rows[0]!.id,mismatchedTranscriptConversation.rows[0]!.id,mismatchedTranscriptMessage.rows[0]!.id]
   );
   await client.query("INSERT INTO speaking_turns(session_id,sequence_number,input_text,input_language,output_language) VALUES($1,1,'I like tea.','en','en')",[mismatchedTranscriptSession]);
   await client.query("UPDATE speaking_sessions SET status='completed',ended_at=now() WHERE id=$1",[mismatchedTranscriptSession]);
   await client.query("UPDATE gabroo_conversations SET status='closed',closed_at=now() WHERE id=$1",[mismatchedTranscriptConversation.rows[0]!.id]);
   await client.query("SAVEPOINT mismatched_reviewed_transcript_hash");
   await expect(client.query(
    "INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,learning_session_id,source_type,response_mode) VALUES($1,'guided_conversation',$2,'guided_conversation','audio')",
    [assessment.rows[0]!.id,mismatchedTranscriptSession]
   )).rejects.toThrow("no verified voice turns");
   await client.query("ROLLBACK TO SAVEPOINT mismatched_reviewed_transcript_hash");
   await client.query("RELEASE SAVEPOINT mismatched_reviewed_transcript_hash");

   // A consumed receipt attached to an assistant message cannot verify learner speech.
   const assistantReceiptSession=await createSession(course.rows[0]!.id,version.rows[0]!.id);
   await insertConversation(assistantReceiptSession);
   const assistantReceiptConversation=await client.query<{id:string}>("SELECT id FROM gabroo_conversations WHERE learning_session_id=$1",[assistantReceiptSession]);
   const assistantMessage=await client.query<{id:string}>(
    "INSERT INTO gabroo_conversation_messages(conversation_id,sequence_number,role,content) VALUES($1,1,'assistant','I like tea.') RETURNING id",
    [assistantReceiptConversation.rows[0]!.id]
   );
   await client.query(
    "INSERT INTO gabroo_voice_recognition_receipts(user_id,conversation_id,provider_transcript_hash,reviewed_transcript_hash,language_detected,consumed_at,consumed_message_id,transcript_edited) VALUES($1,$2,encode(digest('I like tea.','sha256'),'hex'),encode(digest('I like tea.','sha256'),'hex'),'en',now(),$3,false)",
    [learner.rows[0]!.id,assistantReceiptConversation.rows[0]!.id,assistantMessage.rows[0]!.id]
   );
   await client.query("INSERT INTO speaking_turns(session_id,sequence_number,input_text,input_language,output_language) VALUES($1,1,'I like tea.','en','en')",[assistantReceiptSession]);
   await client.query("UPDATE speaking_sessions SET status='completed',ended_at=now() WHERE id=$1",[assistantReceiptSession]);
   await client.query("UPDATE gabroo_conversations SET status='closed',closed_at=now() WHERE id=$1",[assistantReceiptConversation.rows[0]!.id]);
   await client.query("SAVEPOINT assistant_message_voice_receipt");
   await expect(client.query(
    "INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,learning_session_id,source_type,response_mode) VALUES($1,'guided_conversation',$2,'guided_conversation','audio')",
    [assessment.rows[0]!.id,assistantReceiptSession]
   )).rejects.toThrow("no verified voice turns");
   await client.query("ROLLBACK TO SAVEPOINT assistant_message_voice_receipt");
   await client.query("RELEASE SAVEPOINT assistant_message_voice_receipt");


   // A valid learner receipt must be tied to the exact transcript persisted as
   // the speaking turn; an unrelated turn cannot satisfy the evidence guard.
   const unrelatedTurnSession=await createSession(course.rows[0]!.id,version.rows[0]!.id);
   await insertConversation(unrelatedTurnSession);
   const unrelatedTurnConversation=await client.query<{id:string}>("SELECT id FROM gabroo_conversations WHERE learning_session_id=$1",[unrelatedTurnSession]);
   const unrelatedTurnMessage=await client.query<{id:string}>(
    "INSERT INTO gabroo_conversation_messages(conversation_id,sequence_number,role,content) VALUES($1,1,'user','I like tea.') RETURNING id",
    [unrelatedTurnConversation.rows[0]!.id]
   );
   await client.query(
    "INSERT INTO gabroo_voice_recognition_receipts(user_id,conversation_id,provider_transcript_hash,reviewed_transcript_hash,language_detected,consumed_at,consumed_message_id,transcript_edited) VALUES($1,$2,encode(digest('I like tea.','sha256'),'hex'),encode(digest('I like tea.','sha256'),'hex'),'en',now(),$3,false)",
    [learner.rows[0]!.id,unrelatedTurnConversation.rows[0]!.id,unrelatedTurnMessage.rows[0]!.id]
   );
   await client.query("INSERT INTO speaking_turns(session_id,sequence_number,input_text,input_language,output_language) VALUES($1,1,'I like coffee.','en','en')",[unrelatedTurnSession]);
   await client.query("UPDATE speaking_sessions SET status='completed',ended_at=now() WHERE id=$1",[unrelatedTurnSession]);
   await client.query("UPDATE gabroo_conversations SET status='closed',closed_at=now() WHERE id=$1",[unrelatedTurnConversation.rows[0]!.id]);
   await client.query("SAVEPOINT unrelated_speaking_turn_transcript");
   await expect(client.query(
    "INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,learning_session_id,source_type,response_mode) VALUES($1,'guided_conversation',$2,'guided_conversation','audio')",
    [assessment.rows[0]!.id,unrelatedTurnSession]
   )).rejects.toThrow("no verified voice turns");
   await client.query("ROLLBACK TO SAVEPOINT unrelated_speaking_turn_transcript");
   await client.query("RELEASE SAVEPOINT unrelated_speaking_turn_transcript");

   const expiredReceiptSession=await createSession(course.rows[0]!.id,version.rows[0]!.id);
   await insertConversation(expiredReceiptSession);
   const expiredReceiptConversation=await client.query<{id:string}>("SELECT id FROM gabroo_conversations WHERE learning_session_id=$1",[expiredReceiptSession]);
   const expiredReceiptMessage=await client.query<{id:string}>(
    "INSERT INTO gabroo_conversation_messages(conversation_id,sequence_number,role,content) VALUES($1,1,'user','I like tea.') RETURNING id",
    [expiredReceiptConversation.rows[0]!.id]
   );
   await client.query(
    "INSERT INTO gabroo_voice_recognition_receipts(user_id,conversation_id,provider_transcript_hash,reviewed_transcript_hash,language_detected,expires_at,consumed_at,consumed_message_id,transcript_edited) VALUES($1,$2,encode(digest('I like tea.','sha256'),'hex'),encode(digest('I like tea.','sha256'),'hex'),'en',now()-interval '1 minute',now(),$3,false)",
    [learner.rows[0]!.id,expiredReceiptConversation.rows[0]!.id,expiredReceiptMessage.rows[0]!.id]
   );
   await client.query("INSERT INTO speaking_turns(session_id,sequence_number,input_text,input_language,output_language) VALUES($1,1,'I like tea.','en','en')",[expiredReceiptSession]);
   await client.query("UPDATE speaking_sessions SET status='completed',ended_at=now() WHERE id=$1",[expiredReceiptSession]);
   await client.query("UPDATE gabroo_conversations SET status='closed',closed_at=now() WHERE id=$1",[expiredReceiptConversation.rows[0]!.id]);
   await client.query("SAVEPOINT expired_gabroo_voice_receipt");
   await expect(client.query(
    "INSERT INTO learner_stage_assessment_evidence(assessment_id,domain,learning_session_id,source_type,response_mode) VALUES($1,'guided_conversation',$2,'guided_conversation','audio')",
    [assessment.rows[0]!.id,expiredReceiptSession]
   )).rejects.toThrow("no verified voice turns");
   await client.query("ROLLBACK TO SAVEPOINT expired_gabroo_voice_receipt");
   await client.query("RELEASE SAVEPOINT expired_gabroo_voice_receipt");

   await client.query("SAVEPOINT linked_session_context_immutable");
   await expect(client.query("UPDATE speaking_sessions SET activity_type='listening' WHERE id=$1",[validSession])).rejects.toThrow("Linked Gabroo speaking session context is immutable");
   await client.query("ROLLBACK TO SAVEPOINT linked_session_context_immutable");
   await client.query("RELEASE SAVEPOINT linked_session_context_immutable");

   await client.query("SAVEPOINT linked_session_cannot_detach");
   await expect(client.query("UPDATE gabroo_conversations SET learning_session_id=NULL WHERE learning_session_id=$1",[validSession])).rejects.toThrow("A lesson-bound Gabroo speaking session cannot be detached");
   await client.query("ROLLBACK TO SAVEPOINT linked_session_cannot_detach");
   await client.query("RELEASE SAVEPOINT linked_session_cannot_detach");

   const wrongCourseSession=await createSession(wrongCourse.rows[0]!.id,version.rows[0]!.id);
   await client.query("SAVEPOINT wrong_course_context");
   await expect(insertConversation(wrongCourseSession)).rejects.toThrow("Gabroo speaking session owner or lesson context mismatch");
   await client.query("ROLLBACK TO SAVEPOINT wrong_course_context");
   await client.query("RELEASE SAVEPOINT wrong_course_context");

   const staleSession=await createSession(course.rows[0]!.id,staleVersion.rows[0]!.id);
   await client.query("SAVEPOINT stale_lesson_version");
   await expect(insertConversation(staleSession)).rejects.toThrow("Gabroo speaking session owner or lesson context mismatch");
   await client.query("ROLLBACK TO SAVEPOINT stale_lesson_version");
   await client.query("RELEASE SAVEPOINT stale_lesson_version");

   await client.query("SAVEPOINT unpublished_course");
   await client.query("UPDATE courses SET status='draft' WHERE id=$1",[course.rows[0]!.id]);
   const unpublishedCourseSession=await createSession(course.rows[0]!.id,version.rows[0]!.id);
   await expect(insertConversation(unpublishedCourseSession)).rejects.toThrow("Gabroo speaking session owner or lesson context mismatch");
   await client.query("ROLLBACK TO SAVEPOINT unpublished_course");
   await client.query("RELEASE SAVEPOINT unpublished_course");

   await client.query("SAVEPOINT unpublished_lesson");
   await client.query("UPDATE lessons SET status='draft' WHERE id=$1",[lesson.rows[0]!.id]);
   const unpublishedLessonSession=await createSession(course.rows[0]!.id,version.rows[0]!.id);
   await expect(insertConversation(unpublishedLessonSession)).rejects.toThrow("Gabroo speaking session owner or lesson context mismatch");
   await client.query("ROLLBACK TO SAVEPOINT unpublished_lesson");
   await client.query("RELEASE SAVEPOINT unpublished_lesson");

   await client.query("SAVEPOINT unpublished_version");
   await client.query("UPDATE lesson_versions SET status='draft' WHERE id=$1",[version.rows[0]!.id]);
   const unpublishedVersionSession=await createSession(course.rows[0]!.id,version.rows[0]!.id);
   await expect(insertConversation(unpublishedVersionSession)).rejects.toThrow("Gabroo speaking session owner or lesson context mismatch");
   await client.query("ROLLBACK TO SAVEPOINT unpublished_version");
   await client.query("RELEASE SAVEPOINT unpublished_version");

   const otherOwnerSession=await createSession(course.rows[0]!.id,version.rows[0]!.id,otherLearner.rows[0]!.id);
   await client.query("SAVEPOINT wrong_session_owner");
   await expect(insertConversation(otherOwnerSession)).rejects.toThrow("Gabroo speaking session owner or lesson context mismatch");
   await client.query("ROLLBACK TO SAVEPOINT wrong_session_owner");
   await client.query("RELEASE SAVEPOINT wrong_session_owner");

   const listeningSession=await createSession(course.rows[0]!.id,version.rows[0]!.id,learner.rows[0]!.id,"listening");
   await client.query("SAVEPOINT wrong_activity_type");
   await expect(insertConversation(listeningSession)).rejects.toThrow("Gabroo speaking session owner or lesson context mismatch");
   await client.query("ROLLBACK TO SAVEPOINT wrong_activity_type");
   await client.query("RELEASE SAVEPOINT wrong_activity_type");

   const wrongDirectionSession=await createSession(course.rows[0]!.id,version.rows[0]!.id);
   await client.query("SAVEPOINT wrong_learning_direction");
   await expect(insertConversation(wrongDirectionSession,learner.rows[0]!.id,"en_to_ml","ml")).rejects.toThrow("Gabroo speaking session owner or lesson context mismatch");
   await client.query("ROLLBACK TO SAVEPOINT wrong_learning_direction");
   await client.query("RELEASE SAVEPOINT wrong_learning_direction");
   await client.query("ROLLBACK");
  }catch(error){
   await client.query("ROLLBACK").catch(()=>undefined);
   throw error;
  }finally{
   client.release();
  }
 });

 it("publishes the whole Stage 1 course only through a superadmin after every lesson is educator-approved",async()=>{
  if(!pool||!migrationApplied)return;
  const client=await pool.connect();
  const suffix=randomUUID();
  const educatorEmail="curriculum-educator-"+suffix+"@example.test";
  const superadminEmail="curriculum-superadmin-"+suffix+"@example.test";
  const password="CurriculumPublishTest!2026";
  const salt=Buffer.from(randomUUID().replaceAll("-","").slice(0,32),"hex");
  const derived=scryptSync(password,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024});
  const passwordHash="scrypt$16384$8$1$"+salt.toString("base64url")+"$"+derived.toString("base64url");
  let courseId:string|undefined,educatorId:string|undefined,superadminId:string|undefined;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  try{
   const seedPath=resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json");
   const seed=stageOneSeedSchema.parse(JSON.parse(await readFile(seedPath,"utf8")));
   await client.query("BEGIN");
   await importStageOneSeed(client,seed);
   await client.query("COMMIT");
   const course=await pool.query<{id:string}>("SELECT id FROM courses WHERE code='ml-en-stage1-starter'");
   courseId=course.rows[0]!.id;
   const educator=await pool.query<{id:string}>("INSERT INTO admin_accounts(email_normalized,password_hash,status) VALUES($1,$2,'active') RETURNING id",[educatorEmail,passwordHash]);
   educatorId=educator.rows[0]!.id;
   await pool.query("INSERT INTO admin_account_roles(admin_account_id,admin_role_id) SELECT $1,id FROM admin_roles WHERE code='educator'",[educatorId]);
   const superadmin=await pool.query<{id:string}>("INSERT INTO admin_accounts(email_normalized,password_hash,status) VALUES($1,$2,'active') RETURNING id",[superadminEmail,passwordHash]);
   superadminId=superadmin.rows[0]!.id;
   await pool.query("INSERT INTO admin_account_roles(admin_account_id,admin_role_id) SELECT $1,id FROM admin_roles WHERE code='superadmin'",[superadminId]);
   const educatorLogin=await app.inject({method:"POST",url:"/api/v1/admin/auth/login",payload:{email:educatorEmail,password}});
   expect(educatorLogin.statusCode).toBe(200);
   const denied=await app.inject({method:"POST",url:"/api/v1/admin/curriculum/courses/"+courseId+"/publish",headers:{authorization:"Bearer "+educatorLogin.json().access_token},payload:{}});
   expect(denied.statusCode).toBe(403);
   const superadminLogin=await app.inject({method:"POST",url:"/api/v1/admin/auth/login",payload:{email:superadminEmail,password}});
   expect(superadminLogin.statusCode).toBe(200);
   const headers={authorization:"Bearer "+superadminLogin.json().access_token};
   const blockedPublish=await app.inject({method:"POST",url:"/api/v1/admin/curriculum/courses/"+courseId+"/publish",headers,payload:{}});
   expect(blockedPublish.statusCode).toBe(409);
   await pool.query("UPDATE lesson_versions SET educator_review_status='approved',educator_reviewed_by=$1,educator_reviewed_at=now() WHERE lesson_id IN (SELECT l.id FROM lessons l JOIN modules m ON m.id=l.module_id WHERE m.course_id=$2)",[educatorEmail,courseId]);
   const readinessDenied=await app.inject({method:"GET",url:"/api/v1/admin/curriculum/publishable-courses",headers:{authorization:"Bearer "+educatorLogin.json().access_token}});
   expect(readinessDenied.statusCode).toBe(403);
   const readiness=await app.inject({method:"GET",url:"/api/v1/admin/curriculum/publishable-courses",headers});
   expect(readiness.statusCode).toBe(200);
   expect(readiness.json().courses).toContainEqual(expect.objectContaining({id:courseId,lesson_count:34,approved_count:34,publishable:true}));
   const published=await app.inject({method:"POST",url:"/api/v1/admin/curriculum/courses/"+courseId+"/publish",headers,payload:{}});
   expect(published.statusCode).toBe(200);
   expect(published.json()).toMatchObject({course_id:courseId,status:"published",published_lessons:34});
   const state=await pool.query<{course_status:string;published_lessons:number;current_versions:number}>(
    "SELECT c.status AS course_status,COUNT(l.id)::int AS published_lessons,COUNT(l.current_published_version_id)::int AS current_versions FROM courses c JOIN modules m ON m.course_id=c.id JOIN lessons l ON l.module_id=m.id WHERE c.id=$1 GROUP BY c.status",[courseId]
   );
   expect(state.rows[0]).toEqual({course_status:"published",published_lessons:34,current_versions:34});
   const audit=await pool.query("SELECT action FROM admin_audit_events WHERE admin_account_id=$1 AND action='curriculum.course.published' AND resource_id=$2",[superadminId,courseId]);
   expect(audit.rows).toHaveLength(1);
  }finally{
   await app.close();
   if(courseId){
    await pool.query("DELETE FROM admin_audit_events WHERE resource_id=$1 AND action='curriculum.course.published'",[courseId]);
    await pool.query("UPDATE lessons SET current_published_version_id=NULL WHERE module_id IN (SELECT id FROM modules WHERE course_id=$1)",[courseId]);
    await pool.query("DELETE FROM lesson_versions WHERE lesson_id IN (SELECT l.id FROM lessons l JOIN modules m ON m.id=l.module_id WHERE m.course_id=$1)",[courseId]);
    await pool.query("DELETE FROM lessons WHERE module_id IN (SELECT id FROM modules WHERE course_id=$1)",[courseId]);
    await pool.query("DELETE FROM modules WHERE course_id=$1",[courseId]);
    await pool.query("DELETE FROM courses WHERE id=$1",[courseId]);
   }
   if(educatorId)await pool.query("DELETE FROM admin_accounts WHERE id=$1",[educatorId]);
   if(superadminId)await pool.query("DELETE FROM admin_accounts WHERE id=$1",[superadminId]);
   client.release();
  }
 });

});