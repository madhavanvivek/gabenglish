import * as SecureStore from "expo-secure-store";

const API_BASE_URL=process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/$/,"");
const ADMIN_ACCESS_KEY="gabenglish.educator.access";
const ADMIN_IDENTITY_KEY="gabenglish.educator.identity";

export type EducatorSession={access_token:string;token_type:"Bearer";expires_in:number;admin:{id:string;email:string;roles:string[]}};
export type SpeakingAttemptReviewItem={
 attempt_id:string;user_id:string;lesson_id:string;lesson_version_id:string;
 learning_direction:"ml_to_en"|"en_to_ml";response_text:string;evidence_tags:string[];
 submitted_at:string;review_status:"pending"|"reviewed"|"revision_requested";
 review_feedback:string|null;reviewed_at:string|null;reviewer_email:string|null;
 learner_display_name:string|null;lesson_title:string;lesson_slug:string;
 course_code:string;course_title:string;version_number:number;
};
export class EducatorApiError extends Error{
 constructor(message:string,readonly status?:number){super(message);this.name="EducatorApiError";}
}
function baseUrl(){
 if(!API_BASE_URL)throw new EducatorApiError("The Gabenglish API is not configured.");
 try{const url=new URL(API_BASE_URL);if(url.protocol!=="https:"&&!(typeof __DEV__!=="undefined"&&__DEV__&&["localhost","127.0.0.1","10.0.2.2"].includes(url.hostname)))throw new Error();}
 catch{throw new EducatorApiError("The Gabenglish API address must use HTTPS outside local development.");}
 return API_BASE_URL;
}
async function readResponse(response:Response){
 const payload=await response.json().catch(()=>null) as any;
 if(!response.ok){
  const message=payload?.error?.message??`The educator service returned an error (${response.status}).`;
  throw new EducatorApiError(message,response.status);
 }
 return payload;
}
export async function educatorHasSession(){return Boolean(await SecureStore.getItemAsync(ADMIN_ACCESS_KEY));}
export async function loginEducator(email:string,password:string){
 let response:Response;
 try{response=await fetch(baseUrl()+"/api/v1/admin/auth/login",{method:"POST",headers:{"content-type":"application/json",accept:"application/json"},body:JSON.stringify({email,password})});}
 catch{throw new EducatorApiError("Could not reach Gabenglish. Check your connection and try again.");}
 const payload=await readResponse(response) as EducatorSession;
 if(!payload.access_token||!payload.admin?.roles?.some(role=>role==="educator"||role==="superadmin"))throw new EducatorApiError("This account is not authorised for educator review.");
 await SecureStore.setItemAsync(ADMIN_ACCESS_KEY,payload.access_token);
 await SecureStore.setItemAsync(ADMIN_IDENTITY_KEY,JSON.stringify(payload.admin));
 return payload.admin;
}
async function educatorRequest(path:string,method:"GET"|"POST"|"DELETE",body?:unknown){
 const token=await SecureStore.getItemAsync(ADMIN_ACCESS_KEY);
 if(!token)throw new EducatorApiError("Your educator session has expired. Please sign in again.",401);
 let response:Response;
 try{response=await fetch(baseUrl()+path,{method,headers:{"content-type":"application/json",accept:"application/json",authorization:"Bearer "+token},...(body===undefined?{}:{body:JSON.stringify(body)})});}
 catch{throw new EducatorApiError("Could not reach Gabenglish. Check your connection and try again.");}
 try{return await readResponse(response);}
 catch(error){if(error instanceof EducatorApiError&&error.status===401){await SecureStore.deleteItemAsync(ADMIN_ACCESS_KEY);await SecureStore.deleteItemAsync(ADMIN_IDENTITY_KEY);}throw error;}
}
export async function listSpeakingAttemptReviews(status?:"pending"|"reviewed"|"revision_requested"){
 const query=status?"?status="+encodeURIComponent(status):"";
 return await educatorRequest("/api/v1/admin/educator/speaking-attempts"+query,"GET") as {items:SpeakingAttemptReviewItem[];total:number;limit:number;offset:number};
}
export async function submitSpeakingAttemptReview(attemptId:string,input:{decision:"reviewed"|"revision_requested";feedback?:string}){
 return await educatorRequest("/api/v1/admin/educator/speaking-attempts/"+encodeURIComponent(attemptId)+"/review","POST",input) as {attempt:{id:string;review_status:string;review_feedback:string|null;reviewed_at:string};progression_decision:"not_made";message:string};
}
export async function getEducatorIdentity(){
 const raw=await SecureStore.getItemAsync(ADMIN_IDENTITY_KEY);
 if(!raw)return null;
 try{return JSON.parse(raw) as EducatorSession["admin"];}
 catch{await SecureStore.deleteItemAsync(ADMIN_IDENTITY_KEY);return null;}
}
export type EducatorAssignment={id:string;educator_account_id:string;educator_email:string;learner_user_id:string;learner_display_name:string|null;assigned_at:string;assigned_by_email:string};
export type EducatorAssignmentOptions={educators:{id:string;email:string}[];learners:{id:string;email:string|null;display_name:string|null}[];search:string};
export async function getEducatorAssignmentOptions(query=""){
 const suffix=query.trim()?"?q="+encodeURIComponent(query.trim()):"";
 return await educatorRequest("/api/v1/admin/educator/assignment-options"+suffix,"GET") as EducatorAssignmentOptions;
}
export async function listEducatorAssignments(){
 return await educatorRequest("/api/v1/admin/educator/assignments","GET") as {assignments:EducatorAssignment[]};
}
export async function createEducatorAssignment(educator_account_id:string,learner_user_id:string){
 return await educatorRequest("/api/v1/admin/educator/assignments","POST",{educator_account_id,learner_user_id}) as {assignment:unknown};
}
export async function revokeEducatorAssignment(assignmentId:string){
 return await educatorRequest("/api/v1/admin/educator/assignments/"+encodeURIComponent(assignmentId),"DELETE") as {assignment_id:string;revoked:boolean};
}
export async function logoutEducator(){
 const token=await SecureStore.getItemAsync(ADMIN_ACCESS_KEY);
 try{if(token)await educatorRequest("/api/v1/admin/auth/logout","POST");}
 finally{await SecureStore.deleteItemAsync(ADMIN_ACCESS_KEY);await SecureStore.deleteItemAsync(ADMIN_IDENTITY_KEY);}
}
