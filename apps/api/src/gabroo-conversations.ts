import type {FastifyInstance} from "fastify";
import {createHash} from "node:crypto";
import {z} from "zod";
import type {Pool,PoolClient} from "pg";
import type {AppConfig} from "./config.js";
import {authenticateLearner} from "./auth.js";
import {getActiveSubscriptionEntitlement} from "./subscriptions.js";
import {buildGabrooTeachingPolicy,type GabrooTeachingPolicy} from "./gabroo-teaching-policy.js";
import {buildGabrooCurriculumContext,selectGabrooRoleplayCurriculumContext,type GabrooCurriculumContextItem} from "./gabroo-curriculum.js";
import {buildVocabularyTransferEvaluationGuidance,buildVocabularyUsageCoaching,detectVocabularyUsage} from "./vocabulary-usage.js";
import {validateVocabularyFeedback} from "./vocabulary-feedback.js";
import {recordVerifiedGabrooSpeakingTurn} from "./gabroo-speaking-activity.js";

export type GabrooConversationMode="free_flow"|"gentle_correction"|"detailed_correction"|"topic_practice"|"role_play"|"vocabulary_building"|"confidence_practice";
export type GabrooMessage={role:"user"|"assistant";content:string};
export type GabrooConversationProvider={
  reply(input:{mode:GabrooConversationMode;supportLanguage:"ml"|"en";learningDirection:"ml_to_en"|"en_to_ml";targetLanguage:"ml"|"en";history:GabrooMessage[];signal:AbortSignal;voiceInput?:boolean;teachingPolicy:GabrooTeachingPolicy;curriculumContext:GabrooCurriculumContextItem[];vocabularyEvaluationTargets?:Array<{vocabularyItemId:string;matchedTerm:string}>}):Promise<{content:string;vocabularyEvaluations?:unknown}>;
};
const PROVIDER_TIMEOUT_MS=15_000;
const modes=["free_flow","gentle_correction","detailed_correction","topic_practice","role_play","vocabulary_building","confidence_practice"] as const;
const createSchema=z.object({title:z.string().trim().min(1).max(120).optional(),mode:z.enum(modes).default("gentle_correction"),support_language:z.enum(["ml","en"]).optional(),current_lesson_id:z.string().uuid().optional(),current_exercise_id:z.string().regex(/^[a-z0-9_-]{1,64}$/i).optional()}).strict();
const sendSchema=z.object({message:z.string().trim().min(1).max(12000),request_id:z.string().uuid(),voice_receipt_id:z.string().uuid().optional()}).strict();
const idSchema=z.string().uuid();
function error(reply:any,requestId:string,status:number,code:string,message:string){return reply.code(status).send({error:{code,message,request_id:requestId}});}
async function learnerFor(request:any,reply:any,pool:Pool,config:AppConfig){
 const learner=await authenticateLearner(request,pool,config);
 if(!learner){error(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in with your verified account to continue.");return undefined;}
 const entitlement=await getActiveSubscriptionEntitlement(pool,learner.id);
 if(!entitlement){error(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active Gabenglish subscription is required to chat with Gabroo.");return undefined;}
 return learner;
}
const conversationSelect="id,title,mode,support_language,learning_direction,target_language,current_lesson_id,current_exercise_id,learning_session_id,status,turn_count,created_at,updated_at,closed_at";
export async function registerGabrooConversationRoutes(app:FastifyInstance,pool:Pool,config:AppConfig,provider?:GabrooConversationProvider){
 app.post("/api/v1/gabroo/conversations",async(request,reply)=>{
  const learner=await learnerFor(request,reply,pool,config);if(!learner)return;
  const parsed=createSchema.safeParse(request.body??{});if(!parsed.success)return error(reply,request.id,400,"VALIDATION_ERROR","Please check your conversation preferences.");
  const preferences=await pool.query<{support_language:"ml"|"en";learning_direction:"ml_to_en"|"en_to_ml"}>("SELECT support_language,learning_direction FROM user_preferences WHERE user_id=$1",[learner.id]);
  const saved=preferences.rows[0]??{support_language:"ml" as const,learning_direction:"ml_to_en" as const};
  const direction=saved.learning_direction;
  const targetLanguage=direction==="ml_to_en"?"en":"ml";
  const supportLanguage=parsed.data.support_language??saved.support_language;
  let currentLessonId:string|null=null;
  let currentExerciseId:string|null=null;
  let lessonCourseId:string|null=null;
  let lessonVersionId:string|null=null;
  if(parsed.data.current_exercise_id&&!parsed.data.current_lesson_id)return error(reply,request.id,400,"LESSON_EXERCISE_REQUIRED","Choose an exercise from a lesson before starting focused practice.");
  if(parsed.data.current_lesson_id){
   const lesson=await pool.query<{id:string;course_id:string;lesson_version_id:string}>(
    `SELECT l.id,m.course_id,lv.id AS lesson_version_id FROM lessons l
     JOIN modules m ON m.id=l.module_id
     JOIN courses c ON c.id=m.course_id
     JOIN learning_stages ls ON ls.id=c.learning_stage_id AND ls.is_active=true
     JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
     WHERE l.id=$1 AND l.status='published' AND c.status='published'
       AND lv.status='published' AND lv.educator_review_status='approved'
       AND c.learning_direction=$2 AND lv.learning_direction=$2
     LIMIT 1`,
    [parsed.data.current_lesson_id,direction]
   );
   if(!lesson.rows[0])return error(reply,request.id,404,"LESSON_CONTEXT_UNAVAILABLE","This lesson is not available for your current learning direction.");
   currentLessonId=lesson.rows[0].id;
   lessonCourseId=lesson.rows[0].course_id;
   lessonVersionId=lesson.rows[0].lesson_version_id;
   if(parsed.data.current_exercise_id){
    const exercise=await pool.query<{exercise_id:string}>(
     `SELECT exercise_block.value->>'id' AS exercise_id
      FROM lessons l
      JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
      CROSS JOIN LATERAL jsonb_array_elements(lv.content->'blocks') AS exercise_block(value)
      WHERE l.id=$1 AND l.status='published' AND lv.status='published'
        AND lv.educator_review_status='approved' AND lv.learning_direction=$2
        AND exercise_block.value->>'type'='exercise' AND exercise_block.value->>'id'=$3
      LIMIT 1`,
     [currentLessonId,direction,parsed.data.current_exercise_id]
    );
    if(!exercise.rows[0])return error(reply,request.id,404,"LESSON_EXERCISE_UNAVAILABLE","This exercise is not available in the published lesson.");
    currentExerciseId=exercise.rows[0].exercise_id;
   }
  }
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   let learningSessionId:string|null=null;
   if(currentLessonId&&lessonCourseId&&lessonVersionId){
    const session=await client.query<{id:string}>(
     "INSERT INTO speaking_sessions(user_id,mode,activity_type,course_id,lesson_id,lesson_version_id) VALUES($1,'lesson_practice','speaking',$2,$3,$4) RETURNING id",
     [learner.id,lessonCourseId,currentLessonId,lessonVersionId]
    );
    learningSessionId=session.rows[0]?.id??null;
    if(!learningSessionId)throw new Error("Gabroo speaking session was not created");
   }
   const created=await client.query(
    "INSERT INTO gabroo_conversations(user_id,title,mode,support_language,learning_direction,target_language,current_lesson_id,current_exercise_id,learning_session_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING "+conversationSelect,
    [learner.id,parsed.data.title??null,parsed.data.mode,supportLanguage,direction,targetLanguage,currentLessonId,currentExerciseId,learningSessionId]
   );
   await client.query("COMMIT");
   return reply.code(201).send({conversation:created.rows[0]});
  }catch(cause){
   await client.query("ROLLBACK").catch(()=>undefined);
   throw cause;
  }finally{client.release();}
 });
 app.get("/api/v1/gabroo/conversations",async(request,reply)=>{
  const learner=await learnerFor(request,reply,pool,config);if(!learner)return;
  const rows=await pool.query("SELECT "+conversationSelect+" FROM gabroo_conversations WHERE user_id=$1 ORDER BY updated_at DESC LIMIT 100",[learner.id]);
  return {conversations:rows.rows};
 });
 app.get("/api/v1/gabroo/conversations/:id",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);if(!learner)return error(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in with your verified account.");
  const idSchemaResult=idSchema.safeParse((request.params as {id?:string}).id);if(!idSchemaResult.success)return error(reply,request.id,400,"VALIDATION_ERROR","Invalid conversation id.");
  const query=z.object({speaking_before:z.coerce.number().int().positive().optional(),speaking_limit:z.coerce.number().int().min(1).max(50).default(50)}).strict().safeParse(request.query??{});
  if(!query.success)return error(reply,request.id,400,"VALIDATION_ERROR","Invalid speaking-history page.");
  const speakingBefore=query.data.speaking_before??null;
  const speakingLimit=query.data.speaking_limit;
  const found=await pool.query("SELECT "+conversationSelect+" FROM gabroo_conversations WHERE id=$1 AND user_id=$2",[idSchemaResult.data,learner.id]);
  if(!found.rows[0])return error(reply,request.id,404,"CONVERSATION_NOT_FOUND","This conversation is not available.");
  const entitlement=await getActiveSubscriptionEntitlement(pool,learner.id);if(!entitlement)return error(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active Gabenglish subscription is required to view conversations.");
  const messages=await pool.query("SELECT id,sequence_number,role,content,created_at FROM gabroo_conversation_messages WHERE conversation_id=$1 ORDER BY sequence_number",[idSchemaResult.data]);
  let speakingActivity:null|{started_at:Date;status:"active"|"completed"|"abandoned";total_turns:number;has_more:boolean;next_before:number|null;turns:Array<{id:string;sequence_number:number;input_text:string|null;output_text:string|null;input_language:string|null;output_language:string|null;created_at:Date}>}=null;
  const learningSessionId=(found.rows[0] as {learning_session_id?:string|null}).learning_session_id;
  if(learningSessionId){
   const session=await pool.query<{started_at:Date;status:"active"|"completed"|"abandoned"}>(
    "SELECT started_at,status FROM speaking_sessions WHERE id=$1 AND user_id=$2 AND activity_type='speaking'",
    [learningSessionId,learner.id]
   );
   if(session.rows[0]){
    const total=await pool.query<{total_turns:number}>(
     "SELECT COUNT(*)::int AS total_turns FROM speaking_turns WHERE session_id=$1",
     [learningSessionId]
    );
    const page=await pool.query(
     "SELECT id,sequence_number,input_text,output_text,input_language,output_language,created_at FROM speaking_turns WHERE session_id=$1 AND ($2::int IS NULL OR sequence_number<$2) ORDER BY sequence_number DESC LIMIT $3",
     [learningSessionId,speakingBefore,speakingLimit+1]
    );
    const hasMore=page.rows.length>speakingLimit;
    const recentTurns=page.rows.slice(0,speakingLimit);
    const turns=recentTurns.reverse();
    speakingActivity={...session.rows[0],total_turns:total.rows[0]?.total_turns??0,has_more:hasMore,next_before:hasMore?(turns[0]?.sequence_number??null):null,turns};
   }
  }
  return {conversation:found.rows[0],messages:messages.rows,speaking_activity:speakingActivity};
 });

 app.patch("/api/v1/gabroo/conversations/:id",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);if(!learner)return error(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in with your verified account.");
  const parsedId=idSchema.safeParse((request.params as {id?:string}).id);
  const parsedBody=z.object({title:z.string().trim().min(1).max(120).nullable().optional(),mode:z.enum(modes).optional(),support_language:z.enum(["ml","en"]).optional()}).strict().safeParse(request.body);
  if(!parsedId.success||!parsedBody.success||Object.keys(parsedBody.data??{}).length===0)return error(reply,request.id,400,"VALIDATION_ERROR","Please provide valid conversation settings.");
  const owned=await pool.query("SELECT id FROM gabroo_conversations WHERE id=$1 AND user_id=$2",[parsedId.data,learner.id]);if(!owned.rows[0])return error(reply,request.id,404,"CONVERSATION_NOT_FOUND","This conversation is not available.");
  const entitlement=await getActiveSubscriptionEntitlement(pool,learner.id);if(!entitlement)return error(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active Gabenglish subscription is required to update conversations.");
  const updated=await pool.query("UPDATE gabroo_conversations SET title=COALESCE($3,title),mode=COALESCE($4,mode),support_language=COALESCE($5,support_language),updated_at=now() WHERE id=$1 AND user_id=$2 AND status='open' RETURNING "+conversationSelect,[parsedId.data,learner.id,parsedBody.data.title??null,parsedBody.data.mode??null,parsedBody.data.support_language??null]);
  if(!updated.rows[0])return error(reply,request.id,409,"CONVERSATION_CLOSED","This conversation is closed and cannot be changed.");
  return {conversation:updated.rows[0]};
 });
 app.post("/api/v1/gabroo/conversations/:id/close",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);if(!learner)return error(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in with your verified account.");
  const parsed=idSchema.safeParse((request.params as {id?:string}).id);if(!parsed.success)return error(reply,request.id,400,"VALIDATION_ERROR","Invalid conversation id.");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const owned=await client.query<{id:string;learning_session_id:string|null;status:string}>(
    "SELECT id,learning_session_id,status FROM gabroo_conversations WHERE id=$1 AND user_id=$2 FOR UPDATE",[parsed.data,learner.id]
   );
   const conversation=owned.rows[0];
   if(!conversation){await client.query("ROLLBACK");return error(reply,request.id,404,"CONVERSATION_NOT_FOUND","This conversation is not available.");}
   if(conversation.status==="closed"){await client.query("COMMIT");return {conversation_id:conversation.id,status:"closed"};}
   await client.query("UPDATE gabroo_conversations SET status='closed',closed_at=now(),updated_at=now() WHERE id=$1 AND user_id=$2",[conversation.id,learner.id]);
   if(conversation.learning_session_id){
    await client.query("UPDATE speaking_sessions SET status='completed',ended_at=now() WHERE id=$1 AND user_id=$2 AND status='active'",[conversation.learning_session_id,learner.id]);
   }
   await client.query("COMMIT");
   return {conversation_id:conversation.id,status:"closed"};
  }catch(cause){await client.query("ROLLBACK").catch(()=>undefined);throw cause;}
  finally{client.release();}
 });
 app.delete("/api/v1/gabroo/conversations/:id",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);if(!learner)return error(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in with your verified account.");
  const parsed=idSchema.safeParse((request.params as {id?:string}).id);if(!parsed.success)return error(reply,request.id,400,"VALIDATION_ERROR","Invalid conversation id.");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const found=await client.query<{id:string;learning_session_id:string|null}>(
    "SELECT id,learning_session_id FROM gabroo_conversations WHERE id=$1 AND user_id=$2 FOR UPDATE",
    [parsed.data,learner.id]
   );
   const conversation=found.rows[0];
   if(!conversation){await client.query("ROLLBACK");return error(reply,request.id,404,"CONVERSATION_NOT_FOUND","This conversation is not available.");}
   if(conversation.learning_session_id){
    await client.query(
     "UPDATE speaking_sessions SET status='completed',ended_at=COALESCE(ended_at,now()) WHERE id=$1 AND user_id=$2 AND status='active'",
     [conversation.learning_session_id,learner.id]
    );
   }
   const deleted=await client.query("DELETE FROM gabroo_conversations WHERE id=$1 AND user_id=$2 RETURNING id",[conversation.id,learner.id]);
   if(!deleted.rows[0])throw new Error("Gabroo conversation disappeared during deletion");
   await client.query("COMMIT");
   return reply.code(204).send();
  }catch(cause){await client.query("ROLLBACK").catch(()=>undefined);throw cause;}
  finally{client.release();}
 });
 app.post("/api/v1/gabroo/conversations/:id/messages",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);if(!learner)return error(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in with your verified account.");
  const parsedId=idSchema.safeParse((request.params as {id?:string}).id);const parsedBody=sendSchema.safeParse(request.body);
  if(!parsedId.success||!parsedBody.success)return error(reply,request.id,400,"VALIDATION_ERROR","Please provide a valid conversation and message.");
  const owned=await pool.query("SELECT id FROM gabroo_conversations WHERE id=$1 AND user_id=$2",[parsedId.data,learner.id]);if(!owned.rows[0])return error(reply,request.id,404,"CONVERSATION_NOT_FOUND","This conversation is not available.");
  const entitlement=await getActiveSubscriptionEntitlement(pool,learner.id);if(!entitlement)return error(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active Gabenglish subscription is required to chat with Gabroo.");
  const requestHash=createHash("sha256").update(parsedBody.data.message).update(parsedBody.data.voice_receipt_id?"|voice-receipt:"+parsedBody.data.voice_receipt_id:"").digest("hex");
  const client:PoolClient=await pool.connect();
  let snapshot:{id:string;mode:GabrooConversationMode;support_language:"ml"|"en";learning_direction:"ml_to_en"|"en_to_ml";target_language:"ml"|"en";current_lesson_id:string|null;current_exercise_id:string|null;learning_session_id:string|null;status:string;turn_count:number}|undefined;
  let history:GabrooMessage[]=[];
  let learnerProfile:{display_name:string|null;learning_goal:string|null;correction_mode:"gentle"|"balanced"|"detailed"}|undefined;
  let savedMemory:Array<{category:"goal"|"interest"|"saved_phrase"|"learning_note";memory_key:string;content:string}>=[];
  let vocabularyReviewContext={activeItems:0,dueItems:0,reviewedLast7Days:0,againLast7Days:0,dueWords:[] as Array<{sourceTerm:string;targetTerm:string}>};
  let vocabularyUsageCandidates:Array<{id:string;targetTerm:string}>=[];
  let recentlyPractisedVocabularyIds:string[]=[];
  let priorConversationVocabularyUsage:Array<{vocabularyItemId:string;useCount:number;conversationCount:number;sentenceAttemptCount:number}>=[];
  let vocabularyRetentionContext={needsRevisit:0,effortfulRecall:0,recalledAfterInterval:0,insufficientHistory:0};
  let curriculumContext:GabrooCurriculumContextItem[]=[];
  let exerciseAttemptContext={attemptCount:0,incorrectAttemptCount:0,lastAttemptCorrect:null as boolean|null,lastAttemptAt:null as string|null};
  let revisionAttemptContext={attemptCount:0,incorrectAttemptCount:0,lastAttemptCorrect:null as boolean|null,lastAttemptAt:null as string|null};
  let exerciseFeedbackCategory:string|null=null;
  let latestPracticeAttemptSource:"lesson"|"revision"|undefined;
  let latestPracticeAttemptCorrect:boolean|null=null;
  let recentExerciseFocus:Array<{category:string;affectedExercises:number}>=[];
  try{
   await client.query("BEGIN");
   const found=await client.query<{id:string;mode:GabrooConversationMode;support_language:"ml"|"en";learning_direction:"ml_to_en"|"en_to_ml";target_language:"ml"|"en";current_lesson_id:string|null;current_exercise_id:string|null;learning_session_id:string|null;status:string;turn_count:number}>(
    "SELECT id,mode,support_language,learning_direction,target_language,current_lesson_id,current_exercise_id,learning_session_id,status,turn_count FROM gabroo_conversations WHERE id=$1 AND user_id=$2 FOR UPDATE",[parsedId.data,learner.id]);
   snapshot=found.rows[0];
   if(!snapshot){await client.query("ROLLBACK");return error(reply,request.id,404,"CONVERSATION_NOT_FOUND","This conversation is not available.");}
   if(snapshot.status!=="open"){await client.query("ROLLBACK");return error(reply,request.id,409,"CONVERSATION_CLOSED","This conversation is closed.");}
   const reservation=await client.query<{request_hash:string;state:"processing"|"completed";response:{messages:unknown[]}|null;lease_expires_at:Date}>(
    "SELECT request_hash,state,response,lease_expires_at FROM gabroo_message_requests WHERE conversation_id=$1 AND request_id=$2 FOR UPDATE",[snapshot.id,parsedBody.data.request_id]);
   if(reservation.rows[0]){
    const prior=reservation.rows[0];
    if(prior.request_hash!==requestHash){await client.query("ROLLBACK");return error(reply,request.id,409,"IDEMPOTENCY_KEY_REUSED","This message request ID was already used for different text.");}
    if(prior.state==="completed"&&prior.response){await client.query("COMMIT");return prior.response;}
    if(new Date(prior.lease_expires_at).getTime()>Date.now()){await client.query("ROLLBACK");return error(reply,request.id,425,"MESSAGE_REQUEST_IN_PROGRESS","This message is already being processed. Wait briefly, then retry with the same request.");}
    if(!provider){await client.query("ROLLBACK");return error(reply,request.id,503,"GABROO_PROVIDER_UNAVAILABLE","Gabroo conversations are not available yet. Your subscription and account remain unchanged.");}
    await client.query("UPDATE gabroo_message_requests SET lease_expires_at=now()+interval '60 seconds',updated_at=now() WHERE conversation_id=$1 AND request_id=$2",[snapshot.id,parsedBody.data.request_id]);
   }else{
    if(!provider){await client.query("ROLLBACK");return error(reply,request.id,503,"GABROO_PROVIDER_UNAVAILABLE","Gabroo conversations are not available yet. Your subscription and account remain unchanged.");}
    await client.query("INSERT INTO gabroo_message_requests(conversation_id,user_id,request_id,request_hash,state,lease_expires_at) VALUES($1,$2,$3,$4,'processing',now()+interval '60 seconds')",[snapshot.id,learner.id,parsedBody.data.request_id,requestHash]);
   }
   if(parsedBody.data.voice_receipt_id){
    const availableReceipt=await client.query(
     "SELECT id FROM gabroo_voice_recognition_receipts WHERE id=$1 AND user_id=$2 AND conversation_id=$3 AND consumed_at IS NULL AND expires_at>now()",
     [parsedBody.data.voice_receipt_id,learner.id,snapshot.id]
    );
    if(!availableReceipt.rows[0]){
     await client.query("DELETE FROM gabroo_message_requests WHERE conversation_id=$1 AND request_id=$2 AND state='processing'",[snapshot.id,parsedBody.data.request_id]);
     await client.query("COMMIT");
     return error(reply,request.id,410,"VOICE_RECEIPT_INVALID","This voice transcript confirmation has expired or was already used. Please record and review a new message.");
    }
   }
   const profile=await client.query<{display_name:string|null;learning_goal:string|null;correction_mode:"gentle"|"balanced"|"detailed"}>(
    "SELECT p.display_name,up.learning_goal,up.correction_mode FROM user_profiles p JOIN user_preferences up ON up.user_id=p.user_id WHERE p.user_id=$1",[learner.id]);
   learnerProfile=profile.rows[0];
   const memory=await client.query<{category:"goal"|"interest"|"saved_phrase"|"learning_note";memory_key:string;content:string}>(
    "SELECT category,memory_key,content FROM gabroo_learner_memory WHERE user_id=$1 ORDER BY updated_at DESC LIMIT 20",[learner.id]);
   savedMemory=memory.rows;
   const vocabulary=await client.query<{active_items:number;due_items:number;reviewed_last_7_days:number;again_last_7_days:number}>(
    "SELECT count(*) FILTER (WHERE status='active' AND source_term ~ '[^[:space:]]' AND target_term ~ '[^[:space:]]')::int AS active_items,count(*) FILTER (WHERE status='active' AND due_at<=now() AND source_term ~ '[^[:space:]]' AND target_term ~ '[^[:space:]]')::int AS due_items,(SELECT count(*)::int FROM learner_vocabulary_reviews r JOIN learner_vocabulary_items i ON i.id=r.vocabulary_item_id WHERE r.user_id=$1 AND i.user_id=$1 AND i.learning_direction=$2 AND r.reviewed_at>=now()-interval '7 days') AS reviewed_last_7_days,(SELECT count(*)::int FROM learner_vocabulary_reviews r JOIN learner_vocabulary_items i ON i.id=r.vocabulary_item_id WHERE r.user_id=$1 AND i.user_id=$1 AND i.learning_direction=$2 AND r.rating='again' AND r.reviewed_at>=now()-interval '7 days') AS again_last_7_days FROM learner_vocabulary_items WHERE user_id=$1 AND learning_direction=$2",[learner.id,snapshot.learning_direction]);
   const dueWords=await client.query<{source_term:string;target_term:string}>(
    "SELECT source_term,target_term FROM learner_vocabulary_items WHERE user_id=$1 AND learning_direction=$2 AND status='active' AND due_at<=now() AND source_term ~ '[^[:space:]]' AND target_term ~ '[^[:space:]]' ORDER BY due_at ASC,updated_at ASC LIMIT 25",[learner.id,snapshot.learning_direction]);
   const usageCandidates=await client.query<{id:string;target_term:string}>("SELECT id,target_term FROM learner_vocabulary_items WHERE user_id=$1 AND learning_direction=$2 AND status='active' ORDER BY updated_at DESC LIMIT 200",[learner.id,snapshot.learning_direction]);
   vocabularyUsageCandidates=usageCandidates.rows.map(item=>({id:item.id,targetTerm:item.target_term}));
   const recentVocabularyUsage=await client.query<{vocabulary_item_id:string}>(
    "SELECT DISTINCT u.vocabulary_item_id FROM learner_vocabulary_usage u WHERE u.user_id=$1 AND u.conversation_id=$2 AND u.conversation_message_id IN (SELECT id FROM gabroo_conversation_messages WHERE conversation_id=$2 AND role='user' ORDER BY sequence_number DESC LIMIT 6)",
    [learner.id,snapshot.id]
   );
   recentlyPractisedVocabularyIds=recentVocabularyUsage.rows.map(item=>item.vocabulary_item_id);
   const priorVocabularyUsage=await client.query<{vocabulary_item_id:string;use_count:number;conversation_count:number;sentence_attempt_count:number}>(
    "SELECT u.vocabulary_item_id,COUNT(*)::int AS use_count,COUNT(DISTINCT u.conversation_id)::int AS conversation_count,COUNT(*) FILTER (WHERE u.usage_kind='sentence_attempt')::int AS sentence_attempt_count FROM learner_vocabulary_usage u WHERE u.user_id=$1 AND u.conversation_id<>$2 AND u.detected_at>=now()-interval '30 days' AND u.vocabulary_item_id=ANY($3::uuid[]) GROUP BY u.vocabulary_item_id",
    [learner.id,snapshot.id,vocabularyUsageCandidates.map(item=>item.id)]
   );
   priorConversationVocabularyUsage=priorVocabularyUsage.rows.map(item=>({vocabularyItemId:item.vocabulary_item_id,useCount:item.use_count,conversationCount:item.conversation_count,sentenceAttemptCount:item.sentence_attempt_count}));
   const vocabularyStats=vocabulary.rows[0];
   vocabularyReviewContext={activeItems:vocabularyStats?.active_items??0,dueItems:vocabularyStats?.due_items??0,reviewedLast7Days:vocabularyStats?.reviewed_last_7_days??0,againLast7Days:vocabularyStats?.again_last_7_days??0,dueWords:dueWords.rows.map(word=>({sourceTerm:word.source_term,targetTerm:word.target_term}))};
   const retention=await client.query<{needs_revisit:number;effortful_recall:number;recalled_after_interval:number;insufficient_history:number}>(
    `WITH ranked AS (
      SELECT r.vocabulary_item_id,r.rating,r.reviewed_at,
       LAG(r.reviewed_at) OVER(PARTITION BY r.vocabulary_item_id ORDER BY r.reviewed_at,r.id) AS previous_reviewed_at,
       LAG(r.next_interval_days) OVER(PARTITION BY r.vocabulary_item_id ORDER BY r.reviewed_at,r.id) AS previous_interval_days,
       COUNT(*) OVER(PARTITION BY r.vocabulary_item_id)::int AS review_count,
       ROW_NUMBER() OVER(PARTITION BY r.vocabulary_item_id ORDER BY r.reviewed_at DESC,r.id DESC) AS position
      FROM learner_vocabulary_reviews r
      JOIN learner_vocabulary_items i ON i.id=r.vocabulary_item_id
      WHERE r.user_id=$1 AND i.user_id=$1 AND i.learning_direction=$2 AND i.status='active'
    ), classified AS (
      SELECT CASE
       WHEN rating='again' THEN 'needs_revisit'
       WHEN review_count<2 OR previous_reviewed_at IS NULL OR previous_interval_days IS NULL THEN 'insufficient_history'
       WHEN reviewed_at<previous_reviewed_at+(previous_interval_days::text||' days')::interval THEN 'insufficient_history'
       WHEN rating='hard' THEN 'effortful_recall'
       WHEN rating IN ('good','easy') THEN 'recalled_after_interval'
       ELSE 'insufficient_history' END AS signal
      FROM ranked WHERE position=1
    )
    SELECT COUNT(*) FILTER(WHERE signal='needs_revisit')::int AS needs_revisit,
     COUNT(*) FILTER(WHERE signal='effortful_recall')::int AS effortful_recall,
     COUNT(*) FILTER(WHERE signal='recalled_after_interval')::int AS recalled_after_interval,
     COUNT(*) FILTER(WHERE signal='insufficient_history')::int AS insufficient_history
    FROM classified`,
    [learner.id,snapshot.learning_direction]
   );
   vocabularyRetentionContext={
    needsRevisit:retention.rows[0]?.needs_revisit??0,
    effortfulRecall:retention.rows[0]?.effortful_recall??0,
    recalledAfterInterval:retention.rows[0]?.recalled_after_interval??0,
    insufficientHistory:retention.rows[0]?.insufficient_history??0
   };
   const curriculumRows=await client.query<{
    lesson_id:string;slug:string;title:string;version_number:number;stage:number;
    learning_direction:"ml_to_en"|"en_to_ml";lesson_status:string;course_status:string;
    version_status:string;educator_review_status:string;content:unknown;
   }>(
    `SELECT l.id AS lesson_id,l.slug,l.title,lv.version_number,ls.sort_order AS stage,
      c.learning_direction,l.status AS lesson_status,c.status AS course_status,
      lv.status AS version_status,lv.educator_review_status,lv.content
     FROM lessons l
     JOIN modules m ON m.id=l.module_id
     JOIN courses c ON c.id=m.course_id
     JOIN learning_stages ls ON ls.id=c.learning_stage_id AND ls.is_active=true
     JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
     WHERE l.status='published' AND c.status='published' AND lv.status='published'
       AND c.learning_direction=$1 AND lv.learning_direction=$1
       AND lv.educator_review_status='approved'
     ORDER BY CASE WHEN l.id=$3 THEN 0 ELSE 1 END,
       ts_rank(
        to_tsvector('simple',concat_ws(' ',l.title,m.title,c.title,lv.content::text)),
        plainto_tsquery('simple',left($2,240))
       ) DESC,ls.sort_order,c.sort_order,m.sort_order,l.sort_order
     LIMIT 3`,
    [snapshot.learning_direction,parsedBody.data.message.slice(0,240),snapshot.current_lesson_id]
   );
   const retrievedCurriculum=buildGabrooCurriculumContext(curriculumRows.rows,snapshot.learning_direction,3);
   const coachingLessonId=snapshot.current_lesson_id??retrievedCurriculum[0]?.lessonId??null;
   const scopedCurriculum=retrievedCurriculum.map(item=>item.lessonId===coachingLessonId?item:{...item,tutorCoaching:null});
   curriculumContext=snapshot.mode==="role_play"?selectGabrooRoleplayCurriculumContext(scopedCurriculum,snapshot.current_lesson_id):scopedCurriculum;
   if(snapshot.current_lesson_id&&snapshot.current_exercise_id){
    const attempts=await client.query<{attempt_count:number;incorrect_attempt_count:number;last_attempt_correct:boolean|null;last_attempt_at:string|null}>(
     `SELECT COUNT(*)::int AS attempt_count,
       COUNT(*) FILTER(WHERE is_correct=false)::int AS incorrect_attempt_count,
       (SELECT latest.is_correct FROM learner_exercise_attempts latest
        JOIN lessons current_lesson ON current_lesson.id=latest.lesson_id AND current_lesson.current_published_version_id=latest.lesson_version_id
        WHERE latest.user_id=$1 AND latest.lesson_id=$2 AND latest.exercise_id=$3 AND latest.learning_direction=$4
        ORDER BY latest.attempted_at DESC,latest.id DESC LIMIT 1) AS last_attempt_correct,
       (SELECT latest.attempted_at::text FROM learner_exercise_attempts latest
        JOIN lessons current_lesson ON current_lesson.id=latest.lesson_id AND current_lesson.current_published_version_id=latest.lesson_version_id
        WHERE latest.user_id=$1 AND latest.lesson_id=$2 AND latest.exercise_id=$3 AND latest.learning_direction=$4
        ORDER BY latest.attempted_at DESC,latest.id DESC LIMIT 1) AS last_attempt_at
      FROM learner_exercise_attempts a
      JOIN lessons l ON l.id=a.lesson_id AND l.current_published_version_id=a.lesson_version_id
      WHERE a.user_id=$1 AND a.lesson_id=$2 AND a.exercise_id=$3
        AND a.learning_direction=$4`,
     [learner.id,snapshot.current_lesson_id,snapshot.current_exercise_id,snapshot.learning_direction]
    );
    exerciseAttemptContext={attemptCount:attempts.rows[0]?.attempt_count??0,incorrectAttemptCount:attempts.rows[0]?.incorrect_attempt_count??0,lastAttemptCorrect:attempts.rows[0]?.last_attempt_correct??null,lastAttemptAt:attempts.rows[0]?.last_attempt_at??null};
    const revisions=await client.query<{attempt_count:number;incorrect_attempt_count:number;last_attempt_correct:boolean|null;last_attempt_at:string|null}>(
     `SELECT COUNT(*)::int AS attempt_count,
       COUNT(*) FILTER(WHERE is_correct=false)::int AS incorrect_attempt_count,
       (SELECT latest.is_correct FROM learner_revision_attempts latest
        JOIN lessons current_lesson ON current_lesson.id=latest.lesson_id AND current_lesson.current_published_version_id=latest.lesson_version_id
        WHERE latest.user_id=$1 AND latest.lesson_id=$2 AND latest.exercise_id=$3 AND latest.learning_direction=$4
        ORDER BY latest.attempted_at DESC,latest.id DESC LIMIT 1) AS last_attempt_correct,
       (SELECT latest.attempted_at::text FROM learner_revision_attempts latest
        JOIN lessons current_lesson ON current_lesson.id=latest.lesson_id AND current_lesson.current_published_version_id=latest.lesson_version_id
        WHERE latest.user_id=$1 AND latest.lesson_id=$2 AND latest.exercise_id=$3 AND latest.learning_direction=$4
        ORDER BY latest.attempted_at DESC,latest.id DESC LIMIT 1) AS last_attempt_at
      FROM learner_revision_attempts a
      JOIN lessons l ON l.id=a.lesson_id AND l.current_published_version_id=a.lesson_version_id
      WHERE a.user_id=$1 AND a.lesson_id=$2 AND a.exercise_id=$3
        AND a.learning_direction=$4`,
     [learner.id,snapshot.current_lesson_id,snapshot.current_exercise_id,snapshot.learning_direction]
    );
    revisionAttemptContext={attemptCount:revisions.rows[0]?.attempt_count??0,incorrectAttemptCount:revisions.rows[0]?.incorrect_attempt_count??0,lastAttemptCorrect:revisions.rows[0]?.last_attempt_correct??null,lastAttemptAt:revisions.rows[0]?.last_attempt_at??null};
    // Compare the original and revision streams in PostgreSQL so sub-millisecond
    // timestamps are not collapsed by JavaScript Date's millisecond precision.
    const latestPracticeAttempt=await client.query<{is_correct:boolean;source_priority:number}>(
     `SELECT attempt.is_correct,attempt.source_priority
      FROM (
       SELECT a.is_correct,a.attempted_at,a.id,0 AS source_priority
       FROM learner_exercise_attempts a
       JOIN lessons l ON l.id=a.lesson_id AND l.current_published_version_id=a.lesson_version_id
       WHERE a.user_id=$1 AND a.lesson_id=$2 AND a.exercise_id=$3 AND a.learning_direction=$4
       UNION ALL
       SELECT a.is_correct,a.attempted_at,a.id,1 AS source_priority
       FROM learner_revision_attempts a
       JOIN lessons l ON l.id=a.lesson_id AND l.current_published_version_id=a.lesson_version_id
       WHERE a.user_id=$1 AND a.lesson_id=$2 AND a.exercise_id=$3 AND a.learning_direction=$4
      ) attempt
      ORDER BY attempt.attempted_at DESC,attempt.source_priority DESC,attempt.id DESC
      LIMIT 1`,
     [learner.id,snapshot.current_lesson_id,snapshot.current_exercise_id,snapshot.learning_direction]
    );
    latestPracticeAttemptSource=latestPracticeAttempt.rows[0]
     ?(latestPracticeAttempt.rows[0].source_priority===1?"revision":"lesson"):undefined;
    latestPracticeAttemptCorrect=latestPracticeAttempt.rows[0]?.is_correct
     ??(revisionAttemptContext.attemptCount>0?revisionAttemptContext.lastAttemptCorrect:exerciseAttemptContext.lastAttemptCorrect);
    if(latestPracticeAttemptCorrect===false){
     const authoredFocus=await client.query<{feedback_category:string|null}>(
      `SELECT exercise.value->>'incorrect_feedback_category' AS feedback_category
       FROM lesson_versions lv
       JOIN lessons l ON l.current_published_version_id=lv.id AND l.id=$1
       CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN jsonb_typeof(lv.content->'blocks')='array' THEN lv.content->'blocks' ELSE '[]'::jsonb END
       ) AS exercise(value)
       WHERE lv.status='published' AND lv.learning_direction=$2
        AND exercise.value->>'type'='exercise' AND exercise.value->>'id'=$3
       LIMIT 1`,
      [snapshot.current_lesson_id,snapshot.learning_direction,snapshot.current_exercise_id]
     );
     const candidate=authoredFocus.rows[0]?.feedback_category;
     if(["grammar","vocabulary","spelling","meaning","word_order","other"].includes(candidate??""))exerciseFeedbackCategory=candidate??null;
    }
   }
   const recurringFocus=await client.query<{category:string;affected_exercises:number}>(
    `WITH recent_exercises AS (
      SELECT DISTINCT recent.lesson_id,recent.exercise_id
      FROM (
       SELECT a.lesson_id,a.exercise_id
       FROM learner_exercise_attempts a
       WHERE a.user_id=$1 AND a.learning_direction=$2 AND a.attempted_at>=now()-interval '30 days'
       UNION
       SELECT a.lesson_id,a.exercise_id
       FROM learner_revision_attempts a
       WHERE a.user_id=$1 AND a.learning_direction=$2 AND a.attempted_at>=now()-interval '30 days'
      ) recent
     ), latest_by_exercise AS (
      SELECT recent.lesson_id,recent.exercise_id,latest.lesson_version_id,latest.learning_direction,latest.is_correct,latest.attempted_at
      FROM recent_exercises recent
      CROSS JOIN LATERAL (
       SELECT attempts.lesson_version_id,attempts.learning_direction,attempts.is_correct,attempts.attempted_at
       FROM (
        SELECT a.id,a.lesson_version_id,a.learning_direction,a.is_correct,a.attempted_at,0 AS source_priority
        FROM learner_exercise_attempts a
        WHERE a.user_id=$1 AND a.learning_direction=$2
         AND a.lesson_id=recent.lesson_id AND a.exercise_id=recent.exercise_id
        UNION ALL
        SELECT a.id,a.lesson_version_id,a.learning_direction,a.is_correct,a.attempted_at,1 AS source_priority
        FROM learner_revision_attempts a
        WHERE a.user_id=$1 AND a.learning_direction=$2
         AND a.lesson_id=recent.lesson_id AND a.exercise_id=recent.exercise_id
       ) attempts
       ORDER BY attempts.attempted_at DESC,attempts.source_priority DESC,attempts.id DESC
       LIMIT 1
      ) latest
     ), current_incorrect AS (
      SELECT latest.lesson_id,latest.exercise_id,block.value->>'incorrect_feedback_category' AS category
      FROM latest_by_exercise latest
      JOIN lessons l ON l.id=latest.lesson_id AND l.current_published_version_id=latest.lesson_version_id AND l.status='published'
      JOIN modules m ON m.id=l.module_id
      JOIN courses c ON c.id=m.course_id AND c.status='published' AND c.learning_direction=latest.learning_direction
      JOIN lesson_versions lv ON lv.id=latest.lesson_version_id AND lv.lesson_id=l.id AND lv.status='published'
       AND (c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved')
      CROSS JOIN LATERAL jsonb_array_elements(
       CASE WHEN jsonb_typeof(lv.content->'blocks')='array' THEN lv.content->'blocks' ELSE '[]'::jsonb END
      ) AS block(value)
      WHERE latest.is_correct=false AND block.value->>'type'='exercise'
       AND block.value->>'id'=latest.exercise_id
       AND block.value->>'incorrect_feedback_category'=ANY($3::text[])
     )
     SELECT category,COUNT(DISTINCT (lesson_id,exercise_id))::int AS affected_exercises
     FROM current_incorrect
     GROUP BY category
     HAVING COUNT(DISTINCT (lesson_id,exercise_id))>=2
     ORDER BY affected_exercises DESC,category ASC
     LIMIT 5`,
    [learner.id,snapshot.learning_direction,["grammar","vocabulary","spelling","meaning","word_order","other"]]
   );
   recentExerciseFocus=recurringFocus.rows.map(row=>({category:row.category,affectedExercises:row.affected_exercises}));
   const existing=await client.query<{role:"user"|"assistant";content:string}>(
    "SELECT role,content FROM gabroo_conversation_messages WHERE conversation_id=$1 ORDER BY sequence_number DESC LIMIT 20",[snapshot.id]);
   history=[...existing.rows].reverse();
   await client.query("COMMIT");
  }catch(e){
   await client.query("ROLLBACK").catch(()=>undefined);
   request.log.error({request_id:request.id},"Gabroo conversation context load failed");
   return error(reply,request.id,503,"GABROO_REPLY_UNAVAILABLE","Gabroo could not load this conversation just now. Please try again.");
  }finally{
   client.release();
  }
  const usageMatches=detectVocabularyUsage(parsedBody.data.message,vocabularyUsageCandidates);
  const sentenceAttemptMatches=usageMatches.filter(match=>match.usageKind==="sentence_attempt").slice(0,5);
  const controller=new AbortController();
  let timeout:ReturnType<typeof setTimeout>|undefined;
  let response:{content:string;vocabularyEvaluations?:unknown};
  try{
   const timedOut=new Promise<never>((_,reject)=>{
    timeout=setTimeout(()=>{controller.abort();reject(new Error("Gabroo provider timed out"));},PROVIDER_TIMEOUT_MS);
   });
   response=await Promise.race([
    provider.reply({
     mode:snapshot!.mode,
     supportLanguage:snapshot!.support_language,
     learningDirection:snapshot!.learning_direction,
     targetLanguage:snapshot!.target_language,
     history:[...history,{role:"user",content:parsedBody.data.message}],
     signal:controller.signal,
     voiceInput:Boolean(parsedBody.data.voice_receipt_id),
     curriculumContext,
     vocabularyEvaluationTargets:sentenceAttemptMatches.map(match=>({vocabularyItemId:match.vocabularyItemId,matchedTerm:match.matchedTerm})),
     teachingPolicy:(()=>{
      const policy=buildGabrooTeachingPolicy({
      mode:snapshot!.mode,
      supportLanguage:snapshot!.support_language,
      learningDirection:snapshot!.learning_direction,
      targetLanguage:snapshot!.target_language,
      preferredName:learnerProfile?.display_name,
      learningGoal:learnerProfile?.learning_goal,
      profileCorrectionPreference:learnerProfile?.correction_mode,
      lessonContext:curriculumContext.map(item=>({title:item.title,speakingCompletionEvidence:item.speakingCompletionEvidence})),
      currentExerciseId:snapshot!.current_exercise_id,
      exerciseAttemptContext,
      revisionAttemptContext,
      exerciseFeedbackCategory,
      latestPracticeAttemptSource,
      latestPracticeAttemptCorrect,
      recentExerciseFocus,
      learnerMemory:savedMemory.map(item=>({category:item.category,memoryKey:item.memory_key,content:item.content})),
      vocabularyReviewContext,
      vocabularyRetentionContext
      });
      policy.responseGuidance.push(...buildVocabularyUsageCoaching(usageMatches,recentlyPractisedVocabularyIds,priorConversationVocabularyUsage));
      policy.responseGuidance.push(...buildVocabularyTransferEvaluationGuidance(usageMatches));
      return policy;
     })()
    }),
    timedOut
   ]);
  }catch(e){
   request.log.error({request_id:request.id},"Gabroo conversation provider request failed");
   await pool.query("DELETE FROM gabroo_message_requests WHERE conversation_id=$1 AND request_id=$2 AND state='processing'",[parsedId.data,parsedBody.data.request_id]).catch(()=>undefined);
   return error(reply,request.id,503,"GABROO_REPLY_UNAVAILABLE","Gabroo could not respond just now. Your message was not saved; please try again.");
  }finally{
   if(timeout)clearTimeout(timeout);
  }
  const answer=typeof response?.content==="string"?response.content.trim():"";
  if(!answer||answer.length>12000){
   await pool.query("DELETE FROM gabroo_message_requests WHERE conversation_id=$1 AND request_id=$2 AND state='processing'",[parsedId.data,parsedBody.data.request_id]).catch(()=>undefined);
   return error(reply,request.id,503,"GABROO_REPLY_UNAVAILABLE","Gabroo returned an invalid response. Your message was not saved.");
  }
  const writeClient:PoolClient=await pool.connect();
  try{
   await writeClient.query("BEGIN");
   const current=await writeClient.query<{status:string;turn_count:number}>(
    "SELECT status,turn_count FROM gabroo_conversations WHERE id=$1 AND user_id=$2 FOR UPDATE",[parsedId.data,learner.id]);
   const latest=current.rows[0];
   if(!latest){await writeClient.query("ROLLBACK");return error(reply,request.id,404,"CONVERSATION_NOT_FOUND","This conversation is not available.");}
   if(latest.status!=="open"){await writeClient.query("DELETE FROM gabroo_message_requests WHERE conversation_id=$1 AND request_id=$2 AND state='processing'",[parsedId.data,parsedBody.data.request_id]);await writeClient.query("COMMIT");return error(reply,request.id,409,"CONVERSATION_CLOSED","This conversation was closed while Gabroo was responding.");}
   if(latest.turn_count!==snapshot!.turn_count){await writeClient.query("DELETE FROM gabroo_message_requests WHERE conversation_id=$1 AND request_id=$2 AND state='processing'",[parsedId.data,parsedBody.data.request_id]);await writeClient.query("COMMIT");return error(reply,request.id,409,"CONVERSATION_UPDATED_RETRY","A newer message was saved first. Please reload the conversation and try again.");}
   const active=await writeClient.query("SELECT user_id FROM active_subscription_entitlements WHERE user_id=$1",[learner.id]);
   if(!active.rows[0]){await writeClient.query("DELETE FROM gabroo_message_requests WHERE conversation_id=$1 AND request_id=$2 AND state='processing'",[parsedId.data,parsedBody.data.request_id]);await writeClient.query("COMMIT");return error(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","Your Gabroo subscription is no longer active. Your conversation remains saved.");}
   let voiceReceipt:{id:string;provider_transcript_hash:string;language_detected:"ml"|"en"|"mixed"|"unknown"}|undefined;
   if(parsedBody.data.voice_receipt_id){
    const receipt=await writeClient.query<{id:string;provider_transcript_hash:string;language_detected:"ml"|"en"|"mixed"|"unknown"}>(
     "SELECT id,provider_transcript_hash,language_detected FROM gabroo_voice_recognition_receipts WHERE id=$1 AND user_id=$2 AND conversation_id=$3 AND consumed_at IS NULL AND expires_at>now() FOR UPDATE",
     [parsedBody.data.voice_receipt_id,learner.id,parsedId.data]
    );
    voiceReceipt=receipt.rows[0];
    if(!voiceReceipt){
     await writeClient.query("DELETE FROM gabroo_message_requests WHERE conversation_id=$1 AND request_id=$2 AND state='processing'",[parsedId.data,parsedBody.data.request_id]);
     await writeClient.query("COMMIT");
     return error(reply,request.id,410,"VOICE_RECEIPT_INVALID","This voice transcript confirmation has expired or was already used. Please record and review a new message.");
    }
   }
   const userSequence=latest.turn_count*2+1;
   const assistantSequence=userSequence+1;
   const inserted=await writeClient.query(
    "INSERT INTO gabroo_conversation_messages(conversation_id,sequence_number,role,content) VALUES($1,$2,'user',$3),($1,$4,'assistant',$5) RETURNING id,sequence_number,role,content,created_at",
    [parsedId.data,userSequence,parsedBody.data.message,assistantSequence,answer]);
   const userMessage=inserted.rows.find((message:any)=>message.role==="user");
   const assistantMessage=inserted.rows.find((message:any)=>message.role==="assistant");
   const vocabularyUsageMatches=userMessage?detectVocabularyUsage(parsedBody.data.message,vocabularyUsageCandidates):[];
   for(const match of vocabularyUsageMatches){
    await writeClient.query(
     "INSERT INTO learner_vocabulary_usage(vocabulary_item_id,user_id,conversation_id,conversation_message_id,matched_term,usage_kind,message_token_count,context_token_count) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(vocabulary_item_id,conversation_message_id) DO NOTHING",
     [match.vocabularyItemId,learner.id,parsedId.data,userMessage.id,match.matchedTerm,match.usageKind,match.messageTokenCount,match.contextTokenCount]
    );
   }
   const validatedFeedback=validateVocabularyFeedback(response.vocabularyEvaluations,sentenceAttemptMatches.map(match=>match.vocabularyItemId));
   if(userMessage&&assistantMessage){
    for(const feedback of validatedFeedback){
     await writeClient.query(
      "INSERT INTO learner_vocabulary_feedback(vocabulary_item_id,user_id,conversation_id,learner_message_id,assistant_message_id,meaning_fit,grammar,context_naturalness,feedback) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(vocabulary_item_id,learner_message_id) DO NOTHING",
      [feedback.vocabulary_item_id,learner.id,parsedId.data,userMessage.id,assistantMessage.id,feedback.meaning_fit,feedback.grammar,feedback.context_naturalness,feedback.feedback]
     );
    }
   }
   if(voiceReceipt&&userMessage&&snapshot!.learning_session_id){
    await recordVerifiedGabrooSpeakingTurn(writeClient,{
     learnerId:learner.id,learningSessionId:snapshot!.learning_session_id,
     learnerTranscript:parsedBody.data.message,gabrooReply:answer,
     inputLanguage:voiceReceipt.language_detected,supportLanguage:snapshot!.support_language
    });
   }
   if(voiceReceipt&&userMessage){
    const reviewedHash=createHash("sha256").update(parsedBody.data.message).digest("hex");
    await writeClient.query(
     "UPDATE gabroo_voice_recognition_receipts SET reviewed_transcript_hash=$2,transcript_edited=(provider_transcript_hash<>$2),consumed_at=now(),consumed_message_id=$3 WHERE id=$1 AND consumed_at IS NULL",
     [voiceReceipt.id,reviewedHash,userMessage.id]
    );
   }
   await writeClient.query("UPDATE gabroo_conversations SET turn_count=turn_count+1,updated_at=now() WHERE id=$1",[parsedId.data]);
   const result={messages:inserted.rows};
   await writeClient.query("UPDATE gabroo_message_requests SET state='completed',response=$3::jsonb,lease_expires_at=NULL,updated_at=now() WHERE conversation_id=$1 AND request_id=$2",[parsedId.data,parsedBody.data.request_id,JSON.stringify(result)]);
   await writeClient.query("COMMIT");
   return result;
  }catch(e){
   await writeClient.query("ROLLBACK").catch(()=>undefined);
   request.log.error({request_id:request.id},"Gabroo conversation save failed");
   return error(reply,request.id,503,"GABROO_REPLY_UNAVAILABLE","Gabroo could not save this reply. Your message was not saved; please try again.");
  }finally{
   writeClient.release();
  }
 });
}
