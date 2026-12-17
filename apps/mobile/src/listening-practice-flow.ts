export type ListeningComprehensionProgress={playbackCompleted:boolean;priorAttempts:number};

/** Require one completed listen before the first answer, while preserving access for learners with saved attempts. */
export function canAttemptListeningComprehension(progress:ListeningComprehensionProgress):boolean{
 const priorAttempts=progress.priorAttempts;
 const hasSavedAttempt=Number.isSafeInteger(priorAttempts)&&priorAttempts>0;
 return progress.playbackCompleted===true||hasSavedAttempt;
}

export type ListeningPlaybackState={loading:boolean;playing:boolean;finished:boolean};

/** Give learners an explicit, accessible status as listening playback changes. */
export function getListeningPlaybackStatus(state:ListeningPlaybackState):string{
 if(state.loading)return "Preparing your audio…";
 if(state.playing)return "Listening now. The question unlocks when the audio finishes.";
 if(state.finished)return "Listening complete. Your comprehension question is unlocked.";
 return "Listen to the full audio once to unlock the comprehension question.";
}
