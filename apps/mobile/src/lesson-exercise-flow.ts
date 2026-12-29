export type ExerciseCompletionHistory=Record<string,unknown>;
export type LocalExerciseResults=Record<string,{correct:boolean}>;

function hasVerifiedCorrectAttempt(value:unknown):boolean{
 return getSafeExerciseAttempts(value).some(attempt=>attempt.is_correct===true);
}

function hasVerifiedLocalSuccess(value:unknown):boolean{
 return typeof value==="object"&&value!==null&&"correct" in value&&value.correct===true;
}

export type SafeExerciseAttempt={response:string;is_correct:boolean;feedback:string|null;feedback_category?:"grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other";attempted_at:string};

function isValidAttemptTimestamp(value:unknown):value is string{
 if(typeof value!=="string")return false;
 const match=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
 if(!match)return false;
 const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
 const hour=Number(match[4]),minute=Number(match[5]),second=Number(match[6]);
 const offsetHour=match[9]===undefined?0:Number(match[9]);
 const offsetMinute=match[10]===undefined?0:Number(match[10]);
 if(month<1||month>12||hour>23||minute>59||second>59)return false;
 if(offsetHour>14||offsetMinute>59||(offsetHour===14&&offsetMinute!==0))return false;
 const leapYear=year%4===0&&(year%100!==0||year%400===0);
 const daysInMonth=[31,leapYear?29:28,31,30,31,30,31,31,30,31,30,31][month-1];
 return day>=1&&day<=daysInMonth&&Number.isFinite(Date.parse(value));
}

export function getSafeExerciseAttempts(value:unknown):SafeExerciseAttempt[]{
 if(!Array.isArray(value))return [];
 return value.filter((attempt):attempt is SafeExerciseAttempt=>{
  if(typeof attempt!=="object"||attempt===null)return false;
  const item=attempt as Record<string,unknown>;
  return typeof item.response==="string"&&item.response.trim().length>0&&
   typeof item.is_correct==="boolean"&&
   (typeof item.feedback==="string"||item.feedback===null)&&
   isValidAttemptTimestamp(item.attempted_at)&&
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
