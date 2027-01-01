import {createHmac} from "node:crypto";
import {describe,it,expect} from "vitest";
import {buildApp} from "./app.js";
import {loadConfig} from "./config.js";

function learnerAuthHeader(secret:string){
 const payload=Buffer.from(JSON.stringify({
  sub:"00000000-0000-4000-8000-000000000001",
  sid:"00000000-0000-4000-8000-000000000002",
  exp:Math.floor(Date.now()/1000)+300,
  iss:"gabenglish-api",
  aud:"gabenglish-app"
 })).toString("base64url");
 const signature=createHmac("sha256",secret).update(payload).digest("base64url");
 return "Bearer "+payload+"."+signature;
}
function adminAuthHeader(secret:string){
 const payload=Buffer.from(JSON.stringify({
  sub:"00000000-0000-4000-8000-000000000011",
  sid:"00000000-0000-4000-8000-000000000012",
  exp:Math.floor(Date.now()/1000)+300,
  iss:"gabenglish-admin",
  aud:"gabenglish-console"
 })).toString("base64url");
 const signature=createHmac("sha256",secret).update(payload).digest("base64url");
 return "Bearer "+payload+"."+signature;
}

function recognitionPool(hasEntitlement:boolean){
 return {query:async(sql:string)=>{
  if(sql.includes("FROM users u JOIN refresh_sessions")){
   return {rows:[{id:"00000000-0000-4000-8000-000000000001",email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
  }
  if(sql.includes("active_subscription_entitlements")){
   return {rows:hasEntitlement?[{id:"entitlement-1"}]:[]};
  }
  return {rows:[]};
 }} as any;
}

describe("API foundation",()=>{
 it("blocks non-superadmin accounts from the protected administration console",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const pool={query:async(sql:string)=>{
   if(sql.includes("UPDATE admin_sessions SET last_seen_at"))return {rows:[{admin_account_id:"00000000-0000-4000-8000-000000000011"}]};
   if(sql.includes("SELECT a.id,a.email_normalized,array_agg"))return {rows:[{id:"00000000-0000-4000-8000-000000000011",email_normalized:"operator@example.com",roles:["support"]}]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({method:"GET",url:"/api/v1/admin/audit-events",headers:{authorization:adminAuthHeader(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(403);
  expect(response.json().error.code).toBe("SUPERADMIN_REQUIRED");
  await app.close();
 });
 it("returns masked learner directory results to a superadmin with validated filters",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const queries:Array<{sql:string;values:unknown[]|undefined}>=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   queries.push({sql,values});
   if(sql.includes("UPDATE admin_sessions SET last_seen_at"))return {rows:[{admin_account_id:"00000000-0000-4000-8000-000000000011"}]};
   if(sql.includes("SELECT a.id,a.email_normalized,array_agg"))return {rows:[{id:"00000000-0000-4000-8000-000000000011",email_normalized:"root@example.com",roles:["superadmin"]}]};
   if(sql.includes("SELECT u.id,u.email_normalized"))return {rows:[{id:"00000000-0000-4000-8000-000000000021",display_name:"Anu",email_normalized:"anu@example.com",phone_e164:"+919876543210",status:"active",learning_direction:"ml_to_en",has_active_subscription:true,created_at:new Date("2026-12-31T00:00:00Z")}]};
   if(sql.includes("SELECT count(*)::text AS count FROM users"))return {rows:[{count:"1"}]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({method:"GET",url:"/api/v1/admin/learners?q=Anu&status=active&learning_direction=ml_to_en",headers:{authorization:adminAuthHeader(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  expect(response.json().total).toBe(1);
  expect(response.json().learners[0]).toMatchObject({display_name:"Anu",email:"a***@example.com",phone:"••••3210",status:"active",learning_direction:"ml_to_en",has_active_subscription:true});
  expect(response.json().learners[0].email).not.toBe("anu@example.com");
  expect(response.json().learners[0].phone).not.toBe("+919876543210");
  const learnerQuery=queries.find(query=>query.sql.includes("SELECT u.id,u.email_normalized"));
  expect(learnerQuery?.values).toEqual(["active","%Anu%","ml_to_en",25,0]);
  await app.close();
 });
 it("does not expose the administration console without a valid administrator session",async()=>{
  const pool={query:async()=>({rows:[]})} as any;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const response=await app.inject({method:"GET",url:"/api/v1/admin/subscription-offers"});
  expect(response.statusCode).toBe(401);
  expect(response.json().error.code).toBe("ADMIN_UNAUTHENTICATED");
  await app.close();
 });

 it("serves liveness",async()=>{const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>false);const r=await app.inject({method:"GET",url:"/api/v1/health"});expect(r.statusCode).toBe(200);expect(r.json().status).toBe("ok");await app.close();});
 it("reports ready when database check passes",async()=>{const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true);const r=await app.inject({method:"GET",url:"/api/v1/ready"});expect(r.statusCode).toBe(200);await app.close();});
 it("returns 503 when database is unavailable",async()=>{const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>false);const r=await app.inject({method:"GET",url:"/api/v1/ready"});expect(r.statusCode).toBe(503);await app.close();});
 it("rejects unsupported Gabroo audio media types",async()=>{
  const pool={query:async()=>({rows:[]})} as any;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const r=await app.inject({method:"POST",url:"/api/v1/gabroo/recognition",headers:{"content-type":"application/octet-stream"},payload:Buffer.from([1,2,3])});
  expect(r.statusCode).toBe(415);
  await app.close();
 });
 it("requires an authenticated learner to inspect Gabroo recognition availability",async()=>{
  const pool={query:async()=>({rows:[]})} as any;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const r=await app.inject({method:"GET",url:"/api/v1/gabroo/recognition/status"});
  expect(r.statusCode).toBe(401);
  expect(r.json().error.code).toBe("VERIFIED_ACCOUNT_REQUIRED");
  await app.close();
 });

 it("returns a validated recognition readiness response to a paid learner",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,recognitionPool(true));
  const r=await app.inject({method:"GET",url:"/api/v1/gabroo/recognition/status",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
  expect(r.statusCode).toBe(200);
  expect(r.json()).toEqual({
   available:false,
   max_audio_bytes:10*1024*1024,
   supported_mime_types:["audio/mp4","audio/m4a","audio/wav","audio/x-wav","audio/webm","audio/ogg"],
   supported_languages:["ml-IN","en-IN","ml-en"],
   transcript_review_required:true
  });
  await app.close();
 });
 it("does not expose recognition readiness to a free learner",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,recognitionPool(false));
  const r=await app.inject({method:"GET",url:"/api/v1/gabroo/recognition/status",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
  expect(r.statusCode).toBe(403);
  expect(r.json().error.code).toBe("PAID_SUBSCRIPTION_REQUIRED");
  await app.close();
 });
 it("reports recognition availability only when a provider is injected",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const provider={transcribe:async()=>({text:"hello",languageDetected:"en" as const})};
  const app=await buildApp(config,async()=>true,recognitionPool(true),undefined,undefined,provider);
  const r=await app.inject({method:"GET",url:"/api/v1/gabroo/recognition/status",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
  expect(r.statusCode).toBe(200);
  expect(r.json().available).toBe(true);
  await app.close();
 });

 it("requires an authenticated learner for supported Gabroo audio",async()=>{
  const pool={query:async()=>({rows:[]})} as any;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const r=await app.inject({method:"POST",url:"/api/v1/gabroo/recognition",headers:{"content-type":"audio/mp4","x-gabroo-consent":"true"},payload:Buffer.from([1,2,3])});
  expect(r.statusCode).toBe(401);
  expect(r.json().error.code).toBe("VERIFIED_ACCOUNT_REQUIRED");
  await app.close();
 });
 it("enforces the 10 MB audio upload limit before route processing",async()=>{
  const pool={query:async()=>({rows:[]})} as any;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const payload=Buffer.alloc(10*1024*1024+1);
  const r=await app.inject({method:"POST",url:"/api/v1/gabroo/recognition",headers:{"content-type":"audio/mp4","x-gabroo-consent":"true"},payload});
  expect(r.statusCode).toBe(413);
  await app.close();
 });

 it("returns only the learner's selected learning direction from the paid catalog",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const queries:Array<{sql:string;values:unknown[]|undefined}>=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   queries.push({sql,values});
   if(sql.includes("FROM users u JOIN refresh_sessions")){
    return {rows:[{id:"00000000-0000-4000-8000-000000000001",email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   }
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("FROM user_preferences"))return {rows:[{learning_direction:"en_to_ml"}]};
   if(sql.includes("FROM courses c")&&sql.includes("LEFT JOIN lesson_versions"))return {rows:[
    {course_id:"00000000-0000-4000-8000-000000000101",course_code:"EN-ML-01",course_title:"English foundations",course_description:null,course_sort:1,
     learning_direction:"en_to_ml",source_language:"en",target_language:"ml",support_language:"en",
     module_id:"00000000-0000-4000-8000-000000000201",module_title:"First steps",module_sort:1,
     lesson_id:"00000000-0000-4000-8000-000000000301",lesson_slug:"hello",lesson_title:"Hello",lesson_sort:1,
     lesson_version_id:"00000000-0000-4000-8000-000000000401",lesson_version_number:1,
     script_mode:"malayalam",register:"everyday",dialect_scope:"kerala",romanisation:null},
    {course_id:"00000000-0000-4000-8000-000000000102",course_code:"EN-ML-02",course_title:"Everyday conversations",course_description:null,course_sort:2,
     learning_direction:"en_to_ml",source_language:"en",target_language:"ml",support_language:"en",
     module_id:"00000000-0000-4000-8000-000000000202",module_title:"Daily life",module_sort:1,
     lesson_id:"00000000-0000-4000-8000-000000000302",lesson_slug:"daily-life",lesson_title:"Daily life",lesson_sort:1,
     lesson_version_id:"00000000-0000-4000-8000-000000000402",lesson_version_number:1,
     script_mode:"malayalam",register:"everyday",dialect_scope:"kerala",romanisation:null},
    {course_id:"00000000-0000-4000-8000-000000000102",course_code:"EN-ML-02",course_title:"Everyday conversations",course_description:null,course_sort:2,
     learning_direction:"en_to_ml",source_language:"en",target_language:"ml",support_language:"en",
     module_id:"00000000-0000-4000-8000-000000000202",module_title:"Daily life",module_sort:1,
     lesson_id:"00000000-0000-4000-8000-000000000303",lesson_slug:"draft-lesson",lesson_title:"Unapproved lesson",lesson_sort:2,
     lesson_version_id:null,lesson_version_number:null,script_mode:null,register:null,dialect_scope:null,romanisation:null}
   ]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({method:"GET",url:"/api/v1/learning/courses",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  expect(response.json().learning_direction).toBe("en_to_ml");
  expect(response.json().target_language).toBe("ml");
  expect(response.json().courses).toMatchObject([
   {id:"00000000-0000-4000-8000-000000000101",title:"English foundations",modules:[{lessons:[{id:"00000000-0000-4000-8000-000000000301"}]}]},
   {id:"00000000-0000-4000-8000-000000000102",title:"Everyday conversations",modules:[{lessons:[{id:"00000000-0000-4000-8000-000000000302"}]}]}
  ]);
  expect(response.json().courses).toHaveLength(2);
  expect(JSON.stringify(response.json())).not.toContain("Unapproved lesson");
  const catalogQuery=queries.find(query=>query.sql.includes("FROM courses c")&&query.sql.includes("LEFT JOIN lesson_versions"));
  expect(catalogQuery?.values).toEqual(["en_to_ml",true,null]);
  expect(queries.some(query=>query.sql.includes("SELECT c.id AS course_id FROM courses c"))).toBe(false);
  expect(catalogQuery?.sql).toContain("c.learning_direction=$1");
  expect(catalogQuery?.sql).toContain("lv.educator_review_status='approved'");
  await app.close();
 });

 it("serves a published lesson without leaking authoring answer keys",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const authoredContent={schema_version:1,blocks:[{
   type:"exercise",id:"greeting",instruction:"Choose a greeting",prompt:"You meet someone in the morning.",
   response_type:"single_choice",options:[{id:"morning",label:"Good morning"},{id:"night",label:"Good night"}],
   correct_option_id:"morning",correct_feedback:"Exactly right.",rubric:{internal_note:"not for learners"}
  }]};
  const pool={query:async(sql:string)=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:"00000000-0000-4000-8000-000000000001",email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("FROM lessons l JOIN modules m"))return {rows:[{
    course_id:"00000000-0000-4000-8000-000000000010",learning_direction:"ml_to_en",source_language:"ml",target_language:"en",support_language:"ml",
    lesson_id:"00000000-0000-4000-8000-000000000020",slug:"morning-greetings",title:"Morning greetings",
    version_id:"00000000-0000-4000-8000-000000000030",version_number:1,content:authoredContent,
    script_mode:"latin",register:"everyday",dialect_scope:null,romanisation:null,
    progress_status:null,progress_percent:null,progress_updated_at:null
   }]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({method:"GET",url:"/api/v1/learning/lessons/00000000-0000-4000-8000-000000000020",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  expect(response.json().lesson.content.blocks[0]).toEqual({
   type:"exercise",id:"greeting",instruction:"Choose a greeting",prompt:"You meet someone in the morning.",
   response_type:"single_choice",options:[{id:"morning",label:"Good morning"},{id:"night",label:"Good night"}]
  });
  expect(JSON.stringify(response.json())).not.toContain("correct_option_id");
  expect(JSON.stringify(response.json())).not.toContain("internal_note");
  expect(response.json().progress).toBeNull();
  await app.close();
 });

 it("serves public subscription prices from the persisted offer rules",async()=>{
  const pool={query:async(sql:string)=>{
   if(sql.includes("FROM subscription_offer_rules"))return {rows:[
    {plan_code:"monthly",currency:"INR",standard_amount_minor:"9900",discount_basis_points:2020,enabled:true,starts_at:null,ends_at:null,version:3},
    {plan_code:"yearly",currency:"INR",standard_amount_minor:"118800",discount_basis_points:3274,enabled:true,starts_at:null,ends_at:null,version:2}
   ]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const response=await app.inject({method:"GET",url:"/api/v1/subscriptions/prices"});
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({
   currency:"INR",
   prices:[
    {plan_code:"monthly",billing_days:30,standard_amount_minor:9900,discount_amount_minor:2000,payable_amount_minor:7900,offer_applied:true,offer_version:3},
    {plan_code:"yearly",billing_days:360,standard_amount_minor:118800,discount_amount_minor:38900,payable_amount_minor:79900,offer_applied:true,offer_version:2}
   ]
  });
  await app.close();
 });

 it("creates an authenticated, short-lived subscription price quote without granting access",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const inserted:{sql:string;values:unknown[]|undefined}[]=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:"00000000-0000-4000-8000-000000000001",email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("FROM subscription_offer_rules"))return {rows:[
    {plan_code:"monthly",currency:"INR",standard_amount_minor:"9900",discount_basis_points:2020,enabled:true,starts_at:null,ends_at:null,version:4},
    {plan_code:"yearly",currency:"INR",standard_amount_minor:"118800",discount_basis_points:3274,enabled:true,starts_at:null,ends_at:null,version:2}
   ]};
   inserted.push({sql,values});
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({method:"POST",url:"/api/v1/subscriptions/checkout/quote",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},payload:{plan_code:"monthly"}});
  expect(response.statusCode).toBe(201);
  expect(response.json()).toMatchObject({
   plan_code:"monthly",currency:"INR",standard_amount_minor:9900,discount_amount_minor:2000,
   payable_amount_minor:7900,offer_version:4,payment_required:true,access_granted:false
  });
  expect(new Date(response.json().expires_at).getTime()-new Date(response.json().quoted_at).getTime()).toBe(15*60*1000);
  expect(inserted).toHaveLength(1);
  expect(inserted[0]?.sql).toContain("INSERT INTO subscription_checkout_quotes");
  expect(inserted[0]?.values?.slice(2,9)).toEqual(["monthly","INR",9900,2000,7900,2020,4]);
  await app.close();
 });
 it("requires a verified learner before creating a subscription quote",async()=>{
  const pool={query:async()=>({rows:[]})} as any;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const response=await app.inject({method:"POST",url:"/api/v1/subscriptions/checkout/quote",payload:{plan_code:"monthly"}});
  expect(response.statusCode).toBe(401);
  expect(response.json().error.code).toBe("VERIFIED_ACCOUNT_REQUIRED");
  await app.close();
 });

 it("fails closed when subscription offer configuration is incomplete",async()=>{
  const pool={query:async()=>({rows:[]})} as any;
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,pool);
  const response=await app.inject({method:"GET",url:"/api/v1/subscriptions/prices"});
  expect(response.statusCode).toBe(503);
  expect(response.json().error.code).toBe("SUBSCRIPTION_PRICING_UNAVAILABLE");
  await app.close();
 });


 it("requires authentication and returns an empty catalog when no free course is published",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,recognitionPool(false));
  const lessonId="00000000-0000-4000-8000-000000000020";
  const headers={authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)};
  try{
   const anonymous=await app.inject({method:"GET",url:"/api/v1/learning/courses"});
   expect(anonymous.statusCode).toBe(401);
   const free=await app.inject({method:"GET",url:"/api/v1/learning/courses",headers});
   expect(free.statusCode).toBe(200);
   expect(free.json().courses).toEqual([]);
  }finally{await app.close();}
 });

 it("rejects malformed lesson and exercise references before querying learning content",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const queries:string[]=[];
  const pool={query:async(sql:string)=>{
   queries.push(sql);
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:"00000000-0000-4000-8000-000000000001",email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  const headers={authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)};
  try{
   const invalidLesson=await app.inject({method:"GET",url:"/api/v1/learning/lessons/not-a-uuid",headers});
   expect(invalidLesson.statusCode).toBe(400);
   expect(invalidLesson.json().error.code).toBe("INVALID_LESSON_ID");
   const invalidProgress=await app.inject({method:"POST",url:"/api/v1/learning/lessons/not-a-uuid/progress",headers,payload:{progress_percent:50}});
   expect(invalidProgress.statusCode).toBe(400);
   expect(invalidProgress.json().error.code).toBe("INVALID_LESSON_ID");
   const invalidExercise=await app.inject({method:"POST",url:"/api/v1/learning/lessons/00000000-0000-4000-8000-000000000020/exercises/bad%20id/attempts",headers,payload:{response:"hello"}});
   expect(invalidExercise.statusCode).toBe(400);
   expect(invalidExercise.json().error.code).toBe("INVALID_EXERCISE_REFERENCE");
   expect(queries.some(sql=>sql.includes("FROM lessons l JOIN modules m"))).toBe(false);
  }finally{await app.close();}
 });


 it("grades a published lesson exercise server-side and stores learner-owned attempts without returning answer keys",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const lessonId="00000000-0000-4000-8000-000000000020";
  const courseId="00000000-0000-4000-8000-000000000010";
  const versionId="00000000-0000-4000-8000-000000000021";
  const writes:Array<{sql:string;values:unknown[]|undefined}>=[];
  const authoredContent={schema_version:1,blocks:[{
   type:"exercise",id:"hello",instruction:"Answer the prompt",prompt:"Say hello",
   response_type:"text",accepted_answers:["Hello","Hi there"],
   correct_feedback:"Well done.",incorrect_feedback:"Try once more."
  }]};
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("SELECT c.id AS course_id,c.learning_direction,lv.id AS version_id,lv.content"))return {rows:[{course_id:courseId,learning_direction:"ml_to_en",version_id:versionId,content:authoredContent}]};
   if(sql.includes("INSERT INTO learner_exercise_attempts")){writes.push({sql,values});return {rows:[]};}
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  const headers={authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)};
  try{
   const correct=await app.inject({method:"POST",url:"/api/v1/learning/lessons/"+lessonId+"/exercises/hello/attempts",headers,payload:{response:"  HELLO!!! "}});
   expect(correct.statusCode).toBe(200);
   expect(correct.json()).toEqual({lesson_id:lessonId,exercise_id:"hello",result:{correct:true,feedback:"Well done."}});
   expect(JSON.stringify(correct.json())).not.toContain("accepted_answers");
   expect(writes[0]?.values).toEqual([learnerId,courseId,lessonId,versionId,"ml_to_en","hello","HELLO!!!",true,"Well done."]);

   const incorrect=await app.inject({method:"POST",url:"/api/v1/learning/lessons/"+lessonId+"/exercises/hello/attempts",headers,payload:{response:"Goodbye"}});
   expect(incorrect.statusCode).toBe(200);
   expect(incorrect.json().result).toEqual({correct:false,feedback:"Try once more."});
   expect(writes).toHaveLength(2);
   expect(writes[1]?.values?.[0]).toBe(learnerId);
   expect(writes[1]?.values?.[7]).toBe(false);
  }finally{await app.close();}
 });

 it("returns only the authenticated learner's attempts for the current published lesson version",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const lessonId="00000000-0000-4000-8000-000000000020";
  const versionId="00000000-0000-4000-8000-000000000021";
  const attemptQuery:{sql:string;values?:unknown[]}[]=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("FROM lessons l JOIN modules m")&&sql.includes("current_published_version_id"))return {rows:[{course_id:"00000000-0000-4000-8000-000000000010",version_id:versionId,learning_direction:"ml_to_en",content:{schema_version:1,blocks:[{type:"exercise",id:"greeting",instruction:"Choose",prompt:"Morning",response_type:"single_choice",options:[{id:"morning",label:"Good morning"},{id:"night",label:"Good night"}]}]}}]};
   if(sql.includes("FROM learner_exercise_attempts")){attemptQuery.push({sql,values});return {rows:[{response:"morning",is_correct:true,feedback:"Correct.",attempted_at:new Date("2026-11-26T10:00:00Z")}]};}
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"GET",url:"/api/v1/learning/lessons/"+lessonId+"/exercises/greeting/attempts",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
   expect(response.statusCode).toBe(200);
   expect(response.json()).toMatchObject({lesson_id:lessonId,exercise_id:"greeting",learning_direction:"ml_to_en",attempts:[{response:"morning",is_correct:true,feedback:"Correct."}]});
   expect(attemptQuery).toHaveLength(1);
   expect(attemptQuery[0]?.values).toEqual([learnerId,lessonId,versionId,"ml_to_en","greeting"]);
   expect(attemptQuery[0]?.sql).toContain("LIMIT 20");
  }finally{await app.close();}
 });

 it("does not query exercise history for an unpublished or unknown exercise",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const queries:string[]=[];
  const pool={query:async(sql:string)=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:"00000000-0000-4000-8000-000000000001",email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("FROM lessons l JOIN modules m")&&sql.includes("current_published_version_id"))return {rows:[{course_id:"00000000-0000-4000-8000-000000000010",version_id:"00000000-0000-4000-8000-000000000021",learning_direction:"ml_to_en",content:{schema_version:1,blocks:[{type:"text",body:"Hello"}]}}]};
   queries.push(sql);return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"GET",url:"/api/v1/learning/lessons/00000000-0000-4000-8000-000000000020/exercises/missing/attempts",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
   expect(response.statusCode).toBe(404);
   expect(response.json().error.code).toBe("EXERCISE_NOT_FOUND");
   expect(queries.some(sql=>sql.includes("FROM learner_exercise_attempts"))).toBe(false);
  }finally{await app.close();}
 });


 it("returns a direction-scoped course progress overview for the authenticated learner",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const queries:{sql:string;values?:unknown[]}[]=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   if(sql.includes("COUNT(l.id)::int AS total_lessons")){queries.push({sql,values});return {rows:[
    {course_id:"course-1",course_code:"A1",course_title:"Everyday English",course_description:"Start speaking",total_lessons:4,started_lessons:2,completed_lessons:1,progress_percent:"37.50",last_activity_at:new Date("2026-11-26T10:00:00Z")},
    {course_id:"course-2",course_code:"A2",course_title:"Confident English",course_description:null,total_lessons:2,started_lessons:0,completed_lessons:0,progress_percent:"0.00",last_activity_at:null}
   ]};}
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"GET",url:"/api/v1/progress/overview",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
   expect(response.statusCode).toBe(200);
   expect(response.json()).toMatchObject({learning_direction:"ml_to_en",summary:{total_courses:2,total_lessons:6,started_lessons:2,completed_lessons:1,progress_percent:25},courses:[{id:"course-1",progress_percent:37.5},{id:"course-2",progress_percent:0}]});
   expect(queries).toHaveLength(1);
   expect(queries[0]?.values).toEqual([learnerId,"ml_to_en",true,null]);
   expect(queries[0]?.sql).toContain("educator_review_status='approved'");
    expect(queries[0]?.sql).toContain("ORDER BY c.sort_order,c.title,c.id");
  }finally{await app.close();}
 });

 it("limits a free learner progress overview to the first eligible published course",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const freeCourseId="00000000-0000-4000-8000-000000000010";
  const accessQueries:Array<{sql:string;values?:unknown[]}>=[];
  const overviewQueries:Array<{sql:string;values?:unknown[]}>=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   if(sql.includes("SELECT c.id AS course_id FROM courses c")){
    accessQueries.push({sql,values});
    return {rows:[{course_id:freeCourseId}]};
   }
   if(sql.includes("COUNT(l.id)::int AS total_lessons")){
    overviewQueries.push({sql,values});
    return {rows:[{
     course_id:freeCourseId,course_code:"ML-EN-01",course_title:"First Course",course_description:"Start speaking",
     total_lessons:4,started_lessons:2,completed_lessons:1,progress_percent:"37.50",last_activity_at:new Date("2026-11-26T10:00:00Z")
    }]};
   }
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"GET",url:"/api/v1/progress/overview",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
   expect(response.statusCode).toBe(200);
   expect(response.json()).toMatchObject({
    learning_direction:"ml_to_en",
    summary:{total_courses:1,total_lessons:4,started_lessons:2,completed_lessons:1,progress_percent:37.5},
    courses:[{id:freeCourseId,code:"ML-EN-01",title:"First Course",progress_percent:37.5}]
   });
   expect(accessQueries).toHaveLength(1);
   expect(overviewQueries).toHaveLength(1);
   expect(overviewQueries[0]?.values).toEqual([learnerId,"ml_to_en",false,freeCourseId]);
   expect(overviewQueries[0]?.sql).toContain("AND ($3::boolean=true OR c.id=$4)");
  }finally{await app.close();}
 });

 it("requires authentication and an active subscription for course progress",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const pool={query:async(sql:string)=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:"00000000-0000-4000-8000-000000000001",email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const anonymous=await app.inject({method:"GET",url:"/api/v1/progress/overview"});
   expect(anonymous.statusCode).toBe(401);
   const free=await app.inject({method:"GET",url:"/api/v1/progress/overview",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
   expect(free.statusCode).toBe(200);
   expect(free.json()).toMatchObject({summary:{total_courses:0,total_lessons:0,started_lessons:0,completed_lessons:0,progress_percent:0},courses:[]});
  }finally{await app.close();}
 });


 it("returns only the authenticated learner's due vocabulary",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const dueQueries:{sql:string;values?:unknown[]}[]=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   if(sql.includes("FROM learner_vocabulary_items")&&sql.includes("due_at<=now()")){dueQueries.push({sql,values});return {rows:[{id:"vocab-1",source_term:"വെള്ളം",target_term:"water",interval_days:1}]};}
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"GET",url:"/api/v1/vocabulary/review?limit=10",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
   expect(response.statusCode).toBe(200);
   expect(response.json()).toMatchObject({learning_direction:"ml_to_en",items:[{id:"vocab-1",source_term:"വെള്ളം",target_term:"water"}]});
   expect(dueQueries[0]?.values).toEqual([learnerId,"ml_to_en",10]);
   expect(dueQueries[0]?.sql).toContain("user_id=$1");
  }finally{await app.close();}
 });

 it("saves vocabulary only against a published lesson in the selected direction",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const inserts:unknown[][]=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   if(sql.includes("SELECT l.id AS lesson_id,lv.id AS version_id"))return {rows:[{lesson_id:"lesson-1",version_id:"version-1"}]};
   if(sql.includes("INSERT INTO learner_vocabulary_items")){inserts.push(values??[]);return {rows:[{id:"vocab-1",source_term:"വെള്ളം",target_term:"water",status:"active"}]};}
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"POST",url:"/api/v1/vocabulary",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},payload:{source_term:" വെള്ളം ",target_term:" water ",lesson_id:"00000000-0000-4000-8000-000000000020"}});
   expect(response.statusCode).toBe(201);
   expect(response.json().item).toMatchObject({id:"vocab-1",source_term:"വെള്ളം",target_term:"water"});
   expect(inserts[0]).toEqual([learnerId,"ml_to_en","വെള്ളം","water",null,"lesson-1","version-1"]);
  }finally{await app.close();}
 });


 it("schedules a successful vocabulary review and records its history atomically",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const clientQueries:{sql:string;values?:unknown[]}[]=[];
  const client={query:async(sql:string,values?:unknown[])=>{
   clientQueries.push({sql,values});
   if(sql.includes("SELECT interval_days,ease_factor"))return {rows:[{interval_days:1,ease_factor:"2.50",repetitions:1,lapses:0}]};
   if(sql.includes("UPDATE learner_vocabulary_items"))return {rows:[{id:"00000000-0000-4000-8000-000000000099",source_term:"വെള്ളം",target_term:"water",interval_days:6,repetitions:2,lapses:0}]};
   return {rows:[]};
  },release:()=>{}};
  const pool={query:async(sql:string)=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   return {rows:[]};
  },connect:async()=>client} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"POST",url:"/api/v1/vocabulary/00000000-0000-4000-8000-000000000099/review",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},payload:{rating:"good"}});
   expect(response.statusCode).toBe(200);
   expect(response.json()).toMatchObject({item:{id:"00000000-0000-4000-8000-000000000099",interval_days:6,repetitions:2},review:{rating:"good",next_interval_days:6}});
   expect(clientQueries.map(query=>query.sql.split(" ")[0])).toEqual(["BEGIN","SELECT","UPDATE","INSERT","COMMIT"]);
   expect(clientQueries[3]?.values).toEqual(["00000000-0000-4000-8000-000000000099",learnerId,"good",1,6]);
  }finally{await app.close();}
 });

 it("rejects vocabulary review for another learner's item",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const clientQueries:string[]=[];
  const client={query:async(sql:string)=>{clientQueries.push(sql);if(sql.includes("SELECT interval_days"))return {rows:[]};return {rows:[]};},release:()=>{}};
  const pool={query:async(sql:string)=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   return {rows:[]};
  },connect:async()=>client} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"POST",url:"/api/v1/vocabulary/00000000-0000-4000-8000-000000000099/review",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},payload:{rating:"good"}});
   expect(response.statusCode).toBe(404);
   expect(response.json().error.code).toBe("VOCABULARY_NOT_FOUND");
   expect(clientQueries).toContain("ROLLBACK");
   expect(clientQueries.some(sql=>sql.includes("UPDATE learner_vocabulary_items"))).toBe(false);
  }finally{await app.close();}
 });


 it("lists the authenticated learner's vocabulary collection for the selected direction",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const collectionQueries:{sql:string;values?:unknown[]}[]=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"en_to_ml"}]};
   if(sql.includes("FROM learner_vocabulary_items")&&sql.includes("ORDER BY CASE WHEN status='active'")){
    collectionQueries.push({sql,values});
    return {rows:[
     {id:"active-word",source_term:"hello",target_term:"നമസ്കാരം",status:"active"},
     {id:"archived-word",source_term:"goodbye",target_term:"വിട",status:"archived"}
    ]};
   }
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"GET",url:"/api/v1/vocabulary",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
   expect(response.statusCode).toBe(200);
   expect(response.json()).toMatchObject({learning_direction:"en_to_ml",items:[{id:"active-word",status:"active"},{id:"archived-word",status:"archived"}]});
   expect(collectionQueries).toHaveLength(1);
   expect(collectionQueries[0]?.values).toEqual([learnerId,"en_to_ml"]);
   expect(collectionQueries[0]?.sql).toContain("LIMIT 200");
  }finally{await app.close();}
 });

 it("returns direction-scoped vocabulary review analytics for the authenticated learner",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const analyticsQueries:{sql:string;values?:unknown[]}[]=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"en_to_ml"}]};
   if(sql.includes("WITH item_stats AS")){analyticsQueries.push({sql,values});return {rows:[{active_items:12,due_items:3,reviewed_last_7_days:20,positive_ratings_last_7_days:16,again_ratings_last_7_days:4,practice_days_last_7_days:5}]};}
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"GET",url:"/api/v1/vocabulary/stats",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
   expect(response.statusCode).toBe(200);
   expect(response.json()).toMatchObject({learning_direction:"en_to_ml",stats:{active_items:12,due_items:3,reviewed_last_7_days:20,positive_ratings_last_7_days:16,again_ratings_last_7_days:4,practice_days_last_7_days:5}});
   expect(analyticsQueries).toHaveLength(1);
   expect(analyticsQueries[0]?.values).toEqual([learnerId,"en_to_ml"]);
   expect(analyticsQueries[0]?.sql).toContain("r.user_id=$1 AND i.user_id=$1");
   expect(analyticsQueries[0]?.sql).toContain("i.learning_direction=$2");
   expect(analyticsQueries[0]?.sql).toContain("FROM learner_vocabulary_items WHERE user_id=$1 AND learning_direction=$2");
   expect(analyticsQueries[0]?.sql).toContain("r.reviewed_at>=now()-interval '7 days'");
  }finally{await app.close();}
 });

 it("requires authentication and an active subscription for vocabulary analytics",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const pool={query:async(sql:string)=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:"00000000-0000-4000-8000-000000000001",email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const anonymous=await app.inject({method:"GET",url:"/api/v1/vocabulary/stats"});
   expect(anonymous.statusCode).toBe(401);
   const free=await app.inject({method:"GET",url:"/api/v1/vocabulary/stats",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
   expect(free.statusCode).toBe(403);
   expect(free.json().error.code).toBe("PAID_SUBSCRIPTION_REQUIRED");
  }finally{await app.close();}
 });


 it("requires every published lesson exercise to have a correct attempt before completion",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const lessonId="00000000-0000-4000-8000-000000000020";
  const versionId="00000000-0000-4000-8000-000000000021";
  let completedExerciseCount=0;
  const clientQueries:string[]=[];
  const client={query:async(sql:string)=>{
   clientQueries.push(sql);
   if(sql.includes("SELECT c.id AS course_id,c.learning_direction AS direction,lv.id AS version_id,lv.content")){
    return {rows:[{course_id:"00000000-0000-4000-8000-000000000010",direction:"ml_to_en",version_id:versionId,content:{schema_version:1,blocks:[
     {type:"text",body:"Practise the greeting."},
     {type:"exercise",id:"greeting",instruction:"Choose a greeting",prompt:"Say hello",response_type:"single_choice",options:[{id:"hello",label:"Hello"},{id:"bye",label:"Goodbye"}]}
    ]}}]};
   }
   if(sql.includes("COUNT(DISTINCT exercise_id)"))return {rows:[{completed:completedExerciseCount}]};
   if(sql.includes("INSERT INTO learner_lesson_progress"))return {rows:[{status:"completed",progress_percent:"100",updated_at:new Date("2026-12-01T12:00:00Z")}]};
   if(sql.includes("SELECT COALESCE(AVG(COALESCE(p.progress_percent,0))"))return {rows:[{average:"100.00",total:1,started:1,completed:1}]};
   return {rows:[]};
  },release:()=>{}};
  const pool={query:async(sql:string)=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   return {rows:[]};
  },connect:async()=>client} as any;
  const app=await buildApp(config,async()=>true,pool);
  const headers={authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)};
  try{
   const blocked=await app.inject({method:"POST",url:"/api/v1/learning/lessons/"+lessonId+"/progress",headers,payload:{progress_percent:100}});
   expect(blocked.statusCode).toBe(409);
   expect(blocked.json().error.code).toBe("LESSON_EXERCISES_INCOMPLETE");
   expect(clientQueries).toContain("ROLLBACK");
   expect(clientQueries.some(sql=>sql.includes("INSERT INTO learner_lesson_progress"))).toBe(false);

   completedExerciseCount=1;
   clientQueries.length=0;
   const completed=await app.inject({method:"POST",url:"/api/v1/learning/lessons/"+lessonId+"/progress",headers,payload:{progress_percent:100}});
   expect(completed.statusCode).toBe(200);
   expect(completed.json().progress).toMatchObject({status:"completed",progress_percent:100});
   expect(clientQueries.some(sql=>sql.includes("COUNT(DISTINCT exercise_id)"))).toBe(true);
   expect(clientQueries.some(sql=>sql.includes("INSERT INTO learner_lesson_progress"))).toBe(true);
   expect(clientQueries).toContain("COMMIT");
  }finally{await app.close();}
 });


 it("reopens stored course progress when the current published lesson set is no longer complete",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const lessonId="00000000-0000-4000-8000-000000000020";
  const courseId="00000000-0000-4000-8000-000000000010";
  const queries:Array<{sql:string;values?:unknown[]}>= [];
  const client={query:async(sql:string,values?:unknown[])=>{
   queries.push({sql,values});
   if(sql.includes("SELECT c.id AS course_id,c.learning_direction AS direction,lv.id AS version_id,lv.content")){
    return {rows:[{course_id:courseId,direction:"ml_to_en",version_id:"new-version-2",content:{schema_version:1,blocks:[{type:"text",body:"A refreshed lesson."}]}}]};
   }
   if(sql.includes("INSERT INTO learner_lesson_progress"))return {rows:[{status:"in_progress",progress_percent:"50",updated_at:new Date("2026-12-01T12:00:00Z")}]};
   if(sql.includes("SELECT COALESCE(AVG(COALESCE(p.progress_percent,0))"))return {rows:[{average:"50.00",total:2,started:1,completed:1}]};
   return {rows:[]};
  },release:()=>{}};
  const pool={query:async(sql:string)=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   return {rows:[]};
  },connect:async()=>client} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"POST",url:"/api/v1/learning/lessons/"+lessonId+"/progress",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},payload:{progress_percent:50}});
   expect(response.statusCode).toBe(200);
   expect(response.json().course_progress).toMatchObject({progress_percent:50,completed_lessons:1,total_started_lessons:1});
   const courseWrite=queries.find(query=>query.sql.includes("INSERT INTO learner_course_progress"));
   expect(courseWrite).toBeDefined();
   expect(courseWrite?.values).toEqual([learnerId,courseId,"ml_to_en","in_progress",50]);
   expect(courseWrite?.sql).toContain("status=EXCLUDED.status");
   expect(courseWrite?.sql).toContain("progress_percent=EXCLUDED.progress_percent");
   expect(courseWrite?.sql).toContain("ELSE NULL END");
   expect(courseWrite?.sql).not.toContain("learner_course_progress.status='completed' THEN 'completed'");
   expect(queries.some(query=>query.sql==="COMMIT")).toBe(true);
  }finally{await app.close();}
 });

 it("rejects later lesson exercises until every earlier exercise is passed",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const lessonId="00000000-0000-4000-8000-000000000020";
  const courseId="00000000-0000-4000-8000-000000000010";
  const versionId="00000000-0000-4000-8000-000000000021";
  let completedExerciseCount=0;
  const writes:Array<{sql:string;values:unknown[]|undefined}>=[];
  const sequenceQueries:Array<{sql:string;values:unknown[]|undefined}>=[];
  const authoredContent={schema_version:1,blocks:[
   {type:"text",body:"Start with a greeting."},
   {type:"exercise",id:"greeting",instruction:"Say hello",prompt:"Greet a friend",response_type:"text",accepted_answers:["Hello"]},
   {type:"exercise",id:"introduction",instruction:"Introduce yourself",prompt:"Say your name",response_type:"text",accepted_answers:["I am Sam","I'm Sam"]}
  ]};
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("SELECT c.id AS course_id,c.learning_direction,lv.id AS version_id,lv.content"))return {rows:[{course_id:courseId,learning_direction:"ml_to_en",version_id:versionId,content:authoredContent}]};
   if(sql.includes("COUNT(DISTINCT exercise_id)")){sequenceQueries.push({sql,values});return {rows:[{completed:completedExerciseCount}]};}
   if(sql.includes("INSERT INTO learner_exercise_attempts")){writes.push({sql,values});return {rows:[]};}
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  const headers={authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)};
  try{
   const blocked=await app.inject({method:"POST",url:"/api/v1/learning/lessons/"+lessonId+"/exercises/introduction/attempts",headers,payload:{response:"I am Sam"}});
   expect(blocked.statusCode).toBe(409);
   expect(blocked.json().error.code).toBe("PREVIOUS_EXERCISE_INCOMPLETE");
   expect(writes).toHaveLength(0);
   expect(sequenceQueries[0]?.values).toEqual([learnerId,lessonId,versionId,"ml_to_en",["greeting"]]);
   expect(sequenceQueries[0]?.sql).toContain("user_id=$1 AND lesson_id=$2 AND lesson_version_id=$3");
   expect(sequenceQueries[0]?.sql).toContain("learning_direction=$4");

   completedExerciseCount=1;
   const allowed=await app.inject({method:"POST",url:"/api/v1/learning/lessons/"+lessonId+"/exercises/introduction/attempts",headers,payload:{response:"I am Sam"}});
   expect(allowed.statusCode).toBe(200);
   expect(allowed.json().result).toMatchObject({correct:true});
   expect(sequenceQueries).toHaveLength(2);
   expect(sequenceQueries[1]?.values).toEqual([learnerId,lessonId,versionId,"ml_to_en",["greeting"]]);
   expect(writes).toHaveLength(1);
   expect(writes[0]?.values).toEqual([learnerId,courseId,lessonId,versionId,"ml_to_en","introduction","I am Sam",true,"Good work. Your answer is correct."]);
   expect(writes[0]?.sql).toContain("INSERT INTO learner_exercise_attempts");
  }finally{await app.close();}
 });
 it("allows a free learner into the first eligible published course but blocks a later course",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const freeCourseId="00000000-0000-4000-8000-000000000010";
  const laterCourseId="00000000-0000-4000-8000-000000000011";
  const freeLessonId="00000000-0000-4000-8000-000000000020";
  const laterLessonId="00000000-0000-4000-8000-000000000021";
  const learnerId="00000000-0000-4000-8000-000000000001";
  const accessLookups:string[]=[];
  const learningQueries:string[]=[];
  const overviewQueries:Array<{sql:string;values:unknown[]|undefined}>=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM courses c")||sql.includes("JOIN courses c ON c.id=m.course_id"))learningQueries.push(sql);
   
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[]};
   if(sql.includes("SELECT c.id AS course_id FROM courses c")){
    accessLookups.push(sql);
    expect(values).toEqual(["ml_to_en"]);
    return {rows:[{course_id:freeCourseId}]};
   }
   if(sql.includes("COUNT(l.id)::int AS total_lessons")){
    overviewQueries.push({sql,values});
    return {rows:[{
     course_id:freeCourseId,course_code:"ML-EN-01",course_title:"First Course",course_description:null,
     total_lessons:2,started_lessons:1,completed_lessons:0,progress_percent:"25.00",last_activity_at:new Date()
    }]};
   }
   if(sql.includes("FROM courses c")&&sql.includes("LEFT JOIN lesson_versions")){
    return {rows:[{course_id:freeCourseId,course_code:"ML-EN-01",course_title:"First Course",course_description:null,course_sort:1,
     learning_direction:"ml_to_en",source_language:"ml",target_language:"en",support_language:"ml",
     module_id:"00000000-0000-4000-8000-000000000040",module_title:"Getting started",module_sort:1,
     lesson_id:freeLessonId,lesson_slug:"hello",lesson_title:"Hello",lesson_sort:1,
     lesson_version_id:"00000000-0000-4000-8000-000000000030",lesson_version_number:1,
     script_mode:"latin",register:"everyday",dialect_scope:null,romanisation:null},
     {course_id:freeCourseId,course_code:"ML-EN-01",course_title:"First Course",course_description:null,course_sort:1,
     learning_direction:"ml_to_en",source_language:"ml",target_language:"en",support_language:"ml",
     module_id:"00000000-0000-4000-8000-000000000040",module_title:"Getting started",module_sort:1,
     lesson_id:laterLessonId,lesson_slug:"unpublished-version",lesson_title:"Hidden lesson",lesson_sort:2,
     lesson_version_id:null,lesson_version_number:null,script_mode:null,register:null,dialect_scope:null,romanisation:null}]};
   }
   if(sql.includes("FROM lessons l JOIN modules m")&&sql.includes("current_published_version_id")){
    const courseId=values?.[0]===freeLessonId?freeCourseId:laterCourseId;
    return {rows:[{
     course_id:courseId,learning_direction:"ml_to_en",source_language:"ml",target_language:"en",support_language:"ml",
     lesson_id:values?.[0],slug:"free-lesson",title:"First lesson",version_id:"00000000-0000-4000-8000-000000000030",
     version_number:1,content:{schema_version:1,blocks:[{type:"text",heading:"Hello",body:"Learn a simple greeting."}]},
     script_mode:"latin",register:"everyday",dialect_scope:null,romanisation:null,
     progress_status:null,progress_percent:null,progress_updated_at:null
    }]};
   }
   return {rows:[]};
  },connect:async()=>({query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM courses c")||sql.includes("JOIN courses c ON c.id=m.course_id"))learningQueries.push(sql);
   
   if(sql.includes("SELECT c.id AS course_id,c.learning_direction AS direction,lv.id AS version_id")){
    const courseId=values?.[0]===freeLessonId?freeCourseId:laterCourseId;
    return {rows:[{course_id:courseId,direction:"ml_to_en",version_id:"00000000-0000-4000-8000-000000000030",content:{schema_version:1,blocks:[]}}]};
   }
   if(sql.includes("INSERT INTO learner_lesson_progress"))return {rows:[{status:"in_progress",progress_percent:"25",updated_at:new Date()}]};
   if(sql.includes("SELECT COALESCE(AVG("))return {rows:[{average:"25.00",total:2,started:1,completed:0}]};
   if(sql.includes("COUNT(l.id)::int AS total_lessons")){overviewQueries.push({sql,values});return {rows:[{
    course_id:freeCourseId,course_code:"ML-EN-01",course_title:"First Course",course_description:null,
    total_lessons:2,started_lessons:1,completed_lessons:0,progress_percent:"25.00",last_activity_at:new Date()
   }]};}
   return {rows:[]};
  },release:()=>undefined})} as any;
  const app=await buildApp(config,async()=>true,pool);
  const headers={authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)};
  try{
   const first=await app.inject({method:"GET",url:"/api/v1/learning/lessons/"+freeLessonId,headers});
   expect(first.statusCode).toBe(200);
   expect(first.json().lesson.id).toBe(freeLessonId);
   expect(first.json().lesson.content.blocks[0].body).toBe("Learn a simple greeting.");

   const catalog=await app.inject({method:"GET",url:"/api/v1/learning/courses",headers});
   expect(catalog.statusCode).toBe(200);
   expect(catalog.json().courses).toMatchObject([{id:freeCourseId,title:"First Course",modules:[{title:"Getting started",lessons:[{id:freeLessonId,title:"Hello"}]}]}]);
   expect(catalog.json().courses[0].modules[0].lessons).toHaveLength(1);
   expect(JSON.stringify(catalog.json())).not.toContain("Hidden lesson");

   const firstProgress=await app.inject({method:"POST",url:"/api/v1/learning/lessons/"+freeLessonId+"/progress",headers,payload:{progress_percent:25}});
   expect(firstProgress.statusCode).toBe(200);
   expect(firstProgress.json().progress).toMatchObject({status:"in_progress",progress_percent:25});

   const later=await app.inject({method:"GET",url:"/api/v1/learning/lessons/"+laterLessonId,headers});
   expect(later.statusCode).toBe(403);
   expect(later.json().error.code).toBe("PAID_SUBSCRIPTION_REQUIRED");

   const laterExercise=await app.inject({method:"POST",url:"/api/v1/learning/lessons/"+laterLessonId+"/exercises/greeting/attempts",headers,payload:{response:"hello"}});
   expect(laterExercise.statusCode).toBe(403);
   expect(laterExercise.json().error.code).toBe("PAID_SUBSCRIPTION_REQUIRED");

   const laterHistory=await app.inject({method:"GET",url:"/api/v1/learning/lessons/"+laterLessonId+"/exercises/greeting/attempts",headers});
   expect(laterHistory.statusCode).toBe(403);
   expect(laterHistory.json().error.code).toBe("PAID_SUBSCRIPTION_REQUIRED");

   const laterProgress=await app.inject({method:"POST",url:"/api/v1/learning/lessons/"+laterLessonId+"/progress",headers,payload:{progress_percent:25}});
   expect(laterProgress.statusCode).toBe(403);
   expect(laterProgress.json().error.code).toBe("PAID_SUBSCRIPTION_REQUIRED");
   expect(accessLookups).toHaveLength(7);
   for(const learningQuery of learningQueries){
    expect(learningQuery).toContain("JOIN learning_stages ls ON ls.id=c.learning_stage_id AND ls.is_active=true");
   }
   for(const accessLookup of accessLookups){
    expect(accessLookup).toContain("JOIN learning_stages ls ON ls.id=c.learning_stage_id AND ls.is_active=true");
    expect(accessLookup).toContain("c.status='published'");
    expect(accessLookup).toContain("l.status='published'");
    expect(accessLookup).toContain("lv.status='published'");
    expect(accessLookup).toContain("lv.id=l.current_published_version_id");
    expect(accessLookup).toContain("(c.learning_direction<>'en_to_ml' OR lv.educator_review_status='approved')");
    expect(accessLookup).toContain("ORDER BY c.sort_order,c.title,c.id LIMIT 1");
   }
  }finally{await app.close();}
 });

 it("returns an empty learning path and no next lesson when a free learner has no eligible published course",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const queries:Array<{sql:string;values:unknown[]|undefined}>=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   queries.push({sql,values});
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   if(sql.includes("SELECT c.id AS course_id FROM courses c"))return {rows:[]};
   if(sql.includes("FROM courses c")&&sql.includes("LEFT JOIN lesson_versions"))return {rows:[]};
   if(sql.includes("FROM courses c")&&sql.includes("LEFT JOIN learner_lesson_progress"))return {rows:[]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  const headers={authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)};
  try{
   const catalog=await app.inject({method:"GET",url:"/api/v1/learning/courses",headers});
   expect(catalog.statusCode).toBe(200);
   expect(catalog.json()).toMatchObject({learning_direction:"ml_to_en",target_language:"en",courses:[]});

   const next=await app.inject({method:"GET",url:"/api/v1/learning/recommendations/next",headers});
   expect(next.statusCode).toBe(200);
   expect(next.json()).toEqual({learning_direction:"ml_to_en",recommendation:null,availability:"no_unfinished_published_lessons"});

   const eligibilityLookups=queries.filter(query=>query.sql.includes("SELECT c.id AS course_id FROM courses c"));
   expect(eligibilityLookups).toHaveLength(2);
   expect(eligibilityLookups.every(query=>query.values?.[0]==="ml_to_en")).toBe(true);
  }finally{await app.close();}
 });

 it("resumes the earliest in-progress lesson before recommending an untouched lesson",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const freeCourseId="00000000-0000-4000-8000-000000000010";
  const candidateQueries:Array<{sql:string;values:unknown[]|undefined}>=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   if(sql.includes("SELECT c.id AS course_id FROM courses c"))return {rows:[{course_id:freeCourseId}]};
   if(sql.includes("FROM courses c")&&sql.includes("LEFT JOIN learner_lesson_progress")){
    candidateQueries.push({sql,values});
    return {rows:[
     {course_id:freeCourseId,course_code:"ML-EN-01",course_title:"Foundations",course_description:null,course_sort:1,module_id:"module-1",module_title:"Basics",module_sort:1,lesson_id:"lesson-done",lesson_slug:"done",lesson_title:"Completed greeting",lesson_sort:1,progress_status:"completed",progress_percent:100},
     {course_id:freeCourseId,course_code:"ML-EN-01",course_title:"Foundations",course_description:null,course_sort:1,module_id:"module-1",module_title:"Basics",module_sort:1,lesson_id:"lesson-resume",lesson_slug:"resume",lesson_title:"Continue introductions",lesson_sort:2,progress_status:"in_progress",progress_percent:35},
     {course_id:freeCourseId,course_code:"ML-EN-01",course_title:"Foundations",course_description:null,course_sort:1,module_id:"module-1",module_title:"Basics",module_sort:1,lesson_id:"lesson-next",lesson_slug:"next",lesson_title:"Ask a question",lesson_sort:3,progress_status:null,progress_percent:null}
    ]};
   }
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"GET",url:"/api/v1/learning/recommendations/next",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
   expect(response.statusCode).toBe(200);
   expect(response.json()).toMatchObject({
    learning_direction:"ml_to_en",
    availability:"available",
    recommendation:{
     kind:"resume",
     lesson:{id:"lesson-resume",title:"Continue introductions",progress_percent:35},
     reason:"Pick up where you left off."
    }
   });
   expect(candidateQueries).toHaveLength(1);
   expect(candidateQueries[0]?.values).toEqual([learnerId,"ml_to_en",false,freeCourseId]);
   expect(candidateQueries[0]?.sql).toContain("c.id=$4");
  }finally{await app.close();}
 });

 it("returns no next lesson when every eligible published lesson is completed",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const freeCourseId="00000000-0000-4000-8000-000000000010";
  let candidateQueryCount=0;
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   if(sql.includes("SELECT c.id AS course_id FROM courses c"))return {rows:[{course_id:freeCourseId}]};
   if(sql.includes("FROM courses c")&&sql.includes("LEFT JOIN learner_lesson_progress")){
    candidateQueryCount++;
    expect(values).toEqual([learnerId,"ml_to_en",false,freeCourseId]);
    return {rows:[
     {course_id:freeCourseId,course_code:"ML-EN-01",course_title:"Foundations",course_description:null,course_sort:1,module_id:"module-1",module_title:"Basics",module_sort:1,lesson_id:"lesson-1",lesson_slug:"greeting",lesson_title:"Greeting",lesson_sort:1,progress_status:"completed",progress_percent:100},
     {course_id:freeCourseId,course_code:"ML-EN-01",course_title:"Foundations",course_description:null,course_sort:1,module_id:"module-1",module_title:"Basics",module_sort:1,lesson_id:"lesson-2",lesson_slug:"introduction",lesson_title:"Introduction",lesson_sort:2,progress_status:"completed",progress_percent:100}
    ]};
   }
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"GET",url:"/api/v1/learning/recommendations/next",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
   expect(response.statusCode).toBe(200);
   expect(response.json()).toEqual({learning_direction:"ml_to_en",recommendation:null,availability:"no_unfinished_published_lessons"});
   expect(candidateQueryCount).toBe(1);
  }finally{await app.close();}
 });

 it("creates a manual subscription request without granting paid access",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const calls:string[]=[];
  const client={query:async(sql:string)=>{
   calls.push(sql);
   if(sql==="BEGIN"||sql==="COMMIT"||sql==="ROLLBACK")return {rows:[]};
   if(sql.includes("FROM subscription_manual_requests"))return {rows:[]};
   if(sql.includes("FROM subscription_checkout_quotes"))return {rows:[{id:"00000000-0000-4000-8000-000000000031",plan_code:"monthly",currency:"INR",payable_amount_minor:"7900"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[]};
   if(sql.includes("INSERT INTO subscription_manual_requests"))return {rows:[{id:"00000000-0000-4000-8000-000000000041",status:"pending_review",plan_code:"monthly",currency:"INR",payable_amount_minor:"7900",created_at:new Date("2027-01-01T00:00:00Z")}]};
   return {rows:[]};
  },release:()=>{}};
  const pool={query:async(sql:string)=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:"00000000-0000-4000-8000-000000000001",email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   return {rows:[]};
  },connect:async()=>client} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"POST",url:"/api/v1/subscriptions/manual-requests",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},payload:{quote_id:"00000000-0000-4000-8000-000000000031",note:"Please share payment instructions."}});
   expect(response.statusCode).toBe(201);
   expect(response.json()).toMatchObject({request:{status:"pending_review",plan_code:"monthly",payable_amount_minor:"7900"},payment_required:true,access_granted:false});
   expect(calls.some(sql=>sql.includes("INSERT INTO subscription_entitlements"))).toBe(false);
   expect(calls).toContain("COMMIT");
  }finally{await app.close();}
 });

 it("serves the manual subscription review queue only to superadmins",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const pool={query:async(sql:string)=>{
   if(sql.includes("UPDATE admin_sessions SET last_seen_at"))return {rows:[{admin_account_id:"00000000-0000-4000-8000-000000000011"}]};
   if(sql.includes("SELECT a.id,a.email_normalized,array_agg"))return {rows:[{id:"00000000-0000-4000-8000-000000000011",email_normalized:"root@example.com",roles:["superadmin"]}]};
   if(sql.includes("FROM subscription_manual_requests r JOIN users"))return {rows:[{id:"00000000-0000-4000-8000-000000000051",plan_code:"monthly",currency:"INR",payable_amount_minor:"7900",status:"pending_review",learner_note:"Please contact me.",admin_note:null,created_at:new Date("2027-01-01T00:00:00Z"),updated_at:new Date("2027-01-01T00:00:00Z"),display_name:"Anu",email_normalized:"anu@example.com"}]};
   if(sql.includes("SELECT count(*)::text AS count FROM subscription_manual_requests"))return {rows:[{count:"1"}]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"GET",url:"/api/v1/admin/manual-subscription-requests",headers:{authorization:adminAuthHeader(config.AUTH_TOKEN_SECRET)}});
   expect(response.statusCode).toBe(200);
   expect(response.json()).toMatchObject({total:1,access_granted:false,requests:[{status:"pending_review",display_name:"Anu",email:"a***@example.com",payable_amount_minor:7900}]});
  }finally{await app.close();}
 });

});