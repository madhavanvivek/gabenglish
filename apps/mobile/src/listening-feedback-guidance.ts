export type ListeningAttemptFeedback={isListening:boolean;isCorrect:boolean;learningDirection:"ml_to_en"|"en_to_ml"};

/** Give listening learners a concrete next step in their learning language without changing the scored answer. */
export function getListeningAttemptGuidance(input:ListeningAttemptFeedback):string|null{
 if(!input.isListening)return null;
 if(input.learningDirection==="ml_to_en"){
  return input.isCorrect
   ?"നന്നായി കേട്ടു! കേട്ട വാക്കുകളും എഴുതിയ രൂപവും തമ്മിൽ ബന്ധിപ്പിക്കാൻ ട്രാൻസ്ക്രിപ്റ്റ് വീണ്ടും വായിക്കൂ."
   :"ഓഡിയോ വീണ്ടും പതുക്കെ കേൾക്കൂ. പ്രധാന വാക്കുകൾ ശ്രദ്ധിച്ച് ചോദ്യം വീണ്ടും ശ്രമിക്കൂ.";
 }
 return input.isCorrect
  ?"Great listening. Review the transcript to connect the words you heard with their written form."
  :"Try the audio again at slow practice pace. Listen for the key words, then retry the question.";
}
