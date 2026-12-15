export interface RevisionSubmissionLock {
 current:string|null;
}

/** Claim the single in-flight revision submission slot. */
export function claimRevisionSubmission(lock:RevisionSubmissionLock,key:string):boolean{
 if(lock.current!==null)return false;
 lock.current=key;
 return true;
}

/** Release only the submission that owns the slot. */
export function releaseRevisionSubmission(lock:RevisionSubmissionLock,key:string):void{
 if(lock.current===key)lock.current=null;
}
