export type ExerciseCompletionHistory=Record<string,Array<{is_correct:boolean}>>;
export type LocalExerciseResults=Record<string,{correct:boolean}>;

/** Keep the learner on the first exercise without a correct server or current-session result. */
export function getLessonExerciseSequence(
 exerciseIds:string[],
 history:ExerciseCompletionHistory,
 localResults:LocalExerciseResults
):{completedIds:string[];activeId:string|null}{
 const completedIds=exerciseIds.filter(id=>history[id]?.some(attempt=>attempt.is_correct===true)||localResults[id]?.correct===true);
 return {completedIds,activeId:exerciseIds.find(id=>!completedIds.includes(id))??null};
}
