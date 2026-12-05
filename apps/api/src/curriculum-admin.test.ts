import {describe,it,expect} from "vitest";
import {mapStageOneSeedItem} from "./stage-one-seed.js";
import {validateCurriculumCourseForPublication,validateCurriculumVersionForApproval} from "./curriculum-admin.js";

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
 it("blocks course publication when any lesson has no version record",()=>{
  const content=mapStageOneSeedItem(item);
  expect(validateCurriculumCourseForPublication([
   {lesson_id:"lesson-with-version",lesson_status:"draft",version_id:"version-1",version_status:"draft",educator_review_status:"approved",content},
   {lesson_id:"lesson-without-version",lesson_status:"draft",version_id:null,version_status:null,educator_review_status:null,content:null}
  ])).toMatchObject({ok:false,reason:"Every lesson must have a valid, draft version with final educator approval before course publication."});
 });
 it("allows publication only when every lesson has a valid approved draft version",()=>{
  const content=mapStageOneSeedItem(item);
  expect(validateCurriculumCourseForPublication([
   {lesson_id:"lesson-1",lesson_status:"draft",version_id:"version-1",version_status:"draft",educator_review_status:"approved",content},
   {lesson_id:"lesson-2",lesson_status:"draft",version_id:"version-2",version_status:"draft",educator_review_status:"approved",content}
  ])).toEqual({ok:true,lessonCount:2});
 });

});
