import {createHmac} from "node:crypto";
import {describe,it,expect,vi} from "vitest";
import {buildApp} from "./app.js";
import {loadConfig} from "./config.js";
import type {StageOneListeningAudioStorage} from "./stage-one-listening-audio-storage.js";
const adminId="00000000-0000-4000-8000-000000000101";
function token(secret:string){const payload=Buffer.from(JSON.stringify({sub:adminId,sid:"00000000-0000-4000-8000-000000000102",exp:Math.floor(Date.now()/1000)+300,iss:"gabenglish-admin",aud:"gabenglish-console"})).toString("base64url");return "Bearer "+payload+"."+createHmac("sha256",secret).update(payload).digest("base64url");}
function poolFor(role:string,status="ready_to_record"){
 return {
  query:async(sql:string)=> {
   if(sql.startsWith("UPDATE admin_sessions"))return {rows:[{admin_account_id:adminId}]};
   if(sql.includes("FROM admin_accounts a LEFT JOIN admin_account_roles"))return {rows:[{id:adminId,email_normalized:"admin@example.test",roles:[role]}]};
   if(sql.includes("JOIN stage_one_listening_scripts"))return {rows:[{script_id:"ml-en.stage1.listen.demo",lesson_id:"ml-en.stage1.lesson-one",title:"A first conversation",profile:"slow_clear",status:"ready_to_record",recording_revision:1}]};
   if(sql.includes("FROM stage_one_listening_audio_assets"))return {rows:[{listening_script_id:"ml-en.stage1.listen.demo",profile:"slow_clear",status,storage_backend:null,object_key:null,content_type:null,size_bytes:null,checksum_sha256:null,recording_revision:1}]};
   return {rows:[],rowCount:0};
  },
  connect:async()=>({query:async(sql:string,values:unknown[]=[] )=>{
   if(sql.startsWith("UPDATE stage_one_listening_audio_assets SET status='recorded_pending_qa'"))return {rows:[{listening_script_id:"ml-en.stage1.listen.demo"}],rowCount:1};
   if(sql.startsWith("SELECT status,recording_revision"))return {rows:[{status:"qa_changes_requested",recording_revision:1}]};
   if(sql.startsWith("INSERT INTO stage_one_listening_audio_asset_revisions"))return {rows:[{recording_revision:1}],rowCount:1};
   if(sql.startsWith("UPDATE stage_one_listening_audio_assets SET status='ready_to_record'"))return {rows:[{recording_revision:2}],rowCount:1};
   return {rows:[],rowCount:1};
  },release:()=>{}})
 } as any;
}
const base="/api/v1/admin/educator/curriculum/listening-scripts/ml-en.stage1.listen.demo/audio/slow_clear";
function storage(overrides:Record<string,unknown>={}):StageOneListeningAudioStorage{
 return {backendId:"private_test",
  createUploadIntent:vi.fn(async input=>({objectKey:input.objectKey,url:"https://storage.example.test/upload/signed",method:"PUT" as const,headers:{"content-type":input.contentType,"if-none-match":"*"},expiresAt:new Date(Date.now()+input.expiresInSeconds*1000).toISOString()})),
  inspectObject:vi.fn(async()=>({objectKey:"stage-one/ml-en.stage1.listen.demo/slow_clear/revision-1.m4a",contentType:"audio/mp4",sizeBytes:48231,checksumSha256:"a".repeat(64),durationMs:4200,...overrides})),
  createPlaybackGrant:async()=>({url:"https://storage.example.test/play/signed",expiresAt:new Date(Date.now()+120000).toISOString()})
 };
}
describe("Stage 1 listening audio admin routes",()=>{
 it("requires an authenticated administrator",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("superadmin"));
  const response=await app.inject({method:"POST",url:base+"/upload-intent"});expect(response.statusCode).toBe(401);await app.close();
 });
 it("restricts upload authorisation to superadmin",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("educator"));
  const response=await app.inject({method:"POST",url:base+"/upload-intent",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(403);expect(response.json().error.code).toBe("SUPERADMIN_REQUIRED");await app.close();
 });
 it("keeps routes unavailable until private storage is configured",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("superadmin"));
  const response=await app.inject({method:"POST",url:base+"/upload-intent",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(503);expect(response.json().error.code).toBe("AUDIO_STORAGE_UNAVAILABLE");await app.close();
 });
 it("restricts the recording queue to superadmin",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("educator"));
  const response=await app.inject({method:"GET",url:"/api/v1/admin/educator/curriculum/listening-scripts/audio/recording-queue",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(403);expect(response.json().error.code).toBe("SUPERADMIN_REQUIRED");await app.close();
 });
 it("lists only recordable approved slots without exposing private object keys",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("superadmin"));
  const response=await app.inject({method:"GET",url:"/api/v1/admin/educator/curriculum/listening-scripts/audio/recording-queue",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  expect(response.json().items[0]).toMatchObject({script_id:"ml-en.stage1.listen.demo",profile:"slow_clear",status:"ready_to_record",recording_revision:1});
  expect(response.json().items[0]).not.toHaveProperty("object_key");
  await app.close();
 });
 it("creates a server-keyed create-only upload intent only for a recordable slot",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("superadmin"),undefined,undefined,undefined,storage());
  const response=await app.inject({method:"POST",url:base+"/upload-intent",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({backend_id:"private_test",upload_intent:{objectKey:"stage-one/ml-en.stage1.listen.demo/slow_clear/revision-1.m4a",method:"PUT",headers:{"content-type":"audio/mp4","if-none-match":"*"}},max_upload_bytes:8*1024*1024});
  await app.close();
 });
 it("does not create an intent before editorial approval",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),adapter=storage(),app=await buildApp(config,async()=>true,poolFor("superadmin","blocked_pending_script_approval"),undefined,undefined,undefined,adapter);
  const response=await app.inject({method:"POST",url:base+"/upload-intent",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(409);expect(response.json().error.code).toBe("ASSET_NOT_RECORDABLE");expect(adapter.createUploadIntent).not.toHaveBeenCalled();await app.close();
 });
 it("requires superadmin and a recording speaker identifier to finalise",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("educator"),undefined,undefined,undefined,storage());
  const response=await app.inject({method:"POST",url:base+"/finalize",headers:{authorization:token(config.AUTH_TOKEN_SECRET)},payload:{recorded_by:"speaker-01"}});
  expect(response.statusCode).toBe(403);await app.close();
 });
 it("persists verified stored metadata but leaves QA and learner playback disabled",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),adapter=storage(),pool=poolFor("superadmin");
  const app=await buildApp(config,async()=>true,pool,undefined,undefined,undefined,adapter);
  const response=await app.inject({method:"POST",url:base+"/finalize",headers:{authorization:token(config.AUTH_TOKEN_SECRET)},payload:{recorded_by:"speaker-01"}});
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({asset:{status:"recorded_pending_qa",profile:"slow_clear",size_bytes:48231,checksum_sha256:"a".repeat(64),duration_ms:4200},qa_approved:false,learner_playback_enabled:false});
  expect(adapter.inspectObject).toHaveBeenCalledWith("stage-one/ml-en.stage1.listen.demo/slow_clear/revision-1.m4a");
  await app.close();
 });
 it("rejects unverified audio metadata and does not persist it",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),adapter=storage({checksumSha256:"invalid"}),pool=poolFor("superadmin");
  const app=await buildApp(config,async()=>true,pool,undefined,undefined,undefined,adapter);
  const response=await app.inject({method:"POST",url:base+"/finalize",headers:{authorization:token(config.AUTH_TOKEN_SECRET)},payload:{recorded_by:"speaker-01"}});
  expect(response.statusCode).toBe(422);expect(response.json().error.code).toBe("AUDIO_OBJECT_MISMATCH");await app.close();
 });
 it("archives the failed take and opens a new immutable recording revision",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),app=await buildApp(config,async()=>true,poolFor("superadmin"));
  const response=await app.inject({method:"POST",url:base+"/reopen-for-recording",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({asset:{status:"ready_to_record",profile:"slow_clear",recording_revision:2},previous_attempt_archived:true});
  await app.close();
 });
 it("does not reopen recordings that were not returned for correction",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),pool=poolFor("superadmin");
  const originalConnect=pool.connect;
  pool.connect=async()=>({query:async(sql:string)=>sql.startsWith("SELECT status,recording_revision")?{rows:[{status:"qa_approved",recording_revision:1}]}:{rows:[],rowCount:1},release:()=>{}});
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({method:"POST",url:base+"/reopen-for-recording",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(409);expect(response.json().error.code).toBe("AUDIO_NOT_AWAITING_CORRECTION");
  pool.connect=originalConnect;await app.close();
 });
 it("refuses to increment a recording revision beyond the PostgreSQL integer limit",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),pool=poolFor("superadmin"),calls:string[]=[];
  pool.connect=async()=>({query:async(sql:string)=>{
   calls.push(sql);
   if(sql.startsWith("SELECT status,recording_revision"))return {rows:[{status:"qa_changes_requested",recording_revision:2147483647}]};
   return {rows:[],rowCount:1};
  },release:()=>{}});
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({method:"POST",url:base+"/reopen-for-recording",headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(409);expect(response.json().error.code).toBe("AUDIO_REVISION_LIMIT_REACHED");
  expect(calls.some(sql=>sql.startsWith("INSERT INTO stage_one_listening_audio_asset_revisions"))).toBe(false);
  expect(calls.some(sql=>sql.startsWith("UPDATE stage_one_listening_audio_assets SET status='ready_to_record'"))).toBe(false);
  await app.close();
 });
 it("does not finalise a slot still blocked by editorial review",async()=>{
  const config=loadConfig({NODE_ENV:"test"}),adapter=storage(),app=await buildApp(config,async()=>true,poolFor("superadmin","blocked_pending_script_approval"),undefined,undefined,undefined,adapter);
  const response=await app.inject({method:"POST",url:base+"/finalize",headers:{authorization:token(config.AUTH_TOKEN_SECRET)},payload:{recorded_by:"speaker-01"}});
  expect(response.statusCode).toBe(409);expect(adapter.inspectObject).not.toHaveBeenCalled();await app.close();
 });
});
