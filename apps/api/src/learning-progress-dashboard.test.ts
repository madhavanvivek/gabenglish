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

describe("learner progress dashboard timezone",()=>{
 it("builds the seven-day activity window in the learner's profile timezone",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const calls:Array<{sql:string;values:unknown[]|undefined}>=[];
  const pool={query:async(sql:string,values?:unknown[])=>{
   calls.push({sql,values});
   if(sql.includes("FROM users u JOIN refresh_sessions")){
    return {rows:[{
     id:"00000000-0000-4000-8000-000000000001",
     email:"learner@example.com",status:"active",email_verified_at:new Date(),
     phone_verified_at:null,display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"
    }]};
   }
   if(sql.includes("active_subscription_entitlements"))return {rows:[{id:"entitlement-1"}]};
   if(sql.includes("SELECT learning_direction FROM user_preferences"))return {rows:[{learning_direction:"ml_to_en"}]};
   if(sql.includes("SELECT stage FROM learner_learning_stages"))return {rows:[{stage:2}]};
   if(sql.includes("WITH local_today AS"))return {rows:[
    {day:"2026-12-01",attempts:3,correct:2,accuracy:66.7},
    {day:"2026-11-30",attempts:0,correct:0,accuracy:0}
   ]};
   if(sql.includes("SELECT skill_key,COUNT(*)::int AS exercise_count"))return {rows:[]};
   if(sql.includes("SELECT COUNT(*)::int AS total_words"))return {rows:[{
    total_words:0,reviewed_words:0,mastered_words:0,developing_words:0,due_words:0,last_reviewed_at:null
   }]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"GET",url:"/api/v1/learning/progress-dashboard",
   headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)}
  });
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({
   learning_direction:"ml_to_en",stage:2,
   exercise_activity:{period_days:7,daily:[
    {day:"2026-12-01",attempts:3,correct:2,accuracy:66.7},
    {day:"2026-11-30",attempts:0,correct:0,accuracy:0}
   ]}
  });
  const activityQuery=calls.find(call=>call.sql.includes("WITH local_today AS"));
  expect(activityQuery?.values).toEqual([
   "00000000-0000-4000-8000-000000000001","ml_to_en","Asia/Kolkata"
  ]);
  expect(activityQuery?.sql).toContain("(now() AT TIME ZONE $3)::date");
  expect(activityQuery?.sql).toContain("(attempted_at AT TIME ZONE $3)::date");
  expect(activityQuery?.sql).toContain("((local_today.day-6)::timestamp AT TIME ZONE $3)");
  expect(activityQuery?.sql).toContain("((local_today.day+1)::timestamp AT TIME ZONE $3)");
  await app.close();
 });
});
