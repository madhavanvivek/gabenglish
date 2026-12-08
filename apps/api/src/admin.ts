import {createHash,createHmac,randomBytes,scrypt as scryptCallback,timingSafeEqual} from "node:crypto";
import type {FastifyInstance,FastifyRequest} from "fastify";
import type {Pool} from "pg";
import {z} from "zod";
import type {AppConfig} from "./config.js";
import {evaluateStageOneAssessment} from "./stage-one-assessment.js";

const ADMIN_SESSION_TTL_DAYS=8;
type AdminClaims={sub:string;sid:string;exp:number;iss:"gabenglish-admin";aud:"gabenglish-console"};
type AdminAccount={id:string;email_normalized:string;password_hash:string|null;status:"invited"|"active"|"suspended";failed_login_attempts:number;locked_until:Date|null};
type AdminIdentity={id:string;email_normalized:string;roles:string[]};

function digest(value:string){return createHash("sha256").update(value).digest("hex");}
function signAdminToken(adminId:string,sessionId:string,secret:string){
 const payload=Buffer.from(JSON.stringify({sub:adminId,sid:sessionId,exp:Math.floor(Date.now()/1000)+ADMIN_SESSION_TTL_DAYS*86400,iss:"gabenglish-admin",aud:"gabenglish-console"} satisfies AdminClaims)).toString("base64url");
 return payload+"."+createHmac("sha256",secret).update(payload).digest("base64url");
}
function verifyAdminToken(token:string,secret:string):AdminClaims|undefined{
 const parts=token.split(".");if(parts.length!==2)return;
 const expected=createHmac("sha256",secret).update(parts[0]!).digest();
 let supplied:Buffer;try{supplied=Buffer.from(parts[1]!,"base64url");}catch{return;}
 if(expected.length!==supplied.length||!timingSafeEqual(expected,supplied))return;
 try{
  const claims=JSON.parse(Buffer.from(parts[0]!,"base64url").toString("utf8")) as AdminClaims;
  if(typeof claims.sub!=="string"||typeof claims.sid!=="string"||!Number.isInteger(claims.exp)||claims.exp<=Math.floor(Date.now()/1000)||claims.iss!=="gabenglish-admin"||claims.aud!=="gabenglish-console")return;
  return claims;
 }catch{return;}
}
function deriveKey(password:string,salt:Buffer,length:number,options:{N:number;r:number;p:number;maxmem:number}){
 return new Promise<Buffer>((resolve,reject)=>scryptCallback(password,salt,length,options,(error,key)=>error?reject(error):resolve(key as Buffer)));
}
async function verifyAdminPassword(password:string,encoded:string|null){
 if(!encoded)return false;
 const parts=encoded.split("$");
 if(parts.length!==6||parts[0]!=="scrypt")return false;
 const N=Number(parts[1]),r=Number(parts[2]),p=Number(parts[3]);
 if(!Number.isSafeInteger(N)||N<16384||N>32768||r!==8||p!==1)return false;
 try{
  const expected=Buffer.from(parts[5]!,"base64url");
  const actual=await deriveKey(password,Buffer.from(parts[4]!,"base64url"),expected.length,{N,r,p,maxmem:64*1024*1024});
  return expected.length===actual.length&&timingSafeEqual(expected,actual);
 }catch{return false;}
}
export async function authenticateAdmin(request:FastifyRequest,pool:Pool,secret:string):Promise<AdminIdentity|undefined>{
 const header=request.headers.authorization;if(!header?.startsWith("Bearer "))return;
 const claims=verifyAdminToken(header.slice(7),secret);if(!claims)return;
 const touched=await pool.query<{admin_account_id:string}>(
  "UPDATE admin_sessions SET last_seen_at=now() WHERE admin_account_id=$1 AND id=$2 AND token_hash=$3 AND revoked_at IS NULL AND expires_at>now() AND last_seen_at>now()-interval '30 minutes' RETURNING admin_account_id",
  [claims.sub,claims.sid,digest(header.slice(7))]
 );
 if(!touched.rows[0])return;
 const result=await pool.query<AdminIdentity>(
  "SELECT a.id,a.email_normalized,array_agg(r.code) FILTER (WHERE r.code IS NOT NULL) AS roles FROM admin_accounts a LEFT JOIN admin_account_roles ar ON ar.admin_account_id=a.id LEFT JOIN admin_roles r ON r.id=ar.admin_role_id WHERE a.id=$1 AND a.status='active' GROUP BY a.id,a.email_normalized",
  [claims.sub]
 );
 return result.rows[0];
}
const offerPatchSchema=z.object({
 discount_basis_points:z.number().int().min(0).max(9999),
 enabled:z.boolean(),
 starts_at:z.string().datetime({offset:true}).nullable(),
 ends_at:z.string().datetime({offset:true}).nullable()
}).strict().superRefine((value,ctx)=>{
 if(value.starts_at&&value.ends_at&&new Date(value.ends_at)<=new Date(value.starts_at))ctx.addIssue({code:"custom",path:["ends_at"],message:"Offer end must be later than offer start."});
});

export async function registerAdminRoutes(app:FastifyInstance,pool:Pool,config:AppConfig){
 const secret=config.AUTH_TOKEN_SECRET;
 app.post("/api/v1/admin/auth/login",async(request,reply)=>{
  const parsed=z.object({email:z.string().email().max(254),password:z.string().min(1).max(128)}).strict().safeParse(request.body);
  if(!parsed.success)return reply.code(400).send({error:{code:"VALIDATION_ERROR",message:"Enter your administrator email and password.",request_id:request.id}});
  const email=parsed.data.email.trim().toLowerCase();
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const found=await client.query<AdminAccount>("SELECT id,email_normalized,password_hash,status,failed_login_attempts,locked_until FROM admin_accounts WHERE email_normalized=$1 FOR UPDATE",[email]);
   const admin=found.rows[0];
   const currentlyLocked=admin?.locked_until&&new Date(admin.locked_until).getTime()>Date.now();
   const valid=admin&&admin.status==="active"&&!currentlyLocked?await verifyAdminPassword(parsed.data.password,admin.password_hash):false;
   if(!valid){
    if(admin&&admin.status==="active"){
     const attempts=admin.failed_login_attempts+1;
     await client.query("UPDATE admin_accounts SET failed_login_attempts=$2,locked_until=CASE WHEN $2>=5 THEN now()+interval '15 minutes' ELSE locked_until END WHERE id=$1",[admin.id,attempts]);
    }
    await client.query("COMMIT");
    return reply.code(401).send({error:{code:"ADMIN_AUTHENTICATION_FAILED",message:"Administrator sign-in failed. Check your credentials or try again later.",request_id:request.id}});
   }
   if(!admin)throw new Error("ADMIN_ACCOUNT_UNAVAILABLE");
   const roles=await client.query<{code:string}>("SELECT r.code FROM admin_account_roles ar JOIN admin_roles r ON r.id=ar.admin_role_id WHERE ar.admin_account_id=$1",[admin.id]);
   if(!roles.rows.some(row=>row.code==="superadmin"||row.code==="educator")){
    await client.query("COMMIT");
    return reply.code(403).send({error:{code:"SUPERADMIN_REQUIRED",message:"This account is not authorised for administrative access.",request_id:request.id}});
   }
   await client.query("UPDATE admin_accounts SET failed_login_attempts=0,locked_until=NULL WHERE id=$1",[admin.id]);
   const session=await client.query<{id:string}>("INSERT INTO admin_sessions(admin_account_id,token_hash,expires_at) VALUES($1,$2,now()+($3||' days')::interval) RETURNING id",[admin.id,digest(randomBytes(32).toString("base64url")),String(ADMIN_SESSION_TTL_DAYS)]);
   const accessToken=signAdminToken(admin.id,session.rows[0]!.id,secret);
   await client.query("UPDATE admin_sessions SET token_hash=$2 WHERE id=$1",[session.rows[0]!.id,digest(accessToken)]);
   await client.query("INSERT INTO admin_audit_events(admin_account_id,action,resource_type,request_id,details_redacted) VALUES($1,'admin.login','admin_session',$2,'{}'::jsonb)",[admin.id,request.id]);
   await client.query("COMMIT");
   return {access_token:accessToken,token_type:"Bearer",expires_in:ADMIN_SESSION_TTL_DAYS*86400,admin:{id:admin.id,email:admin.email_normalized,roles:roles.rows.map(row=>row.code)}};
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 });
 app.post("/api/v1/admin/auth/logout",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return reply.code(401).send({error:{code:"ADMIN_UNAUTHENTICATED",message:"Please sign in again.",request_id:request.id}});
  const claims=verifyAdminToken(request.headers.authorization!.slice(7),secret)!;
  await pool.query("UPDATE admin_sessions SET revoked_at=now() WHERE id=$1 AND admin_account_id=$2 AND revoked_at IS NULL",[claims.sid,admin.id]);
  await pool.query("INSERT INTO admin_audit_events(admin_account_id,action,resource_type,request_id,details_redacted) VALUES($1,'admin.logout','admin_session',$2,'{}'::jsonb)",[admin.id,request.id]);
  return reply.code(204).send();
 });
 app.get("/api/v1/admin/sessions",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return reply.code(401).send({error:{code:"ADMIN_UNAUTHENTICATED",message:"Please sign in again.",request_id:request.id}});
  if(!admin.roles.includes("superadmin"))return reply.code(403).send({error:{code:"SUPERADMIN_REQUIRED",message:"Superadmin access is required.",request_id:request.id}});
  const query=z.object({limit:z.coerce.number().int().min(1).max(100).default(50),offset:z.coerce.number().int().min(0).max(100000).default(0)}).strict().safeParse(request.query);
  if(!query.success)return reply.code(400).send({error:{code:"VALIDATION_ERROR",message:"Check the session history filters.",request_id:request.id}});
  const claims=verifyAdminToken(request.headers.authorization!.slice(7),secret)!;
  const [sessions,total]=await Promise.all([
   pool.query("SELECT s.id,s.admin_account_id,a.email_normalized AS admin_email,s.created_at,s.expires_at,s.revoked_at,(s.id=$3) AS is_current FROM admin_sessions s JOIN admin_accounts a ON a.id=s.admin_account_id WHERE a.status='active' AND s.revoked_at IS NULL AND s.expires_at>now() AND s.last_seen_at>now()-interval '30 minutes' ORDER BY s.created_at DESC,s.id DESC LIMIT $1 OFFSET $2",[query.data.limit,query.data.offset,claims.sid]),
   pool.query<{count:string}>("SELECT count(*)::text AS count FROM admin_sessions s JOIN admin_accounts a ON a.id=s.admin_account_id WHERE a.status='active' AND s.revoked_at IS NULL AND s.expires_at>now() AND s.last_seen_at>now()-interval '30 minutes'")
  ]);
  return {sessions:sessions.rows,total:Number(total.rows[0]?.count??0),limit:query.data.limit,offset:query.data.offset};
 });
 app.delete("/api/v1/admin/sessions/:sessionId",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return reply.code(401).send({error:{code:"ADMIN_UNAUTHENTICATED",message:"Please sign in again.",request_id:request.id}});
  if(!admin.roles.includes("superadmin"))return reply.code(403).send({error:{code:"SUPERADMIN_REQUIRED",message:"Superadmin access is required.",request_id:request.id}});
  const parsed=z.string().uuid().safeParse((request.params as {sessionId?:string}).sessionId);
  if(!parsed.success)return reply.code(404).send({error:{code:"ADMIN_SESSION_NOT_FOUND",message:"The requested administrator session was not found.",request_id:request.id}});
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const revoked=await client.query<{id:string;admin_account_id:string}>("UPDATE admin_sessions SET revoked_at=now() WHERE id=$1 AND revoked_at IS NULL AND expires_at>now() RETURNING id,admin_account_id",[parsed.data]);
   if(!revoked.rows[0]){
    await client.query("ROLLBACK");
    return reply.code(404).send({error:{code:"ADMIN_SESSION_NOT_FOUND",message:"The requested administrator session was not found or is no longer active.",request_id:request.id}});
   }
   await client.query("INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'admin.session.revoked','admin_session',$2,$3,$4::jsonb)",[admin.id,revoked.rows[0].id,request.id,JSON.stringify({target_admin_account_id:revoked.rows[0].admin_account_id})]);
   await client.query("COMMIT");
   return reply.code(204).send();
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 });
 app.get("/api/v1/admin/subscription-offers",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return reply.code(401).send({error:{code:"ADMIN_UNAUTHENTICATED",message:"Please sign in again.",request_id:request.id}});
  if(!admin.roles.includes("superadmin"))return reply.code(403).send({error:{code:"SUPERADMIN_REQUIRED",message:"Superadmin access is required.",request_id:request.id}});
  const result=await pool.query("SELECT plan_code,currency,standard_amount_minor::text,discount_basis_points,enabled,starts_at,ends_at,version,updated_at FROM subscription_offer_rules ORDER BY CASE plan_code WHEN 'monthly' THEN 1 ELSE 2 END");
  return {offers:result.rows.map((row:any)=>({...row,standard_amount_minor:Number(row.standard_amount_minor),currency:String(row.currency).trim()}))};
 });
 app.get("/api/v1/admin/audit-events",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return reply.code(401).send({error:{code:"ADMIN_UNAUTHENTICATED",message:"Please sign in again.",request_id:request.id}});
  if(!admin.roles.includes("superadmin"))return reply.code(403).send({error:{code:"SUPERADMIN_REQUIRED",message:"Superadmin access is required.",request_id:request.id}});
  const query=z.object({
   limit:z.coerce.number().int().min(1).max(100).default(50),
   offset:z.coerce.number().int().min(0).max(100000).default(0),
   action:z.string().min(1).max(100).optional()
  }).strict().safeParse(request.query);
  if(!query.success)return reply.code(400).send({error:{code:"VALIDATION_ERROR",message:"Check the audit history filters.",request_id:request.id}});
  const [events,total]=await Promise.all([
   pool.query("SELECT id,action,resource_type,resource_id,request_id,details_redacted,created_at FROM admin_audit_events WHERE ($1::text IS NULL OR action=$1) ORDER BY created_at DESC,id DESC LIMIT $2 OFFSET $3",[query.data.action??null,query.data.limit,query.data.offset]),
   pool.query<{count:string}>("SELECT count(*)::text AS count FROM admin_audit_events WHERE ($1::text IS NULL OR action=$1)",[query.data.action??null])
  ]);
  return {events:events.rows,total:Number(total.rows[0]?.count??0),limit:query.data.limit,offset:query.data.offset};
 });
 app.put("/api/v1/admin/subscription-offers/:planCode",async(request,reply)=>{
  const admin=await authenticateAdmin(request,pool,secret);
  if(!admin)return reply.code(401).send({error:{code:"ADMIN_UNAUTHENTICATED",message:"Please sign in again.",request_id:request.id}});
  if(!admin.roles.includes("superadmin"))return reply.code(403).send({error:{code:"SUPERADMIN_REQUIRED",message:"Superadmin access is required.",request_id:request.id}});
  const planCode=z.enum(["monthly","yearly"]).safeParse((request.params as {planCode?:string}).planCode);
  if(!planCode.success)return reply.code(404).send({error:{code:"SUBSCRIPTION_PLAN_NOT_FOUND",message:"The requested subscription plan does not exist.",request_id:request.id}});
  const parsed=offerPatchSchema.safeParse(request.body);
  if(!parsed.success)return reply.code(400).send({error:{code:"VALIDATION_ERROR",message:"Check the offer discount and date window.",request_id:request.id,issues:parsed.error.issues.map(issue=>({field:issue.path.join("."),message:issue.message}))}});
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const updated=await client.query("UPDATE subscription_offer_rules SET discount_basis_points=$2,enabled=$3,starts_at=$4,ends_at=$5,updated_by_admin_id=$6 WHERE plan_code=$1 RETURNING plan_code,currency,standard_amount_minor::text,discount_basis_points,enabled,starts_at,ends_at,version,updated_at",[planCode.data,parsed.data.discount_basis_points,parsed.data.enabled,parsed.data.starts_at,parsed.data.ends_at,admin.id]);
   if(!updated.rows[0]){
    await client.query("ROLLBACK");
    return reply.code(404).send({error:{code:"SUBSCRIPTION_PLAN_NOT_FOUND",message:"The requested subscription plan does not exist.",request_id:request.id}});
   }
   await client.query("INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'subscription.offer.updated','subscription_offer_rule',$2,$3,$4::jsonb)",[admin.id,planCode.data,request.id,JSON.stringify({discount_basis_points:parsed.data.discount_basis_points,enabled:parsed.data.enabled,starts_at:parsed.data.starts_at,ends_at:parsed.data.ends_at,version:updated.rows[0].version})]);
   await client.query("COMMIT");
   const row=updated.rows[0] as any;
   return {offer:{...row,standard_amount_minor:Number(row.standard_amount_minor),currency:String(row.currency).trim()}};
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 });

 app.get("/api/v1/admin/educator/stage-one/queue",async(request,reply)=>{
  const educator=await authenticateAdmin(request,pool,secret);
  if(!educator)return reply.code(401).send({error:{code:"ADMIN_UNAUTHENTICATED",message:"Please sign in again.",request_id:request.id}});
  if(!educator.roles.includes("educator")&&!educator.roles.includes("superadmin"))return reply.code(403).send({error:{code:"EDUCATOR_ROLE_REQUIRED",message:"An educator reviewer role is required.",request_id:request.id}});
  const query=z.object({limit:z.coerce.number().int().min(1).max(100).default(50),offset:z.coerce.number().int().min(0).max(100000).default(0)}).strict().safeParse(request.query);
  if(!query.success)return reply.code(400).send({error:{code:"VALIDATION_ERROR",message:"Check the review queue filters.",request_id:request.id}});
  const [items,total]=await Promise.all([
   pool.query(`SELECT a.id AS assessment_id,a.learning_direction,a.stage_number,a.status AS assessment_status,a.submitted_at,a.learner_reflection,
      e.id AS evidence_id,e.learning_session_id,e.sample_id,e.domain,e.source_type,e.source_reference,e.response_mode,e.transcript_only,e.created_at AS evidence_created_at
     FROM learner_stage_assessments a JOIN learner_stage_assessment_evidence e ON e.assessment_id=a.id
     WHERE a.status IN ('submitted','under_educator_review') AND e.review_status='pending'
     ORDER BY a.submitted_at ASC,e.created_at ASC,e.id ASC LIMIT $1 OFFSET $2`,[query.data.limit,query.data.offset]),
   pool.query<{count:string}>(`SELECT count(*)::text AS count FROM learner_stage_assessments a
     JOIN learner_stage_assessment_evidence e ON e.assessment_id=a.id
     WHERE a.status IN ('submitted','under_educator_review') AND e.review_status='pending'`)
  ]);
  return {items:items.rows,total:Number(total.rows[0]?.count??0),limit:query.data.limit,offset:query.data.offset};
 });
 app.get("/api/v1/admin/educator/stage-one/decision-queue",async(request,reply)=>{
  const educator=await authenticateAdmin(request,pool,secret);
  if(!educator)return reply.code(401).send({error:{code:"ADMIN_UNAUTHENTICATED",message:"Please sign in again.",request_id:request.id}});
  if(!educator.roles.includes("educator")&&!educator.roles.includes("superadmin"))return reply.code(403).send({error:{code:"EDUCATOR_ROLE_REQUIRED",message:"An educator reviewer role is required.",request_id:request.id}});
  const rows=await pool.query(`SELECT a.id AS assessment_id,a.status,a.submitted_at,a.learner_confidence_confirmed_at,a.learner_reflection,
    count(e.id)::int AS evidence_count,
    count(e.id) FILTER (WHERE e.review_status='pending')::int AS pending_count,
    count(e.id) FILTER (WHERE e.review_status<>'pending')::int AS reviewed_count,
    COALESCE(json_agg(json_build_object('domain',e.domain,'sample_id',e.sample_id,'session_id',e.learning_session_id,'score',e.rubric_score,'educator_reviewed',e.review_status<>'pending','review_status',e.review_status,'transcript_only',e.transcript_only)) FILTER (WHERE e.id IS NOT NULL),'[]'::json) AS evidence
   FROM learner_stage_assessments a LEFT JOIN learner_stage_assessment_evidence e ON e.assessment_id=a.id
   WHERE a.status IN ('submitted','under_educator_review') AND a.final_decision IS NULL
   GROUP BY a.id ORDER BY a.submitted_at ASC,a.id ASC LIMIT 100`);
  return {items:rows.rows.map((item:any)=>{
   const evaluation=evaluateStageOneAssessment({evidence:item.evidence.map((sample:any)=>({domain:sample.domain,sampleId:sample.sample_id,sessionId:sample.session_id??"",score:Number(sample.score),educatorReviewed:Boolean(sample.educator_reviewed)&&sample.score!==null,reviewStatus:sample.review_status as "approved"|"needs_revision"|"rejected",transcriptOnly:sample.transcript_only})),learnerConfidenceConfirmed:item.learner_confidence_confirmed_at!==null});
   const {evidence,...safeItem}=item;
   return {...safeItem,evaluation_status:evaluation.status,domain_results:evaluation.domainResults};
  })};
 });
 app.post("/api/v1/admin/educator/stage-one/assessments/:assessmentId/observations",async(request,reply)=>{
  const educator=await authenticateAdmin(request,pool,secret);
  if(!educator)return reply.code(401).send({error:{code:"ADMIN_UNAUTHENTICATED",message:"Please sign in again.",request_id:request.id}});
  if(!educator.roles.includes("educator")&&!educator.roles.includes("superadmin"))return reply.code(403).send({error:{code:"EDUCATOR_ROLE_REQUIRED",message:"An educator reviewer role is required.",request_id:request.id}});
  const assessmentId=z.string().uuid().safeParse((request.params as {assessmentId?:string}).assessmentId);
  const parsed=z.object({learning_session_id:z.string().uuid(),attested_live_observation:z.literal(true)}).strict().safeParse(request.body);
  if(!assessmentId.success||!parsed.success)return reply.code(400).send({error:{code:"VALIDATION_ERROR",message:"Provide a valid checkpoint and completed conversation session.",request_id:request.id}});
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const assessment=await client.query<{id:string;user_id:string}>(
    "SELECT id,user_id FROM learner_stage_assessments WHERE id=$1 AND status IN ('submitted','under_educator_review') FOR UPDATE",
    [assessmentId.data]
   );
   if(!assessment.rows[0]){
    await client.query("ROLLBACK");
    return reply.code(404).send({error:{code:"ASSESSMENT_NOT_OBSERVABLE",message:"The submitted checkpoint is not available for an educator observation.",request_id:request.id}});
   }
   const session=await client.query<{id:string}>(
    "SELECT id FROM speaking_sessions WHERE id=$1 AND user_id=$2 AND activity_type='conversation' AND status='completed' FOR UPDATE",
    [parsed.data.learning_session_id,assessment.rows[0].user_id]
   );
   if(!session.rows[0]){
    await client.query("ROLLBACK");
    return reply.code(400).send({error:{code:"INVALID_OBSERVATION_SESSION",message:"Choose a completed Gabroo conversation belonging to this learner. A transcript alone is not a spoken observation.",request_id:request.id}});
   }
   const inserted=await client.query(
    `INSERT INTO learner_stage_assessment_evidence
      (assessment_id,domain,learning_session_id,source_type,source_reference,response_mode,transcript_only)
     VALUES($1,'guided_conversation',$2,'educator_observation','educator-live-observation','live_observation',false)
     RETURNING id,sample_id,domain,learning_session_id,source_type,response_mode,transcript_only,review_status,created_at`,
    [assessmentId.data,parsed.data.learning_session_id]
   );
   await client.query("INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'stage_one.spoken_observation.recorded','stage_assessment_evidence',$2,$3,$4::jsonb)",
    [educator.id,inserted.rows[0].id,request.id,JSON.stringify({assessment_id:assessmentId.data,learning_session_id:parsed.data.learning_session_id,domain:"guided_conversation",attested_live_observation:true})]);
   await client.query("COMMIT");
   return reply.code(201).send({evidence:inserted.rows[0],progression_decision:"not_made",message:"Educator-attested live observation recorded and queued for rubric review. No audio or transcript was stored."});
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 });

 app.patch("/api/v1/admin/educator/stage-one/evidence/:evidenceId",async(request,reply)=>{
  const educator=await authenticateAdmin(request,pool,secret);
  if(!educator)return reply.code(401).send({error:{code:"ADMIN_UNAUTHENTICATED",message:"Please sign in again.",request_id:request.id}});
  if(!educator.roles.includes("educator")&&!educator.roles.includes("superadmin"))return reply.code(403).send({error:{code:"EDUCATOR_ROLE_REQUIRED",message:"An educator reviewer role is required.",request_id:request.id}});
  const evidenceId=z.string().uuid().safeParse((request.params as {evidenceId?:string}).evidenceId);
  if(!evidenceId.success)return reply.code(404).send({error:{code:"EVIDENCE_NOT_FOUND",message:"The evidence item was not found.",request_id:request.id}});
  const parsed=z.object({
   review_status:z.enum(["approved","needs_revision","rejected"]),
   rubric_score:z.number().int().min(0).max(4),
   educator_feedback:z.string().trim().max(2000).optional()
  }).strict().safeParse(request.body);
  if(!parsed.success)return reply.code(400).send({error:{code:"VALIDATION_ERROR",message:"Provide a whole-number rubric score from 0 to 4 and a valid review status.",request_id:request.id}});
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const updated=await client.query(`UPDATE learner_stage_assessment_evidence e
     SET review_status=$2,rubric_score=$3,educator_feedback=$4,reviewer_admin_account_id=$5,reviewed_at=now()
     FROM learner_stage_assessments a
     WHERE e.id=$1 AND e.assessment_id=a.id AND a.status IN ('submitted','under_educator_review')
       AND e.review_status='pending'
     RETURNING e.id,e.assessment_id,e.domain,e.sample_id,e.review_status,e.rubric_score,e.educator_feedback,e.reviewer_admin_account_id,e.reviewed_at`,
    [evidenceId.data,parsed.data.review_status,parsed.data.rubric_score,parsed.data.educator_feedback??null,educator.id]);
   if(!updated.rows[0]){
    await client.query("ROLLBACK");
    return reply.code(404).send({error:{code:"EVIDENCE_NOT_REVIEWABLE",message:"The pending evidence item was not found or has already been reviewed.",request_id:request.id}});
   }
   await client.query("UPDATE learner_stage_assessments SET status='under_educator_review',updated_at=now() WHERE id=$1 AND status='submitted'",[updated.rows[0].assessment_id]);
   await client.query("INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'stage_one.evidence.reviewed','stage_assessment_evidence',$2,$3,$4::jsonb)",
    [educator.id,updated.rows[0].id,request.id,JSON.stringify({assessment_id:updated.rows[0].assessment_id,domain:updated.rows[0].domain,review_status:parsed.data.review_status,rubric_score:parsed.data.rubric_score})]);
   await client.query("COMMIT");
   return {evidence:updated.rows[0],progression_decision:"not_made",message:"Evidence review saved. Stage progression remains a separate educator decision."};
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 });

 app.post("/api/v1/admin/educator/stage-one/assessments/:assessmentId/decision",async(request,reply)=>{
  const educator=await authenticateAdmin(request,pool,secret);
  if(!educator)return reply.code(401).send({error:{code:"ADMIN_UNAUTHENTICATED",message:"Please sign in again.",request_id:request.id}});
  if(!educator.roles.includes("educator")&&!educator.roles.includes("superadmin"))return reply.code(403).send({error:{code:"EDUCATOR_ROLE_REQUIRED",message:"An educator reviewer role is required.",request_id:request.id}});
  const assessmentId=z.string().uuid().safeParse((request.params as {assessmentId?:string}).assessmentId);
  if(!assessmentId.success)return reply.code(404).send({error:{code:"ASSESSMENT_NOT_FOUND",message:"The checkpoint was not found.",request_id:request.id}});
  const parsed=z.object({
   decision:z.enum(["stage_1_completed","more_practice_required","deferred"]),
   decision_note:z.string().trim().min(1).max(2000)
  }).strict().safeParse(request.body);
  if(!parsed.success)return reply.code(400).send({error:{code:"VALIDATION_ERROR",message:"Choose a final decision and provide a short explanation.",request_id:request.id}});
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const assessment=await client.query<{id:string;status:string;learner_confidence_confirmed_at:Date|null;final_decision:string|null}>(
    "SELECT id,status,learner_confidence_confirmed_at,final_decision FROM learner_stage_assessments WHERE id=$1 FOR UPDATE",
    [assessmentId.data]
   );
   const row=assessment.rows[0];
   if(!row){
    await client.query("ROLLBACK");
    return reply.code(404).send({error:{code:"ASSESSMENT_NOT_DECIDABLE",message:"The submitted checkpoint is not available for a final decision.",request_id:request.id}});
   }
   if(row.final_decision){
    await client.query("ROLLBACK");
    return reply.code(409).send({error:{code:"FINAL_DECISION_ALREADY_RECORDED",message:"A final decision has already been recorded. Use the audited amendment process if a correction is necessary.",request_id:request.id}});
   }
   if(!["submitted","under_educator_review"].includes(row.status)){
    await client.query("ROLLBACK");
    return reply.code(404).send({error:{code:"ASSESSMENT_NOT_DECIDABLE",message:"The submitted checkpoint is not available for a final decision.",request_id:request.id}});
   }
   const [evidence,pending]=await Promise.all([
    client.query<{domain:string;sample_id:string;learning_session_id:string|null;rubric_score:number|null;review_status:string;transcript_only:boolean}>(
     "SELECT domain,sample_id,learning_session_id,rubric_score,review_status,transcript_only FROM learner_stage_assessment_evidence WHERE assessment_id=$1 ORDER BY created_at,id",
     [assessmentId.data]
    ),
    client.query<{count:string}>("SELECT count(*)::text AS count FROM learner_stage_assessment_evidence WHERE assessment_id=$1 AND review_status='pending'",[assessmentId.data])
   ]);
   if(Number(pending.rows[0]?.count??0)>0){
    await client.query("ROLLBACK");
    return reply.code(409).send({error:{code:"EVIDENCE_REVIEW_PENDING",message:"Review every evidence item before recording a final checkpoint decision.",request_id:request.id}});
   }
   const evaluation=evaluateStageOneAssessment({
    evidence:evidence.rows.map(item=>({domain:item.domain as any,sampleId:item.sample_id,sessionId:item.learning_session_id??"",score:Number(item.rubric_score),educatorReviewed:item.review_status!=="pending"&&item.rubric_score!==null,reviewStatus:item.review_status as "approved"|"needs_revision"|"rejected",transcriptOnly:item.transcript_only})),
    learnerConfidenceConfirmed:row.learner_confidence_confirmed_at!==null
   });
   if(parsed.data.decision==="stage_1_completed"&&evaluation.status!=="ready_for_educator_review"){
    await client.query("ROLLBACK");
    return reply.code(409).send({error:{code:"STAGE_ONE_COMPLETION_NOT_SUPPORTED",message:"Stage 1 cannot be marked complete: the evidence does not yet meet every domain requirement or learner confidence confirmation.",evaluation}});
   }
   const updated=await client.query(
    "UPDATE learner_stage_assessments SET final_decision=$2,final_decision_note=$3,final_decided_by_admin_account_id=$4,final_decided_at=now(),status='reviewed',updated_at=now() WHERE id=$1 AND final_decision IS NULL RETURNING id,status,final_decision,final_decision_note,final_decided_at",
    [assessmentId.data,parsed.data.decision,parsed.data.decision_note,educator.id]
   );
   if(!updated.rows[0]){
    await client.query("ROLLBACK");
    return reply.code(409).send({error:{code:"FINAL_DECISION_ALREADY_RECORDED",message:"Another reviewer recorded a final decision first.",request_id:request.id}});
   }
   await client.query("INSERT INTO admin_audit_events(admin_account_id,action,resource_type,resource_id,request_id,details_redacted) VALUES($1,'stage_one.final_decision.recorded','stage_assessment',$2,$3,$4::jsonb)",
    [educator.id,assessmentId.data,request.id,JSON.stringify({decision:parsed.data.decision,evaluation_status:evaluation.status,domain_results:evaluation.domainResults.map(item=>({domain:item.domain,status:item.status,reviewed_samples:item.reviewedSamples,session_count:item.sessionCount}))})]);
   await client.query("COMMIT");
   return {assessment:updated.rows[0],evaluation,stage_progression:"not_advanced",message:parsed.data.decision==="stage_1_completed"?"Stage 1 completion recorded. Stage 2 access remains a separate release decision.":"Final educator decision recorded. No automatic stage advancement occurred."};
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 });

}
