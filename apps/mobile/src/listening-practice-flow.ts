export type ListeningComprehensionProgress={playbackCompleted:boolean;priorAttempts:number};

/** Require one completed listen before the first answer, while preserving access for learners with saved attempts. */
export function canAttemptListeningComprehension(progress:ListeningComprehensionProgress):boolean{
 if(!progress||typeof progress!=="object")return false;
 const hasSavedAttempt=Number.isSafeInteger(progress.priorAttempts)&&progress.priorAttempts>0;
 return progress.playbackCompleted===true||hasSavedAttempt;
}
