import {describe,it,expect} from "vitest";
import {mapStageOneSeedItem} from "./stage-one-seed.js";
import {validateCurriculumVersionForApproval,validateStageOneSpeakingAlignmentForPublication} from "./curriculum-admin.js";

const item={
 id:"ml-en.stage1.demo",version:"0.1.0",type:"lesson" as const,title:"Demo",summary:"Demo lesson",locale:"ml-IN",
 language_pair:["ml","en"] as ["ml","en"],stage:1 as const,difficulty:"beginner",skills:["speaking"],topic_tags:["introductions"],age_suitability:["general"],learning_objectives:["Say a sentence"],prerequisites:[],
 body:{
  explanation_ml:"മലയാളം വിശദീകരണം",explanation_en:"English teaching note",
  examples:[{en:"I am ready.",ml:"ഞാൻ തയ്യാറാണ്."}],
  vocabulary:[{en:"ready",ml:"തയ്യാർ",example:"I am ready.",example_ml:"ഞാൻ തയ്യാറാണ്."},{en:"happy",ml:"സന്തോഷം",example:"I am happy.",example_ml:"ഞാൻ സന്തോഷവാനാണ്."},{en:"today",ml:"ഇന്ന്",example:"I am happy today.",example_ml:"ഇന്ന് ഞാൻ സന്തോഷവാനാണ്."}],
  teaching_points:[{prompt_ml:"ഞാൻ തയ്യാറാണ്.",target_en:"I am ready.",accepted_alternatives:["I am all set."],note_ml:"സ്വന്തം അവസ്ഥ പറയാൻ ഈ വാക്യം ഉപയോഗിക്കാം."},{prompt_ml:"ഞാൻ സന്തോഷവാനാണ്.",target_en:"I am happy.",accepted_alternatives:[],note_ml:"വികാരം പറയാൻ am ഉപയോഗിക്കാം."}],
  guided_practice:[{prompt:"ഞാൻ തയ്യാറാണ്.",answers:["I am ready."],accepted_answers:["I'm ready."],stage_one_domain:"sentence_construction" as const}],
  speaking_prompt:"Tell Gabroo one thing about yourself.",speaking_prompt_ml:"മലയാളത്തിൽ ചിന്തിച്ച് നിങ്ങളെക്കുറിച്ച് ഒരു കാര്യം ഇംഗ്ലീഷിൽ പറയുക.",speaking_sentence_frame:"I am ___.",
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
});


const validSpeakingAlignmentRegister=()=>{
 const roles=["kerala_malayalam_editor","english_language_editor","learning_designer"];
 const reviewers=Object.fromEntries(roles.map(role=>[role,{status:"approved",reviewer:"Verified reviewer",reviewed_at:"2026-12-19T10:00:00Z",notes:[]} ]));
 return {
  policy:{learner_publication_blocked_until_all_findings_approved:true},
  findings:[{status:"approved",decision:"approved",reviewers}],
  summary:{finding_count:1,approved_findings:1}
 };
};

describe("Stage 1 speaking alignment publication gate",()=>{
 it("blocks publication while any alignment finding is pending",()=>{
  const register=validSpeakingAlignmentRegister();
  register.findings[0].status="pending_review";
  expect(validateStageOneSpeakingAlignmentForPublication(register)).toMatchObject({ok:false});
 });
 it("allows publication only after every finding has all three named timestamped sign-offs",()=>{
  expect(validateStageOneSpeakingAlignmentForPublication(validSpeakingAlignmentRegister())).toEqual({ok:true});
 });
 it("blocks approval evidence without a timezone-qualified timestamp",()=>{
  const register=validSpeakingAlignmentRegister();
  register.findings[0].reviewers.learning_designer.reviewed_at="2026-12-19T10:00:00";
  expect(validateStageOneSpeakingAlignmentForPublication(register)).toMatchObject({ok:false});
 });
 it("fails closed when the publication policy flag is disabled",()=>{
  const register=validSpeakingAlignmentRegister();
  register.policy.learner_publication_blocked_until_all_findings_approved=false;
  expect(validateStageOneSpeakingAlignmentForPublication(register)).toMatchObject({ok:false});
 });
});

