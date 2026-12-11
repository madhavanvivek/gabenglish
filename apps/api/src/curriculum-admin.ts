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

 const listeningReviewerRoles=["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"] as const;
 app.get("/api/v1/admin/educator/curriculum/listening-scripts/review-queue",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return error(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  const permitted=admin.roles.filter(role=>listeningReviewerRoles.includes(role as typeof listeningReviewerRoles[number]));
  if(!admin.roles.includes("superadmin")&&permitted.length===0)return error(reply,request.id,403,"LISTENING_REVIEW_ROLE_REQUIRED","A listening-script editorial reviewer role is required.");
  const query=z.object({status:z.enum(["pending","in_review","changes_requested","approved"]).optional(),limit:z.coerce.number().int().min(1).max(100).default(50),offset:z.coerce.number().int().min(0).max(100000).default(0)}).strict().safeParse(request.query);
  if(!query.success)return error(reply,request.id,400,"VALIDATION_ERROR","Check the listening-script review filters.");
  const roles=admin.roles.includes("superadmin")?[...listeningReviewerRoles]:permitted;
  const [scripts,total]=await Promise.all([
   pool.query(
    `SELECT s.id,s.lesson_id,s.title,s.source_version,s.content,s.updated_at
     FROM stage_one_listening_scripts s
     WHERE EXISTS(SELECT 1 FROM stage_one_listening_script_reviews r
       WHERE r.listening_script_id=s.id AND r.reviewer_role=ANY($1::text[])
         AND ($2::text IS NULL OR r.status=$2))
     ORDER BY s.lesson_id,s.title,s.id LIMIT $3 OFFSET $4`,
    [roles,query.data.status??null,query.data.limit,query.data.offset]
   ),
   pool.query<{count:string}>(
    `SELECT count(*)::text AS count FROM stage_one_listening_scripts s
     WHERE EXISTS(SELECT 1 FROM stage_one_listening_script_reviews r
       WHERE r.listening_script_id=s.id AND r.reviewer_role=ANY($1::text[])
         AND ($2::text IS NULL OR r.status=$2))`,
    [roles,query.data.status??null]
   )
  ]);
  const ids=scripts.rows.map((item:any)=>item.id);
  const reviews=ids.length?await pool.query(
   `SELECT r.listening_script_id,r.reviewer_role,r.status,
      CASE WHEN r.reviewer_role=ANY($2::text[]) THEN r.reviewed_at ELSE NULL END AS reviewed_at,
      CASE WHEN r.reviewer_role=ANY($2::text[]) THEN r.notes ELSE NULL END AS notes,
      CASE WHEN r.reviewer_role=ANY($2::text[]) THEN a.email_normalized ELSE NULL END AS reviewer_email
    FROM stage_one_listening_script_reviews r
    LEFT JOIN admin_accounts a ON a.id=r.reviewer_admin_account_id
    WHERE r.listening_script_id=ANY($1::text[])
    ORDER BY r.reviewer_role`,
   [ids,roles]
  ): {rows:[]};
  const byScript=new Map<string,any[]>();
  for(const review of reviews.rows){const current=byScript.get(review.listening_script_id)??[];current.push(review);byScript.set(review.listening_script_id,current);}
  const items=scripts.rows.map((item:any)=>{
   const signoffs=byScript.get(item.id)??[];
   return {...item,reviews:signoffs,approved:signoffs.length===listeningReviewerRoles.length&&signoffs.every(review=>review.status==="approved")};
  });
  return {items,total:Number(total.rows[0]?.count??0),limit:query.data.limit,offset:query.data.offset,reviewer_roles:roles,approval_policy:"All three assigned editorial roles must approve the script. Audio QA remains a separate check after recording."};
 });
 app.post("/api/v1/admin/educator/curriculum/listening-scripts/:scriptId/reviews/:role",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return error(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  const params=z.object({scriptId:z.string().min(1).max(160),role:z.enum(listeningReviewerRoles)}).safeParse(request.params);
  if(!params.success)return error(reply,request.id,404,"LISTENING_SCRIPT_REVIEW_NOT_FOUND","The listening-script review was not found.");
  const {scriptId,role}=params.data;
  if(!admin.roles.includes(role))return error(reply,request.id,403,"LISTENING_REVIEW_ROLE_REQUIRED","Your administrator account is not assigned to this editorial role.");
  const body=z.object({status:z.enum(["in_review","changes_requested","approved"]),notes:z.string().trim().max(2000).optional()}).strict().superRefine((value,ctx)=>{
   if(value.status==="changes_requested"&&!value.notes)ctx.addIssue({code:z.ZodIssueCode.custom,path:["notes"],message:"A reason is required when requesting changes."});
  }).safeParse(request.body);
  if(!body.success)return error(reply,request.id,400,"VALIDATION_ERROR","Choose a review status and provide notes when requesting changes.");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   // Serialize sign-offs for one script so simultaneous final approvals observe each other.
   await client.query("SELECT pg_advisory_xact_lock(hashtext($1))",[scriptId]);
   const current=await client.query<{status:string}>(
    "SELECT status FROM stage_one_listening_script_reviews WHERE listening_script_id=$1 AND reviewer_role=$2 FOR UPDATE",
    [scriptId,role]
   );
   if(!current.rows[0]){await client.query("ROLLBACK");return error(reply,request.id,404,"LISTENING_SCRIPT_REVIEW_NOT_FOUND","The listening-script review was not found.");}
   if(current.rows[0].status==="approved"){await client.query("ROLLBACK");return error(reply,request.id,409,"LISTENING_SCRIPT_REVIEW_FINAL","This reviewer sign-off is final. Use a separately audited amendment process if correction is necessary.");}
   const saved=await client.query(
    `UPDATE stage_one_listening_script_reviews
     SET status=$3,reviewer_admin_account_id=$4,reviewed_at=now(),notes=$5,updated_at=now()
     WHERE listening_script_id=$1 AND reviewer_role=$2
     RETURNING listening_script_id,reviewer_role,status,reviewed_at,notes`,
    [scriptId,role,body.data.status,admin.id,body.data.notes??null]
   );
   const aggregate=await client.query<{approved_count:string;required_count:string}>(
    "SELECT count(*) FILTER (WHERE status='approved')::text AS approved_count,count(*)::text AS required_count FROM stage_one_listening_script_reviews WHERE listening_script_id=$1",
    [scriptId]
   );
   await client.query(
    "INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'curriculum.listening_script.reviewed','listening_script',$2,$3,$4::jsonb)",
    [admin.id,scriptId,request.id,JSON.stringify({reviewer_role:role,status:body.data.status,notes_present:Boolean(body.data.notes)})]
   );
   await client.query("COMMIT");
   const approved=Number(aggregate.rows[0]?.approved_count??0)===listeningReviewerRoles.length&&Number(aggregate.rows[0]?.required_count??0)===listeningReviewerRoles.length;
   return {review:saved.rows[0],script_approved:approved,published:false,message:approved?"All editorial sign-offs are complete. The script remains unpublished and awaits recording and audio QA.":"Listening-script editorial review saved. Recording remains blocked until all three editorial roles approve."};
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
   const course=await client.query<{id:string;status:string;learning_direction:string}>(
    "SELECT id,status,learning_direction FROM courses WHERE id=$1 FOR UPDATE",[courseId.data]
   );
   const target=course.rows[0];
   if(!target||target.status!=="draft"||target.learning_direction!=="ml_to_en"){
    await client.query("ROLLBACK");
    return error(reply,request.id,404,"COURSE_NOT_FOUND","The unpublished Malayalam-to-English course was not found.");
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


 // Read-only operational view: it reports database state without creating,
 // approving, uploading or exposing playable audio.
 app.get("/api/v1/admin/educator/curriculum/listening-scripts/recording-readiness",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return error(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  const readinessRoles=[...listeningReviewerRoles,"audio_qa"];
  if(!admin.roles.includes("superadmin")&&!admin.roles.some(role=>readinessRoles.includes(role as typeof readinessRoles[number])))return error(reply,request.id,403,"LISTENING_REVIEW_ROLE_REQUIRED","A listening editorial or audio QA role is required.");
  const result=await pool.query(
   `SELECT s.id AS listening_script_id,s.lesson_id,s.title,
     (SELECT count(*)::int FROM stage_one_listening_script_reviews r
       WHERE r.listening_script_id=s.id AND r.status='approved') AS approved_editorial_roles,
     (SELECT COALESCE(jsonb_object_agg(r.reviewer_role,r.status),'{}'::jsonb)
       FROM stage_one_listening_script_reviews r WHERE r.listening_script_id=s.id) AS editorial_reviews,
     (SELECT jsonb_agg(jsonb_build_object(
       'profile',p.profile,
       'status',COALESCE(a.status,'blocked_pending_script_approval'),
       'qa_status',COALESCE(a.qa_status,'not_started'),
       'has_object',a.object_key IS NOT NULL
      ) ORDER BY p.profile)
      FROM (VALUES ('natural_paced'::text),('slow_clear'::text)) p(profile)
      LEFT JOIN stage_one_listening_audio_assets a
       ON a.listening_script_id=s.id AND a.profile=p.profile) AS recording_slots
    FROM stage_one_listening_scripts s ORDER BY s.lesson_id,s.title,s.id`
  );
  const items=result.rows.map((row:any)=>({
   ...row,
   editorially_approved:Number(row.approved_editorial_roles)===3,
   recording_slots:row.recording_slots??[]
  }));
  return {
   items,
   total:items.length,
   release_policy:"This report is read-only. It does not approve scripts, create recordings, upload audio or grant learner playback.",
   learner_playback_enabled:false
  };
 });

}
