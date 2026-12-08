import type {FastifyInstance} from "fastify";
import type {Pool} from "pg";
import {z} from "zod";
import type {AppConfig} from "./config.js";
import {authenticateAdmin} from "./admin.js";

const filterSchema=z.object({
 status:z.enum(["pending","reviewed","revision_requested"]).optional(),
 limit:z.coerce.number().int().min(1).max(100).default(50),
 offset:z.coerce.number().int().min(0).max(100000).default(0)
}).strict();
export const speakingAttemptReviewSchema=z.object({
 decision:z.enum(["reviewed","revision_requested"]),
 feedback:z.string().trim().max(2000).optional()
}).strict().superRefine((value,ctx)=>{
 if(value.decision==="revision_requested"&&!value.feedback)ctx.addIssue({code:z.ZodIssueCode.custom,path:["feedback"],message:"Feedback is required when requesting a revision."});
});
function fail(reply:any,requestId:string,status:number,code:string,message:string){
 return reply.code(status).send({error:{code,message,request_id:requestId}});
}

/** Educator-only access to learner-confirmed transcripts. No scoring or progression is performed here. */
export async function registerSpeakingAttemptReviewRoutes(app:FastifyInstance,pool:Pool,config:AppConfig){
 const secret=config.AUTH_TOKEN_SECRET;
 const assignmentSchema=z.object({educator_account_id:z.string().uuid(),learner_user_id:z.string().uuid()}).strict();
 const assignmentOptionsSchema=z.object({q:z.string().trim().max(100).optional()}).strict();
 app.get("/api/v1/admin/educator/assignment-options",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return fail(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!admin.roles.includes("superadmin"))return fail(reply,request.id,403,"SUPERADMIN_REQUIRED","Only a superadmin can view educator assignment options.");
  const parsed=assignmentOptionsSchema.safeParse(request.query);
  if(!parsed.success)return fail(reply,request.id,400,"VALIDATION_ERROR","Search text must be 100 characters or fewer.");
  const search=parsed.data.q?.trim()??"";
  const [educators,learners]=await Promise.all([
   pool.query(
    `SELECT a.id,a.email_normalized AS email
     FROM admin_accounts a
     JOIN admin_account_roles ar ON ar.admin_account_id=a.id
     JOIN admin_roles r ON r.id=ar.admin_role_id AND r.code='educator'
     WHERE a.status='active' AND ($1='' OR a.email_normalized ILIKE '%'||$1||'%')
     ORDER BY a.email_normalized,a.id LIMIT 25`,
    [search]
   ),
   pool.query(
    `SELECT u.id,u.email_normalized AS email,p.display_name
     FROM users u LEFT JOIN user_profiles p ON p.user_id=u.id
     WHERE u.status='active' AND u.deleted_at IS NULL
       AND ($1='' OR u.email_normalized ILIKE '%'||$1||'%' OR p.display_name ILIKE '%'||$1||'%')
     ORDER BY COALESCE(p.display_name,u.email_normalized),u.id LIMIT 25`,
    [search]
   )
  ]);
  return {educators:educators.rows,learners:learners.rows,search};
 });
 app.get("/api/v1/admin/educator/assignments",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return fail(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!admin.roles.includes("superadmin"))return fail(reply,request.id,403,"SUPERADMIN_REQUIRED","Only a superadmin can manage educator learner assignments.");
  const result=await pool.query(
   `SELECT ea.id,ea.educator_account_id,educator.email_normalized AS educator_email,
     ea.learner_user_id,p.display_name AS learner_display_name,ea.assigned_at,
     assigner.email_normalized AS assigned_by_email
    FROM educator_learner_assignments ea
    JOIN admin_accounts educator ON educator.id=ea.educator_account_id
    JOIN admin_accounts assigner ON assigner.id=ea.assigned_by
    LEFT JOIN user_profiles p ON p.user_id=ea.learner_user_id
    WHERE ea.revoked_at IS NULL
    ORDER BY ea.assigned_at DESC,ea.id DESC LIMIT 100`
  );
  return {assignments:result.rows};
 });
 app.post("/api/v1/admin/educator/assignments",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return fail(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!admin.roles.includes("superadmin"))return fail(reply,request.id,403,"SUPERADMIN_REQUIRED","Only a superadmin can assign learners to educators.");
  const body=assignmentSchema.safeParse(request.body);
  if(!body.success)return fail(reply,request.id,400,"VALIDATION_ERROR","Choose a valid educator account and learner account.");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const educator=await client.query(
    `SELECT a.id FROM admin_accounts a
     JOIN admin_account_roles ar ON ar.admin_account_id=a.id
     JOIN admin_roles r ON r.id=ar.admin_role_id AND r.code='educator'
     WHERE a.id=$1 AND a.status='active' FOR UPDATE OF a`,
    [body.data.educator_account_id]
   );
   if(!educator.rows[0]){
    await client.query("ROLLBACK");
    return fail(reply,request.id,404,"EDUCATOR_ACCOUNT_NOT_FOUND","The active educator account was not found.");
   }
   const learner=await client.query(
    "SELECT id FROM users WHERE id=$1 AND status='active' AND deleted_at IS NULL FOR UPDATE",
    [body.data.learner_user_id]
   );
   if(!learner.rows[0]){
    await client.query("ROLLBACK");
    return fail(reply,request.id,404,"LEARNER_ACCOUNT_NOT_FOUND","The active learner account was not found.");
   }
   const inserted=await client.query(
    `INSERT INTO educator_learner_assignments(educator_account_id,learner_user_id,assigned_by)
     VALUES($1,$2,$3)
     ON CONFLICT (educator_account_id,learner_user_id) WHERE revoked_at IS NULL DO NOTHING
     RETURNING id,educator_account_id,learner_user_id,assigned_at`,
    [body.data.educator_account_id,body.data.learner_user_id,admin.id]
   );
   const assignment=inserted.rows[0]??(await client.query(
    "SELECT id,educator_account_id,learner_user_id,assigned_at FROM educator_learner_assignments WHERE educator_account_id=$1 AND learner_user_id=$2 AND revoked_at IS NULL",
    [body.data.educator_account_id,body.data.learner_user_id]
   )).rows[0];
   if(inserted.rows[0]){
    await client.query(
     "INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'educator.learner.assigned','educator_learner_assignment',$2,$3,'{}'::jsonb)",
     [admin.id,assignment.id,request.id]
    );
   }
   await client.query("COMMIT");
   return reply.code(inserted.rows[0]?201:200).send({assignment});
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 });
 app.delete("/api/v1/admin/educator/assignments/:assignmentId",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return fail(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!admin.roles.includes("superadmin"))return fail(reply,request.id,403,"SUPERADMIN_REQUIRED","Only a superadmin can revoke educator learner assignments.");
  const id=z.string().uuid().safeParse((request.params as {assignmentId?:string}).assignmentId);
  if(!id.success)return fail(reply,request.id,404,"EDUCATOR_ASSIGNMENT_NOT_FOUND","The educator assignment was not found.");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const revoked=await client.query(
    "UPDATE educator_learner_assignments SET revoked_at=now(),revoked_by=$2 WHERE id=$1 AND revoked_at IS NULL RETURNING id",
    [id.data,admin.id]
   );
   if(!revoked.rows[0]){
    await client.query("ROLLBACK");
    return fail(reply,request.id,404,"EDUCATOR_ASSIGNMENT_NOT_FOUND","The active educator assignment was not found.");
   }
   await client.query(
    "INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'educator.learner.assignment_revoked','educator_learner_assignment',$2,$3,'{}'::jsonb)",
    [admin.id,id.data,request.id]
   );
   await client.query("COMMIT");
   return {assignment_id:id.data,revoked:true};
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 });

 app.get("/api/v1/admin/educator/speaking-attempts",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return fail(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!admin.roles.includes("educator")&&!admin.roles.includes("superadmin"))return fail(reply,request.id,403,"EDUCATOR_ROLE_REQUIRED","An educator reviewer role is required.");
  const parsed=filterSchema.safeParse(request.query);
  if(!parsed.success)return fail(reply,request.id,400,"VALIDATION_ERROR","Check the speaking-attempt review filters.");
  const assignmentScope=admin.roles.includes("superadmin")?"":" AND EXISTS (SELECT 1 FROM educator_learner_assignments ea WHERE ea.educator_account_id=$4 AND ea.learner_user_id=a.user_id AND ea.revoked_at IS NULL)";
  const countAssignmentScope=admin.roles.includes("superadmin")?"":" AND EXISTS (SELECT 1 FROM educator_learner_assignments ea WHERE ea.educator_account_id=$2 AND ea.learner_user_id=a.user_id AND ea.revoked_at IS NULL)";
  const [items,total]=await Promise.all([
   pool.query(
    `SELECT a.id AS attempt_id,a.user_id,a.lesson_id,a.lesson_version_id,a.learning_direction,
      a.response_text,a.evidence_tags,a.submitted_at,a.review_status,a.review_feedback,
      a.reviewed_at,reviewer.email_normalized AS reviewer_email,
      p.display_name AS learner_display_name,l.title AS lesson_title,l.slug AS lesson_slug,
      c.code AS course_code,c.title AS course_title,lv.version_number
     FROM learner_lesson_speaking_attempts a
     JOIN lessons l ON l.id=a.lesson_id
     JOIN lesson_versions lv ON lv.id=a.lesson_version_id AND lv.lesson_id=a.lesson_id
     JOIN modules m ON m.id=l.module_id JOIN courses c ON c.id=m.course_id
     LEFT JOIN user_profiles p ON p.user_id=a.user_id
     LEFT JOIN admin_accounts reviewer ON reviewer.id=a.reviewed_by
     WHERE a.review_status=COALESCE($1,a.review_status)${assignmentScope}
     ORDER BY CASE a.review_status WHEN 'pending' THEN 0 ELSE 1 END,a.submitted_at,a.id
     LIMIT $2 OFFSET $3`,
    admin.roles.includes("superadmin")
     ?[parsed.data.status??null,parsed.data.limit,parsed.data.offset]
     :[parsed.data.status??null,parsed.data.limit,parsed.data.offset,admin.id]
   ),
   pool.query<{count:string}>(
    `SELECT count(*)::text AS count FROM learner_lesson_speaking_attempts a WHERE a.review_status=COALESCE($1,a.review_status)${countAssignmentScope}`,
    admin.roles.includes("superadmin")?[parsed.data.status??null]:[parsed.data.status??null,admin.id]
   )
  ]);
  return {
   items:items.rows.map(row=>({
    ...row,
    // Transcript is visible only through this authenticated educator route.
    review_policy:"Assess the observable evidence in the learner's response. Do not infer mastery or award lesson progress."
   })),
   total:Number(total.rows[0]?.count??0),limit:parsed.data.limit,offset:parsed.data.offset
  };
 });

 app.post("/api/v1/admin/educator/speaking-attempts/:attemptId/review",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return fail(reply,request.id,401,"ADMIN_UNAUTHENTICATED","Please sign in again.");
  if(!admin.roles.includes("educator")&&!admin.roles.includes("superadmin"))return fail(reply,request.id,403,"EDUCATOR_ROLE_REQUIRED","An educator reviewer role is required.");
  const attemptId=z.string().uuid().safeParse((request.params as {attemptId?:string}).attemptId);
  if(!attemptId.success)return fail(reply,request.id,404,"SPEAKING_ATTEMPT_NOT_FOUND","The speaking attempt was not found.");
  const body=speakingAttemptReviewSchema.safeParse(request.body);
  if(!body.success)return fail(reply,request.id,400,"VALIDATION_ERROR","Choose a review outcome and provide feedback when requesting a revision.");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const current=await client.query<{id:string;review_status:string}>(
    `SELECT a.id,a.review_status FROM learner_lesson_speaking_attempts a
     WHERE a.id=$1 AND (
      $2::boolean OR EXISTS (
       SELECT 1 FROM educator_learner_assignments ea
       WHERE ea.educator_account_id=$3 AND ea.learner_user_id=a.user_id AND ea.revoked_at IS NULL
      )
     ) FOR UPDATE OF a`,
    [attemptId.data,admin.roles.includes("superadmin"),admin.id]
   );
   const row=current.rows[0];
   if(!row){await client.query("ROLLBACK");return fail(reply,request.id,404,"SPEAKING_ATTEMPT_NOT_FOUND","The speaking attempt was not found.");}
   if(row.review_status!=="pending"){
    await client.query("ROLLBACK");
    return fail(reply,request.id,409,"SPEAKING_ATTEMPT_ALREADY_REVIEWED","This speaking attempt already has a review. A new learner attempt is required for another review.");
   }
   const saved=await client.query(
    `UPDATE learner_lesson_speaking_attempts SET review_status=$2,review_feedback=$3,reviewed_by=$4,reviewed_at=now()
     WHERE id=$1 RETURNING id,review_status,review_feedback,reviewed_by,reviewed_at`,
    [attemptId.data,body.data.decision,body.data.feedback??null,admin.id]
   );
   await client.query(
    "INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'learning.speaking_attempt.reviewed','learner_speaking_attempt',$2,$3,$4::jsonb)",
    [admin.id,attemptId.data,request.id,JSON.stringify({decision:body.data.decision,feedback_present:Boolean(body.data.feedback)})]
   );
   await client.query("COMMIT");
   return {attempt:saved.rows[0],progression_decision:"not_made",message:"Speaking-attempt review saved. No score, lesson completion, mastery or certification was changed."};
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 });
}
