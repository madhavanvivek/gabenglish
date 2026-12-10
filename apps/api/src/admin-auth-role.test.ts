import {scryptSync} from "node:crypto";
import {describe,it,expect} from "vitest";
import {buildApp} from "./app.js";
import {loadConfig} from "./config.js";

const adminId="00000000-0000-4000-8000-000000000301";
const sessionId="00000000-0000-4000-8000-000000000302";
const password="AudioQa-Test-Password-2026";
const salt=Buffer.from("gabenglish-audio-qa-salt");
const hash=scryptSync(password,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024});
const encoded=["scrypt","16384","8","1",salt.toString("base64url"),hash.toString("base64url")].join("$");

describe("administrator sign-in role eligibility",()=>{
 it("allows a provisioned audio QA reviewer to sign in without granting superadmin access",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const client={query:async(sql:string)=>{
   if(sql.startsWith("SELECT id,email_normalized,password_hash"))return {rows:[{id:adminId,email_normalized:"qa@example.test",password_hash:encoded,status:"active",failed_login_attempts:0,locked_until:null}]};
   if(sql.includes("SELECT r.code FROM admin_account_roles"))return {rows:[{code:"audio_qa"}]};
   if(sql.startsWith("INSERT INTO admin_sessions"))return {rows:[{id:sessionId}]};
   return {rows:[],rowCount:1};
  },release:()=>{}};
  const pool={connect:async()=>client,query:async()=>({rows:[]})} as any;
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({method:"POST",url:"/api/v1/admin/auth/login",payload:{email:"qa@example.test",password}});
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({admin:{id:adminId,roles:["audio_qa"]},token_type:"Bearer"});
  await app.close();
 });
});
