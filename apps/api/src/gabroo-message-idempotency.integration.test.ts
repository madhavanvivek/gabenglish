import {createHmac,randomUUID} from "node:crypto";
import pg from "pg";
import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {buildApp} from "./app.js";
import {loadConfig} from "./config.js";
import {runMigrations} from "./migrate.js";
import type {GabrooConversationProvider} from "./gabroo-conversations.js";

const databaseUrl=process.env.DATABASE_URL;
const enabled=process.env.GABENGLISH_RUN_POSTGRES_INTEGRATION_TESTS==="true"&&Boolean(databaseUrl);
const integration=describe.skipIf(!enabled);

function createPool(connectionString:string){return new pg.Pool({connectionString,max:4});}
function accessToken(userId:string,sessionId:string,secret:string){
 const payload=Buffer.from(JSON.stringify({sub:userId,sid:sessionId,exp:Math.floor(Date.now()/1000)+300,iss:"gabenglish-api",aud:"gabenglish-app"})).toString("base64url");
 return payload+"."+createHmac("sha256",secret).update(payload).digest("base64url");
}

integration("Gabroo message idempotency against PostgreSQL",()=>{
 const databaseName="gabenglish_message_retry_"+randomUUID().replace(/-/g,"");
 const adminDatabaseUrl=new URL(databaseUrl!);
 adminDatabaseUrl.pathname="/postgres";
 let pool:pg.Pool;
 let app:Awaited<ReturnType<typeof buildApp>>;
 const ids={user:randomUUID(),session:randomUUID(),plan:randomUUID(),subscription:randomUUID(),payment:randomUUID(),conversation:randomUUID(),entitlement:randomUUID()};
 const suffix=randomUUID();
 const config=loadConfig({NODE_ENV:"test",DATABASE_URL:databaseUrl,AUTH_TOKEN_SECRET:"gabenglish-message-idempotency-integration-secret"});
 const headers={authorization:"Bearer "+accessToken(ids.user,ids.session,config.AUTH_TOKEN_SECRET)};
 let providerCalls=0;
 let holdNextReply=false;
 let providerStarted!:()=>void;
 let releaseReply!:()=>void;
 const started=new Promise<void>(resolve=>{providerStarted=resolve;});
 const replyGate=new Promise<void>(resolve=>{releaseReply=resolve;});
 const provider:GabrooConversationProvider={reply:async()=>{providerCalls++;if(holdNextReply){holdNextReply=false;providerStarted();await replyGate;}return {content:"Good try. Let us practise one more sentence."};}};

 beforeAll(async()=>{
  const adminPool=createPool(adminDatabaseUrl.toString());
  try{await adminPool.query(`CREATE DATABASE "${databaseName}"`);}
  finally{await adminPool.end();}
  const isolatedUrl=new URL(databaseUrl!);isolatedUrl.pathname="/"+databaseName;
  pool=createPool(isolatedUrl.toString());
  await runMigrations(pool);
  await pool.query("INSERT INTO users(id,email,email_normalized,status,email_verified_at) VALUES($1,$2,$2,'active',now())",[ids.user,"message-retry-"+suffix+"@example.test"]);
  await pool.query("INSERT INTO user_profiles(user_id,display_name) VALUES($1,'Retry Test Learner')",[ids.user]);
  await pool.query("INSERT INTO user_preferences(user_id,support_language,learning_direction) VALUES($1,'ml','ml_to_en')",[ids.user]);
  await pool.query("INSERT INTO refresh_sessions(id,user_id,token_hash,expires_at) VALUES($1,$2,$3,now()+interval '1 day')",[ids.session,ids.user,suffix]);
  await pool.query("INSERT INTO subscription_plans(id,code,name) VALUES($1,'monthly',$2)",[ids.plan,"Retry Test Plan "+suffix]);
  await pool.query("INSERT INTO subscriptions(id,user_id,plan_id,status,current_period_start,current_period_end) VALUES($1,$2,$3,'active',now()-interval '1 day',now()+interval '29 days')",[ids.subscription,ids.user,ids.plan]);
  await pool.query("INSERT INTO payment_transactions(id,subscription_id,provider_code,provider_payment_ref,amount_minor,currency,status,verified_at) VALUES($1,$2,'integration',$3,9900,'INR','succeeded',now())",[ids.payment,ids.subscription,suffix]);
  await pool.query("INSERT INTO subscription_entitlements(id,user_id,subscription_id,payment_transaction_id,provider_code,provider_event_id,plan_code,currency,standard_amount_minor,discount_amount_minor,paid_amount_minor,period_start,period_end,verified_payment_at) VALUES($1,$2,$3,$4,'integration',$5,'monthly','INR',9900,0,9900,now()-interval '1 day',now()+interval '29 days',now())",[ids.entitlement,ids.user,ids.subscription,ids.payment,suffix]);
  await pool.query("INSERT INTO gabroo_conversations(id,user_id,mode,support_language,learning_direction,target_language) VALUES($1,$2,'gentle_correction','ml','ml_to_en','en')",[ids.conversation,ids.user]);
  app=await buildApp(config,async()=>true,pool,undefined,provider);
 },30000);

 afterAll(async()=>{
  if(app)await app.close();
  if(pool)await pool.end();
  const adminPool=createPool(adminDatabaseUrl.toString());
  try{await adminPool.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`);}
  finally{await adminPool.end();}
 });

 it("replays a completed request without another provider call and rejects changed text under the same key",async()=>{
  const requestId=randomUUID();
  const send= (message:string)=>app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+ids.conversation+"/messages",headers,payload:{message,request_id:requestId}});
  const first=await send("I go to work every day.");
  expect(first.statusCode).toBe(200);
  const replay=await send("I go to work every day.");
  expect(replay.statusCode).toBe(200);
  expect(replay.json()).toEqual(first.json());
  expect(providerCalls).toBe(1);
  const changed=await send("I went to work yesterday.");
  expect(changed.statusCode).toBe(409);
  expect(changed.json().error.code).toBe("IDEMPOTENCY_KEY_REUSED");
  expect(providerCalls).toBe(1);
  const saved=await pool.query("SELECT id,sequence_number,role,content FROM gabroo_conversation_messages WHERE conversation_id=$1 ORDER BY sequence_number",[ids.conversation]);
  expect(saved.rows).toHaveLength(2);
  expect(saved.rows.map(row=>row.role)).toEqual(["user","assistant"]);
  const conversation=await pool.query("SELECT turn_count FROM gabroo_conversations WHERE id=$1",[ids.conversation]);
  expect(conversation.rows[0].turn_count).toBe(1);
 });

 it("returns an in-progress response to a concurrent duplicate and permits replay after completion",async()=>{
  const requestId=randomUUID();
  holdNextReply=true;
  const send=()=>app.inject({method:"POST",url:"/api/v1/gabroo/conversations/"+ids.conversation+"/messages",headers,payload:{message:"She is learning English.",request_id:requestId}});
  const first=send();
  await started;
  const concurrent=await send();
  expect(concurrent.statusCode).toBe(425);
  expect(concurrent.json().error.code).toBe("MESSAGE_REQUEST_IN_PROGRESS");
  releaseReply();
  const completed=await first;
  expect(completed.statusCode).toBe(200);
  const replay=await send();
  expect(replay.statusCode).toBe(200);
  expect(replay.json()).toEqual(completed.json());
  expect(providerCalls).toBe(2);
  const saved=await pool.query("SELECT role FROM gabroo_conversation_messages WHERE conversation_id=$1 ORDER BY sequence_number",[ids.conversation]);
  expect(saved.rows).toHaveLength(4);
  const conversation=await pool.query("SELECT turn_count FROM gabroo_conversations WHERE id=$1",[ids.conversation]);
  expect(conversation.rows[0].turn_count).toBe(2);
 });
});
