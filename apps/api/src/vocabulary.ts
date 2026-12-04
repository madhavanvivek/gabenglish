import type {FastifyInstance} from "fastify";
import {z} from "zod";
import type {Pool} from "pg";
import type {AppConfig} from "./config.js";
import {authenticateLearner} from "./auth.js";
import {getActiveSubscriptionEntitlement} from "./subscriptions.js";
import {classifyVocabularyRecall,vocabularyReviewAction} from "./vocabulary-retention.js";
import {scheduleVocabularyReview} from "./vocabulary-review-schedule.js";
import {buildVocabularyEvidenceRecord,type VocabularyEvidenceSourceRow} from "./vocabulary-evidence.js";
import {buildVocabularyTimeline,buildVocabularyTransferReport,type VocabularyTransferFeedbackSource} from "./vocabulary-timeline.js";
import {buildVocabularyChallengeReport,type VocabularyChallengeWordRow} from "./vocabulary-challenge.js";
import {buildVocabularyChallengeHistory,type VocabularyChallengeHistoryRow} from "./vocabulary-challenge.js";

const directionSchema=z.enum(["ml_to_en","en_to_ml"]);
const createSchema=z.object({
 source_term:z.string().trim().min(1).max(160),
 target_term:z.string().trim().min(1).max(240),
 example:z.string().trim().max(500).optional(),
 lesson_id:z.string().uuid().optional()
}).strict();
const reviewSchema=z.object({rating:z.enum(["again","hard","good","easy"])}).strict();
const challengeCreateSchema=z.object({conversation_id:z.string().uuid(),vocabulary_item_ids:z.array(z.string().uuid()).min(2).max(3)}).strict();
const idSchema=z.string().uuid();
function fail(reply:any,requestId:string,status:number,code:string,message:string){
 return reply.code(status).send({error:{code,message,request_id:requestId}});
}
async function learnerContext(request:any,reply:any,pool:Pool,config:AppConfig){
 const learner=await authenticateLearner(request,pool,config);
 if(!learner){fail(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in with your verified account.");return;}
 if(!await getActiveSubscriptionEntitlement(pool,learner.id)){fail(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active subscription is required to save and review vocabulary.");return;}
 const preference=await pool.query<{learning_direction:"ml_to_en"|"en_to_ml"}>(
  "SELECT learning_direction FROM user_preferences WHERE user_id=$1",[learner.id]
 );
 return {learner,direction:preference.rows[0]?.learning_direction??"ml_to_en" as const};
}
export async function registerVocabularyRoutes(app:FastifyInstance,pool:Pool,config:AppConfig){
 app.get("/api/v1/vocabulary/review",async(request,reply)=>{
  const context=await learnerContext(request,reply,pool,config);if(!context)return;
  const raw=(request.query as {limit?:string}).limit;
  const limit=raw===undefined?20:Number(raw);
  if(!Number.isInteger(limit)||limit<1||limit>100)return fail(reply,request.id,400,"VALIDATION_ERROR","Limit must be a whole number from 1 to 100.");
  const rows=await pool.query(
   `SELECT id,learning_direction,source_term,target_term,example,source_lesson_id,
     due_at,interval_days,ease_factor,repetitions,lapses,last_reviewed_at,created_at
    FROM learner_vocabulary_items
    WHERE user_id=$1 AND learning_direction=$2 AND status='active' AND due_at<=now()
    ORDER BY due_at,id LIMIT $3`,
   [context.learner.id,context.direction,limit]
  );
  return {learning_direction:context.direction,items:rows.rows};
 });
 app.get("/api/v1/vocabulary/review/priority",async(request,reply)=>{
  const context=await learnerContext(request,reply,pool,config);if(!context)return;
  const raw=(request.query as {limit?:string}).limit;
  const limit=raw===undefined?20:Number(raw);
  if(!Number.isInteger(limit)||limit<1||limit>100)return fail(reply,request.id,400,"VALIDATION_ERROR","Limit must be a whole number from 1 to 100.");
  const result=await pool.query<{id:string;source_term:string;target_term:string;due_at:Date;latest_rating:string|null;review_count:number;previous_interval_days:number|null;elapsed_days:string|null}>(
   `WITH ordered_reviews AS (
      SELECT r.vocabulary_item_id,r.rating,r.reviewed_at,
       LAG(r.reviewed_at) OVER(PARTITION BY r.vocabulary_item_id ORDER BY r.reviewed_at,r.id) AS previous_reviewed_at,
       LAG(r.next_interval_days) OVER(PARTITION BY r.vocabulary_item_id ORDER BY r.reviewed_at,r.id) AS previous_interval_days,
       COUNT(*) OVER(PARTITION BY r.vocabulary_item_id)::int AS review_count,
       ROW_NUMBER() OVER(PARTITION BY r.vocabulary_item_id ORDER BY r.reviewed_at DESC,r.id DESC) AS recency
      FROM learner_vocabulary_reviews r WHERE r.user_id=$1
    )
    SELECT i.id,i.source_term,i.target_term,i.due_at,o.rating AS latest_rating,
     COALESCE(o.review_count,0)::int AS review_count,o.previous_interval_days,
     CASE WHEN o.previous_reviewed_at IS NULL THEN NULL
      ELSE EXTRACT(EPOCH FROM(o.reviewed_at-o.previous_reviewed_at))/86400 END::text AS elapsed_days
    FROM learner_vocabulary_items i
    LEFT JOIN ordered_reviews o ON o.vocabulary_item_id=i.id AND o.recency=1
    WHERE i.user_id=$1 AND i.learning_direction=$2 AND i.status='active' AND i.due_at<=now()
    ORDER BY i.due_at,i.id LIMIT 200`,
   [context.learner.id,context.direction]
  );
  const items=result.rows.map(row=>{
   const recallSignal=classifyVocabularyRecall({reviewCount:row.review_count,latestRating:row.latest_rating,elapsedDays:row.elapsed_days===null?null:Number(row.elapsed_days),scheduledIntervalDays:row.previous_interval_days});
   const recommendation=vocabularyReviewAction(recallSignal);
   return {id:row.id,source_term:row.source_term,target_term:row.target_term,due_at:row.due_at,review_count:row.review_count,latest_rating:row.latest_rating,recall_signal:recallSignal,...recommendation};
  }).sort((a,b)=>a.priority-b.priority||new Date(a.due_at).getTime()-new Date(b.due_at).getTime()).slice(0,limit);
  return {learning_direction:context.direction,signal_basis:"learner_self_rating_and_review_timing",items};
 });
 app.get("/api/v1/vocabulary/evidence",async(request,reply)=>{
  const context=await learnerContext(request,reply,pool,config);if(!context)return;
  const result=await pool.query<VocabularyEvidenceSourceRow>(
   `WITH review_evidence AS (
      SELECT r.vocabulary_item_id,
       COUNT(*)::int AS review_count,
       COUNT(*) FILTER (WHERE r.rating='again')::int AS again_count,
       COUNT(*) FILTER (WHERE r.rating='hard')::int AS hard_count,
       COUNT(*) FILTER (WHERE r.rating='good')::int AS good_count,
       COUNT(*) FILTER (WHERE r.rating='easy')::int AS easy_count,
       (array_agg(r.rating ORDER BY r.reviewed_at DESC,r.id DESC))[1] AS latest_rating,
       MAX(r.reviewed_at)::text AS last_reviewed_at
      FROM learner_vocabulary_reviews r
      JOIN learner_vocabulary_items owner_item ON owner_item.id=r.vocabulary_item_id
       AND owner_item.user_id=r.user_id AND owner_item.learning_direction=$2 AND owner_item.status='active'
      WHERE r.user_id=$1
      GROUP BY r.vocabulary_item_id
    ), usage_evidence AS (
      SELECT u.vocabulary_item_id,
       COUNT(*)::int AS detected_use_count,
       COUNT(*) FILTER (WHERE u.usage_kind='mention')::int AS mention_count,
       COUNT(*) FILTER (WHERE u.usage_kind='sentence_attempt')::int AS sentence_attempt_count,
       COUNT(DISTINCT u.conversation_id)::int AS conversation_count,
       MAX(u.detected_at)::text AS last_detected_at
      FROM learner_vocabulary_usage u
      JOIN learner_vocabulary_items owner_item ON owner_item.id=u.vocabulary_item_id
       AND owner_item.user_id=u.user_id AND owner_item.learning_direction=$2 AND owner_item.status='active'
      WHERE u.user_id=$1
      GROUP BY u.vocabulary_item_id
    ), feedback_evidence AS (
      SELECT f.vocabulary_item_id,
       COUNT(*)::int AS feedback_count,
       (array_agg(f.created_at ORDER BY f.created_at DESC,f.id DESC))[1]::text AS latest_feedback_created_at,
       (array_agg(f.meaning_fit ORDER BY f.created_at DESC,f.id DESC))[1] AS latest_meaning_fit,
       (array_agg(f.grammar ORDER BY f.created_at DESC,f.id DESC))[1] AS latest_grammar,
       (array_agg(f.context_naturalness ORDER BY f.created_at DESC,f.id DESC))[1] AS latest_context_naturalness,
       (array_agg(f.feedback ORDER BY f.created_at DESC,f.id DESC))[1] AS latest_feedback
      FROM learner_vocabulary_feedback f
      JOIN learner_vocabulary_items owner_item ON owner_item.id=f.vocabulary_item_id
       AND owner_item.user_id=f.user_id AND owner_item.learning_direction=$2 AND owner_item.status='active'
      WHERE f.user_id=$1
      GROUP BY f.vocabulary_item_id
    )
    SELECT i.id,i.source_term,i.target_term,
     COALESCE(r.review_count,0)::int AS review_count,
     COALESCE(r.again_count,0)::int AS again_count,
     COALESCE(r.hard_count,0)::int AS hard_count,
     COALESCE(r.good_count,0)::int AS good_count,
     COALESCE(r.easy_count,0)::int AS easy_count,
     r.latest_rating,r.last_reviewed_at,
     COALESCE(u.detected_use_count,0)::int AS detected_use_count,
     COALESCE(u.mention_count,0)::int AS mention_count,
     COALESCE(u.sentence_attempt_count,0)::int AS sentence_attempt_count,
     COALESCE(u.conversation_count,0)::int AS conversation_count,
     u.last_detected_at,
     COALESCE(f.feedback_count,0)::int AS feedback_count,
     f.latest_feedback_created_at,f.latest_meaning_fit,f.latest_grammar,
     f.latest_context_naturalness,f.latest_feedback
    FROM learner_vocabulary_items i
    LEFT JOIN review_evidence r ON r.vocabulary_item_id=i.id
    LEFT JOIN usage_evidence u ON u.vocabulary_item_id=i.id
    LEFT JOIN feedback_evidence f ON f.vocabulary_item_id=i.id
    WHERE i.user_id=$1 AND i.learning_direction=$2 AND i.status='active'
    ORDER BY i.updated_at DESC,i.id LIMIT 200`,
   [context.learner.id,context.direction]
  );
  return {
   learning_direction:context.direction,
   evidence_basis:"persisted_review_events_usage_events_and_model_generated_contextual_feedback",
   items:result.rows.map(buildVocabularyEvidenceRecord)
  };
 });
 app.post("/api/v1/vocabulary/challenge",async(request,reply)=>{
  const context=await learnerContext(request,reply,pool,config);if(!context)return;
  const parsed=challengeCreateSchema.safeParse(request.body);
  if(!parsed.success)return fail(reply,request.id,400,"VALIDATION_ERROR","Choose two or three distinct saved vocabulary items and a valid conversation.");
  if(new Set(parsed.data.vocabulary_item_ids).size!==parsed.data.vocabulary_item_ids.length)return fail(reply,request.id,400,"VALIDATION_ERROR","Choose two or three distinct saved vocabulary items.");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   // Serialize registrations for one conversation so simultaneous, different selections
   // cannot interleave and create a mixed challenge set.
   await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1::text,0))",[parsed.data.conversation_id]);
   const conversation=await client.query("SELECT id FROM gabroo_conversations WHERE id=$1 AND user_id=$2",[parsed.data.conversation_id,context.learner.id]);
   if(!conversation.rows[0]){
    await client.query("ROLLBACK");
    return fail(reply,request.id,404,"CONVERSATION_NOT_FOUND","This conversation is not available.");
   }
   const owned=await client.query("SELECT id FROM learner_vocabulary_items WHERE id=ANY($1::uuid[]) AND user_id=$2 AND learning_direction=$3 AND status='active'",[parsed.data.vocabulary_item_ids,context.learner.id,context.direction]);
   if(owned.rows.length!==parsed.data.vocabulary_item_ids.length){
    await client.query("ROLLBACK");
    return fail(reply,request.id,404,"VOCABULARY_NOT_FOUND","One or more selected words are no longer available.");
   }
   const existing=await client.query<{vocabulary_item_id:string}>("SELECT vocabulary_item_id FROM learner_vocabulary_challenge_items WHERE conversation_id=$1 AND user_id=$2",[parsed.data.conversation_id,context.learner.id]);
   if(existing.rows.length>0){
    const existingIds=existing.rows.map(row=>row.vocabulary_item_id).sort();
    const requestedIds=[...parsed.data.vocabulary_item_ids].sort();
    if(existingIds.length!==requestedIds.length||existingIds.some((id,index)=>id!==requestedIds[index])){
     await client.query("ROLLBACK");
     return fail(reply,request.id,409,"CHALLENGE_ALREADY_REGISTERED","This conversation already has a different vocabulary challenge.");
    }
   }
   await client.query(
    `INSERT INTO learner_vocabulary_challenge_items(conversation_id,user_id,vocabulary_item_id)
     SELECT $1,$2,selected.id FROM unnest($3::uuid[]) AS selected(id)
     ON CONFLICT(conversation_id,vocabulary_item_id) DO NOTHING`,
    [parsed.data.conversation_id,context.learner.id,parsed.data.vocabulary_item_ids]
   );
   await client.query("COMMIT");
   return {conversation_id:parsed.data.conversation_id,selected_word_count:parsed.data.vocabulary_item_ids.length};
  }catch(error){
   await client.query("ROLLBACK").catch(()=>undefined);
   throw error;
  }finally{
   client.release();
  }
 });
 app.get("/api/v1/vocabulary/challenge/:conversationId",async(request,reply)=>{
  const context=await learnerContext(request,reply,pool,config);if(!context)return;
  const parsedConversation=idSchema.safeParse((request.params as {conversationId?:string}).conversationId);
  if(!parsedConversation.success)return fail(reply,request.id,400,"VALIDATION_ERROR","A valid conversation ID is required.");
  const conversation=await pool.query("SELECT id FROM gabroo_conversations WHERE id=$1 AND user_id=$2",[parsedConversation.data,context.learner.id]);
  if(!conversation.rows[0])return fail(reply,request.id,404,"CONVERSATION_NOT_FOUND","This conversation is not available.");
  const result=await pool.query<VocabularyChallengeWordRow>(
   `WITH selected AS (
      SELECT i.id,i.source_term,i.target_term,ci.created_at
      FROM learner_vocabulary_challenge_items ci
      JOIN learner_vocabulary_items i ON i.id=ci.vocabulary_item_id
      WHERE ci.conversation_id=$1 AND ci.user_id=$2
       AND i.user_id=$2 AND i.learning_direction=$3 AND i.status='active'
    ), usage AS (
      SELECT u.vocabulary_item_id,
       COUNT(*)::int AS detected_use_count,
       COUNT(*) FILTER (WHERE u.usage_kind='mention')::int AS mention_count,
       COUNT(*) FILTER (WHERE u.usage_kind='sentence_attempt')::int AS sentence_attempt_count,
       MAX(u.detected_at) AS last_used_at
      FROM learner_vocabulary_usage u
      WHERE u.user_id=$2 AND u.conversation_id=$1 AND u.vocabulary_item_id IN (SELECT id FROM selected)
      GROUP BY u.vocabulary_item_id
    ), feedback AS (
      SELECT f.vocabulary_item_id,COUNT(*)::int AS feedback_count,
       (array_agg(f.meaning_fit ORDER BY f.created_at DESC,f.id DESC))[1] AS latest_meaning_fit,
       (array_agg(f.grammar ORDER BY f.created_at DESC,f.id DESC))[1] AS latest_grammar,
       (array_agg(f.context_naturalness ORDER BY f.created_at DESC,f.id DESC))[1] AS latest_context_naturalness,
       (array_agg(f.feedback ORDER BY f.created_at DESC,f.id DESC))[1] AS latest_feedback
      FROM learner_vocabulary_feedback f
      WHERE f.user_id=$2 AND f.conversation_id=$1 AND f.vocabulary_item_id IN (SELECT id FROM selected)
      GROUP BY f.vocabulary_item_id
    )
    SELECT s.id,s.source_term,s.target_term,
     COALESCE(u.detected_use_count,0)::int AS detected_use_count,
     COALESCE(u.mention_count,0)::int AS mention_count,
     COALESCE(u.sentence_attempt_count,0)::int AS sentence_attempt_count,
     COALESCE(f.feedback_count,0)::int AS feedback_count,
     f.latest_meaning_fit,f.latest_grammar,f.latest_context_naturalness,
     f.latest_feedback,u.last_used_at
    FROM selected s
    LEFT JOIN usage u ON u.vocabulary_item_id=s.id
    LEFT JOIN feedback f ON f.vocabulary_item_id=s.id
    ORDER BY s.created_at,s.id`,
   [parsedConversation.data,context.learner.id,context.direction]
  );
  
  return buildVocabularyChallengeReport(parsedConversation.data,result.rows);
 });
 app.get("/api/v1/vocabulary/challenge-history",async(request,reply)=>{
  const context=await learnerContext(request,reply,pool,config);if(!context)return;
  const result=await pool.query<VocabularyChallengeHistoryRow>(
   \`WITH recent_sessions AS (
      SELECT ci.conversation_id,MIN(ci.created_at) AS started_at,MAX(g.updated_at) AS updated_at
      FROM learner_vocabulary_challenge_items ci
      JOIN gabroo_conversations g ON g.id=ci.conversation_id AND g.user_id=ci.user_id
      WHERE ci.user_id=$1
      GROUP BY ci.conversation_id
      ORDER BY MAX(g.updated_at) DESC
      LIMIT 20
    ), usage AS (
      SELECT u.conversation_id,u.vocabulary_item_id,
       COUNT(*)::int AS detected_use_count,
       COUNT(*) FILTER (WHERE u.usage_kind='sentence_attempt')::int AS sentence_attempt_count,
       MAX(u.detected_at) AS last_used_at
      FROM learner_vocabulary_usage u
      JOIN recent_sessions s ON s.conversation_id=u.conversation_id
      WHERE u.user_id=$1
      GROUP BY u.conversation_id,u.vocabulary_item_id
    ), feedback AS (
      SELECT DISTINCT ON (f.conversation_id,f.vocabulary_item_id)
       f.conversation_id,f.vocabulary_item_id,
       COUNT(*) OVER (PARTITION BY f.conversation_id,f.vocabulary_item_id)::int AS feedback_count,
       f.meaning_fit AS latest_meaning_fit,f.grammar AS latest_grammar,
       f.context_naturalness AS latest_context_naturalness,f.feedback AS latest_feedback
      FROM learner_vocabulary_feedback f
      JOIN recent_sessions s ON s.conversation_id=f.conversation_id
      WHERE f.user_id=$1
      ORDER BY f.conversation_id,f.vocabulary_item_id,f.created_at DESC,f.id DESC
    )
    SELECT s.conversation_id,s.started_at,s.updated_at,
     i.id AS vocabulary_item_id,i.source_term,i.target_term,
     COALESCE(u.detected_use_count,0)::int AS detected_use_count,
     COALESCE(u.sentence_attempt_count,0)::int AS sentence_attempt_count,
     COALESCE(f.feedback_count,0)::int AS feedback_count,
     f.latest_meaning_fit,f.latest_grammar,f.latest_context_naturalness,f.latest_feedback,u.last_used_at
    FROM recent_sessions s
    JOIN learner_vocabulary_challenge_items ci ON ci.conversation_id=s.conversation_id AND ci.user_id=$1
    JOIN learner_vocabulary_items i ON i.id=ci.vocabulary_item_id AND i.user_id=$1
    LEFT JOIN usage u ON u.conversation_id=s.conversation_id AND u.vocabulary_item_id=i.id
    LEFT JOIN feedback f ON f.conversation_id=s.conversation_id AND f.vocabulary_item_id=i.id
    ORDER BY s.updated_at DESC,ci.created_at,i.id\`,
   [context.learner.id]
  );
  return {sessions:buildVocabularyChallengeHistory(result.rows)};
 });
 app.get("/api/v1/vocabulary/:id/history",async(request,reply)=>{
  const context=await learnerContext(request,reply,pool,config);if(!context)return;
  const parsedId=idSchema.safeParse((request.params as {id?:string}).id);
  if(!parsedId.success)return fail(reply,request.id,400,"VALIDATION_ERROR","A valid vocabulary item ID is required.");
  const owned=await pool.query<{id:string;source_term:string;target_term:string}>(
   "SELECT id,source_term,target_term FROM learner_vocabulary_items WHERE id=$1 AND user_id=$2 AND learning_direction=$3 AND status='active'",
   [parsedId.data,context.learner.id,context.direction]
  );
  const item=owned.rows[0];
  if(!item)return fail(reply,request.id,404,"VOCABULARY_NOT_FOUND","This saved vocabulary item is not available.");
  const history=await pool.query<{
   id:string;event_type:"self_rating"|"detected_usage"|"gabroo_feedback"|"challenge_selection";occurred_at:Date|string;
   conversation_id:string|null;rating:string|null;usage_kind:string|null;
   meaning_fit:"appropriate"|"needs_work"|"unclear"|null;
   grammar:"appropriate"|"needs_work"|"unclear"|null;
   context_naturalness:"appropriate"|"needs_work"|"unclear"|null;feedback:string|null;
  }>(
   `SELECT id,event_type,occurred_at,conversation_id,rating,usage_kind,meaning_fit,grammar,context_naturalness,feedback
    FROM (
     SELECT r.id::text AS id,'self_rating'::text AS event_type,r.reviewed_at AS occurred_at,
      NULL::text AS conversation_id,r.rating,NULL::text AS usage_kind,NULL::text AS meaning_fit,NULL::text AS grammar,
      NULL::text AS context_naturalness,NULL::text AS feedback
     FROM learner_vocabulary_reviews r
     WHERE r.vocabulary_item_id=$1 AND r.user_id=$2
     UNION ALL
     SELECT u.id::text,'detected_usage'::text,u.detected_at,
      u.conversation_id::text,NULL::text,u.usage_kind,NULL::text,NULL::text,NULL::text,NULL::text
     FROM learner_vocabulary_usage u
     WHERE u.vocabulary_item_id=$1 AND u.user_id=$2
     UNION ALL
     SELECT f.id::text,'gabroo_feedback'::text,f.created_at,
      f.conversation_id::text,NULL::text,NULL::text,f.meaning_fit,f.grammar,f.context_naturalness,f.feedback
     FROM learner_vocabulary_feedback f
     WHERE f.vocabulary_item_id=$1 AND f.user_id=$2
     UNION ALL
     SELECT ci.conversation_id::text || ':' || ci.vocabulary_item_id::text,
      'challenge_selection'::text,ci.created_at,ci.conversation_id::text,
      NULL::text,NULL::text,NULL::text,NULL::text,NULL::text,NULL::text
     FROM learner_vocabulary_challenge_items ci
     WHERE ci.vocabulary_item_id=$1 AND ci.user_id=$2
    ) events
    ORDER BY occurred_at DESC,id DESC
    LIMIT 50`,
   [item.id,context.learner.id]
  );
  const feedbackHistory=await pool.query<VocabularyTransferFeedbackSource>(
   `SELECT conversation_id,created_at,meaning_fit,grammar,context_naturalness,feedback
    FROM learner_vocabulary_feedback
    WHERE vocabulary_item_id=$1 AND user_id=$2
    ORDER BY created_at DESC,id DESC
    LIMIT 30`,
   [item.id,context.learner.id]
  );
  return {
   learning_direction:context.direction,
   item,
   timeline:buildVocabularyTimeline(history.rows),
   transfer_report:buildVocabularyTransferReport(feedbackHistory.rows)
  };
 });
 app.get("/api/v1/vocabulary/stats",async(request,reply)=>{
  const context=await learnerContext(request,reply,pool,config);if(!context)return;
  const result=await pool.query<{
   active_items:number;due_items:number;reviewed_last_7_days:number;positive_ratings_last_7_days:number;
   again_ratings_last_7_days:number;practice_days_last_7_days:number;conversation_uses_total:number;conversation_uses_last_7_days:number;
  }>(
   `WITH item_stats AS (
      SELECT COUNT(*) FILTER (WHERE status='active')::int AS active_items,
       COUNT(*) FILTER (WHERE status='active' AND due_at<=now())::int AS due_items
      FROM learner_vocabulary_items WHERE user_id=$1 AND learning_direction=$2
    ), learner_timezone AS (
      SELECT COALESCE(
       (SELECT tz.name FROM pg_timezone_names tz
        JOIN user_profiles p ON p.timezone=tz.name
        WHERE p.user_id=$1 LIMIT 1),
       'UTC'
      ) AS name
    ), review_stats AS (
      SELECT COUNT(*)::int AS reviewed_last_7_days,
       COUNT(*) FILTER (WHERE r.rating<>'again')::int AS positive_ratings_last_7_days,
       COUNT(*) FILTER (WHERE r.rating='again')::int AS again_ratings_last_7_days,
       COUNT(DISTINCT (r.reviewed_at AT TIME ZONE learner_timezone.name)::date)::int AS practice_days_last_7_days
      FROM learner_vocabulary_reviews r
      JOIN learner_vocabulary_items i ON i.id=r.vocabulary_item_id
      CROSS JOIN learner_timezone
      WHERE r.user_id=$1 AND i.user_id=$1 AND i.learning_direction=$2
       AND r.reviewed_at>=now()-interval '7 days'
    ), usage_stats AS (
      SELECT COUNT(*)::int AS conversation_uses_total,
       COUNT(*) FILTER (WHERE u.detected_at>=now()-interval '7 days')::int AS conversation_uses_last_7_days
      FROM learner_vocabulary_usage u
      JOIN learner_vocabulary_items i ON i.id=u.vocabulary_item_id
      WHERE u.user_id=$1 AND i.user_id=$1 AND i.learning_direction=$2 AND i.status='active'
    )
    SELECT item_stats.active_items,item_stats.due_items,review_stats.reviewed_last_7_days,
     review_stats.positive_ratings_last_7_days,review_stats.again_ratings_last_7_days,
     review_stats.practice_days_last_7_days,usage_stats.conversation_uses_total,
     usage_stats.conversation_uses_last_7_days
     FROM item_stats CROSS JOIN review_stats CROSS JOIN usage_stats`,
   [context.learner.id,context.direction]
  );
  const stats=result.rows[0]??{active_items:0,due_items:0,reviewed_last_7_days:0,positive_ratings_last_7_days:0,again_ratings_last_7_days:0,practice_days_last_7_days:0,conversation_uses_total:0,conversation_uses_last_7_days:0};
  return {learning_direction:context.direction,stats};
 });
 app.get("/api/v1/vocabulary/retention",async(request,reply)=>{
  const context=await learnerContext(request,reply,pool,config);if(!context)return;
  const result=await pool.query<{id:string;source_term:string;target_term:string;due_at:Date;latest_rating:string|null;review_count:number;previous_interval_days:number|null;elapsed_days:string|null}>(
   `WITH ordered_reviews AS (
      SELECT r.vocabulary_item_id,r.rating,r.reviewed_at,r.next_interval_days,
       LAG(r.reviewed_at) OVER(PARTITION BY r.vocabulary_item_id ORDER BY r.reviewed_at,r.id) AS previous_reviewed_at,
       LAG(r.next_interval_days) OVER(PARTITION BY r.vocabulary_item_id ORDER BY r.reviewed_at,r.id) AS previous_interval_days,
       COUNT(*) OVER(PARTITION BY r.vocabulary_item_id)::int AS review_count,
       ROW_NUMBER() OVER(PARTITION BY r.vocabulary_item_id ORDER BY r.reviewed_at DESC,r.id DESC) AS recency
      FROM learner_vocabulary_reviews r WHERE r.user_id=$1
    )
    SELECT i.id,i.source_term,i.target_term,i.due_at,o.rating AS latest_rating,
     COALESCE(o.review_count,0)::int AS review_count,o.previous_interval_days,
     CASE WHEN o.previous_reviewed_at IS NULL THEN NULL
      ELSE EXTRACT(EPOCH FROM(o.reviewed_at-o.previous_reviewed_at))/86400 END::text AS elapsed_days
    FROM learner_vocabulary_items i
    LEFT JOIN ordered_reviews o ON o.vocabulary_item_id=i.id AND o.recency=1
    WHERE i.user_id=$1 AND i.learning_direction=$2 AND i.status='active'
    ORDER BY i.due_at,i.id LIMIT 200`,
   [context.learner.id,context.direction]
  );
  const items=result.rows.map(row=>({
   id:row.id,source_term:row.source_term,target_term:row.target_term,due_at:row.due_at,
   review_count:row.review_count,latest_rating:row.latest_rating,
   elapsed_days_since_previous_review:row.elapsed_days===null?null:Number(row.elapsed_days),
   scheduled_interval_days:row.previous_interval_days,
   recall_signal:classifyVocabularyRecall({reviewCount:row.review_count,latestRating:row.latest_rating,elapsedDays:row.elapsed_days===null?null:Number(row.elapsed_days),scheduledIntervalDays:row.previous_interval_days})
  }));
  return {learning_direction:context.direction,signal_basis:"learner_self_rating_and_review_timing",items};
 });
 app.get("/api/v1/vocabulary",async(request,reply)=>{
  const context=await learnerContext(request,reply,pool,config);if(!context)return;
  const rows=await pool.query(
   `SELECT i.id,i.learning_direction,i.source_term,i.target_term,i.example,i.source_lesson_id,
     i.status,i.due_at,i.interval_days,i.ease_factor,i.repetitions,i.lapses,i.last_reviewed_at,i.created_at,i.updated_at,
     (SELECT COUNT(*)::int FROM learner_vocabulary_usage u WHERE u.vocabulary_item_id=i.id AND u.user_id=$1) AS conversation_use_count,
     (SELECT COUNT(DISTINCT u.conversation_id)::int FROM learner_vocabulary_usage u WHERE u.vocabulary_item_id=i.id AND u.user_id=$1) AS conversation_context_count,
     (SELECT COUNT(*)::int FROM learner_vocabulary_usage u WHERE u.vocabulary_item_id=i.id AND u.user_id=$1 AND u.usage_kind='sentence_attempt') AS sentence_context_use_count,
     (SELECT MAX(u.detected_at) FROM learner_vocabulary_usage u WHERE u.vocabulary_item_id=i.id AND u.user_id=$1) AS last_conversation_use_at
    FROM learner_vocabulary_items i WHERE i.user_id=$1 AND i.learning_direction=$2
    ORDER BY CASE WHEN i.status='active' THEN 0 ELSE 1 END,i.due_at,i.id LIMIT 200`,
   [context.learner.id,context.direction]
  );
  return {learning_direction:context.direction,items:rows.rows};
 });
 app.post("/api/v1/vocabulary",async(request,reply)=>{
  const context=await learnerContext(request,reply,pool,config);if(!context)return;
  const parsed=createSchema.safeParse(request.body);
  if(!parsed.success)return fail(reply,request.id,400,"VALIDATION_ERROR","Provide a source word and its translation; the example is optional.");
  const input=parsed.data;
  let lessonId:string|null=null,versionId:string|null=null;
  if(input.lesson_id){
   const lesson=await pool.query<{lesson_id:string;version_id:string}>(
    `SELECT l.id AS lesson_id,lv.id AS version_id
     FROM lessons l JOIN modules m ON m.id=l.module_id JOIN courses c ON c.id=m.course_id
     JOIN lesson_versions lv ON lv.id=l.current_published_version_id AND lv.lesson_id=l.id
     WHERE l.id=$1 AND l.status='published' AND c.status='published'
       AND c.learning_direction=$2 AND lv.status='published'
       AND (c.learning_direction<>'en_to_ml' OR lv.educator_review_status='approved')`,
    [input.lesson_id,context.direction]
   );
   if(!lesson.rows[0])return fail(reply,request.id,404,"LESSON_NOT_FOUND","This lesson is not published for your selected learning direction.");
   lessonId=lesson.rows[0].lesson_id;versionId=lesson.rows[0].version_id;
  }
  try{
   const created=await pool.query(
    `INSERT INTO learner_vocabulary_items(user_id,learning_direction,source_term,target_term,example,source_lesson_id,source_lesson_version_id)
     VALUES($1,$2,$3,$4,$5,$6,$7)
     RETURNING id,learning_direction,source_term,target_term,example,source_lesson_id,status,due_at,interval_days,ease_factor,repetitions,lapses,last_reviewed_at,created_at,updated_at`,
    [context.learner.id,context.direction,input.source_term,input.target_term,input.example??null,lessonId,versionId]
   );
   return reply.code(201).send({item:created.rows[0]});
  }catch(error){
   if((error as {code?:string}).code==="23505")return fail(reply,request.id,409,"VOCABULARY_ALREADY_SAVED","This vocabulary item is already in your saved list.");
   throw error;
  }
 });
 app.post("/api/v1/vocabulary/:id/review",async(request,reply)=>{
  const context=await learnerContext(request,reply,pool,config);if(!context)return;
  const id=idSchema.safeParse((request.params as {id?:string}).id);
  const parsed=reviewSchema.safeParse(request.body);
  if(!id.success||!parsed.success)return fail(reply,request.id,400,"VALIDATION_ERROR","Choose again, hard, good or easy for a valid vocabulary item.");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   const found=await client.query<{interval_days:number;ease_factor:string;repetitions:number;lapses:number;reviewed_at:Date}>(
    "SELECT interval_days,ease_factor::text,repetitions,lapses,now() AS reviewed_at FROM learner_vocabulary_items WHERE id=$1 AND user_id=$2 AND learning_direction=$3 AND status='active' FOR UPDATE",
    [id.data,context.learner.id,context.direction]
   );
   const current=found.rows[0];
   if(!current){await client.query("ROLLBACK");return fail(reply,request.id,404,"VOCABULARY_NOT_FOUND","This saved vocabulary item is not available.");}
   const rating=parsed.data.rating;
   const schedule=scheduleVocabularyReview({
    interval_days:current.interval_days,
    ease_factor:Number(current.ease_factor),
    repetitions:current.repetitions,
    lapses:current.lapses
   },rating,current.reviewed_at);
   const {intervalDays:nextInterval,easeFactor:nextEase,repetitions:nextRepetitions,lapses:nextLapses,dueAt}=schedule;
   const saved=await client.query(
    `UPDATE learner_vocabulary_items SET interval_days=$3,ease_factor=$4,repetitions=$5,lapses=$6,
      last_reviewed_at=$8,due_at=$7,updated_at=$8
     WHERE id=$1 AND user_id=$2
     RETURNING id,source_term,target_term,due_at,interval_days,ease_factor,repetitions,lapses,last_reviewed_at`,
    [id.data,context.learner.id,nextInterval,nextEase,nextRepetitions,nextLapses,dueAt,current.reviewed_at]
   );
   await client.query(
    "INSERT INTO learner_vocabulary_reviews(vocabulary_item_id,user_id,rating,previous_interval_days,next_interval_days) VALUES($1,$2,$3,$4,$5)",
    [id.data,context.learner.id,rating,current.interval_days,nextInterval]
   );
   await client.query("COMMIT");
   return {item:saved.rows[0],review:{rating,next_interval_days:nextInterval,next_due_at:dueAt}};
  }catch(error){
   await client.query("ROLLBACK").catch(()=>undefined);
   request.log.error({request_id:request.id},"Vocabulary review could not be saved");
   return fail(reply,request.id,503,"VOCABULARY_REVIEW_UNAVAILABLE","Your review could not be saved. Please try again.");
  }finally{client.release();}
 });
 app.delete("/api/v1/vocabulary/:id",async(request,reply)=>{
  const context=await learnerContext(request,reply,pool,config);if(!context)return;
  const id=idSchema.safeParse((request.params as {id?:string}).id);
  if(!id.success)return fail(reply,request.id,400,"VALIDATION_ERROR","Invalid vocabulary item id.");
  const archived=await pool.query(
   "UPDATE learner_vocabulary_items SET status='archived',updated_at=now() WHERE id=$1 AND user_id=$2 AND learning_direction=$3 AND status='active' RETURNING id",
   [id.data,context.learner.id,context.direction]
  );
  if(!archived.rows[0])return fail(reply,request.id,404,"VOCABULARY_NOT_FOUND","This saved vocabulary item is not available.");
  return reply.code(204).send();
 });
}
