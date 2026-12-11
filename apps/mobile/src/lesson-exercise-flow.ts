export type ExerciseCompletionHistory=Record<string,Array<{is_correct:boolean}>>;
export type LocalExerciseResults=Record<string,{correct:boolean}>;

function hasVerifiedCorrectAttempt(value:unknown):boolean{
 if(!Array.isArray(value))return false;
 return value.some(attempt=>typeof attempt==="object"&&attempt!==null&&"is_correct" in attempt&&attempt.is_correct===true);
}

function hasVerifiedLocalSuccess(value:unknown):boolean{
 return typeof value==="object"&&value!==null&&"correct" in value&&value.correct===true;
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
