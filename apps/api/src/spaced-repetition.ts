export type ReviewGrade=0|1|2|3;

export type ReviewState={
  repetitions:number;
  intervalDays:number;
};

export type ReviewSchedule={
  repetitions:number;
  intervalDays:number;
  intervalMinutes:number|null;
  dueAt:string;
};

/**
 * A transparent beginner-friendly review schedule.
 * 0 = incorrect, 1 = difficult recall, 2 = correct, 3 = easy recall.
 * Incorrect answers return quickly; successful recall progressively spaces reviews.
 */
export function scheduleNextReview(
  state:ReviewState,
  grade:ReviewGrade,
  reviewedAt:Date
):ReviewSchedule{
  if(!Number.isFinite(reviewedAt.getTime()))throw new Error("reviewedAt must be a valid date");
  if(grade!==0&&grade!==1&&grade!==2&&grade!==3)throw new Error("grade must be between 0 and 3");
  if(!Number.isInteger(state.repetitions)||state.repetitions<0)throw new Error("repetitions must be a non-negative integer");
  if(!Number.isFinite(state.intervalDays)||state.intervalDays<0)throw new Error("intervalDays must be a non-negative number");

  let repetitions:number;
  let intervalDays:number;
  let intervalMinutes:number|null=null;

  if(grade===0){
    repetitions=0;
    intervalDays=0;
    intervalMinutes=10;
  }else if(grade===1){
    repetitions=0;
    intervalDays=1;
  }else if(grade===2){
    repetitions=state.repetitions+1;
    intervalDays=state.repetitions===0?1:state.repetitions===1?3:Math.min(60,Math.max(1,Math.round(state.intervalDays*2.2)));
  }else{
    repetitions=state.repetitions+1;
    intervalDays=state.repetitions===0?2:state.repetitions===1?5:Math.min(90,Math.max(1,Math.round(state.intervalDays*2.8)));
  }

  const due=new Date(reviewedAt.getTime()+(intervalMinutes!==null?intervalMinutes*60_000:intervalDays*86_400_000));
  return {repetitions,intervalDays,intervalMinutes,dueAt:due.toISOString()};
}

/** True when a card's scheduled review time has arrived. */
export function isReviewDue(dueAt:string,now:Date=new Date()):boolean{
  const due=new Date(dueAt);
  if(!Number.isFinite(due.getTime())||!Number.isFinite(now.getTime()))return false;
  return due.getTime()<=now.getTime();
}
