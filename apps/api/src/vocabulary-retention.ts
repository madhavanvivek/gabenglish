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
