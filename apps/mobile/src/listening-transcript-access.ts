export type ListeningTranscriptAttempt={is_correct:boolean};

/** Keep transcripts hidden during the first unsuccessful attempt, but allow review after mastery or two tries. */
export function canRevealListeningTranscript(attempts:ListeningTranscriptAttempt[]):boolean{
 if(attempts.length===0)return false;
 return attempts[0]!.is_correct===true||attempts.length>=2;
}

/** Explain the real transcript gate: correct first answer or a second submitted attempt. */
export function getListeningTranscriptGuidance(unlocked:boolean):string{
 return unlocked
  ?"Transcript review is now available. Open it when you are ready to compare what you heard with the written words."
  :"Answer correctly on your first try, or submit a second attempt, to unlock transcript review.";
}
