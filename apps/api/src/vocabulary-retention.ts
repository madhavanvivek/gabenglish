export type VocabularyRecallSignal="insufficient_history"|"needs_revisit"|"early_practice"|"effortful_recall"|"recalled_after_interval";

/**
 * A conservative, learner-reported recall signal. Review ratings are self-assessments,
 * not an independently scored memory test or proof of durable mastery.
 */
export function classifyVocabularyRecall(input:{
 reviewCount:number;
 latestRating:string|null;
 elapsedDays:number|null;
 scheduledIntervalDays:number|null;
}):VocabularyRecallSignal{
 if(input.latestRating==="again")return "needs_revisit";
 if(!Number.isInteger(input.reviewCount)||input.reviewCount<2)return "insufficient_history";
 if(input.latestRating!=="hard"&&input.latestRating!=="good"&&input.latestRating!=="easy")return "insufficient_history";
 if(input.elapsedDays===null||!Number.isFinite(input.elapsedDays)||input.elapsedDays<0)return "insufficient_history";
 if(input.scheduledIntervalDays===null||!Number.isFinite(input.scheduledIntervalDays)||input.scheduledIntervalDays<1)return "insufficient_history";
 if(input.elapsedDays<input.scheduledIntervalDays)return "early_practice";
 return input.latestRating==="hard"?"effortful_recall":"recalled_after_interval";
}

export type VocabularyReviewAction="revisit_with_hint"|"practise_with_context"|"recall_without_hint"|"establish_recall_baseline";
export function vocabularyReviewAction(signal:VocabularyRecallSignal):{priority:1|2|3|4;action:VocabularyReviewAction}{
 switch(signal){
  case "needs_revisit":return {priority:1,action:"revisit_with_hint"};
  case "effortful_recall":return {priority:2,action:"practise_with_context"};
  case "recalled_after_interval":return {priority:3,action:"recall_without_hint"};
  case "early_practice":return {priority:3,action:"recall_without_hint"};
  case "insufficient_history":return {priority:4,action:"establish_recall_baseline"};
 }
}
