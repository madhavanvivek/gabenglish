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

/** Keep completed activity IDs in parent lesson state so child remounts and replays cannot revoke them. */
export function addCompletedListeningActivity(completedIds:string[],activityId:string):string[]{
 if(!Array.isArray(completedIds)||typeof activityId!=="string"||activityId.trim().length===0)return Array.isArray(completedIds)?completedIds:[];
 return completedIds.includes(activityId)?completedIds:[...completedIds,activityId];
}
