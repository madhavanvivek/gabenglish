export type ListeningAttemptFeedback={isListening:boolean;isCorrect:boolean};

/** Give listening learners a concrete next step without changing the scored answer. */
export function getListeningAttemptGuidance(input:ListeningAttemptFeedback):string|null{
 if(!input.isListening)return null;
 return input.isCorrect
  ?"Great listening. Review the transcript to connect the words you heard with their written form."
  :"Try the audio again at slow practice pace. Listen for the key words, then retry the question.";
}
