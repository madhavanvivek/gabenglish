import {createHash,createHmac} from "node:crypto";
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
  sub:"00000000-0000-4000-8000-000000000101",
  sid:"00000000-0000-4000-8000-000000000102",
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
 
 it("replays a completed lesson-bound voice message without duplicating its speaking turn",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const conversationId="00000000-0000-4000-8000-000000000010";
  const requestId="00000000-0000-4000-8000-000000000020";
  const voiceReceiptId="00000000-0000-4000-8000-000000000040";
  const message="Hello Gabroo";
  const requestHash=createHash("sha256").update(message).update("|voice-receipt:"+voiceReceiptId).digest("hex");
  const savedResponse={messages:[
   {id:"00000000-0000-4000-8000-000000000030",sequence_number:1,role:"user",content:message,created_at:"2026-12-14T08:00:00.000Z"},
   {id:"00000000-0000-4000-8000-000000000031",sequence_number:2,role:"assistant",content:"Hello! How are you today?",created_at:"2026-12-14T08:00:01.000Z"}
  ]};
  const snapshot={id:conversationId,mode:"gentle_correction",support_language:"ml",learning_direction:"ml_to_en",target_language:"en",current_lesson_id:"00000000-0000-4000-8000-000000000060",current_exercise_id:null,learning_session_id:"00000000-0000-4000-8000-000000000050",status:"open",turn_count:1};
  const replayQueries:string[]=[];
  const pool={
   query:async(sql:string)=>{
    if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
    if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
    if(sql.includes("SELECT id FROM gabroo_conversations WHERE id=$1 AND user_id=$2"))return {rows:[{id:conversationId}]};
    return {rows:[]};
   },
   connect:async()=>({
    query:async(sql:string)=>{
     replayQueries.push(sql);
     if(sql==="BEGIN"||sql==="COMMIT"||sql==="ROLLBACK")return {rows:[]};
     if(sql.includes("FROM gabroo_conversations WHERE id=$1 AND user_id=$2 FOR UPDATE"))return {rows:[snapshot]};
     if(sql.includes("FROM gabroo_message_requests WHERE conversation_id=$1 AND request_id=$2 FOR UPDATE"))return {rows:[{request_hash:requestHash,state:"completed",response:savedResponse,lease_expires_at:null}]};
     throw new Error("Unexpected query in completed-request replay test: "+sql);
    },
    release:()=>undefined
   })
  } as any;
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"POST",
   url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",
   headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},
   payload:{message,request_id:requestId,voice_receipt_id:voiceReceiptId}
  });
  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual(savedResponse);
  // Replaying a completed request must never mutate the receipt, message log,
  // conversation count, request lease, or lesson speaking history.
  expect(replayQueries.some(sql=>/^(INSERT|UPDATE|DELETE)\s/i.test(sql.trim()))).toBe(false);
  await app.close();
 });

 it("preserves an active Gabroo request lease and does not reserve new messages when the provider is unavailable",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const conversationId="00000000-0000-4000-8000-000000000010";
  const activeRequestId="00000000-0000-4000-8000-000000000020";
  const activeMessage="Hello Gabroo";
  const activeHash=createHash("sha256").update(activeMessage).digest("hex");
  const snapshot={id:conversationId,mode:"gentle_correction",support_language:"ml",learning_direction:"ml_to_en",target_language:"en",current_lesson_id:null,current_exercise_id:null,status:"open",turn_count:0};
  const insertedReservations:string[]=[];
  const pool={
   query:async(sql:string)=>{
    if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
    if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
    if(sql.includes("SELECT id FROM gabroo_conversations WHERE id=$1 AND user_id=$2"))return {rows:[{id:conversationId}]};
    return {rows:[]};
   },
   connect:async()=>({
    query:async(sql:string,values?:unknown[])=>{
     if(sql==="BEGIN"||sql==="COMMIT"||sql==="ROLLBACK")return {rows:[]};
     if(sql.includes("FROM gabroo_conversations WHERE id=$1 AND user_id=$2 FOR UPDATE"))return {rows:[snapshot]};
     if(sql.includes("FROM gabroo_message_requests WHERE conversation_id=$1 AND request_id=$2 FOR UPDATE")){
      const requestId=values?.[1];
      return {rows:requestId===activeRequestId?[{request_hash:activeHash,state:"processing",response:null,lease_expires_at:new Date(Date.now()+60000)}]:[]};
     }
     if(sql.includes("INSERT INTO gabroo_message_requests")){insertedReservations.push(String(values?.[2]));return {rows:[]};}
     throw new Error("Unexpected query in unavailable-provider lease test: "+sql);
    },
    release:()=>undefined
   })
  } as any;
  const app=await buildApp(config,async()=>true,pool);
  const headers={authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)};
  try{
   const active=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:{message:activeMessage,request_id:activeRequestId}});
   expect(active.statusCode).toBe(425);
   expect(active.json().error.code).toBe("MESSAGE_REQUEST_IN_PROGRESS");
   const fresh=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",headers,payload:{message:"A new message",request_id:"00000000-0000-4000-8000-000000000021"}});
   expect(fresh.statusCode).toBe(503);
   expect(fresh.json().error.code).toBe("GABROO_PROVIDER_UNAVAILABLE");
   expect(insertedReservations).toHaveLength(0);
  }finally{await app.close();}
 });

 it("rejects reuse of a Gabroo request ID with a different voice receipt",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const conversationId="00000000-0000-4000-8000-000000000010";
  const requestId="00000000-0000-4000-8000-000000000020";
  const receiptA="00000000-0000-4000-8000-000000000030";
  const receiptB="00000000-0000-4000-8000-000000000031";
  const message="I would like to practise speaking.";
  const originalHash=createHash("sha256").update(message).update("|voice-receipt:"+receiptA).digest("hex");
  const snapshot={id:conversationId,mode:"gentle_correction",support_language:"ml",learning_direction:"ml_to_en",target_language:"en",current_lesson_id:null,current_exercise_id:null,status:"open",turn_count:0};
  const pool={
   query:async(sql:string)=>{
    if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
    if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
    if(sql.includes("SELECT id FROM gabroo_conversations WHERE id=$1 AND user_id=$2"))return {rows:[{id:conversationId}]};
    return {rows:[]};
   },
   connect:async()=>({
    query:async(sql:string,values?:unknown[])=>{
     if(sql==="BEGIN"||sql==="COMMIT"||sql==="ROLLBACK")return {rows:[]};
     if(sql.includes("FROM gabroo_conversations WHERE id=$1 AND user_id=$2 FOR UPDATE"))return {rows:[snapshot]};
     if(sql.includes("FROM gabroo_message_requests WHERE conversation_id=$1 AND request_id=$2 FOR UPDATE"))return {rows:[{request_hash:originalHash,state:"processing",response:null,lease_expires_at:new Date(Date.now()+60000)}]};
     throw new Error("Unexpected query in voice receipt idempotency test: "+sql);
    },
    release:()=>undefined
   })
  } as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({
    method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",
    headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},
    payload:{message,request_id:requestId,voice_receipt_id:receiptB}
   });
   expect(response.statusCode).toBe(409);
   expect(response.json().error.code).toBe("IDEMPOTENCY_KEY_REUSED");
  }finally{await app.close();}
 });

 it("does not extend an expired Gabroo request lease when the provider is unavailable",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const conversationId="00000000-0000-4000-8000-000000000010";
  const requestId="00000000-0000-4000-8000-000000000020";
  const message="Hello Gabroo";
  const requestHash=createHash("sha256").update(message).digest("hex");
  const snapshot={id:conversationId,mode:"gentle_correction",support_language:"ml",learning_direction:"ml_to_en",target_language:"en",current_lesson_id:null,current_exercise_id:null,status:"open",turn_count:0};
  const mutations:string[]=[];
  const pool={
   query:async(sql:string)=>{
    if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
    if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
    if(sql.includes("SELECT id FROM gabroo_conversations WHERE id=$1 AND user_id=$2"))return {rows:[{id:conversationId}]};
    return {rows:[]};
   },
   connect:async()=>({
    query:async(sql:string)=>{
     if(sql==="BEGIN"||sql==="ROLLBACK")return {rows:[]};
     if(sql.includes("FROM gabroo_conversations WHERE id=$1 AND user_id=$2 FOR UPDATE"))return {rows:[snapshot]};
     if(sql.includes("FROM gabroo_message_requests WHERE conversation_id=$1 AND request_id=$2 FOR UPDATE"))return {rows:[{request_hash:requestHash,state:"processing",response:null,lease_expires_at:new Date(Date.now()-1000)}]};
     if(/^(UPDATE|INSERT|DELETE)\s+(?:INTO\s+)?gabroo_message_requests\b/i.test(sql.trim()))mutations.push(sql);
     if(sql==="COMMIT")return {rows:[]};
     throw new Error("Unexpected query in expired-lease provider test: "+sql);
    },
    release:()=>undefined
   })
  } as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({
    method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",
    headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},
    payload:{message,request_id:requestId}
   });
   expect(response.statusCode).toBe(503);
   expect(response.json().error.code).toBe("GABROO_PROVIDER_UNAVAILABLE");
   expect(mutations).toHaveLength(0);
  }finally{await app.close();}
 });

 it("anchors Gabroo exercise practice only to an exercise in the selected approved lesson",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const lessonId="00000000-0000-4000-8000-000000000020";
  const exerciseId="greeting-speaking-check";
  const inserts:unknown[][]=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("FROM user_preferences"))return {rows:[{support_language:"ml",learning_direction:"ml_to_en"}]};
   if(sql.includes("CROSS JOIN LATERAL jsonb_array_elements")&&sql.includes("exercise_block.value->>'type'='exercise'"))return {rows:values?.[2]===exerciseId?[{exercise_id:exerciseId}]:[]};
   if(sql.includes("FROM lessons l")&&sql.includes("educator_review_status='approved'"))return {rows:[{id:lessonId,course_id:"00000000-0000-4000-8000-000000000021",lesson_version_id:"00000000-0000-4000-8000-000000000022"}]};
   return {rows:[]};
  },connect:async()=>({query:async(sql:string,values?:unknown[])=>{
   if(sql==="BEGIN"||sql==="COMMIT"||sql==="ROLLBACK")return {rows:[]};
   if(sql.includes("INSERT INTO speaking_sessions"))return {rows:[{id:"00000000-0000-4000-8000-000000000023"}]};
   if(sql.includes("INSERT INTO gabroo_conversations")){inserts.push(values??[]);return {rows:[{id:"00000000-0000-4000-8000-000000000030",title:null,mode:"role_play",support_language:"ml",learning_direction:"ml_to_en",target_language:"en",current_lesson_id:lessonId,current_exercise_id:exerciseId,learning_session_id:"00000000-0000-4000-8000-000000000023",status:"open",turn_count:0}]};}
   throw new Error("Unexpected query in lesson exercise conversation test: "+sql);
  },release:()=>undefined})} as any;
  const app=await buildApp(config,async()=>true,pool);
  const headers={authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)};
  try{
   const valid=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations",headers,payload:{mode:"role_play",current_lesson_id:lessonId,current_exercise_id:exerciseId}});
   expect(valid.statusCode).toBe(201);
   expect(inserts).toHaveLength(1);
   expect(inserts[0]?.[6]).toBe(lessonId);
   expect(inserts[0]?.[7]).toBe(exerciseId);
   expect(inserts[0]?.[8]).toBe("00000000-0000-4000-8000-000000000023");
   const invalid=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations",headers,payload:{mode:"role_play",current_lesson_id:lessonId,current_exercise_id:"not-in-this-lesson"}});
   expect(invalid.statusCode).toBe(404);
   expect(invalid.json().error.code).toBe("LESSON_EXERCISE_UNAVAILABLE");
   expect(inserts).toHaveLength(1);
  }finally{await app.close();}
 });

 it("creates Gabroo lesson-transfer conversations only for approved published lesson context",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const lessonId="00000000-0000-4000-8000-000000000020";
  let lessonAvailable=true;
  const inserts:unknown[][]=[];
  let lessonLookupSql="";
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("FROM user_preferences"))return {rows:[{support_language:"ml",learning_direction:"ml_to_en"}]};
   if(sql.includes("FROM lessons l")&&sql.includes("educator_review_status='approved'"))return {rows:lessonAvailable?[{id:lessonId,course_id:"00000000-0000-4000-8000-000000000021",lesson_version_id:"00000000-0000-4000-8000-000000000022"}]:[]};
   return {rows:[]};
  },connect:async()=>({query:async(sql:string,values?:unknown[])=>{
   if(sql==="BEGIN"||sql==="COMMIT"||sql==="ROLLBACK")return {rows:[]};
   if(sql.includes("INSERT INTO speaking_sessions"))return {rows:[{id:"00000000-0000-4000-8000-000000000023"}]};
   if(sql.includes("INSERT INTO gabroo_conversations")){inserts.push(values??[]);return {rows:[{id:"00000000-0000-4000-8000-000000000030",title:null,mode:"role_play",support_language:"ml",learning_direction:"ml_to_en",target_language:"en",current_lesson_id:lessonId,current_exercise_id:null,learning_session_id:"00000000-0000-4000-8000-000000000023",status:"open",turn_count:0}]};}
   throw new Error("Unexpected query in lesson context conversation test: "+sql);
  },release:()=>undefined})} as any;
  const app=await buildApp(config,async()=>true,pool);
  const headers={authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)};
  try{
   const created=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations",headers,payload:{mode:"role_play",current_lesson_id:lessonId}});
   expect(created.statusCode).toBe(201);
   expect(created.json().conversation).toMatchObject({current_lesson_id:lessonId,mode:"role_play",learning_direction:"ml_to_en",target_language:"en",learning_session_id:"00000000-0000-4000-8000-000000000023"});
   expect(inserts).toHaveLength(1);
   expect(inserts[0]?.[6]).toBe(lessonId);
   lessonAvailable=false;
   const rejected=await app.inject({method:"POST",url:"/api/v1/gabroo/conversations",headers,payload:{mode:"role_play",current_lesson_id:lessonId}});
   expect(rejected.statusCode).toBe(404);
   expect(rejected.json().error.code).toBe("LESSON_CONTEXT_UNAVAILABLE");
   expect(inserts).toHaveLength(1);
  }finally{await app.close();}
 });
 it("returns only the learner-owned verified Gabroo lesson speaking history with its conversation",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const conversationId="00000000-0000-4000-8000-000000000010";
  const sessionId="00000000-0000-4000-8000-000000000011";
  const queries:string[]=[];
  let speakingPageValues:unknown[]|undefined;
  const pool={query:async(sql:string,values?:unknown[])=>{
   queries.push(sql);
   if(sql.includes("FROM speaking_turns")&&!sql.includes("COUNT(*)::int AS total_turns"))speakingPageValues=values;
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:"00000000-0000-4000-8000-000000000001",email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("FROM gabroo_conversations WHERE id=$1 AND user_id=$2"))return {rows:[{id:conversationId,learning_session_id:sessionId,current_lesson_id:"00000000-0000-4000-8000-000000000012"}]};
   if(sql.includes("FROM gabroo_conversation_messages"))return {rows:[{id:"message-1",sequence_number:1,role:"user",content:"Hello",created_at:new Date()}]};
   if(sql.includes("FROM speaking_sessions"))return {rows:[{started_at:new Date("2026-12-18T04:00:00Z"),status:"active"}]};
   if(sql.includes("COUNT(*)::int AS total_turns")&&sql.includes("FROM speaking_turns"))return {rows:[{total_turns:73}]};
   if(sql.includes("FROM speaking_turns"))return {rows:[{id:"turn-1",sequence_number:24,input_text:"I go to school.",output_text:"Good! Where is your school?",input_language:"en",output_language:"ml",created_at:new Date("2026-12-18T04:05:00Z")},{id:"turn-2",sequence_number:23,input_text:"Yesterday I go.",output_text:"Try: Yesterday I went.",input_language:"en",output_language:"ml",created_at:new Date("2026-12-18T04:04:00Z")}]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"GET",url:"/api/v1/gabroo/conversations/"+conversationId+"?speaking_before=25&speaking_limit=1",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
   expect(response.statusCode).toBe(200);
   expect(response.json().speaking_activity).toMatchObject({
    status:"active",total_turns:73,has_more:true,next_before:24,
    turns:[{id:"turn-1",sequence_number:24,input_text:"I go to school.",output_text:"Good! Where is your school?"}]
   });
   expect(queries.some(sql=>sql.includes("COUNT(*)::int AS total_turns")&&sql.includes("FROM speaking_turns"))).toBe(true);
   expect(queries.some(sql=>sql.includes("FROM speaking_turns")&&sql.includes("sequence_number<$2")&&sql.includes("LIMIT $3"))).toBe(true);
   expect(speakingPageValues).toEqual([sessionId,25,2]);
  }finally{await app.close();}
 });

 it("does not expose speaking turns when a conversation has no learner-owned speaking session",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const conversationId="00000000-0000-4000-8000-000000000010";
  const sessionId="00000000-0000-4000-8000-000000000011";
  for(const linkedSession of [null,sessionId]){
   const queries:string[]=[];
   const pool={query:async(sql:string)=>{
    queries.push(sql);
    if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:"00000000-0000-4000-8000-000000000001",email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
    if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
    if(sql.includes("FROM gabroo_conversations WHERE id=$1 AND user_id=$2"))return {rows:[{id:conversationId,learning_session_id:linkedSession,current_lesson_id:null}]};
    if(sql.includes("FROM gabroo_conversation_messages"))return {rows:[]};
    // Simulate a missing or non-owned session: the owner-scoped lookup must
    // return no row, and the route must not query its speaking turns.
    if(sql.includes("FROM speaking_sessions"))return {rows:[]};
    if(sql.includes("FROM speaking_turns"))throw new Error("Speaking turns must not be queried without an owned session");
    return {rows:[]};
   }} as any;
   const app=await buildApp(config,async()=>true,pool);
   try{
    const response=await app.inject({method:"GET",url:"/api/v1/gabroo/conversations/"+conversationId,headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
    expect(response.statusCode).toBe(200);
    expect(response.json().speaking_activity).toBeNull();
    expect(queries.some(sql=>sql.includes("FROM speaking_turns"))).toBe(false);
    expect(queries.some(sql=>sql.includes("FROM speaking_sessions")&&sql.includes("user_id=$2"))).toBe(linkedSession!==null);
   }finally{await app.close();}
  }
 });

 it("serves liveness",async()=>{const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>false);const r=await app.inject({method:"GET",url:"/api/v1/health"});expect(r.statusCode).toBe(200);expect(r.json().status).toBe("ok");await app.close();});
 it("reports degraded when the database is ready but the Gabroo conversation provider is missing",async()=>{const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true);const r=await app.inject({method:"GET",url:"/api/v1/ready"});expect(r.statusCode).toBe(503);expect(r.json()).toMatchObject({status:"degraded",checks:{database:"ok",gabroo_conversation_provider:"unavailable"}});await app.close();});
 it("reports ready only when the database and Gabroo conversation provider are configured",async()=>{const provider={reply:async()=>({content:"Hello"})};const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,undefined,undefined,provider);const r=await app.inject({method:"GET",url:"/api/v1/ready"});expect(r.statusCode).toBe(200);expect(r.json()).toMatchObject({status:"ok",checks:{database:"ok",gabroo_conversation_provider:"configured"}});await app.close();});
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
   if(sql.includes("FROM courses c")&&sql.includes("LEFT JOIN lesson_versions"))return {rows:[]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({method:"GET",url:"/api/v1/learning/courses",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  expect(response.json().learning_direction).toBe("en_to_ml");
  expect(response.json().target_language).toBe("ml");
  expect(response.json().courses).toEqual([]);
  const catalogQuery=queries.find(query=>query.sql.includes("FROM courses c")&&query.sql.includes("LEFT JOIN lesson_versions"));
  expect(catalogQuery?.values).toEqual(["en_to_ml","00000000-0000-4000-8000-000000000001"]);
  expect(catalogQuery?.sql).toContain("c.learning_direction=$1");
  expect(catalogQuery?.sql).toContain("lv.educator_review_status='approved'");
  await app.close();
 });

 it("marks catalog lessons locked until their authored prerequisites are completed",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const pool={query:async(sql:string)=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:"00000000-0000-4000-8000-000000000001",email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   if(sql.includes("FROM courses c")&&sql.includes("LEFT JOIN lesson_versions"))return {rows:[
    {course_id:"course-1",course_code:"stage-1",course_title:"Stage 1",course_description:null,course_sort:1,learning_direction:"ml_to_en",source_language:"ml",target_language:"en",support_language:"ml",module_id:"module-1",module_title:"Greetings",module_sort:1,lesson_id:"lesson-1",lesson_slug:"first-lesson",lesson_title:"First lesson",lesson_sort:1,lesson_version_id:"version-1",lesson_version_number:1,script_mode:"latin",register:"everyday",dialect_scope:null,romanisation:null,progress_status:"completed",progress_percent:"100",lesson_content:{schema_version:1,authoring:{prerequisites:[]},blocks:[]}},
    {course_id:"course-1",course_code:"stage-1",course_title:"Stage 1",course_description:null,course_sort:1,learning_direction:"ml_to_en",source_language:"ml",target_language:"en",support_language:"ml",module_id:"module-1",module_title:"Greetings",module_sort:1,lesson_id:"lesson-2",lesson_slug:"second-lesson",lesson_title:"Second lesson",lesson_sort:2,lesson_version_id:"version-2",lesson_version_number:1,script_mode:"latin",register:"everyday",dialect_scope:null,romanisation:null,progress_status:null,progress_percent:null,lesson_content:{schema_version:1,authoring:{prerequisites:["first-lesson"]},blocks:[]}}
   ]};
   if(sql.includes("FROM unnest($3::text[])"))return {rows:[{slug:"first-lesson",completed:false}]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({method:"GET",url:"/api/v1/learning/courses",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  const lessons=response.json().courses[0].modules[0].lessons;
  expect(lessons[0]).toMatchObject({slug:"first-lesson",unlocked:true,prerequisites:[]});
  expect(lessons[1]).toMatchObject({slug:"second-lesson",unlocked:false,prerequisites:["first-lesson"]});
  await app.close();
 });

 it("serves a published lesson without leaking authoring answer keys",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const authoredContent={schema_version:1,blocks:[{
   type:"speaking",id:"intro-speaking",title:"Speak with Gabroo",instruction:"മലയാളത്തിൽ ചിന്തിച്ച് നിങ്ങളെക്കുറിച്ച് ഒരു കാര്യം ഇംഗ്ലീഷിൽ പറയുക.",prompt:"Tell Gabroo one thing about yourself.",sentence_frame:"I am ___."
  },{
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
   type:"speaking",id:"intro-speaking",title:"Speak with Gabroo",instruction:"മലയാളത്തിൽ ചിന്തിച്ച് നിങ്ങളെക്കുറിച്ച് ഒരു കാര്യം ഇംഗ്ലീഷിൽ പറയുക.",prompt:"Tell Gabroo one thing about yourself.",sentence_frame:"I am ___."
  });
  expect(response.json().lesson.content.blocks[1]).toEqual({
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


 it("blocks anonymous and free learners from every paid learning endpoint",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,recognitionPool(false));
  const lessonId="00000000-0000-4000-8000-000000000020";
  const headers={authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)};
  const requests=[
   {method:"GET" as const,url:"/api/v1/learning/courses"},
   {method:"GET" as const,url:"/api/v1/learning/lessons/"+lessonId},
   {method:"POST" as const,url:"/api/v1/learning/lessons/"+lessonId+"/progress",payload:{progress_percent:25}},
   {method:"POST" as const,url:"/api/v1/learning/lessons/"+lessonId+"/exercises/greeting/attempts",payload:{response:"hello"}},
   {method:"GET" as const,url:"/api/v1/learning/lessons/"+lessonId+"/exercises/greeting/attempts"}
  ];
  try{
   for(const request of requests){
    const anonymous=await app.inject(request);
    expect(anonymous.statusCode,request.url+" should reject anonymous access").toBe(401);
    const free=await app.inject({...request,headers});
    expect(free.statusCode,request.url+" should reject free-tier access").toBe(403);
    expect(free.json().error.code).toBe("PAID_SUBSCRIPTION_REQUIRED");
   }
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
   if(sql.includes("SELECT c.id AS course_id,c.learning_direction,lv.id AS version_id,lv.educator_review_status,lv.content"))return {rows:[{course_id:courseId,learning_direction:"ml_to_en",version_id:versionId,educator_review_status:"approved",content:authoredContent}]};
   return {rows:[]};
  },connect:async()=>({
   query:async(sql:string,values?:unknown[])=>{if(sql.includes("INSERT INTO learner_exercise_attempts"))writes.push({sql,values});return {rows:[]};},
   release:()=>{}
  })} as any;
  const app=await buildApp(config,async()=>true,pool);
  const headers={authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)};
  try{
   const correct=await app.inject({method:"POST",url:"/api/v1/learning/lessons/"+lessonId+"/exercises/hello/attempts",headers,payload:{response:"  HELLO!!! "}});
   expect(correct.statusCode).toBe(200);
   expect(correct.json()).toEqual({lesson_id:lessonId,exercise_id:"hello",result:{correct:true,feedback:"Well done."}});
   expect(JSON.stringify(correct.json())).not.toContain("accepted_answers");
   expect(writes[0]?.values).toEqual([learnerId,courseId,lessonId,versionId,"ml_to_en","hello","HELLO!!!",true,"Well done.",null]);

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
   if(sql.includes("SELECT c.id AS course_id,lv.id AS version_id,c.learning_direction,lv.content"))return {rows:[{course_id:"course-1",version_id:versionId,learning_direction:"ml_to_en",content:{schema_version:1,blocks:[{type:"exercise",id:"greeting",instruction:"Choose",prompt:"Morning",response_type:"single_choice",options:[{id:"morning",label:"Good morning"},{id:"night",label:"Good night"}]}]}}]};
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
   if(sql.includes("SELECT c.id AS course_id,lv.id AS version_id,c.learning_direction,lv.content"))return {rows:[{course_id:"course-1",version_id:"00000000-0000-4000-8000-000000000021",learning_direction:"ml_to_en",content:{schema_version:1,blocks:[{type:"text",body:"Hello"}]}}]};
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
   expect(queries[0]?.values).toEqual([learnerId,"ml_to_en"]);
   expect(queries[0]?.sql).toContain("educator_review_status='approved'");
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
   expect(free.statusCode).toBe(403);
   expect(free.json().error.code).toBe("PAID_SUBSCRIPTION_REQUIRED");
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
  let lessonLookupSql="";
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   if(sql.includes("SELECT l.id AS lesson_id,lv.id AS version_id")){lessonLookupSql=sql;return {rows:[{lesson_id:"lesson-1",version_id:"version-1"}]};}
   if(sql.includes("INSERT INTO learner_vocabulary_items")){inserts.push(values??[]);return {rows:[{id:"vocab-1",source_term:"വെള്ളം",target_term:"water",status:"active"}]};}
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({method:"POST",url:"/api/v1/vocabulary",headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},payload:{source_term:" വെള്ളം ",target_term:" water ",lesson_id:"00000000-0000-4000-8000-000000000020"}});
   expect(response.statusCode).toBe(201);
   expect(response.json().item).toMatchObject({id:"vocab-1",source_term:"വെള്ളം",target_term:"water"});
   expect(inserts[0]).toEqual([learnerId,"ml_to_en","വെള്ളം","water",null,"lesson-1","version-1"]);
   expect(lessonLookupSql).toContain("c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved'");
  }finally{await app.close();}
 });


 it("schedules a successful vocabulary review and records its history atomically",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const clientQueries:{sql:string;values?:unknown[]}[]=[];
  const client={query:async(sql:string,values?:unknown[])=>{
   clientQueries.push({sql,values});
   if(sql.includes("SELECT interval_days,ease_factor"))return {rows:[{interval_days:1,ease_factor:"2.50",repetitions:1,lapses:0,reviewed_at:new Date("2026-12-04T12:00:00.000Z")}]};
   if(sql.includes("UPDATE learner_vocabulary_items"))return {rows:[{id:"00000000-0000-4000-8000-000000000099",source_term:"വെള്ളം",target_term:"water",interval_days:3,repetitions:2,lapses:0}]};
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
   expect(response.json()).toMatchObject({item:{id:"00000000-0000-4000-8000-000000000099",interval_days:3,repetitions:2},review:{rating:"good",next_interval_days:3}});
   expect(clientQueries.map(query=>query.sql.split(" ")[0])).toEqual(["BEGIN","SELECT","UPDATE","INSERT","COMMIT"]);
   expect(clientQueries[3]?.values).toEqual(["00000000-0000-4000-8000-000000000099",learnerId,"good",1,3]);
  }finally{await app.close();}
 });

 it("rejects vocabulary review for another learner's item",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const clientQueries:string[]=[];
  let requiredExerciseIds:string[]=[];
  const client={query:async(sql:string,values?:unknown[])=>{clientQueries.push(sql);if(sql.includes("SELECT interval_days"))return {rows:[]};return {rows:[]};},release:()=>{}};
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
   if(sql.includes("FROM learner_vocabulary_items")&&sql.includes("ORDER BY CASE WHEN i.status='active'")){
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

  it("registers and retrieves a learner-owned multi-word Gabroo challenge",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const conversationId="00000000-0000-4000-8000-000000000022";
  const wordIds=["00000000-0000-4000-8000-000000000023","00000000-0000-4000-8000-000000000024"];
  const inserts:Array<{sql:string;values?:unknown[]}>=[];
  const transactionQueries:string[]=[];
  let clientReleased=false;
  const query=async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   if(sql.includes("SELECT id FROM gabroo_conversations WHERE id=$1 AND user_id=$2"))return {rows:[{id:conversationId}]};
   if(sql.includes("SELECT id FROM learner_vocabulary_items WHERE id=ANY"))return {rows:wordIds.map((id,index)=>({id,source_term:index===0?"സന്തോഷം":"beautiful",target_term:index===0?"happiness":"സുന്ദരം"}))};
   if(sql.includes("SELECT vocabulary_item_id FROM learner_vocabulary_challenge_items"))return {rows:[]};
   if(sql.includes("WITH recent_sessions AS"))return {rows:[
    {conversation_id:conversationId,started_at:new Date("2026-12-04T11:00:00.000Z"),updated_at:new Date("2026-12-04T12:00:00.000Z"),vocabulary_item_id:wordIds[0],source_term:"സന്തോഷം",target_term:"happiness",detected_use_count:2,sentence_attempt_count:1,feedback_count:1,latest_meaning_fit:"appropriate",latest_grammar:"needs_work",latest_context_naturalness:"unclear",latest_feedback:"Try the past tense.",last_used_at:new Date("2026-12-04T11:55:00.000Z")},
    {conversation_id:conversationId,started_at:new Date("2026-12-04T11:00:00.000Z"),updated_at:new Date("2026-12-04T12:00:00.000Z"),vocabulary_item_id:wordIds[1],source_term:"beautiful",target_term:"സുന്ദരം",detected_use_count:0,sentence_attempt_count:0,feedback_count:0,latest_meaning_fit:null,latest_grammar:null,latest_context_naturalness:null,latest_feedback:null,last_used_at:null}
   ]};
   if(sql.includes("WITH selected AS"))return {rows:[
    {id:wordIds[0],source_term:"സന്തോഷം",target_term:"happiness",detected_use_count:2,mention_count:1,sentence_attempt_count:1,feedback_count:1,latest_meaning_fit:"appropriate",latest_grammar:"needs_work",latest_context_naturalness:"unclear",latest_feedback:"Try the past tense.",last_used_at:new Date("2026-12-04T12:00:00.000Z")},
    {id:wordIds[1],source_term:"beautiful",target_term:"സുന്ദരം",detected_use_count:0,mention_count:0,sentence_attempt_count:0,feedback_count:0,latest_meaning_fit:null,latest_grammar:null,latest_context_naturalness:null,latest_feedback:null,last_used_at:null}
   ]};
   if(sql.includes("INSERT INTO learner_vocabulary_challenge_items")){inserts.push({sql,values});return {rows:[]};}
   return {rows:[]};
  };
  const pool={query,connect:async()=>({query:async(sql:string,values?:unknown[])=>{transactionQueries.push(sql.trim().split(/\s+/).slice(0,4).join(" "));return query(sql,values);},release:()=>{clientReleased=true;}})} as any;
  const app=await buildApp(config,async()=>true,pool);
  const headers={authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)};
  try{
   const registered=await app.inject({method:"POST",url:"/api/v1/vocabulary/challenge",headers,payload:{conversation_id:conversationId,vocabulary_item_ids:wordIds}});
   expect(registered.statusCode).toBe(200);
   expect(registered.json()).toMatchObject({conversation_id:conversationId,selected_word_count:2});
   expect(inserts).toHaveLength(1);
   expect(inserts[0]?.values).toEqual([conversationId,learnerId,wordIds]);
   expect(transactionQueries[0]).toBe("BEGIN");
   expect(transactionQueries[1]).toContain("pg_advisory_xact_lock");
   expect(transactionQueries).toContain("COMMIT");
   expect(clientReleased).toBe(true);
   const report=await app.inject({method:"GET",url:"/api/v1/vocabulary/challenge/"+conversationId,headers});
   expect(report.statusCode).toBe(200);
   expect(report.json()).toMatchObject({
    conversation_id:conversationId,selected_word_count:2,used_word_count:1,
    words:[
     {vocabulary_item_id:wordIds[0],status:"used_in_conversation",latest_dimensions:{meaning_fit:"appropriate",grammar:"needs_work",context_naturalness:"unclear"}},
     {vocabulary_item_id:wordIds[1],status:"not_yet_detected",detected_use_count:0}
    ]
   });
   const history=await app.inject({method:"GET",url:"/api/v1/vocabulary/challenge-history",headers});
   expect(history.statusCode).toBe(200);
   expect(history.json().sessions).toMatchObject([{
    conversation_id:conversationId,selected_word_count:2,used_word_count:1,
    words:[{vocabulary_item_id:wordIds[0],status:"used_in_conversation",latest_feedback:"Try the past tense."},{vocabulary_item_id:wordIds[1],status:"not_yet_detected",detected_use_count:0}]
   }]);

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
  let requiredExerciseIds:string[]=[];
  const client={query:async(sql:string,values?:unknown[])=>{
   clientQueries.push(sql);
   if(sql.includes("SELECT c.id AS course_id,c.learning_direction AS direction,lv.id AS version_id,lv.content")){
    return {rows:[{course_id:"00000000-0000-4000-8000-000000000010",direction:"ml_to_en",version_id:versionId,content:{schema_version:1,blocks:[
     {type:"text",body:"Practise the greeting."},
     {type:"speaking",id:"greeting-speaking",title:"Speak with Gabroo",instruction:"മലയാളത്തിൽ ചിന്തിച്ച് ഇംഗ്ലീഷിൽ പറയുക.",prompt:"Tell Gabroo your name.",sentence_frame:"My name is ___."},
     {type:"exercise",id:"greeting",instruction:"Choose a greeting",prompt:"Say hello",response_type:"single_choice",options:[{id:"hello",label:"Hello"},{id:"bye",label:"Goodbye"}]}
    ]}}]};
   }
   if(sql.includes("COUNT(DISTINCT exercise_id)")){requiredExerciseIds=(values?.[4] as string[])??[];return {rows:[{completed:completedExerciseCount}]};}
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
   expect(requiredExerciseIds).toEqual(["greeting"]);
   expect(requiredExerciseIds).not.toContain("greeting-speaking");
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
   if(sql.includes("SELECT c.id AS course_id,c.learning_direction,lv.id AS version_id,lv.educator_review_status,lv.content"))return {rows:[{course_id:courseId,learning_direction:"ml_to_en",version_id:versionId,content:authoredContent}]};
   if(sql.includes("COUNT(DISTINCT exercise_id)")){sequenceQueries.push({sql,values});return {rows:[{completed:completedExerciseCount}]};}
   return {rows:[]};
  },connect:async()=>({
   query:async(sql:string,values?:unknown[])=>{if(sql.includes("INSERT INTO learner_exercise_attempts"))writes.push({sql,values});return {rows:[]};},
   release:()=>{}
  })} as any;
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
   expect(writes[0]?.values).toEqual([learnerId,courseId,lessonId,versionId,"ml_to_en","introduction","I am Sam",true,"Good work. Your answer is correct.",null]);
   expect(writes[0]?.sql).toContain("INSERT INTO learner_exercise_attempts");
  }finally{await app.close();}
 });

 it("does not expose learner account identifiers in the educator evidence queue",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const educatorId="00000000-0000-4000-8000-000000000101";
  const learnerId="00000000-0000-4000-8000-000000000201";
  const queueQueries:string[]=[];
  const pool={query:async(sql:string)=>{
   if(sql.includes("UPDATE admin_sessions SET last_seen_at"))return {rows:[{admin_account_id:educatorId}]};
   if(sql.includes("SELECT a.id,a.email_normalized,array_agg"))return {rows:[{id:educatorId,email_normalized:"educator@example.com",roles:["educator"]}]};
   if(sql.includes("SELECT a.id AS assessment_id")){
    queueQueries.push(sql);
    return {rows:[{
     assessment_id:"00000000-0000-4000-8000-000000000301",
     ...(sql.includes("a.user_id")?{user_id:learnerId}:{}),
     learning_direction:"ml_to_en",stage_number:1,assessment_status:"submitted",
     submitted_at:new Date("2026-12-05T08:00:00.000Z"),learner_reflection:"I want to improve.",
     evidence_id:"00000000-0000-4000-8000-000000000401",learning_session_id:null,
     sample_id:"sample-1",domain:"speaking",source_type:"text",source_reference:"prompt-1",
     response_mode:"typed",transcript_only:false,evidence_created_at:new Date("2026-12-05T08:00:00.000Z")
    }]};
   }
   if(sql.includes("SELECT count(*)::text AS count FROM learner_stage_assessments"))return {rows:[{count:"1"}]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({
    method:"GET",url:"/api/v1/admin/educator/stage-one/queue",
    headers:{authorization:adminAuthHeader(config.AUTH_TOKEN_SECRET)}
   });
   expect(response.statusCode).toBe(200);
   expect(queueQueries).toHaveLength(1);
   expect(queueQueries[0]).not.toContain("a.user_id");
   expect(response.json().items[0]).not.toHaveProperty("user_id");
   expect(response.json().items[0]).toMatchObject({assessment_id:"00000000-0000-4000-8000-000000000301",sample_id:"sample-1"});
  }finally{await app.close();}
 });


 it("rolls back Gabroo messages and voice receipt consumption when the speaking-turn write fails",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const conversationId="00000000-0000-4000-8000-000000000010";
  const requestId="00000000-0000-4000-8000-000000000020";
  const receiptId="00000000-0000-4000-8000-000000000040";
  const sessionId="00000000-0000-4000-8000-000000000050";
  const message="I go to school.";
  const snapshot={id:conversationId,mode:"role_play",support_language:"ml",learning_direction:"ml_to_en",target_language:"en",current_lesson_id:"00000000-0000-4000-8000-000000000060",current_exercise_id:null,learning_session_id:sessionId,status:"open",turn_count:0};
  const contextQueries:string[]=[];
  const writeQueries:string[]=[];
  let connection=0;
  const pool={
   query:async(sql:string)=>{
    if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
    if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
    if(sql.includes("SELECT id FROM gabroo_conversations WHERE id=$1 AND user_id=$2"))return {rows:[{id:conversationId}]};
    return {rows:[]};
   },
   connect:async()=>{
    const index=connection++;
    return {
     query:async(sql:string,values?:unknown[])=>{
      (index===0?contextQueries:writeQueries).push(sql);
      if(sql==="BEGIN"||sql==="COMMIT"||sql==="ROLLBACK")return {rows:[]};
      if(index===0){
       if(sql.includes("SELECT id,mode,support_language"))return {rows:[snapshot]};
       if(sql.includes("FROM gabroo_message_requests WHERE conversation_id=$1 AND request_id=$2 FOR UPDATE"))return {rows:[]};
       if(sql.includes("FROM gabroo_voice_recognition_receipts")&&sql.includes("consumed_at IS NULL"))return {rows:[{id:receiptId}]};
       return {rows:[]};
      }
      if(sql.includes("SELECT status,turn_count FROM gabroo_conversations"))return {rows:[{status:"open",turn_count:0}]};
      if(sql.includes("SELECT user_id FROM active_subscription_entitlements"))return {rows:[{user_id:learnerId}]};
      if(sql.includes("SELECT id,provider_transcript_hash,language_detected FROM gabroo_voice_recognition_receipts"))return {rows:[{id:receiptId,provider_transcript_hash:"a".repeat(64),language_detected:"en"}]};
      if(sql.includes("INSERT INTO gabroo_conversation_messages"))return {rows:[
       {id:"message-user",sequence_number:1,role:"user",content:message,created_at:new Date()},
       {id:"message-assistant",sequence_number:2,role:"assistant",content:"Good! Where do you go?",created_at:new Date()}
      ]};
      if(sql.includes("SELECT id FROM speaking_sessions"))return {rows:[{id:sessionId}]};
      if(sql.includes("MAX(sequence_number)"))return {rows:[{sequence_number:1}]};
      if(sql.includes("INSERT INTO speaking_turns"))throw new Error("synthetic speaking-turn persistence failure");
      throw new Error("Unexpected write transaction query: "+sql+" values="+JSON.stringify(values));
     },
     release:()=>undefined
    };
   }
  } as any;
  const provider={reply:async()=>({content:"Good! Where do you go?"})};
  const app=await buildApp(config,async()=>true,pool,undefined,provider);
  try{
   const response=await app.inject({
    method:"POST",url:"/api/v1/gabroo/conversations/"+conversationId+"/messages",
    headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},
    payload:{message,request_id:requestId,voice_receipt_id:receiptId}
   });
   expect(response.statusCode).toBe(503);
   expect(response.json().error.code).toBe("GABROO_REPLY_UNAVAILABLE");
   expect(writeQueries.some(sql=>sql.includes("INSERT INTO gabroo_conversation_messages"))).toBe(true);
   expect(writeQueries.some(sql=>sql.includes("INSERT INTO speaking_turns"))).toBe(true);
   expect(writeQueries.some(sql=>sql.includes("UPDATE gabroo_voice_recognition_receipts SET"))).toBe(false);
   expect(writeQueries.some(sql=>sql.includes("UPDATE gabroo_conversations SET turn_count"))).toBe(false);
   expect(writeQueries.some(sql=>sql.includes("UPDATE gabroo_message_requests SET state='completed'"))).toBe(false);
   expect(writeQueries).toContain("ROLLBACK");
   expect(writeQueries).not.toContain("COMMIT");
   expect(contextQueries).toContain("COMMIT");
  }finally{await app.close();}
 });

 it("closes an owned Gabroo conversation and completes its linked speaking session atomically",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const conversationId="00000000-0000-4000-8000-000000000010";
  const statements:Array<{sql:string;values?:unknown[]}>= [];
  const pool={
   query:async(sql:string)=>{
    if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
    return {rows:[]};
   },
   connect:async()=>({
    query:async(sql:string,values?:unknown[])=>{
     statements.push({sql,values});
     if(sql==="BEGIN"||sql==="COMMIT"||sql==="ROLLBACK")return {rows:[]};
     if(sql.includes("SELECT id,learning_session_id,status FROM gabroo_conversations"))return {rows:[{id:conversationId,learning_session_id:"00000000-0000-4000-8000-000000000050",status:"open"}]};
     if(sql.includes("UPDATE gabroo_conversations SET status='closed'"))return {rows:[],rowCount:1};
     if(sql.includes("UPDATE speaking_sessions SET status='completed'"))return {rows:[],rowCount:1};
     throw new Error("Unexpected query in Gabroo close lifecycle test: "+sql);
    },
    release:()=>undefined
   })
  } as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({
    method:"POST",
    url:"/api/v1/gabroo/conversations/"+conversationId+"/close",
    headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}
   });
   expect(response.statusCode).toBe(200);
   expect(response.json()).toEqual({conversation_id:conversationId,status:"closed"});
   const conversationUpdate=statements.find(item=>item.sql.includes("UPDATE gabroo_conversations SET status='closed'"));
   const sessionUpdate=statements.find(item=>item.sql.includes("UPDATE speaking_sessions SET status='completed'"));
   expect(conversationUpdate?.values).toEqual([conversationId,learnerId]);
   expect(sessionUpdate?.values).toEqual(["00000000-0000-4000-8000-000000000050",learnerId]);
   expect(statements.findIndex(item=>item.sql==="BEGIN")).toBeLessThan(statements.indexOf(conversationUpdate!));
   expect(statements.indexOf(conversationUpdate!)).toBeLessThan(statements.indexOf(sessionUpdate!));
   expect(statements.findIndex(item=>item.sql==="COMMIT")).toBeGreaterThan(statements.indexOf(sessionUpdate!));
  }finally{await app.close();}
 });



 it("treats closing an already-closed Gabroo conversation as an idempotent success",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const conversationId="00000000-0000-4000-8000-000000000012";
  const statements:string[]=[];
  const pool={
   query:async(sql:string)=>{
    if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
    return {rows:[]};
   },
   connect:async()=>({
    query:async(sql:string)=>{
     statements.push(sql);
     if(sql==="BEGIN"||sql==="COMMIT"||sql==="ROLLBACK")return {rows:[]};
     if(sql.includes("SELECT id,learning_session_id,status FROM gabroo_conversations"))return {rows:[{id:conversationId,learning_session_id:"00000000-0000-4000-8000-000000000051",status:"closed"}]};
     throw new Error("Unexpected query in Gabroo idempotent close test: "+sql);
    },
    release:()=>undefined
   })
  } as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({
    method:"POST",
    url:"/api/v1/gabroo/conversations/"+conversationId+"/close",
    headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}
   });
   expect(response.statusCode).toBe(200);
   expect(response.json()).toEqual({conversation_id:conversationId,status:"closed"});
   expect(statements).toContain("BEGIN");
   expect(statements).toContain("COMMIT");
   expect(statements).not.toContain("ROLLBACK");
   expect(statements.some(sql=>sql.includes("UPDATE gabroo_conversations"))).toBe(false);
   expect(statements.some(sql=>sql.includes("UPDATE speaking_sessions"))).toBe(false);
  }finally{await app.close();}
 });

 it("does not close another learner's Gabroo conversation or complete its speaking session",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const conversationId="00000000-0000-4000-8000-000000000011";
  const statements:string[]=[];
  const pool={
   query:async(sql:string)=>{
    if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
    return {rows:[]};
   },
   connect:async()=>({
    query:async(sql:string)=>{
     statements.push(sql);
     if(sql==="BEGIN"||sql==="COMMIT"||sql==="ROLLBACK")return {rows:[]};
     if(sql.includes("SELECT id,learning_session_id,status FROM gabroo_conversations"))return {rows:[]};
     throw new Error("Unexpected query in Gabroo close ownership test: "+sql);
    },
    release:()=>undefined
   })
  } as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({
    method:"POST",
    url:"/api/v1/gabroo/conversations/"+conversationId+"/close",
    headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}
   });
   expect(response.statusCode).toBe(404);
   expect(response.json().error.code).toBe("CONVERSATION_NOT_FOUND");
   expect(statements).toContain("BEGIN");
   expect(statements).toContain("ROLLBACK");
   expect(statements).not.toContain("COMMIT");
   expect(statements.some(sql=>sql.includes("UPDATE gabroo_conversations"))).toBe(false);
   expect(statements.some(sql=>sql.includes("UPDATE speaking_sessions"))).toBe(false);
  }finally{await app.close();}
 });

 it("completes the linked speaking session before deleting an owned Gabroo conversation",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const conversationId="00000000-0000-4000-8000-000000000013";
  const sessionId="00000000-0000-4000-8000-000000000052";
  const statements:Array<{sql:string;values?:unknown[]}>= [];
  const pool={
   query:async(sql:string)=>{
    if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
    return {rows:[]};
   },
   connect:async()=>({
    query:async(sql:string,values?:unknown[])=>{
     statements.push({sql,values});
     if(sql==="BEGIN"||sql==="COMMIT"||sql==="ROLLBACK")return {rows:[]};
     if(sql.includes("SELECT id,learning_session_id FROM gabroo_conversations"))return {rows:[{id:conversationId,learning_session_id:sessionId}]};
     if(sql.includes("UPDATE speaking_sessions SET status='completed'"))return {rows:[],rowCount:1};
     if(sql.includes("DELETE FROM gabroo_conversations"))return {rows:[{id:conversationId}],rowCount:1};
     throw new Error("Unexpected query in Gabroo conversation deletion test: "+sql);
    },
    release:()=>undefined
   })
  } as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({
    method:"DELETE",
    url:"/api/v1/gabroo/conversations/"+conversationId,
    headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}
   });
   expect(response.statusCode).toBe(204);
   const sessionUpdate=statements.find(item=>item.sql.includes("UPDATE speaking_sessions SET status='completed'"));
   const conversationDelete=statements.find(item=>item.sql.includes("DELETE FROM gabroo_conversations"));
   expect(sessionUpdate?.values).toEqual([sessionId,learnerId]);
   expect(conversationDelete?.values).toEqual([conversationId,learnerId]);
   expect(statements.findIndex(item=>item.sql==="BEGIN")).toBeLessThan(statements.indexOf(sessionUpdate!));
   expect(statements.indexOf(sessionUpdate!)).toBeLessThan(statements.indexOf(conversationDelete!));
   expect(statements.findIndex(item=>item.sql==="COMMIT")).toBeGreaterThan(statements.indexOf(conversationDelete!));
  }finally{await app.close();}
 });


 it("does not save Malayalam-to-English vocabulary from an unapproved lesson",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  const lessonId="00000000-0000-4000-8000-000000000020";
  const inserts:unknown[][]=[];
  let lessonLookupSql="";
  const pool={query:async(sql:string,values?:unknown[])=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   if(sql.includes("SELECT l.id AS lesson_id,lv.id AS version_id")){lessonLookupSql=sql;return {rows:[]};}
   if(sql.includes("INSERT INTO learner_vocabulary_items")){inserts.push(values??[]);return {rows:[{id:"vocab-1"}]};}
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({
    method:"POST",url:"/api/v1/vocabulary",
    headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},
    payload:{source_term:"വെള്ളം",target_term:"water",lesson_id:lessonId}
   });
   expect(response.statusCode).toBe(404);
   expect(response.json().error.code).toBe("LESSON_NOT_FOUND");
   expect(lessonLookupSql).toContain("c.learning_direction<>'ml_to_en' OR lv.educator_review_status='approved'");
   expect(inserts).toHaveLength(0);
  }finally{await app.close();}
 });


 it("returns a conflict when a learner saves the same vocabulary item twice",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const learnerId="00000000-0000-4000-8000-000000000001";
  let insertAttempts=0;
  const pool={query:async(sql:string)=>{
   if(sql.includes("FROM users u JOIN refresh_sessions"))return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   if(sql.includes("INSERT INTO learner_vocabulary_items")){
    insertAttempts++;
    const error=Object.assign(new Error("duplicate key"),{code:"23505"});
    throw error;
   }
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  try{
   const response=await app.inject({
    method:"POST",url:"/api/v1/vocabulary",
    headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},
    payload:{source_term:"വെള്ളം",target_term:"water"}
   });
   expect(response.statusCode).toBe(409);
   expect(response.json().error.code).toBe("VOCABULARY_ALREADY_SAVED");
   expect(insertAttempts).toBe(1);
  }finally{await app.close();}
 });

});
