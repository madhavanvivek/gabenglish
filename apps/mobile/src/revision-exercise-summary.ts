export type RevisionAttempt={response:string;is_correct:boolean;feedback:string|null;attempted_at:string};
export type RevisionExerciseHistory=Record<string,RevisionAttempt[]>;
export type RevisionExerciseSummary={exerciseId:string;attemptCount:number;incorrectCount:number;correctCount:number;latestCorrect:boolean;latestResponse:string;latestFeedback:string|null;lastAttemptedAt:string};

/** Build a mistake-focused view from persisted learner attempts only. */
export function getRevisionExerciseSummary(exerciseIds:string[],history:RevisionExerciseHistory):RevisionExerciseSummary[]{
 return exerciseIds.flatMap(exerciseId=>{
  const attempts=history[exerciseId]??[];
  if(attempts.length===0)return [];
  const incorrectCount=attempts.filter(attempt=>!attempt.is_correct).length;
  const latest=attempts[0]!;
  return [{exerciseId,attemptCount:attempts.length,incorrectCount,correctCount:attempts.length-incorrectCount,latestCorrect:latest.is_correct,latestResponse:latest.response,latestFeedback:latest.feedback,lastAttemptedAt:latest.attempted_at}];
 }).sort((a,b)=>Number(b.incorrectCount>0)-Number(a.incorrectCount>0)||b.incorrectCount-a.incorrectCount||Number(!a.latestCorrect)-Number(!b.latestCorrect));
}
