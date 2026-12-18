import {describe,expect,it} from "vitest";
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

describe("approved Stage 1 enrichment projection",()=>{
  it("keeps pending and incomplete enrichment excluded",()=>{
    const pending={...approvedReview(),status:"pending_review",decision:null};
    expect(projectApprovedStageOneEnrichment([{sourcePath,batch}],{enrichment_reviews:[pending]})).toEqual([]);
    const incomplete=approvedReview();
    incomplete.reviewers.learning_designer.status="pending";
    expect(projectApprovedStageOneEnrichment([{sourcePath,batch}],{enrichment_reviews:[incomplete]})).toEqual([]);
  });

  it("unlocks learner-safe content only after all three named, timestamped approvals",()=>{
    const result=projectApprovedStageOneEnrichment([{sourcePath,batch}],{enrichment_reviews:[approvedReview()]});
    expect(result).toHaveLength(1);
    expect(result[0].pre_attempt.prompt_ml).toBe("പരിചയപ്പെടുത്തുക.");
    expect(result[0].post_attempt_feedback[0].correction_en).toBe("I am from Kochi.");
    expect(result[0].pre_attempt).not.toHaveProperty("expected_evidence");
    expect(result[0].pre_attempt).not.toHaveProperty("feedback_policy");
    expect(result[0].pre_attempt).not.toHaveProperty("correction_en");
  });

  it("fails closed on source path mismatch and malformed reviewer timestamps",()=>{
    expect(projectApprovedStageOneEnrichment([{sourcePath:"wrong.json",batch}],{enrichment_reviews:[approvedReview()]})).toEqual([]);
    const invalid=approvedReview();
    invalid.reviewers.english_language_editor.reviewed_at="yesterday";
    expect(projectApprovedStageOneEnrichment([{sourcePath,batch}],{enrichment_reviews:[invalid]})).toEqual([]);
  });

  it("projects a lesson only once when it appears in multiple source batches",()=>{
    const second={...batch,content_id:"another-batch"};
    const reviews=[approvedReview(),{...approvedReview(),id:`another-batch::${lesson.lesson_id}`}];
    expect(projectApprovedStageOneEnrichment([{sourcePath,batch},{sourcePath,batch:second}],{enrichment_reviews:reviews})).toHaveLength(1);
  });
});
