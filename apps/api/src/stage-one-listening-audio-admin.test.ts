import {createHmac} from "node:crypto";
import {describe,it,expect} from "vitest";
import {buildApp} from "./app.js";
import {loadConfig} from "./config.js";
import type {StageOneListeningAudioStorage} from "./stage-one-listening-audio-storage.js";

const adminId="00000000-0000-4000-8000-000000000101";
function token(secret:string){
 const payload=Buffer.from(JSON.stringify({sub:adminId,sid:"00000000-0000-4000-8000-000000000102",exp:Math.floor(Date.now()/1000)+300,iss:"gabenglish-admin",aud:"gabenglish-console"})).toString("base64url");
 return "Bearer "+payload+"."+createHmac("sha256",secret).update(payload).digest("base64url");
}
function poolFor(role:string,status="ready_to_record"){
 return {query:async(sql:string)=>{
  if(sql.startsWith("UPDATE admin_sessions"))return {rows:[{admin_account_id:adminId}]};
  if(sql.includes("FROM admin_accounts a LEFT JOIN admin_account_roles"))return {rows:[{id:adminId,email_normalized:"admin@example.test",roles:[role]}]};
  if(sql.includes("FROM stage_one_listening_audio_assets"))return {rows:[{
   listening_script_id:"ml-en.stage1.listen.demo",profile:"slow_clear",status,
   storage_backend:null,object_key:null,content_type:null,size_bytes:null,checksum_sha256:null
  }]};
  return {rows:[]};
 }} as any;
}
const path="/api/v1/admin/educator/curriculum/listening-scripts/ml-en.stage1.listen.demo/audio/slow_clear/upload-intent";

describe("Stage 1 listening audio upload-intent route",()=>{
 it("requires an authenticated administrator",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,poolFor("superadmin"));
  const response=await app.inject({method:"POST",url:path});
  expect(response.statusCode).toBe(401);
  await app.close();
 });
 it("restricts upload authorisation to the existing superadmin role",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,poolFor("educator"));
  const response=await app.inject({method:"POST",url:path,headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(403);
  expect(response.json().error.code).toBe("SUPERADMIN_REQUIRED");
  await app.close();
 });
 it("keeps the route unavailable until a private storage adapter is configured",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const app=await buildApp(config,async()=>true,poolFor("superadmin"));
  const response=await app.inject({method:"POST",url:path,headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(503);
  expect(response.json().error.code).toBe("AUDIO_STORAGE_UNAVAILABLE");
  await app.close();
 });
 it("creates a server-keyed short-lived intent only for a recordable slot",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const storage:StageOneListeningAudioStorage={
   backendId:"private_test",
   createUploadIntent:async input=>({
    objectKey:input.objectKey,url:"https://storage.example.test/upload/signed",method:"PUT",
    headers:{"content-type":input.contentType},expiresAt:new Date(Date.now()+input.expiresInSeconds*1000).toISOString()
   }),
   inspectObject:async()=>null,
   createPlaybackGrant:async()=>({url:"https://storage.example.test/play/signed",expiresAt:new Date(Date.now()+120000).toISOString()})
  };
  const app=await buildApp(config,async()=>true,poolFor("superadmin"),undefined,undefined,undefined,storage);
  const response=await app.inject({method:"POST",url:path,headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({
   backend_id:"private_test",
   upload_intent:{
    objectKey:"stage-one/ml-en.stage1.listen.demo/slow_clear.m4a",
    method:"PUT",headers:{"content-type":"audio/mp4"}
   },
   max_upload_bytes:8*1024*1024
  });
  await app.close();
 });
 it("does not create an intent when the editorial gate has not cleared",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  let providerCalled=false;
  const storage:StageOneListeningAudioStorage={
   backendId:"private_test",
   createUploadIntent:async input=>{providerCalled=true;return {objectKey:input.objectKey,url:"https://storage.example.test/upload/signed",method:"PUT",headers:{"content-type":input.contentType},expiresAt:new Date(Date.now()+300000).toISOString()};},
   inspectObject:async()=>null,
   createPlaybackGrant:async()=>({url:"https://storage.example.test/play/signed",expiresAt:new Date(Date.now()+120000).toISOString()})
  };
  const app=await buildApp(config,async()=>true,poolFor("superadmin","blocked_pending_script_approval"),undefined,undefined,undefined,storage);
  const response=await app.inject({method:"POST",url:path,headers:{authorization:token(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(409);
  expect(response.json().error.code).toBe("ASSET_NOT_RECORDABLE");
  expect(providerCalled).toBe(false);
  await app.close();
 });
});
