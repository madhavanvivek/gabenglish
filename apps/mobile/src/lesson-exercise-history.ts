export type ExerciseHistoryOutcome<T> = {
 exerciseId:string;
 attempts:T[]|null;
};

/**
 * Build a fresh lesson-history snapshot from the latest fetch batch.
 * Failed exercise fetches are intentionally omitted rather than retaining
 * entries from an older snapshot.
 */
export function createExerciseHistorySnapshot<T>(
 outcomes:ExerciseHistoryOutcome<T>[]
):Record<string,T[]>{
 return Object.fromEntries(
  outcomes.filter((item):item is {exerciseId:string;attempts:T[]}=>item.attempts!==null)
   .map(item=>[item.exerciseId,item.attempts])
 );
}
