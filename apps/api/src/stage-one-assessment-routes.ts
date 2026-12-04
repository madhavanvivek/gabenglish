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
const evidenceSchema = z.object({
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
  if(value.domain==="guided_conversation"&&value.response_mode==="text"){
    ctx.addIssue({code:"custom",path:["response_mode"],message:"Guided conversation evidence requires audio or live observation."});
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
    const result=await pool.query<{id:string;status:string;created_at:Date}>(
      "INSERT INTO learner_stage_assessments(id,user_id,learning_direction,stage_number) VALUES($1,$2,'ml_to_en',1) RETURNING id,status,created_at",
      [randomUUID(),learner.id]
    );
    return reply.code(201).send({assessment:result.rows[0],learning_direction:"ml_to_en",stage:1,progression_decision:"not_made"});
  });

  app.get("/api/v1/stage-one/assessments/latest",async(request,reply)=>{
    const learner=await authenticateLearner(request,pool,config);
    if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to view your checkpoint.");
    const found=await pool.query<{id:string;status:string;learner_confidence_confirmed_at:Date|null;learner_reflection:string|null;submitted_at:Date|null;created_at:Date;updated_at:Date}>(
      "SELECT id,status,learner_confidence_confirmed_at,learner_reflection,submitted_at,created_at,updated_at FROM learner_stage_assessments WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1",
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

  app.post("/api/v1/stage-one/assessments/:assessmentId/evidence",async(request,reply)=>{
    const learner=await authenticateLearner(request,pool,config);
    if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to submit checkpoint evidence.");
    const assessmentId=(request.params as {assessmentId?:string}).assessmentId;
    if(!uuid.safeParse(assessmentId).success)return failure(reply,request.id,404,"ASSESSMENT_NOT_FOUND","The checkpoint was not found.");
    const parsed=evidenceSchema.safeParse(request.body);
    if(!parsed.success)return failure(reply,request.id,400,"VALIDATION_ERROR","Check the evidence type and response mode.");
    const owned=await pool.query<{id:string}>(
      "SELECT id FROM learner_stage_assessments WHERE id=$1 AND user_id=$2 AND status='in_progress'",
      [assessmentId,learner.id]
    );
    if(!owned.rows[0])return failure(reply,request.id,404,"ASSESSMENT_NOT_FOUND","The active checkpoint was not found.");
    const value=parsed.data;
    try{
      const inserted=await pool.query(
        `INSERT INTO learner_stage_assessment_evidence
          (assessment_id,domain,learning_session_id,source_type,source_reference,response_mode,transcript_only)
         VALUES($1,$2,$3,$4,$5,$6,$7)
         RETURNING id,sample_id,domain,learning_session_id,source_type,source_reference,response_mode,transcript_only,review_status,created_at`,
        [assessmentId,value.domain,value.learning_session_id??null,value.source_type,value.source_reference??null,value.response_mode,value.transcript_only]
      );
      return reply.code(201).send({evidence:inserted.rows[0],review_status:"pending"});
    }catch(error){
      if((error as {code?:string}).code==="23503"||(error as {message?:string}).message?.includes("owner mismatch")){
        return failure(reply,request.id,400,"INVALID_EVIDENCE_SESSION","The referenced learning session is unavailable for this learner.");
      }
      throw error;
    }
  });

  app.post("/api/v1/stage-one/assessments/:assessmentId/submit",async(request,reply)=>{
    const learner=await authenticateLearner(request,pool,config);
    if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to submit your checkpoint.");
    const assessmentId=(request.params as {assessmentId?:string}).assessmentId;
    if(!uuid.safeParse(assessmentId).success)return failure(reply,request.id,404,"ASSESSMENT_NOT_FOUND","The checkpoint was not found.");
    const parsed=submitSchema.safeParse(request.body);
    if(!parsed.success)return failure(reply,request.id,400,"CONFIDENCE_CONFIRMATION_REQUIRED","Confirm your confidence before submitting the checkpoint.");
    const updated=await pool.query<{id:string;status:string;submitted_at:Date}>(
      `UPDATE learner_stage_assessments
       SET learner_confidence_confirmed_at=now(),learner_reflection=$3,status='submitted',submitted_at=now(),updated_at=now()
       WHERE id=$1 AND user_id=$2 AND status='in_progress'
       RETURNING id,status,submitted_at`,
      [assessmentId,learner.id,parsed.data.learner_reflection??null]
    );
    if(!updated.rows[0])return failure(reply,request.id,404,"ASSESSMENT_NOT_FOUND","The active checkpoint was not found.");
    return {assessment:updated.rows[0],progression_decision:"not_made",message:"Your checkpoint has been submitted for educator review. Your learning stage has not changed."};
  });
}
