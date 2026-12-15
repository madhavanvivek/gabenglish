export type ListeningTranscriptAttempt={is_correct:boolean};

/** Keep transcripts hidden during the first unsuccessful attempt, but allow review after mastery or two tries. */
export function canRevealListeningTranscript(attempts:ListeningTranscriptAttempt[]):boolean{
 if(attempts.length===0)return false;
 return attempts[0]!.is_correct===true||attempts.length>=2;
}
