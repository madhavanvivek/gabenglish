import {scheduleNextReview} from "./spaced-repetition.js";

export type VocabularyRating="again"|"hard"|"good"|"easy";
export type VocabularyReviewState={
 interval_days:number;
 ease_factor:number;
 repetitions:number;
 lapses:number;
};

export function scheduleVocabularyReview(
 current:VocabularyReviewState,
 rating:VocabularyRating,
 reviewedAt:Date
){
 const grade=rating==="again"?0:rating==="hard"?1:rating==="good"?2:3;
 const schedule=scheduleNextReview(
  {repetitions:current.repetitions,intervalDays:current.interval_days},
  grade,
  reviewedAt
 );
 let easeFactor=current.ease_factor;
 if(rating==="again")easeFactor=Math.max(1.3,easeFactor-0.2);
 else if(rating==="hard")easeFactor=Math.max(1.3,easeFactor-0.15);
 else if(rating==="easy")easeFactor=Math.min(3,easeFactor+0.15);
 return {
  intervalDays:schedule.intervalDays,
  dueAt:schedule.dueAt,
  repetitions:schedule.repetitions,
  lapses:current.lapses+(rating==="again"?1:0),
  easeFactor
 };
}
