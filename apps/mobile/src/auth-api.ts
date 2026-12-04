import type {LearnerLessonContent} from "@gabenglish/contracts";
import * as SecureStore from "expo-secure-store";
import * as FileSystem from "expo-file-system";
import {authTokenResponseSchema,gabrooRecognitionResponseSchema,gabrooRecognitionStatusSchema,type AuthTokenResponse,type GabrooRecognitionLanguage,type GabrooRecognitionResponse,type GabrooRecognitionStatus} from "@gabenglish/contracts";

const API_BASE_URL=process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/$/,"");
const ACCESS_KEY="gabenglish.auth.access";
const REFRESH_KEY="gabenglish.auth.refresh";

export class AuthApiError extends Error{
 constructor(message:string,readonly status?:number){super(message);this.name="AuthApiError";}
}
export type LearnerAccount={
 id:string;email:string|null;email_verified:boolean;phone_verified:boolean;display_name:string|null;locale:string;timezone:string;
};
export type LearnerPreferences={
 learning_direction:"ml_to_en"|"en_to_ml";support_language:"ml"|"en";learning_goal:string|null;correction_mode:"gentle"|"balanced"|"detailed";daily_target_minutes:number;reminders_enabled:boolean;gabroo_speech_rate:number;
};
export type LearnerMe={user:LearnerAccount;preferences:LearnerPreferences|null};

function baseUrl(){
 if(!API_BASE_URL)throw new AuthApiError("The Gabenglish API is not configured. Set EXPO_PUBLIC_API_BASE_URL.");
 try{
  const parsed=new URL(API_BASE_URL);
  const localDevelopmentHost=typeof __DEV__!=="undefined"&&__DEV__&&["localhost","127.0.0.1","10.0.2.2"].includes(parsed.hostname);
  if(parsed.protocol!=="https:"&&!localDevelopmentHost)throw new Error("HTTPS required outside local development");
 }catch{throw new AuthApiError("The Gabenglish API address must be a valid HTTPS URL (HTTP is allowed for localhost and the Android emulator host during development).");}
 return API_BASE_URL;
}
async function parseResponse(response:Response){
 const payload=await response.json().catch(()=>null) as unknown;
 if(!response.ok){
  const message=typeof payload==="object"&&payload!==null&&"error" in payload&&typeof payload.error==="object"&&payload.error!==null&&"message" in payload.error&&typeof payload.error.message==="string"?payload.error.message:`The account service returned an error (${response.status}).`;
  throw new AuthApiError(message,response.status);
 }
 return payload;
}
async function post(path:string,body:unknown){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
 try{
  const response=await fetch(baseUrl()+path,{method:"POST",headers:{"content-type":"application/json",accept:"application/json"},body:JSON.stringify(body),signal:controller.signal});
  return await parseResponse(response);
 }catch(error){
  if(error instanceof AuthApiError)throw error;
  if(error instanceof Error&&error.name==="AbortError")throw new AuthApiError("The account service took too long to respond. Try again.");
  throw new AuthApiError("Could not reach Gabenglish. Check your connection and try again.");
 }finally{clearTimeout(timeout);}
}
async function saveTokens(payload:unknown):Promise<AuthTokenResponse>{
 const parsed=authTokenResponseSchema.safeParse(payload);
 if(!parsed.success)throw new AuthApiError("The account service returned an invalid session response.");
 await SecureStore.setItemAsync(ACCESS_KEY,parsed.data.access_token);
 await SecureStore.setItemAsync(REFRESH_KEY,parsed.data.refresh_token);
 return parsed.data;
}
async function renewSession(){
 const refresh=await SecureStore.getItemAsync(REFRESH_KEY);
 if(!refresh)throw new AuthApiError("Your session has expired. Please sign in again.",401);
 try{
  const payload=await post("/api/v1/auth/refresh",{refresh_token:refresh});
  return await saveTokens(payload);
 }catch(error){
  if(error instanceof AuthApiError&&error.status===401)await clearTokens();
  throw error;
 }
}
async function clearTokens(){
 await Promise.all([SecureStore.deleteItemAsync(ACCESS_KEY),SecureStore.deleteItemAsync(REFRESH_KEY)]);
}

export type OtpChallenge={challenge_id:string;channel:"email"|"phone";masked_destination:string;expires_in_seconds:number;resend_after_seconds:number};
export async function requestLearnerOtp(input:{channel:"email"|"phone";destination:string}){
 return await post("/api/v1/auth/otp/request",input) as OtpChallenge;
}
export async function verifyLearnerOtp(input:{challenge_id:string;code:string}){
 const payload=await post("/api/v1/auth/otp/verify",input);
 const tokens=await saveTokens(payload);
 return {tokens,payload};
}
export async function requestContactOtp(input:{channel:"email"|"phone";destination:string}){
 return await authorized("/api/v1/auth/contacts/otp/request","POST",input) as OtpChallenge;
}
export async function registerLearner(input:{email:string;password:string;display_name?:string}){
 const payload=await post("/api/v1/auth/register",input);
 const tokens=await saveTokens(payload);
 return {tokens,email_verified:false};
}
export async function loginLearner(input:{email:string;password:string}){
 const payload=await post("/api/v1/auth/login",input) as {email_verified?:boolean};
 const tokens=await saveTokens(payload);
 return {tokens,email_verified:Boolean(payload.email_verified)};
}
async function authorized(path:string,method:"GET"|"POST"|"PATCH"|"DELETE",body?:unknown,timeoutMs?:number):Promise<unknown>{
 let access=await SecureStore.getItemAsync(ACCESS_KEY);
 if(!access){await renewSession();access=await SecureStore.getItemAsync(ACCESS_KEY);}
 const send=async()=>{
  const controller=timeoutMs?new AbortController():undefined;
  const timeout=timeoutMs?setTimeout(()=>controller?.abort(),timeoutMs):undefined;
  try{
   return await fetch(baseUrl()+path,{method,headers:{"content-type":"application/json",accept:"application/json",authorization:"Bearer "+access},...(body===undefined?{}:{body:JSON.stringify(body)}),...(controller?{signal:controller.signal}:{})});
  }catch(error){
   if(!timeoutMs)throw error;
   if(error instanceof Error&&error.name==="AbortError")throw new AuthApiError("Gabroo is taking longer than expected. Check your connection and retry; your message is safely saved for recovery.");
   throw new AuthApiError("Could not reach Gabroo. Check your internet connection and retry; your message is safely saved for recovery.");
  }finally{if(timeout!==undefined)clearTimeout(timeout);}
 };
 let response=await send();
 if(response.status===401){
  await renewSession();access=await SecureStore.getItemAsync(ACCESS_KEY);response=await send();
 }
 return parseResponse(response);
}
export async function getLearnerMe(){return await authorized("/api/v1/auth/me","GET") as LearnerMe;}
export type SavedFreeDiagnosticReport={
 report_id:string;
 report:{status:string;recommendation_status:string;assessment_mode:string;response_count:number;extended_samples:number;brief_samples:number;observed_patterns:string[];limitations:string[];next_steps:string[]};
 gabroo_explanation:string;assessment_mode:string;created_at:string;access:"free";
};
export async function getLatestFreeDiagnosticReport(){
 return await authorized("/api/v1/placement/reports/latest","GET") as SavedFreeDiagnosticReport;
}
export async function updateLearnerProfile(input:{display_name?:string;locale?:string;timezone?:string}){
 return await authorized("/api/v1/auth/me","PATCH",input);
}
export async function updateLearnerPreferences(input:Partial<LearnerPreferences>){
 return await authorized("/api/v1/auth/me/preferences","PATCH",input);
}
export async function logoutLearner(){
 const refresh=await SecureStore.getItemAsync(REFRESH_KEY);
 try{if(refresh)await post("/api/v1/auth/logout",{refresh_token:refresh});}
 finally{await clearTokens();}
}

export type GabrooConversationMode="free_flow"|"gentle_correction"|"detailed_correction"|"topic_practice"|"role_play"|"vocabulary_building"|"confidence_practice";
export type GabrooConversation={id:string;title:string|null;mode:GabrooConversationMode;current_lesson_id:string|null;current_exercise_id:string|null;support_language:"ml"|"en";status:"open"|"closed";turn_count:number;created_at:string;updated_at:string;closed_at:string|null};
export type GabrooConversationMessage={id:string;sequence_number:number;role:"user"|"assistant";content:string;created_at:string};
export type SubscriptionStatus={access:"free"|"paid";active:boolean;entitlement:null|{plan_code:string;currency:string;amount_minor:number;period_start:string;period_end:string}};

/**
 * Upload a learner-consented local recording for transcription. The API
 * returns an unconfirmed transcript only; the UI must show it for review.
 * This helper never submits transcript text to a conversation.
 */
export async function recognizeGabrooAudio(input:{
 uri:string;
 mimeType:"audio/mp4"|"audio/m4a"|"audio/wav"|"audio/x-wav"|"audio/webm"|"audio/ogg";
 language:GabrooRecognitionLanguage;
 consentGranted:true;
 conversationId?:string;
 signal?:AbortSignal;
}):Promise<GabrooRecognitionResponse>{
 if(input.consentGranted!==true)throw new AuthApiError("Explicit microphone and transcription consent is required.");
 const upload=async(accessToken:string)=>{
  if(input.signal?.aborted)throw new AuthApiError("Speech recognition was cancelled.");
  const task=FileSystem.createUploadTask(baseUrl()+"/api/v1/gabroo/recognition",input.uri,{
   httpMethod:"POST",
   uploadType:FileSystem.FileSystemUploadType.BINARY_CONTENT,
   headers:{
    authorization:"Bearer "+accessToken,
    "content-type":input.mimeType,
    accept:"application/json",
    "x-gabroo-consent":"true",
    "x-gabroo-language":input.language,
    ...(input.conversationId?{"x-gabroo-conversation-id":input.conversationId}:{})
   }
  });
  const cancel=()=>{void task.cancelAsync().catch(()=>undefined);};
  input.signal?.addEventListener("abort",cancel,{once:true});
  if(input.signal?.aborted){
   input.signal.removeEventListener("abort",cancel);
   throw new AuthApiError("Speech recognition was cancelled.");
  }
  let result:Awaited<ReturnType<typeof task.uploadAsync>>;
  try{result=await task.uploadAsync();}
  catch(error){
   if(input.signal?.aborted)throw new AuthApiError("Speech recognition was cancelled.");
   throw error;
  }finally{input.signal?.removeEventListener("abort",cancel);}
  if(input.signal?.aborted)throw new AuthApiError("Speech recognition was cancelled.");
  if(!result)throw new AuthApiError("Speech recognition upload did not complete.");
  let payload:unknown=null;
  try{payload=JSON.parse(result.body) as unknown;}catch{}
  if(result.status<200||result.status>=300){
   const message=typeof payload==="object"&&payload!==null&&"error" in payload&&typeof payload.error==="object"&&payload.error!==null&&"message" in payload.error&&typeof payload.error.message==="string"?payload.error.message:`Speech recognition is unavailable (${result.status}).`;
   throw new AuthApiError(message,result.status);
  }
  const parsed=gabrooRecognitionResponseSchema.safeParse(payload);
  if(!parsed.success)throw new AuthApiError("Speech recognition returned an invalid response.");
  return parsed.data;
 };
 let access=await SecureStore.getItemAsync(ACCESS_KEY);
 if(!access){await renewSession();access=await SecureStore.getItemAsync(ACCESS_KEY);}
 if(!access)throw new AuthApiError("Your session has expired. Please sign in again.",401);
 if(input.signal?.aborted)throw new AuthApiError("Speech recognition was cancelled.");
 try{
  try{return await upload(access);}
  catch(error){
   if(input.signal?.aborted)throw new AuthApiError("Speech recognition was cancelled.");
   if(!(error instanceof AuthApiError)||error.status!==401)throw error;
   await renewSession();
   if(input.signal?.aborted)throw new AuthApiError("Speech recognition was cancelled.");
   const refreshed=await SecureStore.getItemAsync(ACCESS_KEY);
   if(!refreshed)throw new AuthApiError("Your session has expired. Please sign in again.",401);
   return await upload(refreshed);
  }
 }catch(error){
  if(error instanceof AuthApiError)throw error;
  if(input.signal?.aborted)throw new AuthApiError("Speech recognition was cancelled.");
  throw new AuthApiError("Could not upload the recording. Check your connection and try again.");
 }
}

export type {GabrooRecognitionStatus};
export async function getGabrooRecognitionStatus(){
 const payload=await authorized("/api/v1/gabroo/recognition/status","GET");
 const parsed=gabrooRecognitionStatusSchema.safeParse(payload);
 if(!parsed.success)throw new AuthApiError("Gabroo voice availability returned an invalid response.");
 return parsed.data;
}


export type StageOneLearnerFeedback={
 assessment:null|{status:"submitted"|"under_educator_review"|"reviewed";submitted_at:string|null;learner_reflection:string|null;final_decision:"stage_1_completed"|"more_practice_required"|"deferred"|null;final_decision_note:string|null;final_decided_at:string|null};
 feedback:Array<{domain:"functional_vocabulary"|"grammar_and_patterns"|"listening_comprehension"|"sentence_construction"|"guided_conversation";review_status:"approved"|"needs_revision"|"rejected";rubric_score:number;educator_feedback:string|null;reviewed_at:string}>;
 pending_evidence_count:number;
};
export async function getStageOneLearnerFeedback(){
 return await authorized("/api/v1/stage-one/assessments/feedback","GET") as StageOneLearnerFeedback;
}
export type LatestStageOneCheckpoint={
 assessment:null|{id:string;status:"in_progress"|"submitted"|"under_educator_review"|"reviewed"|"closed";reassessment_of_assessment_id:string|null;created_at:string;updated_at:string};
 evidence:Array<{id:string;domain:"functional_vocabulary"|"grammar_and_patterns"|"listening_comprehension"|"sentence_construction"|"guided_conversation";review_status:"pending"|"approved"|"needs_revision"|"rejected";created_at:string}>;
 progression_decision:"not_made";
};
export async function getLatestStageOneCheckpoint(){
 return await authorized("/api/v1/stage-one/assessments/latest","GET") as LatestStageOneCheckpoint;
}
export async function startStageOneAssessment(){
 return await authorized("/api/v1/stage-one/assessments","POST",{}) as {assessment:{id:string;status:"in_progress";created_at:string};learning_direction:"ml_to_en";stage:1;progression_decision:"not_made"};
}
export async function submitStageOneAssessment(assessmentId:string,input:{learner_confidence_confirmed:true;learner_reflection?:string}){
 return await authorized("/api/v1/stage-one/assessments/"+encodeURIComponent(assessmentId)+"/submit","POST",input) as {assessment:{id:string;status:"submitted";submitted_at:string};progression_decision:"not_made";message:string};
}

export type StageOneReassessment={
 assessment:{id:string;status:"in_progress"|"submitted"|"under_educator_review"|"reviewed"|"closed";created_at:string};
 reassessment_of:string;
 practice_plan:Array<{domain:StageOneLearnerFeedback["feedback"][number]["domain"];lesson_ids:string[];practice:string;educator_feedback:string|null}>;
 progression_decision:"not_made";
 message:string;
};
export async function startStageOneReassessment(){
 return await authorized("/api/v1/stage-one/assessments/reassessment","POST",{}) as StageOneReassessment;
}

export type LearningProgressOverview={
 learning_direction:"ml_to_en"|"en_to_ml";
 summary:{total_courses:number;total_lessons:number;started_lessons:number;completed_lessons:number;progress_percent:number};
 courses:Array<{id:string;code:string;title:string;description:string|null;total_lessons:number;started_lessons:number;completed_lessons:number;progress_percent:number;last_activity_at:string|null}>;
};
export async function getLearningProgressOverview(){
 return await authorized("/api/v1/progress/overview","GET") as LearningProgressOverview;
}


export type PracticeFocusCategory="grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other";
export type LearningPracticeFocusSummary={
 learning_direction:"ml_to_en"|"en_to_ml";
 summary:{categorized_incorrect_attempts:number;categories:number};
 categories:Array<{category:PracticeFocusCategory;incorrect_attempts:number;lessons_affected:number;last_attempted_at:string|null;suggested_lesson_id:string|null;suggested_lesson_title:string|null;suggested_exercise_id:string|null}>;
};
export async function getLearningPracticeFocusSummary(){
 return await authorized("/api/v1/progress/practice-focus","GET") as LearningPracticeFocusSummary;
}

export type LearningRevisionAttempt={response:string;is_correct:boolean;feedback:string|null;feedback_category?:PracticeFocusCategory;attempted_at:string};
export async function getLearningRevisionAttempts(lessonId:string,exerciseId:string){
 return await authorized("/api/v1/learning/lessons/"+encodeURIComponent(lessonId)+"/exercises/"+encodeURIComponent(exerciseId)+"/revision-attempts","GET") as {lesson_id:string;exercise_id:string;learning_direction:"ml_to_en"|"en_to_ml";attempt_mode:"revision";attempts:LearningRevisionAttempt[]};
}
export async function submitLearningRevisionAttempt(lessonId:string,exerciseId:string,response:string){
 return await authorized("/api/v1/learning/lessons/"+encodeURIComponent(lessonId)+"/exercises/"+encodeURIComponent(exerciseId)+"/revision-attempts","POST",{response}) as {lesson_id:string;exercise_id:string;attempt_mode:"revision";result:{correct:boolean;feedback:string;feedback_category?:PracticeFocusCategory}};
}
export type LearnerVocabularyItem={
 id:string;learning_direction:"ml_to_en"|"en_to_ml";source_term:string;target_term:string;example:string|null;
 status?:"active"|"archived";due_at:string;interval_days:number;ease_factor:string|number;conversation_use_count?:number;conversation_context_count?:number;sentence_context_use_count?:number;last_conversation_use_at?:string|null;
 repetitions:number;lapses:number;last_reviewed_at:string|null;created_at:string;updated_at?:string;
};
export async function saveLearnerVocabulary(input:{source_term:string;target_term:string;example?:string;lesson_id?:string}){
 return await authorized("/api/v1/vocabulary","POST",input) as {item:LearnerVocabularyItem};
}
export async function getDueLearnerVocabulary(limit=20){
 return await authorized("/api/v1/vocabulary/review?limit="+encodeURIComponent(String(limit)),"GET") as {learning_direction:"ml_to_en"|"en_to_ml";items:LearnerVocabularyItem[]};
}

export type VocabularyReviewPriorityItem={
 id:string;source_term:string;target_term:string;due_at:string;review_count:number;
 latest_rating:"again"|"hard"|"good"|"easy"|null;
 recall_signal:"insufficient_history"|"needs_revisit"|"early_practice"|"effortful_recall"|"recalled_after_interval";
 priority:1|2|3|4;
 action:"revisit_with_hint"|"practise_with_context"|"recall_without_hint"|"establish_recall_baseline";
};
export async function getPriorityLearnerVocabulary(limit=20){
 return await authorized("/api/v1/vocabulary/review/priority?limit="+encodeURIComponent(String(limit)),"GET") as {
  learning_direction:"ml_to_en"|"en_to_ml";
  signal_basis:"learner_self_rating_and_review_timing";
  items:VocabularyReviewPriorityItem[];
 };
}

export type LearnerVocabularyStats={
 active_items:number;due_items:number;reviewed_last_7_days:number;positive_ratings_last_7_days:number;
 again_ratings_last_7_days:number;practice_days_last_7_days:number;conversation_uses_total:number;conversation_uses_last_7_days:number;
};
export type LearnerVocabularyEvidenceRecord={
 id:string;source_term:string;target_term:string;
 evidence:{
  learner_self_ratings:{
   source:"spaced_repetition_review";review_count:number;
   ratings:{again:number;hard:number;good:number;easy:number};
   latest_rating:"again"|"hard"|"good"|"easy"|null;last_reviewed_at:string|null;interpretation:string;
  };
  detected_usage:{
   source:"learner_authored_conversation_messages";total:number;mentions:number;
   sentence_context_attempts:number;conversation_count:number;last_detected_at:string|null;interpretation:string;
  };
  contextual_feedback:{
   source:"gabroo_model_generated_not_independently_verified";
   status:"persisted_model_generated"|"not_structured_or_persisted";recorded_count:number;
   latest_feedback_created_at:string|null;
   latest_dimensions:{meaning_fit:"appropriate"|"needs_work"|"unclear"|null;grammar:"appropriate"|"needs_work"|"unclear"|null;context_naturalness:"appropriate"|"needs_work"|"unclear"|null};
   latest_feedback:string|null;interpretation:string;
  };
 };
 mastery_status:"not_assessed";
};
export type LearnerVocabularyChallengeReport={
 conversation_id:string;
 words:Array<{
  vocabulary_item_id:string;source_term:string;target_term:string;
  detected_use_count:number;mention_count:number;sentence_attempt_count:number;feedback_count:number;
  latest_feedback:string|null;
  latest_dimensions:{meaning_fit:"appropriate"|"needs_work"|"unclear"|null;grammar:"appropriate"|"needs_work"|"unclear"|null;context_naturalness:"appropriate"|"needs_work"|"unclear"|null};
  last_used_at:string|null;status:"used_in_conversation"|"not_yet_detected";
 }>;
 used_word_count:number;selected_word_count:number;interpretation:string;
};
export async function registerLearnerVocabularyChallenge(conversationId:string,itemIds:string[]){
 if(itemIds.length<2||itemIds.length>3)throw new AuthApiError("A challenge must contain two or three saved words.");
 return await authorized("/api/v1/vocabulary/challenge","POST",{conversation_id:conversationId,vocabulary_item_ids:itemIds}) as {conversation_id:string;selected_word_count:number};
}
export async function getLearnerVocabularyChallengeReport(conversationId:string){
 return await authorized("/api/v1/vocabulary/challenge/"+encodeURIComponent(conversationId),"GET") as LearnerVocabularyChallengeReport;
}
export type LearnerVocabularyHistoryEvent={
 id:string;type:"self_rating"|"detected_usage"|"gabroo_feedback"|"challenge_selection";occurred_at:string;
 conversation_id?:string;
 rating?: "again"|"hard"|"good"|"easy";
 usage_kind?:"mention"|"sentence_attempt";
 dimensions?:{meaning_fit:"appropriate"|"needs_work"|"unclear";grammar:"appropriate"|"needs_work"|"unclear";context_naturalness:"appropriate"|"needs_work"|"unclear"};
 feedback?:string;evidence_note:string;
};
export type LearnerVocabularyTransferReport={
 source:"gabroo_model_generated_not_independently_verified";
 status:"available"|"insufficient_feedback";
 feedback_events:number;
 sample_scope:"latest_30_feedback_events";
 distinct_conversations:number;
 dimensions:{
  meaning_fit:VocabularyTransferDimensionSummary;
  grammar:VocabularyTransferDimensionSummary;
  context_naturalness:VocabularyTransferDimensionSummary;
 };
 recent_notes:Array<{occurred_at:string;feedback:string}>;
 interpretation:string;
};
export type VocabularyTransferDimensionSummary={
 appropriate_events:number;needs_work_events:number;unclear_events:number;
 conversations_with_needs_work:number;recurring_focus:boolean;
};
export async function getLearnerVocabularyHistory(id:string){
 return await authorized("/api/v1/vocabulary/"+encodeURIComponent(id)+"/history","GET") as {
  learning_direction:"ml_to_en"|"en_to_ml";
  item:{id:string;source_term:string;target_term:string};
  timeline:LearnerVocabularyHistoryEvent[];
  transfer_report:LearnerVocabularyTransferReport;
 };
}
export async function getLearnerVocabularyEvidence(){
 return await authorized("/api/v1/vocabulary/evidence","GET") as {
  learning_direction:"ml_to_en"|"en_to_ml";
  evidence_basis:"persisted_review_events_usage_events_and_model_generated_contextual_feedback";
  items:LearnerVocabularyEvidenceRecord[];
 };
}

export async function getLearnerVocabularyStats(){
 return await authorized("/api/v1/vocabulary/stats","GET") as {learning_direction:"ml_to_en"|"en_to_ml";stats:LearnerVocabularyStats};
}
export async function listLearnerVocabulary(){
 return await authorized("/api/v1/vocabulary","GET") as {learning_direction:"ml_to_en"|"en_to_ml";items:LearnerVocabularyItem[]};
}
export async function reviewLearnerVocabulary(id:string,rating:"again"|"hard"|"good"|"easy"){
 return await authorized("/api/v1/vocabulary/"+encodeURIComponent(id)+"/review","POST",{rating}) as {item:LearnerVocabularyItem;review:{rating:string;next_interval_days:number;next_due_at:string}};
}
export async function archiveLearnerVocabulary(id:string){
 await authorized("/api/v1/vocabulary/"+encodeURIComponent(id),"DELETE");
}

export async function getSubscriptionStatus(){return await authorized("/api/v1/subscriptions/current","GET") as SubscriptionStatus;}
export async function listGabrooConversations(){return await authorized("/api/v1/gabroo/conversations","GET") as {conversations:GabrooConversation[]};}
export async function getGabrooConversation(id:string){return await authorized("/api/v1/gabroo/conversations/"+encodeURIComponent(id),"GET") as {conversation:GabrooConversation;messages:GabrooConversationMessage[]};}
export async function createGabrooConversation(input:{mode?:GabrooConversationMode;support_language?:"ml"|"en";title?:string;current_lesson_id?:string;current_exercise_id?:string}={}){
 return await authorized("/api/v1/gabroo/conversations","POST",input) as {conversation:GabrooConversation};
}
export async function sendGabrooMessage(id:string,message:string,requestId:string,voiceReceiptId?:string){
 return await authorized("/api/v1/gabroo/conversations/"+encodeURIComponent(id)+"/messages","POST",{message,request_id:requestId,...(voiceReceiptId?{voice_receipt_id:voiceReceiptId}:{})},20_000) as {messages:GabrooConversationMessage[]};
}
export async function deleteGabrooConversation(id:string){
 await authorized("/api/v1/gabroo/conversations/"+encodeURIComponent(id),"DELETE");
}

export async function updateGabrooConversation(id:string,input:{title?:string|null;mode?:GabrooConversationMode;support_language?:"ml"|"en"}){
 return await authorized("/api/v1/gabroo/conversations/"+encodeURIComponent(id),"PATCH",input) as {conversation:GabrooConversation};
}


export type GabrooMemoryCategory="goal"|"interest"|"saved_phrase"|"learning_note";
export type GabrooMemoryItem={id:string;category:GabrooMemoryCategory;memory_key:string;content:string;source:"learner_saved"|"learner_confirmed";created_at:string;updated_at:string};
export async function listGabrooMemory(){return await authorized("/api/v1/gabroo/memory","GET") as {memory:GabrooMemoryItem[];privacy:{owner_only:boolean;editable:boolean;deletable:boolean;retained_after_subscription_expiry:boolean}};}
export async function createGabrooMemory(input:{category:GabrooMemoryCategory;memory_key:string;content:string}){return await authorized("/api/v1/gabroo/memory","POST",input) as {memory:GabrooMemoryItem};}
export async function updateGabrooMemory(id:string,input:{category?:GabrooMemoryCategory;memory_key?:string;content?:string}){return await authorized("/api/v1/gabroo/memory/"+encodeURIComponent(id),"PATCH",input) as {memory:GabrooMemoryItem};}
export async function deleteGabrooMemory(id:string){await authorized("/api/v1/gabroo/memory/"+encodeURIComponent(id),"DELETE");}

export async function clearGabrooMemory(){return await authorized("/api/v1/gabroo/memory","DELETE") as {deleted_count:number};}

export type NextLearningRecommendation={
 learning_direction:"ml_to_en"|"en_to_ml";
 recommendation:null|{
  kind:"resume"|"next";
  learning_direction:"ml_to_en"|"en_to_ml";
  course:{id:string;code:string;title:string;description:string|null};
  module:{id:string;title:string};
  lesson:{id:string;slug:string|null;title:string;progress_percent:number};
  reason:string;
 };
 availability:"available"|"no_unfinished_published_lessons";
};
export async function getNextLearningRecommendation(){
 return await authorized("/api/v1/learning/recommendations/next","GET") as NextLearningRecommendation;
}

export type PublishedLearningLesson={
 id:string;slug:string|null;title:string;version_id:string;version:number|null;
 content:unknown;script_mode:string|null;register:string|null;dialect_scope:string|null;romanisation:string|null;
};
export type PublishedLearningCatalog={
 learning_direction:"ml_to_en"|"en_to_ml";target_language:"en"|"ml";
 courses:Array<{id:string;code:string;title:string;description:string|null;direction:"ml_to_en"|"en_to_ml";source_language:string;target_language:string;support_language:string;modules:Array<{id:string;title:string;lessons:PublishedLearningLesson[]}>}>;
 publication_policy:{drafts_hidden:boolean;malayalam_requires_educator_approval:boolean};
};
export async function getPublishedLearningCatalog(){
 return await authorized("/api/v1/learning/courses","GET") as PublishedLearningCatalog;
}

export type LearningLessonDetail={
 lesson:{id:string;slug:string;title:string;version_id:string;version:number;learning_direction:"ml_to_en"|"en_to_ml";source_language:string;target_language:string;support_language:string;script_mode:string;register:string|null;dialect_scope:string|null;romanisation:string|null;content:LearnerLessonContent};
 progress:null|{status:"not_started"|"in_progress"|"completed";progress_percent:number;updated_at:string};
};
export async function getLearningLesson(id:string){
 return await authorized("/api/v1/learning/lessons/"+encodeURIComponent(id),"GET") as LearningLessonDetail;
}
export async function saveLearningLessonProgress(id:string,progress_percent:number){
 return await authorized("/api/v1/learning/lessons/"+encodeURIComponent(id)+"/progress","POST",{progress_percent}) as {lesson_id:string;learning_direction:"ml_to_en"|"en_to_ml";progress:{status:"not_started"|"in_progress"|"completed";progress_percent:number;updated_at:string};course_progress:{progress_percent:number;completed_lessons:number;total_started_lessons:number}};
}


export type LearningExerciseAttempt={response:string;is_correct:boolean;feedback:string|null;feedback_category?:"grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other";attempted_at:string};
export async function getLearningExerciseAttempts(lessonId:string,exerciseId:string){
 return await authorized(
  "/api/v1/learning/lessons/"+encodeURIComponent(lessonId)+"/exercises/"+encodeURIComponent(exerciseId)+"/attempts",
  "GET"
 ) as {lesson_id:string;exercise_id:string;learning_direction:"ml_to_en"|"en_to_ml";attempts:LearningExerciseAttempt[]};
}

export async function submitLearningExerciseAttempt(lessonId:string,exerciseId:string,response:string){
 return await authorized("/api/v1/learning/lessons/"+encodeURIComponent(lessonId)+"/exercises/"+encodeURIComponent(exerciseId)+"/attempts","POST",{response}) as {lesson_id:string;exercise_id:string;result:{correct:boolean;feedback:string;feedback_category?:"grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other"}};
}

 return await authorized("/api/v1/vocabulary/"+encodeURIComponent(id)+"/history","GET") as {
  learning_direction:"ml_to_en"|"en_to_ml";
  item:{id:string;source_term:string;target_term:string};
  timeline:LearnerVocabularyHistoryEvent[];
 };
}
export async function getLearnerVocabularyEvidence(){
 return await authorized("/api/v1/vocabulary/evidence","GET") as {
  learning_direction:"ml_to_en"|"en_to_ml";
  evidence_basis:"persisted_review_events_usage_events_and_model_generated_contextual_feedback";
  items:LearnerVocabularyEvidenceRecord[];
 };
}

export async function getLearnerVocabularyStats(){
 return await authorized("/api/v1/vocabulary/stats","GET") as {learning_direction:"ml_to_en"|"en_to_ml";stats:LearnerVocabularyStats};
}
export async function listLearnerVocabulary(){
 return await authorized("/api/v1/vocabulary","GET") as {learning_direction:"ml_to_en"|"en_to_ml";items:LearnerVocabularyItem[]};
}
export async function reviewLearnerVocabulary(id:string,rating:"again"|"hard"|"good"|"easy"){
 return await authorized("/api/v1/vocabulary/"+encodeURIComponent(id)+"/review","POST",{rating}) as {item:LearnerVocabularyItem;review:{rating:string;next_interval_days:number;next_due_at:string}};
}
export async function archiveLearnerVocabulary(id:string){
 await authorized("/api/v1/vocabulary/"+encodeURIComponent(id),"DELETE");
}

export async function getSubscriptionStatus(){return await authorized("/api/v1/subscriptions/current","GET") as SubscriptionStatus;}
export async function listGabrooConversations(){return await authorized("/api/v1/gabroo/conversations","GET") as {conversations:GabrooConversation[]};}
export async function getGabrooConversation(id:string){return await authorized("/api/v1/gabroo/conversations/"+encodeURIComponent(id),"GET") as {conversation:GabrooConversation;messages:GabrooConversationMessage[]};}
export async function createGabrooConversation(input:{mode?:GabrooConversationMode;support_language?:"ml"|"en";title?:string;current_lesson_id?:string;current_exercise_id?:string}={}){
 return await authorized("/api/v1/gabroo/conversations","POST",input) as {conversation:GabrooConversation};
}
export async function sendGabrooMessage(id:string,message:string,requestId:string,voiceReceiptId?:string){
 return await authorized("/api/v1/gabroo/conversations/"+encodeURIComponent(id)+"/messages","POST",{message,request_id:requestId,...(voiceReceiptId?{voice_receipt_id:voiceReceiptId}:{})},20_000) as {messages:GabrooConversationMessage[]};
}
export async function deleteGabrooConversation(id:string){
 await authorized("/api/v1/gabroo/conversations/"+encodeURIComponent(id),"DELETE");
}

export async function updateGabrooConversation(id:string,input:{title?:string|null;mode?:GabrooConversationMode;support_language?:"ml"|"en"}){
 return await authorized("/api/v1/gabroo/conversations/"+encodeURIComponent(id),"PATCH",input) as {conversation:GabrooConversation};
}


export type GabrooMemoryCategory="goal"|"interest"|"saved_phrase"|"learning_note";
export type GabrooMemoryItem={id:string;category:GabrooMemoryCategory;memory_key:string;content:string;source:"learner_saved"|"learner_confirmed";created_at:string;updated_at:string};
export async function listGabrooMemory(){return await authorized("/api/v1/gabroo/memory","GET") as {memory:GabrooMemoryItem[];privacy:{owner_only:boolean;editable:boolean;deletable:boolean;retained_after_subscription_expiry:boolean}};}
export async function createGabrooMemory(input:{category:GabrooMemoryCategory;memory_key:string;content:string}){return await authorized("/api/v1/gabroo/memory","POST",input) as {memory:GabrooMemoryItem};}
export async function updateGabrooMemory(id:string,input:{category?:GabrooMemoryCategory;memory_key?:string;content?:string}){return await authorized("/api/v1/gabroo/memory/"+encodeURIComponent(id),"PATCH",input) as {memory:GabrooMemoryItem};}
export async function deleteGabrooMemory(id:string){await authorized("/api/v1/gabroo/memory/"+encodeURIComponent(id),"DELETE");}

export async function clearGabrooMemory(){return await authorized("/api/v1/gabroo/memory","DELETE") as {deleted_count:number};}

export type NextLearningRecommendation={
 learning_direction:"ml_to_en"|"en_to_ml";
 recommendation:null|{
  kind:"resume"|"next";
  learning_direction:"ml_to_en"|"en_to_ml";
  course:{id:string;code:string;title:string;description:string|null};
  module:{id:string;title:string};
  lesson:{id:string;slug:string|null;title:string;progress_percent:number};
  reason:string;
 };
 availability:"available"|"no_unfinished_published_lessons";
};
export async function getNextLearningRecommendation(){
 return await authorized("/api/v1/learning/recommendations/next","GET") as NextLearningRecommendation;
}

export type PublishedLearningLesson={
 id:string;slug:string|null;title:string;version_id:string;version:number|null;
 content:unknown;script_mode:string|null;register:string|null;dialect_scope:string|null;romanisation:string|null;
};
export type PublishedLearningCatalog={
 learning_direction:"ml_to_en"|"en_to_ml";target_language:"en"|"ml";
 courses:Array<{id:string;code:string;title:string;description:string|null;direction:"ml_to_en"|"en_to_ml";source_language:string;target_language:string;support_language:string;modules:Array<{id:string;title:string;lessons:PublishedLearningLesson[]}>}>;
 publication_policy:{drafts_hidden:boolean;malayalam_requires_educator_approval:boolean};
};
export async function getPublishedLearningCatalog(){
 return await authorized("/api/v1/learning/courses","GET") as PublishedLearningCatalog;
}

export type LearningLessonDetail={
 lesson:{id:string;slug:string;title:string;version_id:string;version:number;learning_direction:"ml_to_en"|"en_to_ml";source_language:string;target_language:string;support_language:string;script_mode:string;register:string|null;dialect_scope:string|null;romanisation:string|null;content:LearnerLessonContent};
 progress:null|{status:"not_started"|"in_progress"|"completed";progress_percent:number;updated_at:string};
};
export async function getLearningLesson(id:string){
 return await authorized("/api/v1/learning/lessons/"+encodeURIComponent(id),"GET") as LearningLessonDetail;
}
export async function saveLearningLessonProgress(id:string,progress_percent:number){
 return await authorized("/api/v1/learning/lessons/"+encodeURIComponent(id)+"/progress","POST",{progress_percent}) as {lesson_id:string;learning_direction:"ml_to_en"|"en_to_ml";progress:{status:"not_started"|"in_progress"|"completed";progress_percent:number;updated_at:string};course_progress:{progress_percent:number;completed_lessons:number;total_started_lessons:number}};
}


export type LearningExerciseAttempt={response:string;is_correct:boolean;feedback:string|null;feedback_category?:"grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other";attempted_at:string};
export async function getLearningExerciseAttempts(lessonId:string,exerciseId:string){
 return await authorized(
  "/api/v1/learning/lessons/"+encodeURIComponent(lessonId)+"/exercises/"+encodeURIComponent(exerciseId)+"/attempts",
  "GET"
 ) as {lesson_id:string;exercise_id:string;learning_direction:"ml_to_en"|"en_to_ml";attempts:LearningExerciseAttempt[]};
}

export async function submitLearningExerciseAttempt(lessonId:string,exerciseId:string,response:string){
 return await authorized("/api/v1/learning/lessons/"+encodeURIComponent(lessonId)+"/exercises/"+encodeURIComponent(exerciseId)+"/attempts","POST",{response}) as {lesson_id:string;exercise_id:string;result:{correct:boolean;feedback:string;feedback_category?:"grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other"}};
}
