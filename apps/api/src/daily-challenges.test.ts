import {createHmac} from "node:crypto";
import {describe,it,expect} from "vitest";
import {buildApp} from "./app.js";
import {loadConfig} from "./config.js";
import {localDateForTimezone} from "./daily-challenge-streak.js";

const learnerId="00000000-0000-4000-8000-000000000001";
const conversationId="00000000-0000-4000-8000-000000000003";

function authHeader(secret:string){
 const payload=Buffer.from(JSON.stringify({
  sub:learnerId,
  sid:"00000000-0000-4000-8000-000000000002",
  exp:Math.floor(Date.now()/1000)+300,
  iss:"gabenglish-api",
  aud:"gabenglish-app"
 })).toString("base64url");
 return "Bearer "+payload+"."+createHmac("sha256",secret).update(payload).digest("base64url");
}

function challengePool(options:{conversationOwned?:boolean;subscriptionActive?:boolean;learnerVerified?:boolean;completion?:unknown;history?:unknown[];total?:string;dateCompletion?:unknown;streak?:{current_streak:number;longest_streak:number;last_completed_date:string|null}}={}){
 const calls:Array<{sql:string;values:unknown[]|undefined}>=[];
 const pool={query:async(sql:string,values?:unknown[])=>{
  calls.push({sql,values});
  if(sql.includes("FROM users u JOIN refresh_sessions")){
   if(options.learnerVerified===false)return {rows:[]};
   return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
  }
  if(sql.includes("active_subscription_entitlements"))return {rows:options.subscriptionActive===false?[]:[{id:"entitlement-1"}]};
  if(sql.includes("FROM gabroo_conversations"))return {rows:options.conversationOwned===false?[]:[{id:conversationId}]};
  if(sql.includes("WITH challenge_dates"))return {rows:[options.streak??{current_streak:3,longest_streak:8,last_completed_date:"2026-12-01"}]};
  if(sql.includes("FROM learner_daily_challenge_completions")&&sql.includes("count(*)"))return {rows:[{count:options.total??"0"}]};
  if(sql.includes("FROM learner_daily_challenge_completions"))return {rows:sql.includes("LIMIT $2")?(options.history??[]):(options.dateCompletion?[options.dateCompletion]:[])};
  if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
  if(sql.includes("INSERT INTO learner_daily_challenge_completions")){
   return {rows:[options.completion??{
    challenge_date:"2026-12-01",learning_direction:"ml_to_en",challenge_title:"Make it clearer",
    skill_key:"sentence_formation",conversation_id:conversationId,completed_at:new Date("2026-12-01T12:00:00Z")
   }]};
  }
  return {rows:[]};
 }} as any;
 return {pool,calls};
}

describe("daily challenge streak dates",()=>{
 it("uses the learner's local calendar date rather than the UTC date",()=>{
  const instant=new Date("2026-12-01T18:45:00.000Z");
  expect(localDateForTimezone(instant,"Asia/Kolkata")).toBe("2026-12-02");
  expect(localDateForTimezone(instant,"America/Los_Angeles")).toBe("2026-12-01");
 });
 it("falls back safely when a stored timezone is invalid",()=>{
  expect(localDateForTimezone(new Date("2026-12-01T00:30:00.000Z"),"Not/A_Timezone")).toBe("2026-12-01");
 });
});

describe("daily speaking challenge routes",()=>{
 it("requires a verified learner before allowing daily challenge history or completion",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,calls}=challengePool({learnerVerified:false});
  const app=await buildApp(config,async()=>true,pool);
  const headers={authorization:authHeader(config.AUTH_TOKEN_SECRET)};
  const history=await app.inject({method:"GET",url:"/api/v1/learning/daily-challenges",headers});
  const dateLookup=await app.inject({method:"GET",url:"/api/v1/learning/daily-challenges/2026-12-01",headers});
  const completion=await app.inject({
   method:"POST",url:"/api/v1/learning/daily-challenges/2026-12-01/complete",
   headers,payload:{title:"Practise clearly",skill_key:"speaking"}
  });
  expect(history.statusCode).toBe(401);
  expect(history.json().error.code).toBe("VERIFIED_ACCOUNT_REQUIRED");
  expect(dateLookup.statusCode).toBe(401);
  expect(dateLookup.json().error.code).toBe("VERIFIED_ACCOUNT_REQUIRED");
  expect(completion.statusCode).toBe(401);
  expect(completion.json().error.code).toBe("VERIFIED_ACCOUNT_REQUIRED");
  expect(calls.some(call=>call.sql.includes("active_subscription_entitlements"))).toBe(false);
  expect(calls.some(call=>call.sql.includes("learner_daily_challenge_completions"))).toBe(false);
  await app.close();
 });

 it("rejects requests without learner authentication before accessing challenge records",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,calls}=challengePool();
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({method:"GET",url:"/api/v1/learning/daily-challenges"});
  expect(response.statusCode).toBe(401);
  expect(response.json().error.code).toBe("VERIFIED_ACCOUNT_REQUIRED");
  expect(calls.some(call=>call.sql.includes("learner_daily_challenge_completions"))).toBe(false);
  await app.close();
 });

 it("blocks challenge history and completion writes without an active subscription",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,calls}=challengePool({subscriptionActive:false});
  const app=await buildApp(config,async()=>true,pool);
  const headers={authorization:authHeader(config.AUTH_TOKEN_SECRET)};
  const history=await app.inject({
   method:"GET",url:"/api/v1/learning/daily-challenges",headers
  });
  const completion=await app.inject({
   method:"POST",url:"/api/v1/learning/daily-challenges/2026-12-01/complete",
   headers,payload:{title:"Practise clearly",skill_key:"speaking"}
  });
  expect(history.statusCode).toBe(403);
  expect(history.json().error.code).toBe("PAID_SUBSCRIPTION_REQUIRED");
  expect(completion.statusCode).toBe(403);
  expect(completion.json().error.code).toBe("PAID_SUBSCRIPTION_REQUIRED");
  expect(calls.some(call=>call.sql.includes("FROM learner_daily_challenge_completions"))).toBe(false);
  expect(calls.some(call=>call.sql.includes("INSERT INTO learner_daily_challenge_completions"))).toBe(false);
  await app.close();
 });

 it("blocks single-date challenge history without an active subscription",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,calls}=challengePool({subscriptionActive:false});
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"GET",url:"/api/v1/learning/daily-challenges/2026-12-01",
   headers:{authorization:authHeader(config.AUTH_TOKEN_SECRET)}
  });
  expect(response.statusCode).toBe(403);
  expect(response.json().error.code).toBe("PAID_SUBSCRIPTION_REQUIRED");
  expect(calls.some(call=>call.sql.includes("FROM learner_daily_challenge_completions"))).toBe(false);
  await app.close();
 });

 it("rejects impossible calendar dates before reading or writing challenge records",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,calls}=challengePool();
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"POST",url:"/api/v1/learning/daily-challenges/2026-02-30/complete",
   headers:{authorization:authHeader(config.AUTH_TOKEN_SECRET)},
   payload:{title:"Practise clearly",skill_key:"speaking"}
  });
  expect(response.statusCode).toBe(400);
  expect(response.json().error.code).toBe("VALIDATION_ERROR");
  expect(calls.some(call=>call.sql.includes("INSERT INTO learner_daily_challenge_completions"))).toBe(false);
  await app.close();
 });

 it("rejects a blank completion title after trimming before writing",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,calls}=challengePool();
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"POST",url:"/api/v1/learning/daily-challenges/2026-12-01/complete",
   headers:{authorization:authHeader(config.AUTH_TOKEN_SECRET)},
   payload:{title:"   ",skill_key:"speaking"}
  });
  expect(response.statusCode).toBe(400);
  expect(response.json().error.code).toBe("VALIDATION_ERROR");
  expect(calls.some(call=>call.sql.includes("INSERT INTO learner_daily_challenge_completions"))).toBe(false);
  await app.close();
 });

 it("rejects unknown completion payload fields before writing",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,calls}=challengePool();
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"POST",url:"/api/v1/learning/daily-challenges/2026-12-01/complete",
   headers:{authorization:authHeader(config.AUTH_TOKEN_SECRET)},
   payload:{title:"Practise clearly",skill_key:"speaking",unexpected_field:"ignored"}
  });
  expect(response.statusCode).toBe(400);
  expect(response.json().error.code).toBe("VALIDATION_ERROR");
  expect(calls.some(call=>call.sql.includes("INSERT INTO learner_daily_challenge_completions"))).toBe(false);
  await app.close();
 });

 it("does not allow a learner to attach another learner's Gabroo conversation",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,calls}=challengePool({conversationOwned:false});
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"POST",url:"/api/v1/learning/daily-challenges/2026-12-01/complete",
   headers:{authorization:authHeader(config.AUTH_TOKEN_SECRET)},
   payload:{title:"Practise clearly",skill_key:"speaking",conversation_id:conversationId}
  });
  expect(response.statusCode).toBe(404);
  expect(response.json().error.code).toBe("CONVERSATION_NOT_FOUND");
  expect(calls.some(call=>call.sql.includes("INSERT INTO learner_daily_challenge_completions"))).toBe(false);
  await app.close();
 });

 it("saves a completion against the authenticated learner and selected learning direction",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,calls}=challengePool();
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"POST",url:"/api/v1/learning/daily-challenges/2026-12-01/complete",
   headers:{authorization:authHeader(config.AUTH_TOKEN_SECRET)},
   payload:{title:"  Make it clearer  ",skill_key:"sentence_formation",conversation_id:conversationId}
  });
  expect(response.statusCode).toBe(201);
  expect(response.json().completion).toMatchObject({
   challenge_date:"2026-12-01",learning_direction:"ml_to_en",challenge_title:"Make it clearer",
   skill_key:"sentence_formation",conversation_id:conversationId
  });
  const insert=calls.find(call=>call.sql.includes("INSERT INTO learner_daily_challenge_completions"));
  expect(insert?.values).toEqual([learnerId,"ml_to_en","2026-12-01","Make it clearer","sentence_formation",conversationId]);
  expect(insert?.sql).toContain("ON CONFLICT(user_id,learning_direction,challenge_date)");
  await app.close();
 });
 it("returns only the learner's selected-direction challenge history and total count",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const history=[{
   challenge_date:"2026-12-01",learning_direction:"ml_to_en",challenge_title:"Make it clearer",
   skill_key:"sentence_formation",conversation_id:conversationId,completed_at:"2026-12-01T12:00:00.000Z"
  }];
  const {pool,calls}=challengePool({history,total:"5"});
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"GET",url:"/api/v1/learning/daily-challenges?limit=7",
   headers:{authorization:authHeader(config.AUTH_TOKEN_SECRET)}
  });
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({
   learning_direction:"ml_to_en",local_today:localDateForTimezone(new Date(),"Asia/Kolkata"),limit:7,completed_days:1,total_completed_days:5,
   completions:history,
   streak:{current_days:3,longest_days:8,last_completed_date:"2026-12-01"}
  });
  const listQuery=calls.find(call=>call.sql.includes("FROM learner_daily_challenge_completions")&&call.sql.includes("LIMIT $2"));
  expect(listQuery?.values).toEqual([learnerId,7]);
  expect(listQuery?.sql).toContain("WHERE user_id=$1");
  expect(listQuery?.sql).toContain("learning_direction=COALESCE");
  const countQuery=calls.find(call=>call.sql.includes("count(*)"));
  expect(countQuery?.values).toEqual([learnerId,"ml_to_en"]);
  const streakQuery=calls.find(call=>call.sql.includes("WITH challenge_dates"));
  expect(streakQuery?.values).toEqual([learnerId,"ml_to_en",localDateForTimezone(new Date(),"Asia/Kolkata")]);
  expect(streakQuery?.sql).toContain("SELECT DISTINCT challenge_date");
  expect(streakQuery?.sql).toContain("BETWEEN $3::date-1 AND $3::date");
  await app.close();
 });

 it("returns a single challenge completion only for the authenticated learner and selected direction",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const dateCompletion={
   challenge_date:"2026-12-01",learning_direction:"ml_to_en",challenge_title:"Make it clearer",
   skill_key:"sentence_formation",conversation_id:conversationId,completed_at:"2026-12-01T12:00:00.000Z"
  };
  const {pool,calls}=challengePool({dateCompletion});
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"GET",url:"/api/v1/learning/daily-challenges/2026-12-01",
   headers:{authorization:authHeader(config.AUTH_TOKEN_SECRET)}
  });
  expect(response.statusCode).toBe(200);
  expect(response.json().completion).toMatchObject(dateCompletion);
  const lookup=calls.find(call=>call.sql.includes("FROM learner_daily_challenge_completions"));
  expect(lookup?.values).toEqual([learnerId,"2026-12-01"]);
  expect(lookup?.sql).toContain("user_id=$1");
  expect(lookup?.sql).toContain("learning_direction=COALESCE");
  await app.close();
 });

 it("rejects impossible calendar dates on the read route before querying completion records",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,calls}=challengePool();
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"GET",url:"/api/v1/learning/daily-challenges/2026-02-30",
   headers:{authorization:authHeader(config.AUTH_TOKEN_SECRET)}
  });
  expect(response.statusCode).toBe(400);
  expect(response.json().error.code).toBe("VALIDATION_ERROR");
  expect(calls.some(call=>call.sql.includes("FROM learner_daily_challenge_completions"))).toBe(false);
  await app.close();
 });

 it.each([
  {query:"",expectedLimit:14,label:"the default"},
  {query:"?limit=1",expectedLimit:1,label:"the minimum"},
  {query:"?limit=30",expectedLimit:30,label:"the maximum"}
 ])("accepts $label history limit and applies it to the query",async({query,expectedLimit})=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,calls}=challengePool();
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"GET",url:"/api/v1/learning/daily-challenges"+query,
   headers:{authorization:authHeader(config.AUTH_TOKEN_SECRET)}
  });
  expect(response.statusCode).toBe(200);
  expect(response.json().limit).toBe(expectedLimit);
  const listQuery=calls.find(call=>call.sql.includes("FROM learner_daily_challenge_completions")&&call.sql.includes("LIMIT $2"));
  expect(listQuery?.values).toEqual([learnerId,expectedLimit]);
  await app.close();
 });

 it.each(["0","31","1.5","-1","abc"])("rejects invalid history limit %s before querying completion records",async(limit)=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,calls}=challengePool();
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"GET",url:"/api/v1/learning/daily-challenges?limit="+encodeURIComponent(limit),
   headers:{authorization:authHeader(config.AUTH_TOKEN_SECRET)}
  });
  expect(response.statusCode).toBe(400);
  expect(response.json().error.code).toBe("VALIDATION_ERROR");
  expect(calls.some(call=>call.sql.includes("FROM learner_daily_challenge_completions"))).toBe(false);
  await app.close();
 });


 it.each([
  {streak:{current_streak:0,longest_streak:8,last_completed_date:"2026-11-28"},expected:{current_days:0,longest_days:8,last_completed_date:"2026-11-28"},label:"an expired current streak"},
  {streak:{current_streak:0,longest_streak:0,last_completed_date:null},expected:{current_days:0,longest_days:0,last_completed_date:null},label:"a learner with no completed days"}
 ])("returns a safe streak summary for $label",async({streak,expected})=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,calls}=challengePool({streak});
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"GET",url:"/api/v1/learning/daily-challenges?limit=1",
   headers:{authorization:authHeader(config.AUTH_TOKEN_SECRET)}
  });
  expect(response.statusCode).toBe(200);
  expect(response.json().streak).toEqual(expected);
  const streakQuery=calls.find(call=>call.sql.includes("WITH challenge_dates"));
  expect(streakQuery).toBeDefined();
  expect(streakQuery?.sql).toContain("SELECT DISTINCT challenge_date");
  expect(streakQuery?.sql).not.toContain("LIMIT");
  await app.close();
 });

});
