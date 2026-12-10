import {createHmac} from "node:crypto";
import {describe,it,expect} from "vitest";
import {buildApp} from "./app.js";
import {loadConfig} from "./config.js";
import {mapStageOneSeedItem} from "./stage-one-seed.js";
import {validateCurriculumVersionForApproval} from "./curriculum-admin.js";

const item={
 id:"ml-en.stage1.demo",version:"0.1.0",type:"lesson" as const,title:"Demo",summary:"Demo lesson",locale:"ml-IN",
 language_pair:["ml","en"] as ["ml","en"],stage:1 as const,difficulty:"beginner",skills:["speaking"],topic_tags:["introductions"],age_suitability:["general"],learning_objectives:["Say a sentence"],prerequisites:[],
 body:{
  explanation_ml:"മലയാളം വിശദീകരണം",explanation_en:"English teaching note",
  examples:[{en:"I am ready.",ml:"ഞാൻ തയ്യാറാണ്."}],
  vocabulary:[{en:"ready",ml:"തയ്യാർ",example:"I am ready.",example_ml:"ഞാൻ തയ്യാറാണ്."},{en:"happy",ml:"സന്തോഷം",example:"I am happy.",example_ml:"ഞാൻ സന്തോഷവാനാണ്."},{en:"today",ml:"ഇന്ന്",example:"I am happy today.",example_ml:"ഇന്ന് ഞാൻ സന്തോഷവാനാണ്."}],
  teaching_points:[{prompt_ml:"ഞാൻ തയ്യാറാണ്.",target_en:"I am ready.",accepted_alternatives:["I am all set."],note_ml:"സ്വന്തം അവസ്ഥ പറയാൻ ഈ വാക്യം ഉപയോഗിക്കാം."},{prompt_ml:"ഞാൻ സന്തോഷവാനാണ്.",target_en:"I am happy.",accepted_alternatives:[],note_ml:"വികാരം പറയാൻ am ഉപയോഗിക്കാം."}],
  guided_practice:[{prompt:"ഞാൻ തയ്യാറാണ്.",answers:["I am ready."],accepted_answers:["I'm ready."],stage_one_domain:"sentence_construction" as const}],
  speaking_prompt:"Tell Gabroo one thing about yourself.",speaking_sentence_frame:"I am ___.",
  quick_check:{prompt:"ഞാൻ സന്തോഷവാനാണ്.",reference_answer:"I am happy."}
 },
 editorial:{review_status:"pending" as const,reviewer_roles:["English educator"]},status:"draft" as const
};

describe("educator curriculum approval gate",()=>{
 it("allows approval only when learner content and all authored exercise answer keys are valid",()=>{
  expect(validateCurriculumVersionForApproval(mapStageOneSeedItem(item))).toEqual({ok:true});
 });
 it("rejects content with no guided exercises",()=>{
  const content=mapStageOneSeedItem(item);
  content.blocks=content.blocks.filter(block=>block.type!=="exercise");
  expect(validateCurriculumVersionForApproval(content)).toMatchObject({ok:false});
 });
 it("rejects exercises without an accepted answer key",()=>{
  const content=mapStageOneSeedItem(item);
  const exercise=content.blocks.find(block=>block.type==="exercise") as Record<string,unknown>;
  delete exercise.accepted_answers;
  expect(validateCurriculumVersionForApproval(content)).toMatchObject({ok:false});
 });

 it("exposes read-only recording readiness to an audio QA reviewer without enabling playback",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const pool={query:async(sql:string)=>{
   if(sql.startsWith("UPDATE admin_sessions"))return {rows:[{admin_account_id:"00000000-0000-4000-8000-000000000101"}]};
   if(sql.includes("FROM admin_accounts a LEFT JOIN admin_account_roles"))return {rows:[{id:"00000000-0000-4000-8000-000000000101",email_normalized:"audio-qa@example.com",roles:["audio_qa"]}]};
   if(sql.includes("FROM stage_one_listening_scripts s"))return {rows:[{
    listening_script_id:"ml-en.stage1.listen.demo",lesson_id:"ml-en.stage1.demo",title:"Demo",
    approved_editorial_roles:0,editorial_reviews:{},recording_slots:[
     {profile:"natural_paced",status:"blocked_pending_script_approval",qa_status:"not_started",has_object:false},
     {profile:"slow_clear",status:"blocked_pending_script_approval",qa_status:"not_started",has_object:false}
    ]
   }]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({method:"GET",url:"/api/v1/admin/educator/curriculum/listening-scripts/recording-readiness",headers:{authorization:adminToken(config.AUTH_TOKEN_SECRET)}});
  expect(response.statusCode).toBe(200);
  expect(response.json().total).toBe(1);
  expect(response.json().items[0].editorially_approved).toBe(false);
  expect(response.json().items[0].recording_slots).toHaveLength(2);
  expect(response.json().learner_playback_enabled).toBe(false);
  await app.close();
 });

});


function adminToken(secret:string){
 const payload=Buffer.from(JSON.stringify({sub:"00000000-0000-4000-8000-000000000101",sid:"00000000-0000-4000-8000-000000000102",exp:Math.floor(Date.now()/1000)+300,iss:"gabenglish-admin",aud:"gabenglish-console"})).toString("base64url");
 return "Bearer "+payload+"."+createHmac("sha256",secret).update(payload).digest("base64url");
}
describe("listening-script reviewer permissions",()=>{
 it("does not let one editorial role submit another role's sign-off",async()=>{
  const config=loadConfig({NODE_ENV:"test"});
  const pool={query:async(sql:string)=>{
   if(sql.startsWith("UPDATE admin_sessions"))return {rows:[{admin_account_id:"00000000-0000-4000-8000-000000000101"}]};
   if(sql.includes("FROM admin_accounts a LEFT JOIN admin_account_roles"))return {rows:[{id:"00000000-0000-4000-8000-000000000101",email_normalized:"reviewer@example.com",roles:["kerala_malayalam_editor"]}]};
   return {rows:[]};
  }} as any;
  const app=await buildApp(config,async()=>true,pool);
  const response=await app.inject({method:"POST",url:"/api/v1/admin/educator/curriculum/listening-scripts/ml-en.stage1.listen.shop-purchase/reviews/english_language_editor",headers:{authorization:adminToken(config.AUTH_TOKEN_SECRET)},payload:{status:"approved"}});
  expect(response.statusCode).toBe(403);
  expect(response.json().error.code).toBe("LISTENING_REVIEW_ROLE_REQUIRED");
  await app.close();
 });
});
