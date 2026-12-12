import {describe,it,expect} from "vitest";
import {buildGabrooPracticeOutcomeSummary} from "./gabroo-practice-outcomes.js";

describe("Gabroo practice outcome summary",()=>{
 it("reports observed learner turns and model coaching without claiming mastery",()=>{
  expect(buildGabrooPracticeOutcomeSummary({
   learnerAttempts:5,assistantResponses:5,modelFeedbackEntries:2,
   modelFeedbackNeedingImprovement:1,modelFeedbackAllAppropriate:1,modelFeedbackUnclear:0,
   retryAttempts:2,successfulRetries:1
  })).toEqual({
   learner_attempts:5,assistant_responses:5,model_feedback_entries:2,
   model_feedback_needing_improvement:1,model_feedback_all_appropriate:1,
   model_feedback_unclear:0,retry_attempts:2,successful_retries:1,
   evidence_basis:"persisted_turns_and_model_generated_vocabulary_feedback",
   lesson_progress_updated:false
  });
 });
 it("does not infer retry success or accept invalid aggregate counts",()=>{
  const result=buildGabrooPracticeOutcomeSummary({
   learnerAttempts:-1,assistantResponses:Number.NaN,modelFeedbackEntries:1.5,
   modelFeedbackNeedingImprovement:Infinity,modelFeedbackAllAppropriate:0,modelFeedbackUnclear:2,
   retryAttempts:-4,successfulRetries:Number.NaN
  });
  expect(result).toMatchObject({
   learner_attempts:0,assistant_responses:0,model_feedback_entries:0,
   model_feedback_needing_improvement:0,model_feedback_all_appropriate:0,
   model_feedback_unclear:2,retry_attempts:0,successful_retries:0,
   lesson_progress_updated:false
  });
 });
});
