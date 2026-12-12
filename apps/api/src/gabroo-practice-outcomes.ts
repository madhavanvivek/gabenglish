export interface GabrooPracticeOutcomeCounts {
 learnerAttempts:number;
 assistantResponses:number;
 modelFeedbackEntries:number;
 modelFeedbackNeedingImprovement:number;
 modelFeedbackAllAppropriate:number;
 modelFeedbackUnclear:number;
 retryAttempts:number;
 successfulRetries:number;
}

/**
 * Summarize persisted speaking turns and structured model coaching.
 * These are low-stakes activity signals, not a verified score or mastery claim.
 * Retry counts require an explicit learner-selected feedback link and a saved follow-up evaluation.
 */
export function buildGabrooPracticeOutcomeSummary(counts:GabrooPracticeOutcomeCounts){
 const safe=(value:number)=>Number.isSafeInteger(value)&&value>0?value:0;
 return {
  learner_attempts:safe(counts.learnerAttempts),
  assistant_responses:safe(counts.assistantResponses),
  model_feedback_entries:safe(counts.modelFeedbackEntries),
  model_feedback_needing_improvement:safe(counts.modelFeedbackNeedingImprovement),
  model_feedback_all_appropriate:safe(counts.modelFeedbackAllAppropriate),
  model_feedback_unclear:safe(counts.modelFeedbackUnclear),
  retry_attempts:safe(counts.retryAttempts),
  successful_retries:safe(counts.successfulRetries),
  evidence_basis:"persisted_turns_and_model_generated_vocabulary_feedback" as const,
  lesson_progress_updated:false as const
 };
}
