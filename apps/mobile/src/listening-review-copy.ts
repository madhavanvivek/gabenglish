export type ListeningReviewDirection="ml_to_en"|"en_to_ml";

export function getListeningReviewCopy(direction:ListeningReviewDirection){
 if(direction==="ml_to_en")return {
  progressHeading:"ശ്രവണ പരിശീലന പുരോഗതി",savedAttempt:"ശ്രമം സംരക്ഷിച്ചു",savedAttempts:"ശ്രമങ്ങൾ സംരക്ഷിച്ചു",correctCount:"ശരിയായത്",
  latestCorrectRecommendation:"ഏറ്റവും പുതിയ ഉത്തരം ശരിയാണ്. ഈ കഴിവ് നിലനിർത്താൻ പിന്നീട് വീണ്ടും പരിശീലിക്കുക.",
  latestIncorrectRecommendation:"ഏറ്റവും പുതിയ ഉത്തരം വീണ്ടും പരിശീലിക്കണം. ഓഡിയോ പതുക്കെ കേട്ട് പ്രധാന വാക്കുകൾ ശ്രദ്ധിച്ച് വീണ്ടും ഉത്തരം നൽകുക.",
  recentAttempts:"നിങ്ങളുടെ സമീപകാല ശ്രമങ്ങൾ",correctStatus:"ശരി",retryStatus:"വീണ്ടും ശ്രമിക്കുക",yourAnswer:"നിങ്ങളുടെ ഉത്തരം:",completedSuffix:"പൂർത്തിയായി",latestAnswer:"നിങ്ങളുടെ ഏറ്റവും പുതിയ ഉത്തരം:",recentAttemptsCount:"സംരക്ഷിച്ച ശ്രമങ്ങൾ",reviewWithGabroo:"ഗബ്രൂവിനൊപ്പം ഈ ശ്രവണ പരിശീലനം അവലോകനം ചെയ്യുക →",gabrooContext:"നിങ്ങളുടെ പഠനം കൂടുതൽ ഉറപ്പിക്കാൻ ഗബ്രൂവിന് ഏറ്റവും പുതിയ പരിശോധിച്ച ഉത്തരം ഉപയോഗിക്കാം.",practiceAgain:"ഈ ശ്രവണ പരിശീലനം വീണ്ടും ചെയ്യുക →",returnToSequence:"പാഠത്തിലെ ക്രമത്തിലേക്ക് മടങ്ങുക"
 };
 return {
  progressHeading:"LISTENING PRACTICE PROGRESS",savedAttempt:"saved attempt",savedAttempts:"saved attempts",correctCount:"correct",
  latestCorrectRecommendation:"Your latest answer was correct. Keep the skill fresh by revisiting this listening activity in a future review.",
  latestIncorrectRecommendation:"Your latest answer needs another try. Replay slowly, focus on key words, and answer again before moving on.",
  recentAttempts:"YOUR RECENT ATTEMPTS",correctStatus:"Correct",retryStatus:"Try again",yourAnswer:"Your answer:",completedSuffix:"Completed",latestAnswer:"Your latest answer:",recentAttemptsCount:"saved",reviewWithGabroo:"Review this listening activity with Gabroo →",gabrooContext:"Gabroo can use your latest checked attempt to help you reinforce what you learned.",practiceAgain:"Practise this listening activity again →",returnToSequence:"Return to lesson sequence"
 };
}
