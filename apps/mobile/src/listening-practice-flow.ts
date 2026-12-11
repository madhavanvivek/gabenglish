export type ListeningComprehensionProgress={playbackCompleted:boolean;priorAttempts:number};

/** Require one completed listen before the first answer, while preserving access for learners with saved attempts. */
export function canAttemptListeningComprehension(progress:ListeningComprehensionProgress):boolean{
 return progress.playbackCompleted===true||
  (Number.isSafeInteger(progress.priorAttempts)&&progress.priorAttempts>0);
}
