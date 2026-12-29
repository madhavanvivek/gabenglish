import {randomUUID} from "node:crypto";
import type {FastifyInstance} from "fastify";
import type {Pool} from "pg";
import {z} from "zod";
import type {AppConfig} from "./config.js";
import {authenticateLearner} from "./auth.js";

const domains = ["functional_vocabulary","grammar_and_patterns","listening_comprehension","sentence_construction","guided_conversation"] as const;
const sourceTypes = ["lesson_exercise","guided_conversation","listening_task","educator_observation"] as const;
const responseModes = ["text","audio","live_observation","mixed"] as const;
const uuid = z.string().uuid();
const evidenceSchema=z.object({
  domain:z.enum(domains),
  learning_session_id:uuid.optional(),
  source_type:z.enum(sourceTypes),
  source_reference:z.string().trim().min(1).max(160).optional(),
  response_mode:z.enum(responseModes),
  transcript_only:z.boolean().default(false)
}).strict().superRefine((value,ctx)=>{
  if((value.domain==="listening_comprehension"||value.domain==="guided_conversation")&&value.response_mode==="text"&&value.transcript_only){
    ctx.addIssue({code:"custom",path:["response_mode"],message:"Transcript-only text cannot be submitted as listening or spoken evidence."});
  }
  if(value.domain==="listening_comprehension"&&value.response_mode==="text"){
    ctx.addIssue({code:"custom",path:["response_mode"],message:"Listening evidence requires audio or live observation."});
  }
  if(value.domain==="guided_conversation"&&(value.source_type!=="guided_conversation"||!["audio","mixed"].includes(value.response_mode)||!value.learning_session_id||value.transcript_only)){
    ctx.addIssue({code:"custom",path:["source_type"],message:"Guided conversation evidence requires a completed, verified Gabroo speaking session."});
  }
  if(value.source_type==="lesson_exercise"&&value.response_mode!=="text"){
    ctx.addIssue({code:"custom",path:["response_mode"],message:"Lesson exercise evidence must use text response mode."});
  }
  if(value.source_type==="listening_task"||value.source_type==="educator_observation"){
    ctx.addIssue({code:"custom",path:["source_type"],message:"This evidence source requires a verified capture or educator workflow that is not available yet."});
  }
  if(value.source_type==="guided_conversation"&&value.domain!=="guided_conversation"){
    ctx.addIssue({code:"custom",path:["domain"],message:"Gabroo speaking sessions can only support guided conversation evidence."});
  }
});
const submitSchema=z.object({
  learner_confidence_confirmed:z.literal(true),
  learner_reflection:z.string().trim().max(1000).optional()
}).strict();
function failure(reply:any,requestId:string,status:number,code:string,message:string){
  return reply.code(status).send({error:{code,message,request_id:requestId}});
}

/** Learner-owned Stage 1 evidence collection. Educator scoring/review is deliberately separate. */
export async function registerStageOneAssessmentRoutes(app:FastifyInstance,pool:Pool,config:AppConfig){
  app.post("/api/v1/stage-one/assessments",async(request,reply)=>{
    const learner=await authenticateLearner(request,pool,config);
    if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in with a verified account to start your checkpoint.");
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      // Serialize checkpoint creation for one learner; otherwise two first-time requests can both pass the active check.
      const owner=await client.query<{id:string}>("SELECT id FROM users WHERE id=$1 FOR UPDATE",[learner.id]);
      if(!owner.rows[0]){
        await client.query("ROLLBACK");
        return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in with a verified account to start your checkpoint.");
      }
      const previous=await client.query<{id:string;status:string;final_decision:string|null}>(
        "SELECT id,status,final_decision FROM learner_stage_assessments WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1",
        [learner.id]
      );
      if(previous.rows[0]){
        const prior=previous.rows[0];
        if(prior.status==="in_progress"||prior.status==="submitted"||prior.status==="under_educator_review"){
          await client.query("ROLLBACK");
          return failure(reply,request.id,409,"CHECKPOINT_ALREADY_ACTIVE","Finish your current checkpoint and wait for educator review before starting another.");
        }
        if(prior.final_decision==="more_practice_required"){
          await client.query("ROLLBACK");
          return failure(reply,request.id,409,"TARGETED_REASSESSMENT_REQUIRED","Use the targeted practice checkpoint created from your educator's feedback.");
        }
        if(prior.final_decision==="stage_1_completed"||prior.final_decision==="deferred"){
          await client.query("ROLLBACK");
          return failure(reply,request.id,409,"STAGE_ONE_DECISION_RECORDED","Your latest Stage 1 checkpoint already has a final educator decision.");
        }
      }
      const result=await client.query<{id:string;status:string;created_at:Date}>(
        "INSERT INTO learner_stage_assessments(id,user_id,learning_direction,stage_number) VALUES($1,$2,'ml_to_en',1) RETURNING id,status,created_at",
        [randomUUID(),learner.id]
      );
      await client.query("COMMIT");
      return reply.code(201).send({assessment:result.rows[0],learning_direction:"ml_to_en",stage:1,progression_decision:"not_made"});
    }catch(error){await client.query("ROLLBACK");throw error;}
    finally{client.release();}
  });

  app.get("/api/v1/stage-one/assessments/latest",async(request,reply)=>{
    const learner=await authenticateLearner(request,pool,config);
    if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to view your checkpoint.");
    const found=await pool.query<{id:string;status:string;learner_confidence_confirmed_at:Date|null;learner_reflection:string|null;submitted_at:Date|null;reassessment_of_assessment_id:string|null;created_at:Date;updated_at:Date}>(
      "SELECT id,status,learner_confidence_confirmed_at,learner_reflection,submitted_at,reassessment_of_assessment_id,created_at,updated_at FROM learner_stage_assessments WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1",
      [learner.id]
    );
    if(!found.rows[0])return {assessment:null,evidence:[],progression_decision:"not_made"};
    const evidence=await pool.query(
      "SELECT id,sample_id,domain,learning_session_id,source_type,source_reference,response_mode,transcript_only,review_status,created_at FROM learner_stage_assessment_evidence WHERE assessment_id=$1 ORDER BY created_at,id",
      [found.rows[0].id]
    );
    return {assessment:found.rows[0],evidence:evidence.rows,progression_decision:"not_made"};
  });

  app.get("/api/v1/stage-one/assessments/feedback",async(request,reply)=>{
    const learner=await authenticateLearner(request,pool,config);
    if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to view educator feedback.");
    const found=await pool.query<{id:string;status:string;submitted_at:Date|null;learner_reflection:string|null;final_decision:string|null;final_decision_note:string|null;final_decided_at:Date|null;created_at:Date}>(
      "SELECT id,status,submitted_at,learner_reflection,final_decision,final_decision_note,final_decided_at,created_at FROM learner_stage_assessments WHERE user_id=$1 AND status IN ('submitted','under_educator_review','reviewed') ORDER BY created_at DESC,id DESC LIMIT 1",
      [learner.id]
    );
    if(!found.rows[0])return {assessment:null,feedback:[],pending_evidence_count:0};
    const [items,pending]=await Promise.all([
      pool.query<{domain:string;review_status:string;rubric_score:number;educator_feedback:string|null;reviewed_at:Date}>(
        "SELECT domain,review_status,rubric_score,educator_feedback,reviewed_at FROM learner_stage_assessment_evidence WHERE assessment_id=$1 AND review_status<>'pending' ORDER BY reviewed_at,domain,id",
        [found.rows[0].id]
      ),
      pool.query<{count:string}>(
        "SELECT count(*)::text AS count FROM learner_stage_assessment_evidence WHERE assessment_id=$1 AND review_status='pending'",
        [found.rows[0].id]
      )
    ]);
    return {
      assessment:{status:found.rows[0].status,submitted_at:found.rows[0].submitted_at,learner_reflection:found.rows[0].learner_reflection,final_decision:found.rows[0].final_decision,final_decision_note:found.rows[0].final_decision_note,final_decided_at:found.rows[0].final_decided_at},
      feedback:items.rows,
      pending_evidence_count:Number(pending.rows[0]?.count??0)
    };
  });

  app.post("/api/v1/stage-one/assessments/reassessment",async(request,reply)=>{
    const learner=await authenticateLearner(request,pool,config);
    if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to start your practice checkpoint.");
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      const previous=await client.query<{id:string;final_decision:string;final_decision_note:string|null;final_decided_at:Date}>(
        "SELECT id,final_decision,final_decision_note,final_decided_at FROM learner_stage_assessments WHERE user_id=$1 AND status='reviewed' AND final_decision IS NOT NULL ORDER BY final_decided_at DESC,id DESC LIMIT 1 FOR UPDATE",
        [learner.id]
      );
      const prior=previous.rows[0];
      if(!prior||prior.final_decision!=="more_practice_required"){
        await client.query("ROLLBACK");
        return failure(reply,request.id,409,"REASSESSMENT_NOT_AVAILABLE","A new practice checkpoint is available only after an educator requests more practice.");
      }
      const weak=await client.query<{domain:string;score:number|null;review_status:string;feedback:string|null}>(
        "SELECT domain,MIN(rubric_score)::int AS score,CASE WHEN bool_or(review_status='rejected') THEN 'rejected' WHEN bool_or(review_status='needs_revision') THEN 'needs_revision' ELSE 'approved' END AS review_status,string_agg(DISTINCT educator_feedback,' · ') FILTER (WHERE educator_feedback IS NOT NULL) AS feedback FROM learner_stage_assessment_evidence WHERE assessment_id=$1 GROUP BY domain ORDER BY domain",
        [prior.id]
      );
      const domainPlan:Record<string,{lesson_ids:string[];practice:string}> = {
        functional_vocabulary:{lesson_ids:["vocabulary.home-and-household.essentials","vocabulary.food-and-drink.essentials","vocabulary.family-and-work.essentials"],practice:"Name familiar objects, people and everyday actions; use each new word in a complete sentence."},
        grammar_and_patterns:{lesson_ids:["grammar.simple-present.daily-routines","grammar.simple-present.negatives","grammar.have-has.possession","grammar.there-is-there-are"],practice:"Build short affirmative, negative and question patterns; say each pattern about your own routine."},
        listening_comprehension:{lesson_ids:["listening.shop-and-cafe.short-dialogues"],practice:"Listen to short everyday exchanges, identify the key information, then answer in your own words."},
        sentence_construction:{lesson_ids:["grammar.simple-past.completed-actions","grammar.simple-present.daily-routines","grammar.there-is-there-are"],practice:"Build clear subject–verb–object sentences and practise changing the tense or sentence form."},
        guided_conversation:{lesson_ids:["conversation.self-introduction.basic","conversation.ask-for-repetition","conversation.daily-routine.speaking"],practice:"Speak in short turns, ask for repetition when needed, and extend each answer with one extra detail."}
      };
      const targets=weak.rows.filter(item=>item.review_status!=="approved"||(item.score??0)<3).map(item=>item.domain);
      const practiceDomains=targets.length?targets:Object.keys(domainPlan);
      const practicePlan=practiceDomains.map(domain=>({domain,lesson_ids:domainPlan[domain]!.lesson_ids,practice:domainPlan[domain]!.practice,educator_feedback:weak.rows.find(item=>item.domain===domain)?.feedback??null}));
      const existing=await client.query<{id:string;status:string;created_at:Date}>("SELECT id,status,created_at FROM learner_stage_assessments WHERE reassessment_of_assessment_id=$1",[prior.id]);
      if(existing.rows[0]){
        await client.query("COMMIT");
        return {assessment:existing.rows[0],reassessment_of:prior.id,practice_plan:practicePlan,progression_decision:"not_made",message:"Your targeted practice checkpoint is already available. Continue with the suggested lessons and submit new evidence when ready."};
      }
      const created=await client.query<{id:string;status:string;created_at:Date}>(
        "INSERT INTO learner_stage_assessments(id,user_id,learning_direction,stage_number,reassessment_of_assessment_id) VALUES($1,$2,'ml_to_en',1,$3) RETURNING id,status,created_at",
        [randomUUID(),learner.id,prior.id]
      );
      await client.query("COMMIT");
      return reply.code(201).send({assessment:created.rows[0],reassessment_of:prior.id,practice_plan:practicePlan,progression_decision:"not_made",message:"Your practice checkpoint is ready. Work through the suggested lessons, then add new evidence and submit it for educator review."});
    }catch(error){
      await client.query("ROLLBACK");
      if((error as {code?:string}).code==="23505")return failure(reply,request.id,409,"REASSESSMENT_ALREADY_STARTED","A practice checkpoint has already been created for this educator decision.");
      throw error;
    }finally{client.release();}
  });

  app.post("/api/v1/stage-one/assessments/:assessmentId/evidence",async(request,reply)=>{
    const learner=await authenticateLearner(request,pool,config);
    if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to submit checkpoint evidence.");
    const assessmentId=(request.params as {assessmentId?:string}).assessmentId;
    if(!uuid.safeParse(assessmentId).success)return failure(reply,request.id,404,"ASSESSMENT_NOT_FOUND","The checkpoint was not found.");
    const parsed=evidenceSchema.safeParse(request.body);
    if(!parsed.success)return failure(reply,request.id,400,"VALIDATION_ERROR","Check the evidence type and response mode.");
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      // Serialize evidence insertion with submission so no item can slip in after submit.
      const owned=await client.query<{id:string}>(
        "SELECT id FROM learner_stage_assessments WHERE id=$1 AND user_id=$2 AND status='in_progress' FOR UPDATE",
        [assessmentId,learner.id]
      );
      if(!owned.rows[0]){
        await client.query("ROLLBACK");
        return failure(reply,request.id,404,"ASSESSMENT_NOT_FOUND","The active checkpoint was not found.");
      }
      const value=parsed.data;
      const inserted=await client.query(
        `INSERT INTO learner_stage_assessment_evidence
          (assessment_id,domain,learning_session_id,source_type,source_reference,response_mode,transcript_only)
         VALUES($1,$2,$3,$4,$5,$6,$7)
         RETURNING id,sample_id,domain,learning_session_id,source_type,source_reference,response_mode,transcript_only,review_status,created_at`,
        [assessmentId,value.domain,value.learning_session_id??null,value.source_type,value.source_reference??null,value.response_mode,value.transcript_only]
      );
      await client.query("COMMIT");
      return reply.code(201).send({evidence:inserted.rows[0],review_status:"pending"});
    }catch(error){
      await client.query("ROLLBACK");
      if((error as {code?:string}).code==="23503"||((error as {message?:string}).message?.includes("owner mismatch")||(error as {message?:string}).message?.includes("session context mismatch")||(error as {message?:string}).message?.includes("source is not supported"))){
        return failure(reply,request.id,400,"INVALID_EVIDENCE_SESSION","The referenced learning session is unavailable for this learner.");
      }
      throw error;
    }finally{client.release();}
  });

  app.post("/api/v1/stage-one/assessments/:assessmentId/submit",async(request,reply)=>{
    const learner=await authenticateLearner(request,pool,config);
    if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to submit your checkpoint.");
    const assessmentId=(request.params as {assessmentId?:string}).assessmentId;
    if(!uuid.safeParse(assessmentId).success)return failure(reply,request.id,404,"ASSESSMENT_NOT_FOUND","The checkpoint was not found.");
    const parsed=submitSchema.safeParse(request.body);
    if(!parsed.success)return failure(reply,request.id,400,"CONFIDENCE_CONFIRMATION_REQUIRED","Confirm your confidence before submitting the checkpoint.");
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      const active=await client.query<{id:string}>(
        "SELECT id FROM learner_stage_assessments WHERE id=$1 AND user_id=$2 AND status='in_progress' FOR UPDATE",
        [assessmentId,learner.id]
      );
      if(!active.rows[0]){
        await client.query("ROLLBACK");
        return failure(reply,request.id,404,"ASSESSMENT_NOT_FOUND","The active checkpoint was not found.");
      }
      const evidence=await client.query<{count:number}>(
        "SELECT COUNT(*)::int AS count FROM learner_stage_assessment_evidence WHERE assessment_id=$1",
        [assessmentId]
      );
      if((evidence.rows[0]?.count??0)===0){
        await client.query("ROLLBACK");
        return failure(reply,request.id,409,"CHECKPOINT_EVIDENCE_REQUIRED","Add at least one learning evidence item before submitting your checkpoint.");
      }
      const updated=await client.query<{id:string;status:string;submitted_at:Date}>(
        `UPDATE learner_stage_assessments
         SET learner_confidence_confirmed_at=now(),learner_reflection=$3,status='submitted',submitted_at=now(),updated_at=now()
         WHERE id=$1 AND user_id=$2 AND status='in_progress'
         RETURNING id,status,submitted_at`,
        [assessmentId,learner.id,parsed.data.learner_reflection??null]
      );
      await client.query("COMMIT");
      return {assessment:updated.rows[0],progression_decision:"not_made",message:"Your checkpoint has been submitted for educator review. Your learning stage has not changed."};
    }catch(error){await client.query("ROLLBACK");throw error;}
    finally{client.release();}
  });
}
