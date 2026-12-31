export type ListeningReviewAttempt={is_correct:boolean};
export type ListeningReviewSummary={
 attemptCount:number;
 correctCount:number;
 accuracyPercent:number;
 recommendation:string;
};

/** Summarise persisted listening-comprehension attempts without changing scheduler grades or scoring. */
export function getListeningReviewSummary(input:unknown):ListeningReviewSummary|null{
 if(!Array.isArray(input)||input.length===0)return null;
 if(!input.every((attempt):attempt is ListeningReviewAttempt=>
  typeof attempt==="object"&&attempt!==null&&
  typeof (attempt as {is_correct?:unknown}).is_correct==="boolean"
 ))return null;
 const attempts=input as ListeningReviewAttempt[];
 const correctCount=attempts.filter(attempt=>attempt.is_correct).length;
 const accuracyPercent=Math.round((correctCount/attempts.length)*100);
 const latest=attempts[0]!;
 return {
  attemptCount:attempts.length,
  correctCount,
  accuracyPercent,
  recommendation:latest.is_correct
   ?"Your latest answer was correct. Keep the skill fresh by revisiting this listening activity in a future review."
   :"Your latest answer needs another try. Replay slowly, focus on key words, and answer again before moving on."
 };
}
