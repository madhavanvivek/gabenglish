import {describe,expect,it} from "vitest";
import {appendAllApprovedStageOneIndependentPractices,appendApprovedStageOneIndependentPractice,appendApprovedStageOneIndependentPracticeForLesson,getApprovedStageOneTutorCoachingForLesson,mapApprovedStageOneIndependentPractice} from "./stage-one-enrichment.js";

const batch={schema_version:"1.0",content_id:"ml-en-stage1-enrichment-batch-01",locale:"ml-IN",language_pair:["ml","en"],direction:"ml_to_en",stage:1,import_policy:"do_not_import_until_editorial_approval_and_schema_integration",lessons:[{lesson_id:"ml-en.stage1.introductions",independent_practice:{task_type:"personalised_sentence_production",prompt_ml:"ഒരു പുതിയ സഹപാഠിയെ പരിചയപ്പെടുമ്പോൾ നിങ്ങളുടെ പേര്, സ്വദേശം, ഇപ്പോൾ പഠിക്കുന്ന കാര്യം എന്നിവ ഇംഗ്ലീഷിൽ പറയുക.",learner_instruction_en:"Without looking at the model sentences, write or say three sentences about yourself.",constraints:["Use your own details.","Include a name, a place and something you are learning.","Do not display a sentence frame before the first attempt."],expected_evidence:["communicates_name","communicates_origin"],feedback_policy:"Respond to meaning first. Correct one high-value pattern at a time."},common_errors:[{learner_pattern:"I am come from Kozhikode.",correction_en:"I am from Kozhikode. / I come from Kozhikode.",explanation_ml:"സ്ഥലം പറയാൻ ഈ രണ്ട് രൂപങ്ങളും ഉപയോഗിക്കാം.",retry_prompt_ml:"നിങ്ങളുടെ ജില്ല ഉപയോഗിച്ച് വീണ്ടും പറയൂ."}],spaced_review:{prompt_ml:"മുമ്പ് പഠിച്ച കാര്യം വീണ്ടും ഓർത്ത് ഇംഗ്ലീഷിൽ പറയൂ.",context:"Return to the introductions task after a short delay.",success_criteria:["Communicates name","Communicates origin"]}}]};
const approvedReview={id:"ml-en-stage1-enrichment-batch-01::ml-en.stage1.introductions",kind:"enrichment",lesson_id:"ml-en.stage1.introductions",source:"content/editorial/stage-one-enrichment-batch-01.json",status:"approved",decision:"approved",reviewers:{kerala_malayalam_editor:{status:"approved",reviewer:"Malayalam editor",reviewed_at:"2026-12-18T08:00:00Z"},english_language_editor:{status:"approved",reviewer:"English editor",reviewed_at:"2026-12-18T08:01:00Z"},learning_designer:{status:"approved",reviewer:"Learning designer",reviewed_at:"2026-12-18T08:02:00Z"}}};

describe("approved Stage 1 enrichment mapping",()=>{
 it("maps only learner-safe independent-practice fields after all editorial sign-offs",()=>{
  const block=mapApprovedStageOneIndependentPractice(batch,"ml-en.stage1.introductions",approvedReview);
  expect(block).toMatchObject({type:"independent_practice",prompt_ml:batch.lessons[0].independent_practice.prompt_ml,constraints:batch.lessons[0].independent_practice.constraints});
  expect(block).not.toHaveProperty("common_errors");
  expect(JSON.stringify(block)).not.toMatch(/expected_evidence|success_criteria|reviewer|reviewed_at|decision|task_type/);
 });
 it("returns approved correction notes only as separate tutor coaching metadata",()=>{
  const sources=[{sourcePath:approvedReview.source,batch}];
  const register={policy:{learner_import_blocked_until_all_required_reviews_approved:true},summary:{enrichment_entry_count:1},enrichment_reviews:[approvedReview]};
  expect(getApprovedStageOneTutorCoachingForLesson("ml-en.stage1.introductions",sources,register)).toEqual(batch.lessons[0].common_errors);
  expect(()=>getApprovedStageOneTutorCoachingForLesson("ml-en.stage1.introductions",sources,{...register,enrichment_reviews:[{...approvedReview,status:"pending_review",decision:null}]})).toThrow(/until every required enrichment entry is approved/);
 });
 it("rejects pending, incomplete, mismatched or absent editorial approvals",()=>{
  expect(()=>mapApprovedStageOneIndependentPractice(batch,"ml-en.stage1.introductions",{...approvedReview,status:"pending_review",decision:null})).toThrow();
  expect(()=>mapApprovedStageOneIndependentPractice(batch,"ml-en.stage1.introductions",{...approvedReview,reviewers:{...approvedReview.reviewers,learning_designer:{status:"pending",reviewer:null,reviewed_at:null}}})).toThrow();
  expect(()=>mapApprovedStageOneIndependentPractice(batch,"ml-en.stage1.introductions",{...approvedReview,lesson_id:"ml-en.stage1.daily-routine"})).toThrow(/does not match/);
  expect(()=>mapApprovedStageOneIndependentPractice(batch,"ml-en.stage1.daily-routine",approvedReview)).toThrow(/not present/);
  expect(()=>mapApprovedStageOneIndependentPractice({...batch,content_id:"ml-en-stage1-enrichment-batch-02"},"ml-en.stage1.introductions",approvedReview)).toThrow(/source batch identity/);
 });
 it("blocks register-wide projection until every required enrichment entry is approved",()=>{
  const base={schema_version:1,blocks:[{type:"text",heading:"Lesson",body:"Introduction practice."}]};
  const register={policy:{learner_import_blocked_until_all_required_reviews_approved:true},summary:{enrichment_entry_count:1},enrichment_reviews:[approvedReview]};
  const sources=[{sourcePath:"content/editorial/stage-one-enrichment-batch-01.json",batch}];
  expect(appendAllApprovedStageOneIndependentPractices(base,sources,register).blocks).toHaveLength(3);
  expect(()=>appendAllApprovedStageOneIndependentPractices(base,sources,{...register,enrichment_reviews:[{...approvedReview,status:"pending_review",decision:null}]})).toThrow(/until every required enrichment entry is approved/);
  expect(()=>appendAllApprovedStageOneIndependentPractices(base,sources,{...register,policy:{learner_import_blocked_until_all_required_reviews_approved:false}})).toThrow();
  expect(()=>appendAllApprovedStageOneIndependentPractices(base,[],register)).toThrow(/no matching source batch/);
 });
 it("keeps separately reviewed enrichment supplements for the same lesson",()=>{
  const batchTwo={...batch,content_id:"ml-en-stage1-enrichment-batch-02",lessons:[{...batch.lessons[0],independent_practice:{...batch.lessons[0].independent_practice,prompt_ml:"ഒരു പുതിയ സാഹചര്യത്തിൽ നിങ്ങളുടെ പേര്, സ്വദേശം, പഠിക്കുന്ന കാര്യം എന്നിവ ഇംഗ്ലീഷിൽ പറയുക."}}]};
  const reviewTwo={...approvedReview,id:"ml-en-stage1-enrichment-batch-02::ml-en.stage1.introductions",source:"content/editorial/stage-one-enrichment-batch-02.json"};
  const register={policy:{learner_import_blocked_until_all_required_reviews_approved:true},summary:{enrichment_entry_count:2},enrichment_reviews:[reviewTwo,approvedReview]};
  const sources=[{sourcePath:"content/editorial/stage-one-enrichment-batch-01.json",batch},{sourcePath:"content/editorial/stage-one-enrichment-batch-02.json",batch:batchTwo}];
  const base={schema_version:1,blocks:[{type:"text",heading:"Lesson",body:"Introduction practice."}]};
  const result=appendApprovedStageOneIndependentPracticeForLesson(base,"ml-en.stage1.introductions",sources,register);
  expect(result.blocks).toHaveLength(5);
  const practiceBlocks=result.blocks.filter(block=>block.type==="independent_practice");
  expect(practiceBlocks).toHaveLength(2);
  expect(result.blocks.filter(block=>block.type==="spaced_review")).toHaveLength(2);
  expect(new Set(practiceBlocks.map(block=>block.id)).size).toBe(2);
 });
 it("appends to valid lesson content without duplicating an existing practice block",()=>{
  const base={schema_version:1,blocks:[{type:"text",heading:"Lesson",body:"Introduction practice."}]};
  const appended=appendApprovedStageOneIndependentPractice(base,batch,"ml-en.stage1.introductions",approvedReview);
  expect(appended.blocks).toHaveLength(3);
  expect(appended.blocks[1]).toMatchObject({type:"independent_practice",title:"Try it independently"});
  expect(appended.blocks[2]).toMatchObject({type:"spaced_review",context:"Return to the introductions task after a short delay."});
  expect(()=>appendApprovedStageOneIndependentPractice(appended,batch,"ml-en.stage1.introductions",approvedReview)).toThrow(/already exists/);
 });
});