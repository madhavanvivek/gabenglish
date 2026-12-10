export type ListeningComprehensionProgress={playbackCompleted:boolean;priorAttempts:number};

/** Require one completed listen before the first answer, while preserving access for learners with saved attempts. */
export function canAttemptListeningComprehension(progress:ListeningComprehensionProgress):boolean{
 const priorAttempts=progress.priorAttempts;
 const hasSavedAttempt=Number.isSafeInteger(priorAttempts)&&priorAttempts>0;
 return progress.playbackCompleted===true||hasSavedAttempt;
}
