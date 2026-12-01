export type ExerciseAttemptHistoryQuery={limit:number;exerciseId:string|null};
export type ExerciseAttemptHistoryQueryResult=
 | {ok:true;value:ExerciseAttemptHistoryQuery}
 | {ok:false;message:string};

export function parseExerciseAttemptHistoryQuery(input:unknown):ExerciseAttemptHistoryQueryResult{
 if(typeof input!=="object"||input===null||Array.isArray(input)){
  return {ok:false,message:"History query must be an object."};
 }
 const query=input as Record<string,unknown>;
 if(Object.keys(query).some(key=>key!=="limit"&&key!=="exercise_id")){
  return {ok:false,message:"Only limit and exercise_id filters are supported."};
 }
 let limit=20;
 if(query.limit!==undefined){
  if(typeof query.limit!=="string"||!/^\\d+$/.test(query.limit)){
   return {ok:false,message:"History limit must be a whole number from 1 to 50."};
  }
  limit=Number(query.limit);
 }
 if(!Number.isSafeInteger(limit)||limit<1||limit>50){
  return {ok:false,message:"History limit must be from 1 to 50."};
 }
 let exerciseId:string|null=null;
 if(query.exercise_id!==undefined){
  if(typeof query.exercise_id!=="string"||!/^[a-z0-9_-]{1,64}$/i.test(query.exercise_id)){
   return {ok:false,message:"Exercise ID is invalid."};
  }
  exerciseId=query.exercise_id;
 }
 return {ok:true,value:{limit,exerciseId}};
}
