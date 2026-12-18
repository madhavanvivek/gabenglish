import type {FastifyInstance} from "fastify";
import type {Pool} from "pg";
import type {AppConfig} from "./config.js";
import {authenticateLearner} from "./auth.js";
import {getActiveSubscriptionEntitlement} from "./subscriptions.js";

type Direction="ml_to_en"|"en_to_ml";

function failure(reply:any,requestId:string,status:number,code:string,message:string){
 return reply.code(status).send({error:{code,message,request_id:requestId}});
}

/** Returns only due, currently published lesson revisions for the learner's active direction. */
export async function registerLessonRevisionScheduleRoutes(app:FastifyInstance,pool:Pool,config:AppConfig){
 app.get("/api/v1/revision/due",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return failure(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in to view your due lesson revisions.");
  if(!await getActiveSubscriptionEntitlement(pool,learner.id))return failure(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active subscription is required to view scheduled lesson revisions.");
  const preference=await pool.query<{learning_direction:Direction}>(
   "SELECT learning_direction FROM user_preferences WHERE user_id=$1",[learner.id]
  );
  const direction=preference.rows[0]?.learning_direction??"ml_to_en";
  const result=await pool.query<{
   lesson_id:string;lesson_title:string;course_id:string;course_title:string;module_title:string;
   due_at:Date;last_reviewed_at:Date|null;revision_attempts:number;last_outcome:"again"|"good"|null;total_due_count:number;
  }>(
   `SELECT l.id AS lesson_id,l.title AS lesson_title,c.id AS course_id,c.title AS course_title,
     m.title AS module_title,s.due_at,s.last_reviewed_at,s.revision_attempts,s.last_outcome,
     count(*) OVER()::integer AS total_due_count
    FROM learner_lesson_revision_schedule s
    JOIN lessons l ON l.id=s.lesson_id AND l.status='published'
      AND l.current_published_version_id=s.lesson_version_id
    JOIN lesson_versions lv ON lv.id=s.lesson_version_id AND lv.lesson_id=l.id AND lv.status='published'
    JOIN modules m ON m.id=l.module_id
    JOIN courses c ON c.id=s.course_id AND c.id=m.course_id AND c.status='published'
      AND c.learning_direction=s.learning_direction
    WHERE s.user_id=$1 AND s.learning_direction=$2 AND s.due_at<=now()
      AND ($2<>'ml_to_en' OR lv.educator_review_status='approved')
    ORDER BY s.due_at ASC,l.title ASC
    LIMIT 30`,
   [learner.id,direction]
  );
  return {
   learning_direction:direction,
   due_count:result.rows[0]?.total_due_count??0,
   revisions:result.rows.map(item=>({
    lesson_id:item.lesson_id,lesson_title:item.lesson_title,course_id:item.course_id,
    course_title:item.course_title,module_title:item.module_title,due_at:item.due_at,
    last_reviewed_at:item.last_reviewed_at,revision_attempts:item.revision_attempts,last_outcome:item.last_outcome
   }))
  };
 });
}
