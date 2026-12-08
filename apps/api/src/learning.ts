import {evaluateAuthoredExercise} from "@gabenglish/contracts";
import {projectLearnerLessonContent} from "@gabenglish/contracts";
import type {FastifyInstance} from "fastify";
import type {Pool,PoolClient} from "pg";
import type {AppConfig} from "./config.js";
import {authenticateLearner} from "./auth.js";
import {getActiveSubscriptionEntitlement} from "./subscriptions.js";
import {selectLearningRecommendation} from "./learning-recommendations.js";

type Direction="ml_to_en"|"en_to_ml";
type CatalogRow={
 course_id:string;course_code:string;course_title:string;course_description:string|null;course_sort:number;
 learning_direction:Direction;source_language:"ml"|"en";target_language:"ml"|"en";support_language:"ml"|"en";
 module_id:string|null;module_title:string|null;module_sort:number|null;
 lesson_id:string|null;lesson_slug:string|null;lesson_title:string|null;lesson_sort:number|null;
 lesson_version_id:string|null;lesson_version_number:number|null;
 script_mode:string|null;register:string|null;dialect_scope:string|null;romanisation:string|null;
 progress_status:"not_started"|"in_progress"|"completed"|null;progress_percent:string|null;
 lesson_content:unknown;
};


/** A published lesson is available only after every authored prerequisite is completed. */
async function hasCompletedLessonPrerequisites(pool:Pool|PoolClient,userId:string,courseId:string,direction:Direction,content:unknown):Promise<boolean>{
 const authoring=content&&typeof content==="object"&&!Array.isArray(content)?(content as {authoring?:unknown}).authoring:undefined;
 if(authoring===undefined)return true;
 if(!authoring||typeof authoring!=="object"||Array.isArray(authoring))return false;
 const raw=(authoring as {prerequisites?:unknown}).prerequisites;
 if(raw===undefined)return true;
 if(!Array.isArray(raw)||raw.some(value=>typeof value!=="string"))return false;
 const slugs=[...new Set((raw as string[]).map(id=>id.replace(/[^a-z0-9_-]/gi,"-").toLowerCase()))];
 if(slugs.length===0)return true;
 const result=await pool.query<{slug:string;completed:boolean}>(
  `SELECT required.slug,COALESCE(p.status='completed',false) AS completed
   FROM unnest($3::text[]) AS required(slug)
   LEFT JOIN lessons prerequisite ON prerequisite.slug=required.slug AND prerequisite.status='published'
   LEFT JOIN modules prerequisite_module ON prerequisite_module.id=prerequisite.module_id AND prerequisite_module.course_id=$2
   LEFT JOIN lesson_versions prerequisite_version ON prerequisite_version.id=prerequisite.current_published_version_id
     AND prerequisite_version.lesson_id=prerequisite.id AND prerequisite_version.status='published'
     AND ($4<>'ml_to_en' OR prerequisite_version.educator_review_status='approved')
   LEFT JOIN learner_lesson_progress p ON p.user_id=$1 AND p.course_id=$2 AND p.lesson_id=prerequisite.id
     AND p.lesson_version_id=prerequisite_version.id AND p.learning_direction=$4 AND p.status='completed'
     AND prerequisite_module.id IS NOT NULL AND prerequisite_version.id IS NOT NULL`,
  [userId,courseId,slugs,direction]
 );
 return result.rows.length===slugs.length&&result.rows.every(row=>row.completed);
}

function failure(reply:any,requestId:string,status:number,code:string,message:string){
 return reply.code(status).send({error:{code,message,request_id:requestId}});
}

/** Published, direction-scoped learning catalog. Draft content is never returned. */
export async function registerLearningRoutes(app:FastifyInstance,pool:Pool,config:AppConfig){
 app.post("/api/v1/learning/lessons/:id/sessions",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to start a learning session.");
  if(!await getActiveSubscriptionEntitlement(pool,learner.id))return failure(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active subscription is required to start lesson sessions.");
  const lessonId=(request.params as {id?:string}).id??"";
  if(!lessonIdPattern.test(lessonId))return failure(reply,request.id,400,"INVALID_LESSON_REFERENCE","This lesson link is invalid.");
  const published=await pool.query<{course_id:string;learning_direction:Direction;lesson_version_id:string;content:unknown}>(
   `SELECT c.id AS course_id,c.learning_direction,lv.id AS lesson_version_id,lv.content
    FROM lessons l JOIN modules m ON m.id=l.module_id JOIN courses c ON c.id=m.course_id
    JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
    WHERE l.id=$1 AND l.status='published' AND c.status='published' AND lv.status='published'
      AND c.learning_direction=COALESCE((SELECT learning_direction FROM user_preferences WHERE user_id=$2),'ml_to_en')
      AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')`,
   [lessonId,learner.id]
  );
  const lesson=published.rows[0];
  if(!lesson)return failure(reply,request.id,404,"LESSON_NOT_FOUND","This lesson is not published for your selected learning direction.");
  if(!await hasCompletedLessonPrerequisites(pool,learner.id,lesson.course_id,lesson.learning_direction,lesson.content))return failure(reply,request.id,409,"LESSON_PREREQUISITES_INCOMPLETE","Complete the earlier lessons in your learning path before starting this lesson.");
  const created=await pool.query<{id:string;started_at:Date}>(
   `INSERT INTO speaking_sessions(user_id,mode,activity_type,course_id,lesson_id,lesson_version_id)
    VALUES($1,'lesson_practice','lesson',$2,$3,$4) RETURNING id,started_at`,
   [learner.id,lesson.course_id,lessonId,lesson.lesson_version_id]
  );
  return reply.code(201).send({session:created.rows[0],lesson_id:lessonId,lesson_version_id:lesson.lesson_version_id,learning_direction:lesson.learning_direction,status:"active"});
 });


 app.post("/api/v1/learning/lessons/:id/speaking-attempts",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to save your speaking practice.");
  if(!await getActiveSubscriptionEntitlement(pool,learner.id))return failure(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active subscription is required to save speaking practice.");
  const id=(request.params as {id?:string}).id??"";
  if(!lessonIdPattern.test(id))return failure(reply,request.id,400,"INVALID_LESSON_REFERENCE","This lesson link is invalid.");
  const body=request.body as {response?:unknown;activity_session_id?:unknown;response_mode?:unknown;request_id?:unknown}|null;
  const validUuid=(value:unknown)=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  if(!body||typeof body.response!=="string"||!body.response.trim()||body.response.trim().length>2000
    ||!validUuid(body.activity_session_id)||!validUuid(body.request_id)||body.response_mode!=="confirmed_transcript"
    ||Object.keys(body).some(key=>!["response","activity_session_id","response_mode","request_id"].includes(key))){
   return failure(reply,request.id,400,"VALIDATION_ERROR","Submit a reviewed speech transcript and request ID of up to 2,000 characters from an active lesson session.");
  }
  const published=await pool.query<{course_id:string;learning_direction:Direction;lesson_version_id:string;content:unknown}>(
   `SELECT c.id AS course_id,c.learning_direction,lv.id AS lesson_version_id,lv.content
    FROM lessons l JOIN modules m ON m.id=l.module_id JOIN courses c ON c.id=m.course_id
    JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
    WHERE l.id=$1 AND l.status='published' AND c.status='published' AND lv.status='published'
      AND c.learning_direction=COALESCE((SELECT learning_direction FROM user_preferences WHERE user_id=$2),'ml_to_en')
      AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')`,
   [id,learner.id]
  );
  const lesson=published.rows[0];
  if(!lesson)return failure(reply,request.id,404,"LESSON_NOT_FOUND","This lesson is not published for your selected learning direction.");
  if(!await hasCompletedLessonPrerequisites(pool,learner.id,lesson.course_id,lesson.learning_direction,lesson.content))return failure(reply,request.id,409,"LESSON_PREREQUISITES_INCOMPLETE","Complete the earlier lessons in your learning path before saving speaking practice.");
  const content=lesson.content&&typeof lesson.content==="object"&&!Array.isArray(lesson.content)?lesson.content as {blocks?:unknown;authoring?:unknown}:{};
  const hasSpeakingPrompt=Array.isArray(content.blocks)&&content.blocks.some(block=>
   typeof block==="object"&&block!==null&&(block as Record<string,unknown>).type==="text"
    &&(block as Record<string,unknown>).heading==="Speak with Gabroo"
  );
  const authoring=content.authoring&&typeof content.authoring==="object"&&!Array.isArray(content.authoring)?content.authoring as {speaking_completion_evidence?:unknown}:null;
  const tags=authoring?.speaking_completion_evidence;
  if(!hasSpeakingPrompt||!Array.isArray(tags)||tags.length<1||tags.length>8
    ||tags.some(tag=>typeof tag!=="string"||!/^[a-z][a-z0-9_]{1,63}$/i.test(tag))
    ||new Set(tags).size!==tags.length){
   return failure(reply,request.id,409,"SPEAKING_EVIDENCE_NOT_CONFIGURED","This lesson's speaking prompt is awaiting educator review.");
  }
  const existing=await pool.query<{id:string;activity_session_id:string;lesson_id:string;lesson_version_id:string;response_text:string;submitted_at:Date}>(
   "SELECT id,activity_session_id,lesson_id,lesson_version_id,response_text,submitted_at FROM learner_lesson_speaking_attempts WHERE user_id=$1 AND request_id=$2",
   [learner.id,body.request_id]
  );
  if(existing.rows[0]){
   const prior=existing.rows[0];
   if(prior.activity_session_id!==body.activity_session_id||prior.lesson_id!==id||prior.lesson_version_id!==lesson.lesson_version_id||prior.response_text!==body.response.trim()){
    return failure(reply,request.id,409,"SPEAKING_ATTEMPT_REQUEST_ID_REUSED","This speaking attempt request ID was already used for different content.");
   }
   return reply.code(200).send({lesson_id:id,attempt:{id:prior.id,submitted_at:prior.submitted_at},evidence:{status:"captured",review_status:"pending"},progression_decision:"not_made"});
  }
  const activeSession=await pool.query<{id:string}>(
   "SELECT id FROM speaking_sessions WHERE id=$1 AND user_id=$2 AND activity_type='lesson' AND status='active' AND course_id=$3 AND lesson_id=$4 AND lesson_version_id=$5",
   [body.activity_session_id,learner.id,lesson.course_id,id,lesson.lesson_version_id]
  );
  if(!activeSession.rows[0])return failure(reply,request.id,409,"LEARNING_SESSION_NOT_ACTIVE","Start or resume an active session for this published lesson before saving speaking practice.");
  const saved=await pool.query<{id:string;submitted_at:Date}>(
   `INSERT INTO learner_lesson_speaking_attempts
    (user_id,activity_session_id,course_id,lesson_id,lesson_version_id,learning_direction,response_text,response_mode,evidence_tags,request_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,'confirmed_transcript',$8::text[],$9)
    ON CONFLICT (user_id,request_id) DO NOTHING
    RETURNING id,submitted_at`,
   [learner.id,body.activity_session_id,lesson.course_id,id,lesson.lesson_version_id,lesson.learning_direction,body.response.trim(),tags,body.request_id]
  );
  if(!saved.rows[0]){
   const prior=await pool.query<{id:string;activity_session_id:string;lesson_id:string;lesson_version_id:string;response_text:string;submitted_at:Date}>(
    "SELECT id,activity_session_id,lesson_id,lesson_version_id,response_text,submitted_at FROM learner_lesson_speaking_attempts WHERE user_id=$1 AND request_id=$2",
    [learner.id,body.request_id]
   );
   const attempt=prior.rows[0];
   if(!attempt||attempt.activity_session_id!==body.activity_session_id||attempt.lesson_id!==id||attempt.lesson_version_id!==lesson.lesson_version_id||attempt.response_text!==body.response.trim()){
    return failure(reply,request.id,409,"SPEAKING_ATTEMPT_REQUEST_ID_REUSED","This speaking attempt request ID was already used for different content.");
   }
   return reply.code(200).send({lesson_id:id,attempt:{id:attempt.id,submitted_at:attempt.submitted_at},evidence:{status:"captured",review_status:"pending"},progression_decision:"not_made"});
  }
  return reply.code(201).send({
   lesson_id:id,attempt:saved.rows[0],
   evidence:{status:"captured",review_status:"pending"},
   progression_decision:"not_made"
  });
 });

 app.post("/api/v1/learning/sessions/:sessionId/complete",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to complete your learning session.");
  const sessionId=(request.params as {sessionId?:string}).sessionId??"";
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId))return failure(reply,request.id,404,"LEARNING_SESSION_NOT_FOUND","The learning session was not found.");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const active=await client.query<{id:string;status:string;started_at:Date;ended_at:Date|null;lesson_id:string|null;lesson_version_id:string|null}>("SELECT id,status,started_at,ended_at,lesson_id,lesson_version_id FROM speaking_sessions WHERE id=$1 AND user_id=$2 AND activity_type IN ('lesson','listening') FOR UPDATE",[sessionId,learner.id]);
   if(!active.rows[0]){await client.query("ROLLBACK");return failure(reply,request.id,404,"LEARNING_SESSION_NOT_FOUND","The learning session was not found.");}
   if(active.rows[0].status==="completed"){await client.query("COMMIT");return {session:active.rows[0],progression_decision:"not_made"};}
   if(active.rows[0].status!=="active"){await client.query("ROLLBACK");return failure(reply,request.id,409,"LEARNING_SESSION_NOT_ACTIVE","This learning session is no longer active.");}
   const attempts=await client.query<{count:number}>("SELECT COUNT(*)::int AS count FROM learner_exercise_attempts WHERE activity_session_id=$1",[sessionId]);
   if((attempts.rows[0]?.count??0)===0){await client.query("ROLLBACK");return failure(reply,request.id,409,"LEARNING_ACTIVITY_REQUIRED","Complete at least one lesson exercise before closing this session.");}
   const completed=await client.query("UPDATE speaking_sessions SET status='completed',ended_at=now() WHERE id=$1 RETURNING id,status,started_at,ended_at,lesson_id,lesson_version_id",[sessionId]);
   await client.query("COMMIT");
   return {session:completed.rows[0],progression_decision:"not_made"};
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 });

 app.get("/api/v1/progress/overview",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to view your learning progress.");
  if(!await getActiveSubscriptionEntitlement(pool,learner.id))return failure(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active subscription is required to view lesson progress.");
  const preference=await pool.query<{learning_direction:Direction}>(
   "SELECT learning_direction FROM user_preferences WHERE user_id=$1",[learner.id]
  );
  const direction=preference.rows[0]?.learning_direction??"ml_to_en";
  const result=await pool.query<{
   course_id:string;course_code:string;course_title:string;course_description:string|null;
   total_lessons:number;started_lessons:number;completed_lessons:number;
   progress_percent:string;last_activity_at:Date|null;
  }>(
   `SELECT c.id AS course_id,c.code AS course_code,c.title AS course_title,c.description AS course_description,
     COUNT(l.id)::int AS total_lessons,
     COUNT(p.id) FILTER(WHERE p.status IN ('in_progress','completed'))::int AS started_lessons,
     COUNT(p.id) FILTER(WHERE p.status='completed')::int AS completed_lessons,
     COALESCE(AVG(COALESCE(p.progress_percent,0)),0)::numeric(5,2)::text AS progress_percent,
     MAX(p.updated_at) AS last_activity_at
    FROM courses c
    JOIN modules m ON m.course_id=c.id
    JOIN lessons l ON l.module_id=m.id AND l.status='published'
    JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
      AND lv.status='published'
      AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')
    LEFT JOIN learner_lesson_progress p ON p.user_id=$1 AND p.course_id=c.id
      AND p.lesson_id=l.id AND p.lesson_version_id=lv.id
      AND p.learning_direction=c.learning_direction
    WHERE c.status='published' AND c.learning_direction=$2
    GROUP BY c.id,c.code,c.title,c.description,c.sort_order
    ORDER BY c.sort_order,c.title`,
   [learner.id,direction]
  );
  const courses=result.rows.map(course=>({
   id:course.course_id,code:course.course_code,title:course.course_title,description:course.course_description,
   total_lessons:course.total_lessons,started_lessons:course.started_lessons,
   completed_lessons:course.completed_lessons,progress_percent:Number(course.progress_percent),
   last_activity_at:course.last_activity_at
  }));
  const totalLessons=courses.reduce((sum,course)=>sum+course.total_lessons,0);
  const completedLessons=courses.reduce((sum,course)=>sum+course.completed_lessons,0);
  const startedLessons=courses.reduce((sum,course)=>sum+course.started_lessons,0);
  const overallProgress=totalLessons?Number((courses.reduce((sum,course)=>sum+course.progress_percent*course.total_lessons,0)/totalLessons).toFixed(2)):0;
  return {learning_direction:direction,summary:{total_courses:courses.length,total_lessons:totalLessons,started_lessons:startedLessons,completed_lessons:completedLessons,progress_percent:overallProgress},courses};
 });
 app.get("/api/v1/progress/practice-focus",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to view your practice focus.");
  if(!await getActiveSubscriptionEntitlement(pool,learner.id))return failure(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active subscription is required to view your practice focus.");
  const preference=await pool.query<{learning_direction:Direction}>(
   "SELECT learning_direction FROM user_preferences WHERE user_id=$1",[learner.id]
  );
  const direction=preference.rows[0]?.learning_direction??"ml_to_en";
  const categories=["grammar","vocabulary","spelling","meaning","word_order","other"];
  const result=await pool.query<{category:string;incorrect_attempts:number;lessons_affected:number;last_attempted_at:Date|null;suggested_lesson_id:string|null;suggested_lesson_title:string|null;suggested_exercise_id:string|null}>(
   `SELECT block->>'incorrect_feedback_category' AS category,
     COUNT(*)::int AS incorrect_attempts,
     COUNT(DISTINCT a.lesson_id)::int AS lessons_affected,
     MAX(a.attempted_at) AS last_attempted_at,
     (array_agg(a.lesson_id ORDER BY a.attempted_at DESC))[1] AS suggested_lesson_id,
     (array_agg(l.title ORDER BY a.attempted_at DESC))[1] AS suggested_lesson_title,
     (array_agg(a.exercise_id ORDER BY a.attempted_at DESC))[1] AS suggested_exercise_id
    FROM learner_exercise_attempts a
    JOIN lessons l ON l.id=a.lesson_id AND l.current_published_version_id=a.lesson_version_id AND l.status='published'
    JOIN modules m ON m.id=l.module_id
    JOIN courses c ON c.id=m.course_id AND c.status='published' AND c.learning_direction=a.learning_direction
    JOIN lesson_versions lv ON lv.id=a.lesson_version_id AND lv.lesson_id=l.id AND lv.status='published'
      AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(lv.content->'blocks')='array' THEN lv.content->'blocks' ELSE '[]'::jsonb END
    ) AS block
    WHERE a.user_id=$1 AND a.learning_direction=$2 AND a.is_correct=false
      AND block->>'type'='exercise' AND block->>'id'=a.exercise_id
      AND block->>'incorrect_feedback_category'=ANY($3::text[])
    GROUP BY block->>'incorrect_feedback_category'
    ORDER BY incorrect_attempts DESC,category ASC`,
   [learner.id,direction,categories]
  );
  const categoriesSummary=result.rows.map(row=>({
   category:row.category as "grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other",
   incorrect_attempts:row.incorrect_attempts,lessons_affected:row.lessons_affected,
   last_attempted_at:row.last_attempted_at,suggested_lesson_id:row.suggested_lesson_id,
   suggested_lesson_title:row.suggested_lesson_title,suggested_exercise_id:row.suggested_exercise_id
  }));
  return {
   learning_direction:direction,
   summary:{categorized_incorrect_attempts:categoriesSummary.reduce((sum,item)=>sum+item.incorrect_attempts,0),categories:categoriesSummary.length},
   categories:categoriesSummary
  };
 });
 app.get("/api/v1/learning/recommendations/next",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to view your next lesson.");
  if(!await getActiveSubscriptionEntitlement(pool,learner.id))return failure(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active subscription is required to receive lesson recommendations.");
  const preference=await pool.query<{learning_direction:Direction}>(
   "SELECT learning_direction FROM user_preferences WHERE user_id=$1",[learner.id]
  );
  const direction=preference.rows[0]?.learning_direction??"ml_to_en";
  const candidates=await pool.query<{
   course_id:string;course_code:string;course_title:string;course_description:string|null;course_sort:number;
   module_id:string;module_title:string;module_sort:number;
   lesson_id:string;lesson_slug:string|null;lesson_title:string;lesson_sort:number;
   prerequisites:unknown;
   progress_status:"not_started"|"in_progress"|"completed"|null;progress_percent:number|null;
  }>(
   `SELECT c.id AS course_id,c.code AS course_code,c.title AS course_title,
     c.description AS course_description,c.sort_order AS course_sort,
     m.id AS module_id,m.title AS module_title,m.sort_order AS module_sort,
     l.id AS lesson_id,l.slug AS lesson_slug,l.title AS lesson_title,l.sort_order AS lesson_sort,
     lv.content->'authoring'->'prerequisites' AS prerequisites,
     p.status AS progress_status,p.progress_percent::float8 AS progress_percent
    FROM courses c
    JOIN modules m ON m.course_id=c.id
    JOIN lessons l ON l.module_id=m.id AND l.status='published'
    JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
      AND lv.status='published'
      AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')
    LEFT JOIN learner_lesson_progress p ON p.user_id=$1 AND p.course_id=c.id
      AND p.lesson_id=l.id AND p.lesson_version_id=lv.id
      AND p.learning_direction=c.learning_direction
    WHERE c.status='published' AND c.learning_direction=$2
    ORDER BY c.sort_order,m.sort_order,l.sort_order`,
   [learner.id,direction]
  );
  const recommendation=selectLearningRecommendation(candidates.rows.map(candidate=>({
   ...candidate,
   prerequisites:Array.isArray(candidate.prerequisites)
    ?candidate.prerequisites.filter((value):value is string=>typeof value==="string")
    :[]
  })),direction);
  const hasUnfinished=candidates.rows.some(candidate=>candidate.progress_status!=="completed");
  return {
   learning_direction:direction,
   recommendation,
   availability:recommendation?"available":hasUnfinished?"prerequisites_incomplete":"no_unfinished_published_lessons"
  };
 });
 app.get("/api/v1/learning/courses",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in with your verified account to view your learning path.");
  const entitlement=await getActiveSubscriptionEntitlement(pool,learner.id);
  if(!entitlement)return failure(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active Gabenglish subscription is required to access lessons.");
  const preference=await pool.query<{learning_direction:Direction}>(
   "SELECT learning_direction FROM user_preferences WHERE user_id=$1",[learner.id]
  );
  const direction=preference.rows[0]?.learning_direction??"ml_to_en";
  const rows=await pool.query<CatalogRow>(
   `SELECT c.id AS course_id,c.code AS course_code,c.title AS course_title,
     c.description AS course_description,c.sort_order AS course_sort,
     c.learning_direction,c.source_language,c.target_language,c.support_language,
     m.id AS module_id,m.title AS module_title,m.sort_order AS module_sort,
     l.id AS lesson_id,l.slug AS lesson_slug,l.title AS lesson_title,l.sort_order AS lesson_sort,
     lv.id AS lesson_version_id,lv.version_number AS lesson_version_number,
     lv.script_mode,lv.register,lv.dialect_scope,lv.romanisation,
     p.status AS progress_status,p.progress_percent::text AS progress_percent,
     lv.content AS lesson_content
    FROM courses c
    LEFT JOIN modules m ON m.course_id=c.id
    LEFT JOIN lessons l ON l.module_id=m.id AND l.status='published'
    LEFT JOIN lesson_versions lv ON lv.id=l.current_published_version_id
      AND lv.lesson_id=l.id AND lv.status='published'
      AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')
    LEFT JOIN learner_lesson_progress p ON p.user_id=$2 AND p.course_id=c.id
      AND p.lesson_id=l.id AND p.lesson_version_id=lv.id AND p.learning_direction=c.learning_direction
    WHERE c.status='published' AND c.learning_direction=$1
    ORDER BY c.sort_order,m.sort_order,l.sort_order`,
   [direction,learner.id]
  );
  const courses=new Map<string,{id:string;code:string;title:string;description:string|null;direction:Direction;source_language:string;target_language:string;support_language:string;modules:Map<string,{id:string;title:string;lessons:Array<Record<string,unknown>>}>}>();
  for(const row of rows.rows){
   let course=courses.get(row.course_id);
   if(!course){
    course={id:row.course_id,code:row.course_code,title:row.course_title,description:row.course_description,direction:row.learning_direction,source_language:row.source_language,target_language:row.target_language,support_language:row.support_language,modules:new Map()};
    courses.set(row.course_id,course);
   }
   if(!row.module_id||!row.module_title)continue;
   let module=course.modules.get(row.module_id);
   if(!module){module={id:row.module_id,title:row.module_title,lessons:[]};course.modules.set(row.module_id,module);}
   // A lesson without a currently published, direction-approved version is intentionally hidden.
   if(!row.lesson_id||!row.lesson_version_id||!row.lesson_title)continue;
   const prerequisites=(()=>{const authoring=row.lesson_content&&typeof row.lesson_content==="object"&&!Array.isArray(row.lesson_content)?(row.lesson_content as {authoring?:unknown}).authoring:undefined;const raw=authoring&&typeof authoring==="object"&&!Array.isArray(authoring)?(authoring as {prerequisites?:unknown}).prerequisites:undefined;return Array.isArray(raw)&&raw.every(value=>typeof value==="string")?raw.map(value=>(value as string).replace(/[^a-z0-9_-]/gi,"-").toLowerCase()):[];})();
   const unlocked=await hasCompletedLessonPrerequisites(pool,learner.id,row.course_id,direction,row.lesson_content);
   module.lessons.push({
    id:row.lesson_id,slug:row.lesson_slug,title:row.lesson_title,
    version_id:row.lesson_version_id,version:row.lesson_version_number,
    script_mode:row.script_mode,register:row.register,
    dialect_scope:row.dialect_scope,romanisation:row.romanisation,
    prerequisites,unlocked,
    progress:row.progress_status?{status:row.progress_status,progress_percent:Number(row.progress_percent??0)}:null
   });
  }
  return {learning_direction:direction,target_language:direction==="ml_to_en"?"en":"ml",courses:[...courses.values()].map(course=>({...course,modules:[...course.modules.values()]})),publication_policy:{drafts_hidden:true,malayalam_requires_educator_approval:true}};
 });
 const lessonIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 app.get("/api/v1/learning/lessons/:id",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to open this lesson.");
  if(!await getActiveSubscriptionEntitlement(pool,learner.id))return failure(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active subscription is required to access lessons.");
  const id=(request.params as {id?:string}).id??"";
  if(!lessonIdPattern.test(id))return failure(reply,request.id,400,"INVALID_LESSON_ID","This lesson link is invalid.");
  const result=await pool.query<{
   course_id:string;learning_direction:Direction;source_language:string;target_language:string;support_language:string;
   lesson_id:string;slug:string;title:string;version_id:string;version_number:number;content:unknown;
   script_mode:string;register:string|null;dialect_scope:string|null;romanisation:string|null;
   progress_status:string|null;progress_percent:string|null;progress_updated_at:Date|null;
  }>(
   `SELECT c.id AS course_id,c.learning_direction,c.source_language,c.target_language,c.support_language,
     l.id AS lesson_id,l.slug,l.title,lv.id AS version_id,lv.version_number,lv.content,
     lv.script_mode,lv.register,lv.dialect_scope,lv.romanisation,
     p.status AS progress_status,p.progress_percent::text AS progress_percent,p.updated_at AS progress_updated_at
    FROM lessons l JOIN modules m ON m.id=l.module_id
    JOIN courses c ON c.id=m.course_id
    JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
    LEFT JOIN learner_lesson_progress p ON p.user_id=$2 AND p.lesson_id=l.id
      AND p.lesson_version_id=lv.id AND p.learning_direction=c.learning_direction
    WHERE l.id=$1 AND l.status='published' AND c.status='published'
      AND lv.status='published' AND c.learning_direction=COALESCE(
        (SELECT learning_direction FROM user_preferences WHERE user_id=$2),'ml_to_en')
      AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')`,
   [id,learner.id]
  );
  const lesson=result.rows[0];
  if(!lesson)return failure(reply,request.id,404,"LESSON_NOT_FOUND","This lesson is not published for your selected learning direction.");
  if(!await hasCompletedLessonPrerequisites(pool,learner.id,lesson.course_id,lesson.learning_direction,lesson.content))return failure(reply,request.id,409,"LESSON_PREREQUISITES_INCOMPLETE","Complete the earlier lessons in your learning path before opening this lesson.");
  const safeContent=projectLearnerLessonContent(lesson.content);
  if(!safeContent){request.log.error({request_id:request.id,lesson_id:id},"Published lesson content does not match the learner-safe schema");return failure(reply,request.id,503,"LESSON_CONTENT_UNAVAILABLE","This lesson is being prepared and is not available yet.");}
  return {lesson:{id:lesson.lesson_id,slug:lesson.slug,title:lesson.title,version_id:lesson.version_id,version:lesson.version_number,learning_direction:lesson.learning_direction,source_language:lesson.source_language,target_language:lesson.target_language,support_language:lesson.support_language,content:safeContent,script_mode:lesson.script_mode,register:lesson.register,dialect_scope:lesson.dialect_scope,romanisation:lesson.romanisation},progress:lesson.progress_status?{status:lesson.progress_status,progress_percent:Number(lesson.progress_percent),updated_at:lesson.progress_updated_at}:null};
 });
 app.get("/api/v1/learning/lessons/:id/speaking-attempts",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to view lesson speaking progress.");
  const id=(request.params as {id?:string}).id??"";
  if(!lessonIdPattern.test(id))return failure(reply,request.id,400,"INVALID_LESSON_REFERENCE","This lesson link is invalid.");
  const published=await pool.query<{course_id:string;learning_direction:Direction;lesson_version_id:string;content:unknown}>(
   `SELECT c.id AS course_id,c.learning_direction,lv.id AS lesson_version_id,lv.content
    FROM lessons l JOIN modules m ON m.id=l.module_id JOIN courses c ON c.id=m.course_id
    JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
    WHERE l.id=$1 AND l.status='published' AND c.status='published' AND lv.status='published'
      AND c.learning_direction=COALESCE((SELECT learning_direction FROM user_preferences WHERE user_id=$2),'ml_to_en')
      AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')`,
   [id,learner.id]
  );
  const lesson=published.rows[0];
  if(!lesson)return failure(reply,request.id,404,"LESSON_NOT_FOUND","This lesson is not published for your selected learning direction.");
  const content=lesson.content&&typeof lesson.content==="object"&&!Array.isArray(lesson.content)?lesson.content as {blocks?:unknown;authoring?:unknown}:{};
  const hasPrompt=Array.isArray(content.blocks)&&content.blocks.some(block=>
   typeof block==="object"&&block!==null&&(block as Record<string,unknown>).type==="text"
    &&(block as Record<string,unknown>).heading==="Speak with Gabroo"
  );
  const authoring=content.authoring&&typeof content.authoring==="object"&&!Array.isArray(content.authoring)?content.authoring as {speaking_completion_evidence?:unknown}:null;
  const tags=authoring?.speaking_completion_evidence;
  const required=Boolean(hasPrompt&&Array.isArray(tags)&&tags.length>=1&&tags.length<=8
   &&tags.every(tag=>typeof tag==="string"&&/^[a-z][a-z0-9_]{1,63}$/i.test(tag))
   &&new Set(tags).size===tags.length);
  const latest=required?await pool.query<{
   count:number;review_status:"pending"|"reviewed"|"revision_requested"|null;
   review_feedback:string|null;reviewed_at:Date|null;
  }>(
   `SELECT COUNT(*)::int AS count,
     (array_agg(review_status ORDER BY submitted_at DESC,id DESC))[1] AS review_status,
     (array_agg(review_feedback ORDER BY submitted_at DESC,id DESC))[1] AS review_feedback,
     (array_agg(reviewed_at ORDER BY submitted_at DESC,id DESC))[1] AS reviewed_at
    FROM learner_lesson_speaking_attempts
    WHERE user_id=$1 AND lesson_id=$2 AND lesson_version_id=$3`,
   [learner.id,id,lesson.lesson_version_id]
  ):null;
  const latestAttempt=latest?.rows[0];
  const attemptCount=latestAttempt?.count??0;
  return {
   lesson_id:id,required,satisfied:!required||attemptCount>0,attempt_count:attemptCount,
   review_status:attemptCount>0?latestAttempt?.review_status??"pending":null,
   review_feedback:attemptCount>0&&latestAttempt?.review_status!=="pending"?latestAttempt?.review_feedback??null:null,
   reviewed_at:attemptCount>0&&latestAttempt?.review_status!=="pending"?latestAttempt?.reviewed_at??null:null
  };
 });

 app.post("/api/v1/learning/lessons/:id/progress",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to save lesson progress.");
  if(!await getActiveSubscriptionEntitlement(pool,learner.id))return failure(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active subscription is required to save lesson progress.");
  const id=(request.params as {id?:string}).id??"";
  if(!lessonIdPattern.test(id))return failure(reply,request.id,400,"INVALID_LESSON_ID","This lesson link is invalid.");
  const body=request.body as {progress_percent?:unknown}|null;
  const percent=body?.progress_percent;
  if(!body||typeof percent!=="number"||!Number.isInteger(percent)||percent<0||percent>100||Object.keys(body).some(key=>key!=="progress_percent")){
   return failure(reply,request.id,400,"VALIDATION_ERROR","Progress must be a whole number from 0 to 100.");
  }
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const current=await client.query<{course_id:string;direction:Direction;version_id:string;content:unknown}>(
    `SELECT c.id AS course_id,c.learning_direction AS direction,lv.id AS version_id,lv.content
     FROM lessons l JOIN modules m ON m.id=l.module_id JOIN courses c ON c.id=m.course_id
     JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
     WHERE l.id=$1 AND l.status='published' AND c.status='published' AND lv.status='published'
       AND c.learning_direction=COALESCE((SELECT learning_direction FROM user_preferences WHERE user_id=$2),'ml_to_en')
       AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')
     FOR SHARE OF l,c,lv`,
    [id,learner.id]
   );
   const lesson=current.rows[0];
   if(!lesson){await client.query("ROLLBACK");return failure(reply,request.id,404,"LESSON_NOT_FOUND","This lesson is not published for your selected learning direction.");}
   if(!await hasCompletedLessonPrerequisites(client,learner.id,lesson.course_id,lesson.direction,lesson.content)){await client.query("ROLLBACK");return failure(reply,request.id,409,"LESSON_PREREQUISITES_INCOMPLETE","Complete the earlier lessons in your learning path before saving progress.");}
   if(percent===100){
    const safeContent=projectLearnerLessonContent(lesson.content);
    if(!safeContent){await client.query("ROLLBACK");return failure(reply,request.id,503,"LESSON_CONTENT_UNAVAILABLE","This lesson is being prepared and is not available yet.");}
    const requiredExerciseIds=[...new Set(safeContent.blocks
     .filter((block):block is Extract<typeof block,{type:"exercise"}>=>block.type==="exercise")
     .map(block=>block.id))];
    if(requiredExerciseIds.length>0){
     const completed=await client.query<{completed:number}>(
      `SELECT COUNT(DISTINCT exercise_id)::int AS completed
       FROM learner_exercise_attempts
       WHERE user_id=$1 AND lesson_id=$2 AND lesson_version_id=$3
        AND learning_direction=$4 AND exercise_id=ANY($5::text[]) AND is_correct=true`,
      [learner.id,id,lesson.version_id,lesson.direction,requiredExerciseIds]
     );
     if((completed.rows[0]?.completed??0)<requiredExerciseIds.length){
      await client.query("ROLLBACK");
      return failure(reply,request.id,409,"LESSON_EXERCISES_INCOMPLETE","Complete each lesson exercise correctly before marking this lesson complete.");
     }
    }
    const rawContent=lesson.content&&typeof lesson.content==="object"&&!Array.isArray(lesson.content)?lesson.content as {blocks?:unknown;authoring?:unknown}:{};
    const hasSpeakingPrompt=Array.isArray(rawContent.blocks)&&rawContent.blocks.some(block=>
     typeof block==="object"&&block!==null&&(block as Record<string,unknown>).type==="text"
      &&(block as Record<string,unknown>).heading==="Speak with Gabroo"
    );
    const authoring=rawContent.authoring&&typeof rawContent.authoring==="object"&&!Array.isArray(rawContent.authoring)?rawContent.authoring as {speaking_completion_evidence?:unknown}:null;
    const speakingTags=authoring?.speaking_completion_evidence;
    const requiresSpeakingAttempt=Boolean(hasSpeakingPrompt&&Array.isArray(speakingTags)&&speakingTags.length>=1&&speakingTags.length<=8
     &&speakingTags.every(tag=>typeof tag==="string"&&/^[a-z][a-z0-9_]{1,63}$/i.test(tag))
     &&new Set(speakingTags).size===speakingTags.length);
    if(requiresSpeakingAttempt){
     const speaking=await client.query<{count:number;latest_review_status:"pending"|"reviewed"|"revision_requested"|null}>(
      `SELECT COUNT(*)::int AS count,
        (array_agg(review_status ORDER BY submitted_at DESC,id DESC))[1] AS latest_review_status
       FROM learner_lesson_speaking_attempts
       WHERE user_id=$1 AND lesson_id=$2 AND lesson_version_id=$3`,
      [learner.id,id,lesson.version_id]
     );
     const captured=speaking.rows[0]?.count??0;
     const latestStatus=speaking.rows[0]?.latest_review_status;
     if(captured<1||latestStatus==="revision_requested"){
      await client.query("ROLLBACK");
      return failure(
       reply,request.id,409,
       captured<1?"LESSON_SPEAKING_ATTEMPT_REQUIRED":"LESSON_SPEAKING_REVISION_REQUIRED",
       captured<1
        ?"Complete the speaking practice with Gabroo and save your reviewed transcript before marking this lesson complete."
        :"Your educator requested another speaking attempt. Review the feedback and save a new attempt before completing this lesson."
      );
     }
    }
   }
   const status=percent===100?"completed":percent>0?"in_progress":"not_started";
   const saved=await client.query<{status:string;progress_percent:string;updated_at:Date}>(
    `INSERT INTO learner_lesson_progress(user_id,course_id,lesson_id,lesson_version_id,learning_direction,status,progress_percent,started_at,completed_at)
     VALUES($1,$2,$3,$4,$5,$6,$7,CASE WHEN $6<>'not_started' THEN now() ELSE NULL END,CASE WHEN $6='completed' THEN now() ELSE NULL END)
     ON CONFLICT(user_id,lesson_id,lesson_version_id,learning_direction)
     DO UPDATE SET status=CASE WHEN learner_lesson_progress.status='completed' THEN 'completed' ELSE EXCLUDED.status END,
       progress_percent=CASE WHEN learner_lesson_progress.status='completed' THEN 100 ELSE EXCLUDED.progress_percent END,
       started_at=COALESCE(learner_lesson_progress.started_at,EXCLUDED.started_at),
       completed_at=COALESCE(learner_lesson_progress.completed_at,EXCLUDED.completed_at),updated_at=now()
     RETURNING status,progress_percent::text,updated_at`,
    [learner.id,lesson.course_id,id,lesson.version_id,lesson.direction,status,percent]
   );
   const aggregate=await client.query<{average:string;total:number;started:number;completed:number}>(
    `SELECT COALESCE(AVG(COALESCE(p.progress_percent,0)),0)::numeric(5,2)::text AS average,
      COUNT(l.id)::int AS total,
      COUNT(*) FILTER(WHERE p.status IN ('in_progress','completed'))::int AS started,
      COUNT(*) FILTER(WHERE p.status='completed')::int AS completed
     FROM lessons l JOIN modules m ON m.id=l.module_id
     JOIN courses c ON c.id=m.course_id
     JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
     LEFT JOIN learner_lesson_progress p ON p.user_id=$1 AND p.lesson_id=l.id
       AND p.lesson_version_id=lv.id AND p.learning_direction=c.learning_direction
     WHERE c.id=$2 AND c.learning_direction=$3 AND c.status='published'
       AND l.status='published' AND lv.status='published'
       AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')`,
    [learner.id,lesson.course_id,lesson.direction]
   );
   await client.query(
    `INSERT INTO learner_course_progress(user_id,course_id,learning_direction,status,progress_percent,started_at,completed_at)
     VALUES($1,$2,$3,$4,$5,now(),CASE WHEN $4='completed' THEN now() ELSE NULL END)
     ON CONFLICT(user_id,course_id,learning_direction)
     DO UPDATE SET status=EXCLUDED.status,
      progress_percent=EXCLUDED.progress_percent,
      started_at=COALESCE(learner_course_progress.started_at,EXCLUDED.started_at),
      completed_at=CASE WHEN EXCLUDED.status='completed'
        THEN COALESCE(learner_course_progress.completed_at,EXCLUDED.completed_at)
        ELSE NULL END,updated_at=now()`,
    [learner.id,lesson.course_id,lesson.direction,aggregate.rows[0]!.total>0&&aggregate.rows[0]!.completed===aggregate.rows[0]!.total?"completed":aggregate.rows[0]!.completed===0&&Number(aggregate.rows[0]!.average)===0?"not_started":"in_progress",Number(aggregate.rows[0]!.average)]
   );
   await client.query("COMMIT");
   return {lesson_id:id,learning_direction:lesson.direction,progress:{status:saved.rows[0]!.status,progress_percent:Number(saved.rows[0]!.progress_percent),updated_at:saved.rows[0]!.updated_at},course_progress:{progress_percent:Number(aggregate.rows[0]!.average),completed_lessons:aggregate.rows[0]!.completed,total_started_lessons:aggregate.rows[0]!.started}};
  }catch(error){
   await client.query("ROLLBACK").catch(()=>undefined);
   request.log.error({request_id:request.id},"Lesson progress save failed");
   return failure(reply,request.id,503,"PROGRESS_SAVE_UNAVAILABLE","Your progress could not be saved. Please try again.");
  }finally{client.release();}
 });

 app.post("/api/v1/learning/lessons/:id/exercises/:exerciseId/attempts",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to submit an exercise.");
  if(!await getActiveSubscriptionEntitlement(pool,learner.id))return failure(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active subscription is required to submit exercises.");
  const params=request.params as {id?:string;exerciseId?:string};
  const id=params.id??"",exerciseId=params.exerciseId??"";
  if(!lessonIdPattern.test(id)||!/^[a-z0-9_-]{1,64}$/i.test(exerciseId))return failure(reply,request.id,400,"INVALID_EXERCISE_REFERENCE","This exercise link is invalid.");
  const body=request.body as {response?:unknown;activity_session_id?:unknown}|null;
  if(!body||typeof body.response!=="string"||!body.response.trim()||body.response.trim().length>2000||Object.keys(body).some(key=>key!=="response"&&key!=="activity_session_id")||(body.activity_session_id!==undefined&&(typeof body.activity_session_id!=="string"||!/^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.test(body.activity_session_id))))return failure(reply,request.id,400,"VALIDATION_ERROR","Enter an answer of up to 2,000 characters and a valid optional activity session.");
  const result=await pool.query<{course_id:string;learning_direction:Direction;version_id:string;educator_review_status:string;content:unknown}>(
   `SELECT c.id AS course_id,c.learning_direction,lv.id AS version_id,lv.educator_review_status,lv.content
    FROM lessons l JOIN modules m ON m.id=l.module_id JOIN courses c ON c.id=m.course_id
    JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
    WHERE l.id=$1 AND l.status='published' AND c.status='published' AND lv.status='published'
      AND c.learning_direction=COALESCE((SELECT learning_direction FROM user_preferences WHERE user_id=$2),'ml_to_en')
      AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')`,
   [id,learner.id]
  );
  const lesson=result.rows[0];
  if(!lesson)return failure(reply,request.id,404,"LESSON_NOT_FOUND","This lesson is not published for your selected learning direction.");
  if(!await hasCompletedLessonPrerequisites(pool,learner.id,lesson.course_id,lesson.learning_direction,lesson.content))return failure(reply,request.id,409,"LESSON_PREREQUISITES_INCOMPLETE","Complete the earlier lessons in your learning path before attempting this exercise.");
  if(body.activity_session_id){
   const session=await pool.query<{id:string}>(`SELECT id FROM speaking_sessions WHERE id=$1 AND user_id=$2 AND activity_type='lesson' AND status='active' AND course_id=$3 AND lesson_id=$4 AND lesson_version_id=$5`,[body.activity_session_id,learner.id,lesson.course_id,id,lesson.version_id]);
   if(!session.rows[0])return failure(reply,request.id,409,"LEARNING_SESSION_NOT_ACTIVE","Start or resume an active session for this published lesson before attaching the exercise attempt.");
  }
  const learnerContent=projectLearnerLessonContent(lesson.content);
  if(!learnerContent)return failure(reply,request.id,503,"LESSON_CONTENT_UNAVAILABLE","This lesson is being prepared and is not available yet.");
  const exercises=learnerContent.blocks.filter((block):block is Extract<typeof block,{type:"exercise"}>=>block.type==="exercise");
  const exerciseIds=exercises.map(block=>block.id);
  if(new Set(exerciseIds).size!==exerciseIds.length)return failure(reply,request.id,503,"LESSON_CONTENT_UNAVAILABLE","This lesson is being prepared and is not available yet.");
  const exerciseIndex=exerciseIds.indexOf(exerciseId);
  if(exerciseIndex<0)return failure(reply,request.id,404,"EXERCISE_NOT_FOUND","This exercise is not part of the published lesson.");
  const previousExerciseIds=exerciseIds.slice(0,exerciseIndex);
  if(previousExerciseIds.length>0){
   const completed=await pool.query<{completed:number}>(
    `SELECT COUNT(DISTINCT exercise_id)::int AS completed
     FROM learner_exercise_attempts
     WHERE user_id=$1 AND lesson_id=$2 AND lesson_version_id=$3
      AND learning_direction=$4 AND exercise_id=ANY($5::text[]) AND is_correct=true`,
    [learner.id,id,lesson.version_id,lesson.learning_direction,previousExerciseIds]
   );
   if((completed.rows[0]?.completed??0)<previousExerciseIds.length)return failure(reply,request.id,409,"PREVIOUS_EXERCISE_INCOMPLETE","Complete the earlier lesson exercises correctly before moving to this one.");
  }
  const raw=lesson.content as {blocks?:unknown};
  const blocks=Array.isArray(raw?.blocks)?raw.blocks:[];
  const exercise=blocks.find((item):item is Record<string,unknown>=>typeof item==="object"&&item!==null&&(item as Record<string,unknown>).type==="exercise"&&(item as Record<string,unknown>).id===exerciseId);
  if(!exercise)return failure(reply,request.id,404,"EXERCISE_NOT_FOUND","This exercise is not part of the published lesson.");
  const submitted=body.response.trim();
  const evaluated=evaluateAuthoredExercise(exercise,submitted);
  if(!evaluated){
   if(exercise.response_type==="single_choice"&&Array.isArray(exercise.options)){
    const exists=exercise.options.some(option=>typeof option==="object"&&option!==null&&(option as Record<string,unknown>).id===submitted);
    if(!exists)return failure(reply,request.id,400,"INVALID_EXERCISE_RESPONSE","Choose one of the available answers.");
   }
   return failure(reply,request.id,503,"EXERCISE_NOT_CONFIGURED","This exercise is awaiting a valid answer key or accepted-answer rubric.");
  }
  const {correct,feedback,feedback_category}=evaluated;
  const evidenceDomain=exercise.stage_one_domain;
  const supportedEvidenceDomains=new Set(["functional_vocabulary","grammar_and_patterns","sentence_construction"]);
  const shouldCreateEvidence=correct&&Boolean(body.activity_session_id)&&lesson.learning_direction==="ml_to_en"
    &&lesson.educator_review_status==="approved"&&typeof evidenceDomain==="string"&&supportedEvidenceDomains.has(evidenceDomain);
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   await client.query(
    `INSERT INTO learner_exercise_attempts(user_id,course_id,lesson_id,lesson_version_id,learning_direction,exercise_id,response,is_correct,feedback,activity_session_id)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [learner.id,lesson.course_id,id,lesson.version_id,lesson.learning_direction,exerciseId,submitted,correct,feedback,body.activity_session_id??null]
   );
   let evidenceCreated=false;
   if(shouldCreateEvidence){
    const activeCheckpoint=await client.query<{id:string}>(
     "SELECT id FROM learner_stage_assessments WHERE user_id=$1 AND learning_direction='ml_to_en' AND status='in_progress' ORDER BY created_at DESC,id DESC LIMIT 1 FOR UPDATE",
     [learner.id]
    );
    if(activeCheckpoint.rows[0]){
     await client.query(
      `INSERT INTO learner_stage_assessment_evidence
       (assessment_id,domain,learning_session_id,source_type,source_reference,response_mode,transcript_only)
       VALUES($1,$2,$3,'lesson_exercise',$4,'text',false)`,
      [activeCheckpoint.rows[0].id,evidenceDomain,body.activity_session_id,id+":"+exerciseId]
     );
     evidenceCreated=true;
    }
   }
   await client.query("COMMIT");
   return {lesson_id:id,exercise_id:exerciseId,result:{correct,feedback,...(feedback_category?{feedback_category}:{})},...(evidenceCreated?{stage_one_evidence:{status:"pending",domain:evidenceDomain}}:{})};
  }catch(error){await client.query("ROLLBACK");throw error;}
  finally{client.release();}
 });

 app.post("/api/v1/learning/lessons/:id/exercises/:exerciseId/revision-attempts",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to start a revision session.");
  if(!await getActiveSubscriptionEntitlement(pool,learner.id))return failure(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active subscription is required to start a revision session.");
  const params=request.params as {id?:string;exerciseId?:string};
  const id=params.id??"",exerciseId=params.exerciseId??"";
  if(!lessonIdPattern.test(id)||!/^[a-z0-9_-]{1,64}$/i.test(exerciseId))return failure(reply,request.id,400,"INVALID_EXERCISE_REFERENCE","This revision exercise link is invalid.");
  const body=request.body as {response?:unknown}|null;
  if(!body||typeof body.response!=="string"||!body.response.trim()||body.response.trim().length>2000||Object.keys(body).some(key=>key!=="response"))return failure(reply,request.id,400,"VALIDATION_ERROR","Enter an answer of up to 2,000 characters.");
  const result=await pool.query<{course_id:string;learning_direction:Direction;version_id:string;content:unknown}>(
   `SELECT c.id AS course_id,c.learning_direction,lv.id AS version_id,lv.content
    FROM lessons l JOIN modules m ON m.id=l.module_id JOIN courses c ON c.id=m.course_id
    JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
    WHERE l.id=$1 AND l.status='published' AND c.status='published' AND lv.status='published'
      AND c.learning_direction=COALESCE((SELECT learning_direction FROM user_preferences WHERE user_id=$2),'ml_to_en')
      AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')`,
   [id,learner.id]
  );
  const lesson=result.rows[0];
  if(!lesson)return failure(reply,request.id,404,"LESSON_NOT_FOUND","This lesson is not published for your selected learning direction.");
  if(!await hasCompletedLessonPrerequisites(pool,learner.id,lesson.course_id,lesson.learning_direction,lesson.content))return failure(reply,request.id,409,"LESSON_PREREQUISITES_INCOMPLETE","Complete the earlier lessons in your learning path before revising this exercise.");
  const raw=lesson.content as {blocks?:unknown};
  const blocks=Array.isArray(raw?.blocks)?raw.blocks:[];
  const exercise=blocks.find((item):item is Record<string,unknown>=>typeof item==="object"&&item!==null&&(item as Record<string,unknown>).type==="exercise"&&(item as Record<string,unknown>).id===exerciseId);
  if(!exercise)return failure(reply,request.id,404,"EXERCISE_NOT_FOUND","This exercise is not part of the published lesson.");
  const submitted=body.response.trim();
  const evaluated=evaluateAuthoredExercise(exercise,submitted);
  if(!evaluated){
   if(exercise.response_type==="single_choice"&&Array.isArray(exercise.options)){
    const exists=exercise.options.some(option=>typeof option==="object"&&option!==null&&(option as Record<string,unknown>).id===submitted);
    if(!exists)return failure(reply,request.id,400,"INVALID_EXERCISE_RESPONSE","Choose one of the available answers.");
   }
   return failure(reply,request.id,503,"EXERCISE_NOT_CONFIGURED","This exercise is awaiting a valid answer key or accepted-answer rubric.");
  }
  const {correct,feedback,feedback_category}=evaluated;
  await pool.query(
   `INSERT INTO learner_revision_attempts(user_id,course_id,lesson_id,lesson_version_id,learning_direction,exercise_id,response,is_correct,feedback)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
   [learner.id,lesson.course_id,id,lesson.version_id,lesson.learning_direction,exerciseId,submitted,correct,feedback]
  );
  return {lesson_id:id,exercise_id:exerciseId,attempt_mode:"revision",result:{correct,feedback,...(feedback_category?{feedback_category}:{})}};
 });

 app.get("/api/v1/learning/lessons/:id/exercises/:exerciseId/revision-attempts",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to view revision history.");
  if(!await getActiveSubscriptionEntitlement(pool,learner.id))return failure(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active subscription is required to view revision history.");
  const params=request.params as {id?:string;exerciseId?:string};
  const id=params.id??"",exerciseId=params.exerciseId??"";
  if(!lessonIdPattern.test(id)||!/^[a-z0-9_-]{1,64}$/i.test(exerciseId))return failure(reply,request.id,400,"INVALID_EXERCISE_REFERENCE","This revision exercise link is invalid.");
  const lesson=await pool.query<{course_id:string;version_id:string;learning_direction:Direction;content:unknown}>(
   `SELECT c.id AS course_id,lv.id AS version_id,c.learning_direction,lv.content
    FROM lessons l JOIN modules m ON m.id=l.module_id JOIN courses c ON c.id=m.course_id
    JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
    WHERE l.id=$1 AND l.status='published' AND c.status='published' AND lv.status='published'
      AND c.learning_direction=COALESCE((SELECT learning_direction FROM user_preferences WHERE user_id=$2),'ml_to_en')
      AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')`,
   [id,learner.id]
  );
  const published=lesson.rows[0];
  if(!published)return failure(reply,request.id,404,"LESSON_NOT_FOUND","This lesson is not published for your selected learning direction.");
  if(!await hasCompletedLessonPrerequisites(pool,learner.id,published.course_id,published.learning_direction,published.content))return failure(reply,request.id,409,"LESSON_PREREQUISITES_INCOMPLETE","Complete the earlier lessons in your learning path before viewing revision history.");
  const content=published.content as {blocks?:unknown};
  const blocks=Array.isArray(content?.blocks)?content.blocks:[];
  const exercise=blocks.find((block):block is Record<string,unknown>=>typeof block==="object"&&block!==null&&(block as Record<string,unknown>).type==="exercise"&&(block as Record<string,unknown>).id===exerciseId);
  if(!exercise)return failure(reply,request.id,404,"EXERCISE_NOT_FOUND","This exercise is not part of the published lesson.");
  const attempts=await pool.query<{response:string;is_correct:boolean;feedback:string|null;attempted_at:Date}>(
   `SELECT response,is_correct,feedback,attempted_at FROM learner_revision_attempts
    WHERE user_id=$1 AND lesson_id=$2 AND lesson_version_id=$3 AND learning_direction=$4 AND exercise_id=$5
    ORDER BY attempted_at DESC,id DESC LIMIT 20`,
   [learner.id,id,published.version_id,published.learning_direction,exerciseId]
  );
  const allowedCategories=new Set(["grammar","vocabulary","spelling","meaning","word_order","other"]);
  const category=exercise.incorrect_feedback_category;
  return {lesson_id:id,exercise_id:exerciseId,learning_direction:published.learning_direction,attempt_mode:"revision",
   attempts:attempts.rows.map(attempt=>({...attempt,...(!attempt.is_correct&&typeof category==="string"&&allowedCategories.has(category)?{feedback_category:category}:{})}))};
 });

 app.get("/api/v1/learning/lessons/:id/exercises/:exerciseId/attempts",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to view your exercise history.");
  if(!await getActiveSubscriptionEntitlement(pool,learner.id))return failure(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active subscription is required to view exercise history.");
  const params=request.params as {id?:string;exerciseId?:string};
  const id=params.id??"",exerciseId=params.exerciseId??"";
  if(!lessonIdPattern.test(id)||!/^[a-z0-9_-]{1,64}$/i.test(exerciseId))return failure(reply,request.id,400,"INVALID_EXERCISE_REFERENCE","This exercise link is invalid.");
  const lesson=await pool.query<{course_id:string;version_id:string;learning_direction:Direction;content:unknown}>(
   `SELECT c.id AS course_id,lv.id AS version_id,c.learning_direction,lv.content
    FROM lessons l JOIN modules m ON m.id=l.module_id JOIN courses c ON c.id=m.course_id
    JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
    WHERE l.id=$1 AND l.status='published' AND c.status='published' AND lv.status='published'
      AND c.learning_direction=COALESCE((SELECT learning_direction FROM user_preferences WHERE user_id=$2),'ml_to_en')
      AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')`,
   [id,learner.id]
  );
  const published=lesson.rows[0];
  if(!published)return failure(reply,request.id,404,"LESSON_NOT_FOUND","This lesson is not published for your selected learning direction.");
  if(!await hasCompletedLessonPrerequisites(pool,learner.id,published.course_id,published.learning_direction,published.content))return failure(reply,request.id,409,"LESSON_PREREQUISITES_INCOMPLETE","Complete the earlier lessons in your learning path before viewing exercise history.");
  const content=published.content as {blocks?:unknown};
  const exerciseExists=Array.isArray(content?.blocks)&&content.blocks.some(block=>
   typeof block==="object"&&block!==null&&(block as Record<string,unknown>).type==="exercise"&&(block as Record<string,unknown>).id===exerciseId
  );
  if(!exerciseExists)return failure(reply,request.id,404,"EXERCISE_NOT_FOUND","This exercise is not part of the published lesson.");
  const attempts=await pool.query<{response:string;is_correct:boolean;feedback:string|null;attempted_at:Date}>(
   `SELECT response,is_correct,feedback,attempted_at
    FROM learner_exercise_attempts
    WHERE user_id=$1 AND lesson_id=$2 AND lesson_version_id=$3
      AND learning_direction=$4 AND exercise_id=$5
    ORDER BY attempted_at DESC,id DESC
    LIMIT 20`,
   [learner.id,id,published.version_id,published.learning_direction,exerciseId]
  );
  const categoryByExercise=new Map((Array.isArray(content?.blocks)?content.blocks:[]).filter((block):block is Record<string,unknown>=>typeof block==="object"&&block!==null&& (block as Record<string,unknown>).type==="exercise").map(block=>[String(block.id),block.incorrect_feedback_category]));
  const allowedCategories=new Set(["grammar","vocabulary","spelling","meaning","word_order","other"]);
  const feedbackAttempts=attempts.rows.map(attempt=>{
   const category=categoryByExercise.get(exerciseId);
   return {...attempt,...(!attempt.is_correct&&typeof category==="string"&&allowedCategories.has(category)?{feedback_category:category}:{})};
  });
  return {lesson_id:id,exercise_id:exerciseId,learning_direction:published.learning_direction,attempts:feedbackAttempts};
 });

}
