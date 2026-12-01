import {createHmac} from "node:crypto";
import {describe,it,expect} from "vitest";
import {buildApp} from "./app.js";
import {loadConfig} from "./config.js";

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

function challengePool(options:{conversationOwned?:boolean;completion?:unknown}={}){
 const calls:Array<{sql:string;values:unknown[]|undefined}>=[];
 const pool={query:async(sql:string,values?:unknown[])=>{
  calls.push({sql,values});
  if(sql.includes("FROM users u JOIN refresh_sessions")){
   return {rows:[{id:learnerId,email:"learner@example.com",status:"active",email_verified_at:new Date(),phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"}]};
  }
  if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
  if(sql.includes("FROM gabroo_conversations"))return {rows:options.conversationOwned===false?[]:[{id:conversationId}]};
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

describe("daily speaking challenge routes",()=>{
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
});
