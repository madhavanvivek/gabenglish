import {describe,it,expect} from "vitest";
import {mapStageOneSeedItem} from "./stage-one-seed.js";
import {projectEducatorReviewQueueItem,validateCurriculumVersionForApproval} from "./curriculum-admin.js";

const item={
 id:"ml-en.stage1.demo",version:"0.1.0",type:"lesson" as const,title:"Demo",summary:"Demo lesson",locale:"ml-IN",
 language_pair:["ml","en"] as ["ml","en"],stage:1 as const,difficulty:"beginner",skills:["speaking"],topic_tags:["introductions"],age_suitability:["general"],learning_objectives:["Say a sentence"],prerequisites:[],
 body:{
  explanation_ml:"മലയാളം വിശദീകരണം",explanation_en:"English teaching note",
  examples:[{en:"I am ready.",ml:"ഞാൻ തയ്യാറാണ്."}],
  vocabulary:[{en:"ready",ml:"തയ്യാർ",example:"I am ready.",example_ml:"ഞാൻ തയ്യാറാണ്."},{en:"happy",ml:"സന്തോഷം",example:"I am happy.",example_ml:"ഞാൻ സന്തോഷവാനാണ്."},{en:"today",ml:"ഇന്ന്",example:"I am happy today.",example_ml:"ഇന്ന് ഞാൻ സന്തോഷവാനാണ്."}],
  teaching_points:[{prompt_ml:"ഞാൻ തയ്യാറാണ്.",target_en:"I am ready.",accepted_alternatives:["I am all set."],note_ml:"സ്വന്തം അവസ്ഥ പറയാൻ ഈ വാക്യം ഉപയോഗിക്കാം."},{prompt_ml:"ഞാൻ സന്തോഷവാനാണ്.",target_en:"I am happy.",accepted_alternatives:[],note_ml:"വികാരം പറയാൻ am ഉപയോഗിക്കാം."}],
  guided_practice:[{prompt:"ഞാൻ തയ്യാറാണ്.",answers:["I am ready."],accepted_answers:["I'm ready."],stage_one_domain:"sentence_construction" as const}],
  speaking_prompt:"Tell Gabroo one thing about yourself.",speaking_sentence_frame:"I am ___.",speaking_completion_evidence:["produces_a_clear_self_description"],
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
 it("includes actionable approval blockers in educator review queue items",()=>{
  const content=mapStageOneSeedItem(item);
  delete (content.authoring as Record<string,unknown>).speaking_completion_evidence;
  const projected=projectEducatorReviewQueueItem({lesson_id:"lesson-1",content});
  expect(projected).toMatchObject({
   lesson_id:"lesson-1",
   approval_readiness:{ok:false,reason:expect.stringContaining("speaking-completion evidence")}
  });
 });
 it("marks complete educator review queue items as ready",()=>{
  const content=mapStageOneSeedItem(item);
  const projected=projectEducatorReviewQueueItem({lesson_id:"lesson-2",content});
  expect(projected.approval_readiness).toEqual({ok:true});
  expect(projected.content).toEqual(content);
 });
 it("rejects a lesson when speaking-completion evidence was lost during import",()=>{
  const content=mapStageOneSeedItem(item);
  delete (content.authoring as Record<string,unknown>).speaking_completion_evidence;
  expect(validateCurriculumVersionForApproval(content)).toMatchObject({ok:false,reason:expect.stringContaining("speaking-completion evidence")});
 });
 it("rejects empty, duplicate and malformed speaking evidence tags",()=>{
  const empty=mapStageOneSeedItem(item);
  (empty.authoring as Record<string,unknown>).speaking_completion_evidence=[];
  expect(validateCurriculumVersionForApproval(empty)).toMatchObject({ok:false});
  const duplicate=mapStageOneSeedItem(item);
  (duplicate.authoring as Record<string,unknown>).speaking_completion_evidence=["observable_speaking","observable_speaking"];
  expect(validateCurriculumVersionForApproval(duplicate)).toMatchObject({ok:false});
  const malformed=mapStageOneSeedItem(item);
  (malformed.authoring as Record<string,unknown>).speaking_completion_evidence=["Reveal answer key"];
  expect(validateCurriculumVersionForApproval(malformed)).toMatchObject({ok:false});
 });
});
