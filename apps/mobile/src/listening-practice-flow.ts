export type ListeningComprehensionProgress={playbackCompleted:boolean;priorAttempts:number};

/** Require one completed listen before the first answer, while preserving access for learners with saved attempts. */
export function canAttemptListeningComprehension(progress:ListeningComprehensionProgress):boolean{
 if(typeof progress!=="object"||progress===null)return false;
 return progress.playbackCompleted===true||
  (Number.isSafeInteger(progress.priorAttempts)&&progress.priorAttempts>0);
}

/** Avoid duplicate transcript requests from rapid taps before React commits the loading state. */
export function canRequestListeningTranscript(unlocked:boolean,hasTranscript:boolean,requestInFlight:boolean):boolean{
 return unlocked===true&&hasTranscript===false&&requestInFlight===false;
}

/** Once a learner has completed a listen, replaying or pausing must not revoke that achievement. */
export function preserveListeningPlaybackCompletion(previouslyCompleted:boolean,didJustFinish:boolean):boolean{
 return previouslyCompleted===true||didJustFinish===true;
}
