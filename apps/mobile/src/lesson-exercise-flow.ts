export type ExerciseCompletionHistory=Record<string,Array<{is_correct:boolean}>>;
export type LocalExerciseResults=Record<string,{correct:boolean}>;

function hasVerifiedCorrectAttempt(value:unknown):boolean{
 if(!Array.isArray(value))return false;
 return value.some(attempt=>typeof attempt==="object"&&attempt!==null&&"is_correct" in attempt&&attempt.is_correct===true);
}

function hasVerifiedLocalSuccess(value:unknown):boolean{
 return typeof value==="object"&&value!==null&&"correct" in value&&value.correct===true;
}

export type SafeExerciseAttempt={response:string;is_correct:boolean;feedback:string|null;feedback_category?:"grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other";attempted_at:string};

export function getSafeExerciseAttempts(value:unknown):SafeExerciseAttempt[]{
 if(!Array.isArray(value))return [];
 return value.filter((attempt):attempt is SafeExerciseAttempt=>{
  if(typeof attempt!=="object"||attempt===null)return false;
  const item=attempt as Record<string,unknown>;
  return typeof item.response==="string"&&
   typeof item.is_correct==="boolean"&&
   (typeof item.feedback==="string"||item.feedback===null)&&
   typeof item.attempted_at==="string"&&Number.isFinite(Date.parse(item.attempted_at))&&
   (item.feedback_category===undefined||["grammar","vocabulary","spelling","meaning","word_order","other"].includes(String(item.feedback_category)));
 });
}

/** Keep the learner on the first exercise without a correct server or current-session result. */
export function getLessonExerciseSequence(
 exerciseIds:string[],
 history:ExerciseCompletionHistory,
 localResults:LocalExerciseResults
):{completedIds:string[];activeId:string|null}{
 const completedIds=exerciseIds.filter(id=>hasVerifiedCorrectAttempt(history?.[id])||hasVerifiedLocalSuccess(localResults?.[id]));
 return {completedIds,activeId:exerciseIds.find(id=>!completedIds.includes(id))??null};
}
