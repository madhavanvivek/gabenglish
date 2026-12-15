export type ListeningAttemptFeedback={isListening:boolean;isCorrect:boolean;attemptNumber?:number};

/** Give listening learners a concrete next step without changing the scored answer. */
export function getListeningAttemptGuidance(input:ListeningAttemptFeedback):string|null{
 if(!input.isListening)return null;
 if(input.isCorrect)return "Great listening. Review the transcript to connect the words you heard with their written form.";
 const attemptNumber=Number.isSafeInteger(input.attemptNumber)&&input.attemptNumber!>0?input.attemptNumber!:1;
 return attemptNumber>=2
  ?"Let's review the transcript and the key detail you missed. Then try saying the answer aloud in your own words. You can replay the audio again without a penalty."
  :"Try the audio again at slow practice pace. Listen for the key words, then retry the question. A hint can help you focus on the relevant part.";
}
