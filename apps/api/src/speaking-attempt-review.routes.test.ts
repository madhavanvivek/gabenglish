import {createHmac} from "node:crypto";
import {describe,it,expect} from "vitest";
import {buildApp} from "./app.js";
import {loadConfig} from "./config.js";

function adminHeader(secret:string){
 const payload=Buffer.from(JSON.stringify({
  sub:"00000000-0000-4000-8000-000000000101",
  sid:"00000000-0000-4000-8000-000000000102",
  exp:Math.floor(Date.now()/1000)+300,
  iss:"gabenglish-admin",
  aud:"gabenglish-console"
 })).toString("base64url");
 return "Bearer "+payload+"."+createHmac("sha256",secret).update(payload).digest("base64url");
}
function poolWithAdminRoles(roles:string[]){
 const queries:string[]=[];
 const pool={query:async(sql:string)=>{
  queries.push(sql);
  if(sql.includes("UPDATE admin_sessions"))return {rows:[{admin_account_id:"00000000-0000-4000-8000-000000000101"}]};
  if(sql.includes("array_agg(r.code)")&&sql.includes("GROUP BY a.id,a.email_normalized"))return {rows:[{id:"00000000-0000-4000-8000-000000000101",email_normalized:"educator@example.test",roles}]};
  if(sql.includes("SELECT count(*)::text AS count FROM learner_lesson_speaking_attempts"))return {rows:[{count:"1"}]};
  if(sql.includes("FROM learner_lesson_speaking_attempts a"))return {rows:[{
   attempt_id:"00000000-0000-4000-8000-000000000201",
   user_id:"00000000-0000-4000-8000-000000000001",
   lesson_id:"00000000-0000-4000-8000-000000000301",
   lesson_version_id:"00000000-0000-4000-8000-000000000401",
   learning_direction:"ml_to_en",response_text:"My name is Sam.",
   evidence_tags:["clear_introduction"],submitted_at:new Date("2026-01-01T00:00:00Z"),
   review_status:"pending",review_feedback:null,reviewed_at:null,reviewer_email:null,
   learner_display_name:"Sam",lesson_title:"Introduce yourself",lesson_slug:"introductions",
   course_code:"stage-1",course_title:"English foundations",version_number:1
  }]};
  return {rows:[]};
 }} as any;
 return {pool,queries};
}
describe("educator speaking-attempt review access",()=>{
 it("requires an authenticated admin session",async()=>{
  const app=await buildApp(loadConfig({NODE_ENV:"test"}),async()=>true,poolWithAdminRoles(["educator"]).pool);
  const response=await app.inject({method:"GET",url:"/api/v1/admin/educator/speaking-attempts"});
  expect(response.statusCode).toBe(401);
  await app.close();
 });
 it("rejects admin accounts without the educator or superadmin role",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,poolWithAdminRoles(["billing"]).pool);
  const response=await app.inject({method:"GET",url:"/api/v1/admin/educator/speaking-attempts",headers:{authorization:adminHeader(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(403);
  expect(response.json().error.code).toBe("EDUCATOR_ROLE_REQUIRED");
  await app.close();
 });

 it("limits educator review queue queries to explicitly assigned learners",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const fake=poolWithAdminRoles(["educator"]);
  const app=await buildApp(config,async()=>true,fake.pool);
  const response=await app.inject({method:"GET",url:"/api/v1/admin/educator/speaking-attempts",headers:{authorization:adminHeader(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  expect(fake.queries.some(sql=>sql.includes("educator_learner_assignments")&&sql.includes("ea.educator_account_id=$4"))).toBe(true);
  expect(fake.queries.some(sql=>sql.includes("ea.educator_account_id=$2"))).toBe(true);
  await app.close();
 });
 it("prevents educators from assigning themselves learner transcript access",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,poolWithAdminRoles(["educator"]).pool);
  const response=await app.inject({
   method:"POST",url:"/api/v1/admin/educator/assignments",
   headers:{authorization:adminHeader(config.AUTH_TOKEN_SECRET)},
   payload:{educator_account_id:"00000000-0000-4000-8000-000000000201",learner_user_id:"00000000-0000-4000-8000-000000000202"}
  });
  expect(response.statusCode).toBe(403);
  expect(response.json().error.code).toBe("SUPERADMIN_REQUIRED");
  await app.close();
 });

 it("restricts the assignment directory to superadmins",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,poolWithAdminRoles(["educator"]).pool);
  const response=await app.inject({method:"GET",url:"/api/v1/admin/educator/assignment-options",headers:{authorization:adminHeader(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(403);
  expect(response.json().error.code).toBe("SUPERADMIN_REQUIRED");
  await app.close();
 });
 it("returns bounded educator and learner options to superadmins",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const fake=poolWithAdminRoles(["superadmin"]);
  const app=await buildApp(config,async()=>true,fake.pool);
  const response=await app.inject({method:"GET",url:"/api/v1/admin/educator/assignment-options?q=sam",headers:{authorization:adminHeader(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({educators:[],learners:[],search:"sam"});
  expect(fake.queries.some(sql=>sql.includes("r.code='educator'")&&sql.includes("LIMIT 25"))).toBe(true);
  expect(fake.queries.some(sql=>sql.includes("u.deleted_at IS NULL")&&sql.includes("LIMIT 25"))).toBe(true);
  await app.close();
 });
 it("returns learner transcripts only to an authenticated educator reviewer",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,poolWithAdminRoles(["educator"]).pool);
  const response=await app.inject({method:"GET",url:"/api/v1/admin/educator/speaking-attempts",headers:{authorization:adminHeader(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({
   total:1,
   items:[{
    response_text:"My name is Sam.",
    evidence_tags:["clear_introduction"],
    learner_display_name:"Sam",
    review_status:"pending"
   }]
  });
  expect(response.json().items[0]).not.toHaveProperty("raw_audio");
  await app.close();
 });
});
