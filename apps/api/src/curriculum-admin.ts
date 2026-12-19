import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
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
const stageOneSpeakingAlignmentRegisterPath=fileURLToPath(new URL("../../../content/review/stage-one-speaking-alignment-register.json",import.meta.url));
const requiredSpeakingAlignmentReviewerRoles=["kerala_malayalam_editor","english_language_editor","learning_designer"] as const;

export function validateStageOneSpeakingAlignmentForPublication(register:unknown){
 if(!register||typeof register!=="object"||Array.isArray(register))return {ok:false as const,reason:"The Stage 1 speaking alignment review register is unavailable."};
 const value=register as Record<string,any>;
 if(value.policy?.learner_publication_blocked_until_all_findings_approved!==true)return {ok:false as const,reason:"The Stage 1 speaking alignment publication policy is not enabled."};
 if(!Array.isArray(value.findings)||value.findings.length===0)return {ok:false as const,reason:"The Stage 1 speaking alignment register has no review findings."};
 const findings=value.findings as Array<Record<string,any>>;
 for(const finding of findings){
  if(finding?.status!=="approved"||finding?.decision!=="approved")return {ok:false as const,reason:"All Stage 1 speaking alignment findings require approval before publication."};
  for(const role of requiredSpeakingAlignmentReviewerRoles){
   const review=finding.reviewers?.[role];
   const timestamp=typeof review?.reviewed_at==="string"?review.reviewed_at:"";
   const timezoneQualifiedIso=/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?(?:Z|[+-](?:0\\d|1[0-4]):[0-5]\\d)$/u.test(timestamp);
   if(review?.status!=="approved"||typeof review.reviewer!=="string"||!review.reviewer.trim()||!timezoneQualifiedIso||!Number.isFinite(Date.parse(timestamp))){
    return {ok:false as const,reason:"Every Stage 1 speaking alignment finding requires named, timestamped sign-off from all three reviewer roles."};
   }
  }
 }
 if(value.summary?.finding_count!==findings.length||value.summary?.approved_findings!==findings.length)return {ok:false as const,reason:"The Stage 1 speaking alignment review summary is inconsistent."};
 return {ok:true as const};
}

async function readStageOneSpeakingAlignmentPublicationGate(){
 try{
  const register=JSON.parse(await readFile(stageOneSpeakingAlignmentRegisterPath,"utf8"));
  return validateStageOneSpeakingAlignmentForPublication(register);
 }catch{
  return {ok:false as const,reason:"The Stage 1 speaking alignment review register could not be loaded; publication is blocked."};
 }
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

 app.get("/api/v1/admin/curriculum/publishable-courses",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return error(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!admin.roles.includes("superadmin"))return error(reply,request.id,403,"SUPERADMIN_REQUIRED","Only a superadmin can inspect curriculum publication readiness.");
  const result=await pool.query<{course_id:string;course_code:string;course_title:string;lesson_id:string|null;lesson_title:string|null;version_id:string|null;version_status:string|null;educator_review_status:string|null;content:unknown|null;has_published_version:boolean}>(
   `SELECT c.id AS course_id,c.code AS course_code,c.title AS course_title,l.id AS lesson_id,l.title AS lesson_title,
     lv.id AS version_id,lv.status AS version_status,lv.educator_review_status,lv.content,
     EXISTS(SELECT 1 FROM lesson_versions previous WHERE previous.lesson_id=l.id AND previous.status='published') AS has_published_version
    FROM courses c JOIN modules m ON m.course_id=c.id
    LEFT JOIN lessons l ON l.module_id=m.id
    LEFT JOIN LATERAL (SELECT id,status,educator_review_status,content,version_number FROM lesson_versions
      WHERE lesson_id=l.id ORDER BY version_number DESC LIMIT 1) lv ON true
    WHERE c.status='draft' AND c.learning_direction='ml_to_en'
    ORDER BY c.sort_order,m.sort_order,l.sort_order`
  );
  const courses=new Map<string,{id:string;code:string;title:string;lesson_count:number;approved_count:number;publishable:boolean;blockers:string[]}>();
  for(const row of result.rows){
   let course=courses.get(row.course_id);
   if(!course){course={id:row.course_id,code:row.course_code,title:row.course_title,lesson_count:0,approved_count:0,publishable:true,blockers:[]};courses.set(row.course_id,course);}
   if(!row.lesson_id)continue;
   course.lesson_count++;
   const valid=row.version_id&&row.version_status==="draft"&&row.educator_review_status==="approved"&&!row.has_published_version&&validateCurriculumVersionForApproval(row.content).ok;
   if(valid)course.approved_count++;
   else{course.publishable=false;course.blockers.push(row.lesson_title??"A lesson is missing");}
  }
  for(const course of courses.values())if(course.lesson_count===0)course.publishable=false;
  const stageOneCourse=courses.get([...courses.values()].find(course=>course.code==="ml-en-stage1-starter")?.id??"");
  if(stageOneCourse){
   const alignmentGate=await readStageOneSpeakingAlignmentPublicationGate();
   if(!alignmentGate.ok){stageOneCourse.publishable=false;stageOneCourse.blockers.push(alignmentGate.reason);}
  }
  return {courses:[...courses.values()]};
 });
 app.post("/api/v1/admin/curriculum/courses/:courseId/publish",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return error(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!admin.roles.includes("superadmin"))return error(reply,request.id,403,"SUPERADMIN_REQUIRED","Only a superadmin can publish an approved curriculum course.");
  const courseId=versionIdSchema.safeParse((request.params as {courseId?:string}).courseId);
  if(!courseId.success)return error(reply,request.id,404,"COURSE_NOT_FOUND","The draft course was not found.");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const course=await client.query<{id:string;code:string;status:string;learning_direction:string}>(
    "SELECT id,code,status,learning_direction FROM courses WHERE id=$1 FOR UPDATE",[courseId.data]
   );
   const target=course.rows[0];
   if(!target||target.status!=="draft"||target.learning_direction!=="ml_to_en"){
    await client.query("ROLLBACK");
    return error(reply,request.id,404,"COURSE_NOT_FOUND","The unpublished Malayalam-to-English course was not found.");
   }
   if(target.code==="ml-en-stage1-starter"){
    const alignmentGate=await readStageOneSpeakingAlignmentPublicationGate();
    if(!alignmentGate.ok){
     await client.query("ROLLBACK");
     return error(reply,request.id,409,"STAGE1_ALIGNMENT_REVIEW_PENDING",alignmentGate.reason);
    }
   }
   const versions=await client.query<{lesson_id:string;lesson_status:string;version_id:string;version_status:string;educator_review_status:string;content:unknown}>(
    `SELECT l.id AS lesson_id,l.status AS lesson_status,lv.id AS version_id,lv.status AS version_status,
      lv.educator_review_status,lv.content
     FROM modules m JOIN lessons l ON l.module_id=m.id
     JOIN LATERAL (SELECT id,status,educator_review_status,content,version_number FROM lesson_versions
       WHERE lesson_id=l.id ORDER BY version_number DESC LIMIT 1) lv ON true
     WHERE m.course_id=$1 ORDER BY m.sort_order,l.sort_order
     FOR UPDATE OF l`,
    [courseId.data]
   );
   if(versions.rows.length===0){
    await client.query("ROLLBACK");
    return error(reply,request.id,409,"CURRICULUM_EMPTY","Add at least one lesson before publishing this course.");
   }
   const invalid=versions.rows.find(row=>row.lesson_status!=="draft"||row.version_status!=="draft"||row.educator_review_status!=="approved"||!validateCurriculumVersionForApproval(row.content).ok);
   if(invalid){
    await client.query("ROLLBACK");
    return error(reply,request.id,409,"CURRICULUM_NOT_APPROVED","Every lesson must have a valid, draft version with final educator approval before course publication.");
   }
   const alreadyPublished=await client.query(
    `SELECT 1 FROM modules m JOIN lessons l ON l.module_id=m.id
     WHERE m.course_id=$1 AND (l.current_published_version_id IS NOT NULL OR EXISTS(
      SELECT 1 FROM lesson_versions old WHERE old.lesson_id=l.id AND old.status='published')) LIMIT 1`,
    [courseId.data]
   );
   if(alreadyPublished.rows.length){
    await client.query("ROLLBACK");
    return error(reply,request.id,409,"CURRICULUM_ALREADY_PUBLISHED","This course contains a previously published lesson version and needs a new release workflow.");
   }
   for(const row of versions.rows){
    await client.query("UPDATE lesson_versions SET status='published',published_at=now() WHERE id=$1",[row.version_id]);
    await client.query("UPDATE lessons SET status='published',current_published_version_id=$2 WHERE id=$1",[row.lesson_id,row.version_id]);
   }
   await client.query("UPDATE courses SET status='published' WHERE id=$1",[courseId.data]);
   await client.query(
    "INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'curriculum.course.published','course',$2,$3,$4::jsonb)",
    [admin.id,courseId.data,request.id,JSON.stringify({lesson_count:versions.rows.length,learning_direction:"ml_to_en"})]
   );
   await client.query("COMMIT");
   return {course_id:courseId.data,status:"published",published_lessons:versions.rows.length,publication_policy:"All lessons were published atomically after final educator approval."};
  }catch(errorValue){await client.query("ROLLBACK");throw errorValue;}finally{client.release();}
 });

}
