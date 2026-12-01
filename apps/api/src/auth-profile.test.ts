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

function profilePool(){
 const writes:Array<{sql:string;values:unknown[]|undefined}>=[];
 const pool={query:async(sql:string,values?:unknown[])=>{
  if(sql.includes("FROM users u JOIN refresh_sessions")){
   return {rows:[{
    id:"00000000-0000-4000-8000-000000000001",
    email:"learner@example.com",status:"active",
    email_verified_at:new Date(),phone_verified_at:null,
    display_name:"Learner",locale:"ml-IN",timezone:"Asia/Kolkata"
   }]};
  }
  writes.push({sql,values});
  if(sql.includes("UPDATE user_profiles")){
   return {rows:[{user_id:"00000000-0000-4000-8000-000000000001",display_name:"Learner",locale:"ml-IN",timezone:values?.[3]}]};
  }
  return {rows:[]};
 }} as any;
 return {pool,writes};
}

describe("learner profile timezone validation",()=>{
 it("rejects unknown time zones before attempting a profile update",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,writes}=profilePool();
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"PATCH",url:"/api/v1/auth/me",
   headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},
   payload:{timezone:"Mars/Olympus_Mons"}
  });
  expect(response.statusCode).toBe(400);
  expect(response.json().error.code).toBe("VALIDATION_ERROR");
  expect(writes).toHaveLength(0);
  await app.close();
 });
 it("accepts valid IANA time zones and persists the trimmed value",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const {pool,writes}=profilePool();
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({
   method:"PATCH",url:"/api/v1/auth/me",
   headers:{authorization:learnerAuthHeader(config.AUTH_TOKEN_SECRET)},
   payload:{timezone:"  Asia/Kolkata  "}
  });
  expect(response.statusCode).toBe(200);
  expect(response.json().user.timezone).toBe("Asia/Kolkata");
  expect(writes).toHaveLength(1);
  expect(writes[0]?.values?.[3]).toBe("Asia/Kolkata");
  await app.close();
 });
});
