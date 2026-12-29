export type ListeningTranscriptActivity={transcript:string;exerciseIds:string[]};

export function findListeningTranscriptActivity(content:unknown,activityId:string):ListeningTranscriptActivity|null{
 if(!content||typeof content!=="object"||Array.isArray(content))return null;
 const raw=(content as {blocks?:unknown}).blocks;
 if(!Array.isArray(raw))return null;
 const activities=raw.filter((block):block is Record<string,unknown>=>typeof block==="object"&&block!==null
  &&(block as Record<string,unknown>).type==="listening"&&(block as Record<string,unknown>).id===activityId);
 if(activities.length!==1)return null;
 const activity=activities[0]!;
 if(typeof activity.transcript!=="string"||!activity.transcript.trim())return null;
 const exerciseIds=raw.filter((block):block is Record<string,unknown>=>typeof block==="object"&&block!==null
  &&(block as Record<string,unknown>).type==="exercise"&&(block as Record<string,unknown>).listening_activity_id===activityId)
  .map(block=>block.id).filter((value):value is string=>typeof value==="string"&&value.length>0);
 if(exerciseIds.length===0||new Set(exerciseIds).size!==exerciseIds.length)return null;
 return {transcript:activity.transcript,exerciseIds};
}

export function resolveListeningTranscript(activity:ListeningTranscriptActivity|null,hasMatchingAttempt:boolean):
 {status:"not_found"}|{status:"locked"}|{status:"available";transcript:string}{
 if(!activity)return {status:"not_found"};
 if(!hasMatchingAttempt)return {status:"locked"};
 return {status:"available",transcript:activity.transcript};
}
