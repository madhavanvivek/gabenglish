import test from "node:test";
import assert from "node:assert/strict";
import {projectApprovedStageOneEnrichment} from "./stage-one-enrichment-projection.js";

const sourcePath="content/editorial/stage-one-enrichment-batch-01.json";
const lesson={
  lesson_id:"ml-en.stage1.introductions",
  independent_practice:{
    task_type:"personalised_sentence_production",
    prompt_ml:"പരിചയപ്പെടുത്തുക.",
    learner_instruction_en:"Say three sentences about yourself.",
    constraints:["Use your own details."],
    expected_evidence:["communicates_name"],
    feedback_policy:"Correct one pattern."
  },
  common_errors:[{
    learner_pattern:"I am come from Kochi.",
    correction_en:"I am from Kochi.",
    explanation_ml:"ഇവിടെ am-ന് ശേഷം come വേണ്ട.",
    retry_prompt_ml:"വീണ്ടും പറയൂ."
  }],
  spaced_review:{
    prompt_ml:"ഒരു പുതിയ സാഹചര്യത്തിൽ പരിചയപ്പെടുത്തുക.",
    context:"A community class.",
    success_criteria:["Three understandable sentences."]
  }
};
const batch={content_id:"ml-en-stage1-enrichment-batch-01",status:"draft",lessons:[lesson]};
const signoff=()=>({status:"approved",reviewer:"Editor One",reviewed_at:"2026-12-18T09:00:00.000Z"});
const approvedReview=()=>({
  id:`${batch.content_id}::${lesson.lesson_id}`,
  kind:"enrichment",
  source:sourcePath,
  lesson_id:lesson.lesson_id,
  status:"approved",
  decision:"approved",
  reviewers:{
    kerala_malayalam_editor:signoff(),
    english_language_editor:signoff(),
    learning_designer:signoff()
  }
});

test("pending and incomplete enrichment remains excluded",()=>{
  const pending={...approvedReview(),status:"pending_review",decision:null};
  assert.deepEqual(projectApprovedStageOneEnrichment([{sourcePath,batch}],{enrichment_reviews:[pending]}),[]);
  const incomplete=approvedReview();
  incomplete.reviewers.learning_designer.status="pending";
  assert.deepEqual(projectApprovedStageOneEnrichment([{sourcePath,batch}],{enrichment_reviews:[incomplete]}),[]);
});

test("all three named, timestamped approvals unlock a learner-safe projection",()=>{
  const result=projectApprovedStageOneEnrichment([{sourcePath,batch}],{enrichment_reviews:[approvedReview()]});
  assert.equal(result.length,1);
  assert.equal(result[0].pre_attempt.prompt_ml,"പരിചയപ്പെടുത്തുക.");
  assert.equal(result[0].post_attempt_feedback[0].correction_en,"I am from Kochi.");
  assert.equal("expected_evidence" in result[0].pre_attempt,false);
  assert.equal("feedback_policy" in result[0].pre_attempt,false);
  assert.equal("correction_en" in result[0].pre_attempt,false);
});

test("source path mismatch and malformed reviewer timestamps fail closed",()=>{
  assert.deepEqual(projectApprovedStageOneEnrichment([{sourcePath:"wrong.json",batch}],{enrichment_reviews:[approvedReview()]}),[]);
  const invalid=approvedReview();
  invalid.reviewers.english_language_editor.reviewed_at="yesterday";
  assert.deepEqual(projectApprovedStageOneEnrichment([{sourcePath,batch}],{enrichment_reviews:[invalid]}),[]);
});

test("a lesson is projected only once even when repeated across source batches",()=>{
  const second={...batch,content_id:"another-batch"};
  const reviews=[approvedReview(),{...approvedReview(),id:`another-batch::${lesson.lesson_id}`}];
  assert.equal(projectApprovedStageOneEnrichment([{sourcePath,batch},{sourcePath,batch:second}],{enrichment_reviews:reviews}).length,1);
});
