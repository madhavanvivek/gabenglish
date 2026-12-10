export type ListeningReviewAttempt={is_correct:boolean};
export type ListeningReviewSummary={
 attemptCount:number;
 correctCount:number;
 accuracyPercent:number;
 recommendation:string;
};

/** Summarise valid persisted listening attempts without changing scheduler grades or scoring. */
export function getListeningReviewSummary(attempts:ListeningReviewAttempt[]):ListeningReviewSummary|null{
 if(!Array.isArray(attempts))return null;
 const validAttempts=attempts.filter((attempt):attempt is ListeningReviewAttempt=>
  attempt!==null&&typeof attempt==="object"&&typeof attempt.is_correct==="boolean"
 );
 if(validAttempts.length===0)return null;
 const correctCount=validAttempts.filter(attempt=>attempt.is_correct).length;
 const accuracyPercent=Math.round((correctCount/validAttempts.length)*100);
 const latest=validAttempts[0]!;
 return {
  attemptCount:validAttempts.length,
  correctCount,
  accuracyPercent,
  recommendation:latest.is_correct
   ?"Your latest answer was correct. Keep the skill fresh by revisiting this listening activity in a future review."
   :"Your latest answer needs another try. Replay slowly, focus on key words, and answer again before moving on."
 };
}
