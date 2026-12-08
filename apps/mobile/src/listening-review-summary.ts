export type ListeningReviewAttempt={is_correct:boolean};
export type ListeningReviewSummary={
 attemptCount:number;
 correctCount:number;
 accuracyPercent:number;
 recommendation:string;
};

/** Summarise persisted listening-comprehension attempts without changing scheduler grades or scoring. */
export function getListeningReviewSummary(attempts:ListeningReviewAttempt[]):ListeningReviewSummary|null{
 if(attempts.length===0)return null;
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
