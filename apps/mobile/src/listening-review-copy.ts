export type ListeningReviewDirection="ml_to_en"|"en_to_ml";

export function getListeningReviewCopy(direction:ListeningReviewDirection){
 if(direction==="ml_to_en")return {
  progressHeading:"ശ്രവണ പരിശീലന പുരോഗതി",savedAttempt:"ശ്രമം സംരക്ഷിച്ചു",savedAttempts:"ശ്രമങ്ങൾ സംരക്ഷിച്ചു",correctCount:"ശരിയായത്",
  latestCorrectRecommendation:"ഏറ്റവും പുതിയ ഉത്തരം ശരിയാണ്. ഈ കഴിവ് നിലനിർത്താൻ പിന്നീട് വീണ്ടും പരിശീലിക്കുക.",
  latestIncorrectRecommendation:"ഏറ്റവും പുതിയ ഉത്തരം വീണ്ടും പരിശീലിക്കണം. ഓഡിയോ പതുക്കെ കേട്ട് പ്രധാന വാക്കുകൾ ശ്രദ്ധിച്ച് വീണ്ടും ഉത്തരം നൽകുക.",
  recentAttempts:"നിങ്ങളുടെ സമീപകാല ശ്രമങ്ങൾ",correctStatus:"ശരി",retryStatus:"വീണ്ടും ശ്രമിക്കുക",yourAnswer:"നിങ്ങളുടെ ഉത്തരം:"
 };
 return {
  progressHeading:"LISTENING PRACTICE PROGRESS",savedAttempt:"saved attempt",savedAttempts:"saved attempts",correctCount:"correct",
  latestCorrectRecommendation:"Your latest answer was correct. Keep the skill fresh by revisiting this listening activity in a future review.",
  latestIncorrectRecommendation:"Your latest answer needs another try. Replay slowly, focus on key words, and answer again before moving on.",
  recentAttempts:"YOUR RECENT ATTEMPTS",correctStatus:"Correct",retryStatus:"Try again",yourAnswer:"Your answer:"
 };
}
