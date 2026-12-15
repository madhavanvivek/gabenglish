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

/**
 * A failed revision-history refresh must not leave an older attempt list
 * visible as though it were the current server snapshot.
 */
export function createRevisionHistorySnapshot<T>(attempts:T[]|null):T[]{
 return attempts??[];
}

/** Remove one exercise whose post-submit history refresh failed. */
export function clearExerciseHistoryEntry<T>(
 history:Record<string,T[]>,
 exerciseId:string
):Record<string,T[]>{
 const next={...history};
 delete next[exerciseId];
 return next;
}
