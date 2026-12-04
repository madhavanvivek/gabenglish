import type {FastifyInstance} from "fastify";
import type {Pool} from "pg";
import {z} from "zod";
import {authoredExerciseSchema,learnerLessonContentSchema} from "@gabenglish/contracts";
import type {AppConfig} from "./config.js";
import {authenticateAdmin} from "./admin.js";

const versionIdSchema=z.string().uuid();
const reviewSchema=z.object({
 decision:z.enum(["in_review","approved","rejected"]),
 notes:z.string().trim().max(2000).optional()
}).strict().superRefine((value,ctx)=>{
 if(value.decision==="rejected"&&!value.notes)ctx.addIssue({code:z.ZodIssueCode.custom,path:["notes"],message:"A reason is required when rejecting lesson content."});
});

function error(reply:any,requestId:string,status:number,code:string,message:string){
 return reply.code(status).send({error:{code,message,request_id:requestId}});
}
export function validateCurriculumVersionForApproval(content:unknown){
 const parsed=learnerLessonContentSchema.safeParse(content);
 if(!parsed.success)return {ok:false,reason:"The lesson content does not match the learner-safe lesson schema."};
 const exercises=(content as {blocks:Array<Record<string,unknown>>}).blocks.filter(block=>block.type==="exercise");
 if(exercises.length===0)return {ok:false,reason:"At least one guided exercise is required before educator approval."};
 for(const exercise of exercises){
  const authored=authoredExerciseSchema.safeParse(exercise);
  if(!authored.success)return {ok:false,reason:"Every exercise needs a valid answer key and feedback before educator approval."};
 }
 return {ok:true as const};
}

export async function registerCurriculumAdminRoutes(app:FastifyInstance,pool:Pool,config:AppConfig){
 const secret=config.AUTH_TOKEN_SECRET;
 app.get("/api/v1/admin/educator/curriculum/review-queue",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return error(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!admin.roles.includes("educator")&&!admin.roles.includes("superadmin"))return error(reply,request.id,403,"EDUCATOR_ROLE_REQUIRED","An educator reviewer role is required.");
  const query=z.object({status:z.enum(["not_reviewed","in_review","approved","rejected"]).optional(),limit:z.coerce.number().int().min(1).max(100).default(50),offset:z.coerce.number().int().min(0).max(100000).default(0)}).strict().safeParse(request.query);
  if(!query.success)return error(reply,request.id,400,"VALIDATION_ERROR","Check the curriculum review filters.");
  const [items,total]=await Promise.all([
   pool.query(
    `SELECT c.code AS course_code,c.title AS course_title,l.id AS lesson_id,l.slug,l.title AS lesson_title,
      lv.id AS lesson_version_id,lv.version_number,lv.content,lv.educator_review_status,lv.educator_reviewed_by,
      lv.educator_reviewed_at,lv.educator_review_notes,lv.created_at
     FROM lesson_versions lv JOIN lessons l ON l.id=lv.lesson_id
     JOIN modules m ON m.id=l.module_id JOIN courses c ON c.id=m.course_id
     WHERE c.learning_direction='ml_to_en' AND lv.status='draft' AND l.status='draft' AND c.status='draft'
       AND lv.educator_review_status=ANY($1::text[])
     ORDER BY CASE lv.educator_review_status WHEN 'not_reviewed' THEN 0 WHEN 'in_review' THEN 1 ELSE 2 END,lv.created_at,l.sort_order
     LIMIT $2 OFFSET $3`,
    [query.data.status?[query.data.status]:["not_reviewed","in_review"],query.data.limit,query.data.offset]
   ),
   pool.query<{count:string}>(`SELECT count(*)::text AS count FROM lesson_versions lv JOIN lessons l ON l.id=lv.lesson_id JOIN modules m ON m.id=l.module_id JOIN courses c ON c.id=m.course_id WHERE c.learning_direction='ml_to_en' AND lv.status='draft' AND l.status='draft' AND c.status='draft' AND lv.educator_review_status=ANY($1::text[])`,[query.data.status?[query.data.status]:["not_reviewed","in_review"]])
  ]);
  return {items:items.rows,total:Number(total.rows[0]?.count??0),limit:query.data.limit,offset:query.data.offset,publication_policy:"Review approval does not publish a course, lesson or lesson version."};
 });
 app.post("/api/v1/admin/educator/curriculum/lesson-versions/:versionId/review",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return error(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!admin.roles.includes("educator")&&!admin.roles.includes("superadmin"))return error(reply,request.id,403,"EDUCATOR_ROLE_REQUIRED","An educator reviewer role is required.");
  const versionId=versionIdSchema.safeParse((request.params as {versionId?:string}).versionId);
  if(!versionId.success)return error(reply,request.id,404,"LESSON_VERSION_NOT_FOUND","The draft lesson version was not found.");
  const body=reviewSchema.safeParse(request.body);
  if(!body.success)return error(reply,request.id,400,"VALIDATION_ERROR","Choose a review decision and provide any required notes.");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const current=await client.query<{id:string;content:unknown;educator_review_status:string}>(
    `SELECT lv.id,lv.content,lv.educator_review_status FROM lesson_versions lv
     JOIN lessons l ON l.id=lv.lesson_id JOIN modules m ON m.id=l.module_id JOIN courses c ON c.id=m.course_id
     WHERE lv.id=$1 AND lv.status='draft' AND l.status='draft' AND c.status='draft' AND c.learning_direction='ml_to_en'
     FOR UPDATE OF lv,l,c`,
    [versionId.data]
   );
   const row=current.rows[0];
   if(!row){await client.query("ROLLBACK");return error(reply,request.id,404,"LESSON_VERSION_NOT_FOUND","The draft lesson version was not found.");}
   if(row.educator_review_status==="approved"||row.educator_review_status==="rejected"){
    await client.query("ROLLBACK");return error(reply,request.id,409,"CURRICULUM_REVIEW_FINAL","This lesson version already has a final educator review. Create a new version to request another review.");
   }
   if(body.data.decision==="approved"){
    const validation=validateCurriculumVersionForApproval(row.content);
    if(!validation.ok){await client.query("ROLLBACK");return error(reply,request.id,409,"CURRICULUM_CONTENT_NOT_READY",validation.reason);}
   }
   const saved=await client.query(
    `UPDATE lesson_versions SET educator_review_status=$2,
      educator_reviewed_by=CASE WHEN $2='in_review' THEN NULL ELSE $3 END,
      educator_reviewed_at=CASE WHEN $2='in_review' THEN NULL ELSE now() END,
      educator_review_notes=$4
     WHERE id=$1 RETURNING id,lesson_id,version_number,educator_review_status,educator_reviewed_by,educator_reviewed_at,educator_review_notes`,
    [versionId.data,body.data.decision,admin.email_normalized,body.data.notes??null]
   );
   await client.query(
    "INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'curriculum.lesson.reviewed','lesson_version',$2,$3,$4::jsonb)",
    [admin.id,versionId.data,request.id,JSON.stringify({decision:body.data.decision,notes_present:Boolean(body.data.notes)})]
   );
   await client.query("COMMIT");
   return {lesson_version:saved.rows[0],published:false,message:"Curriculum review saved. The lesson remains a draft and is not available to learners."};
  }catch(errorValue){await client.query("ROLLBACK");throw errorValue;}finally{client.release();}
 });
}
