export type LessonLearningDirection="ml_to_en"|"en_to_ml";

/** Copy for moving from a completed lesson exercise into a contextual Gabroo conversation. */
export function getLessonGabrooHandoffCopy(direction:LessonLearningDirection){
 if(direction==="ml_to_en")return {
  reviewExercise:"ഗബ്രൂവിനൊപ്പം ഈ പരിശീലനം ആവർത്തിക്കുക →",
  reviewListening:"ഗബ്രൂവിനൊപ്പം കേൾവിപരിശീലനം പരിശോധിക്കുക →",
  reviewContext:"നിങ്ങളുടെ ഏറ്റവും പുതിയ ഉത്തരത്തെ അടിസ്ഥാനമാക്കി പഠിച്ച കാര്യം ഉറപ്പിക്കാൻ ഗബ്രൂ സഹായിക്കും.",
  practiseAgain:"ഈ പരിശീലനം വീണ്ടും ചെയ്യുക →",
  speakHeading:"ഗബ്രൂവിനൊപ്പം സംസാരിക്കുക",
  speakLink:"ഗബ്രൂവിനൊപ്പം സംസാരിച്ച് പരിശീലിക്കുക →",
  askLesson:"ഈ പാഠത്തെക്കുറിച്ച് ഗബ്രൂവിനോട് ചോദിക്കുക →",
  practiseExercise:"ഗബ്രൂവിനൊപ്പം ഈ പരിശീലനം ചെയ്യുക →",
  allComplete:"✓ പാഠത്തിലെ എല്ലാ പരിശീലനങ്ങളും പൂർത്തിയായി. നന്നായി ചെയ്തു!",
  transferHint:"ഇപ്പോൾ പഠിച്ചതിനെ പുതിയൊരു സംഭാഷണസാഹചര്യത്തിൽ ഉപയോഗിച്ച് നോക്കൂ.",
  transferLink:"പുതിയ സാഹചര്യത്തിൽ ഈ പാഠം ഗബ്രൂവിനൊപ്പം പരിശീലിക്കുക →",
  exerciseProgress:(done:number,total:number)=>`${done} / ${total} പരിശീലനങ്ങൾ പൂർത്തിയായി · അടുത്തത് തുറക്കാൻ ഓരോന്നും ശരിയായി പൂർത്തിയാക്കുക.`,
  completionGate:"പാഠം പൂർത്തിയാക്കാൻ എല്ലാ പരിശീലനങ്ങൾക്കും ശരിയായ ഉത്തരം നൽകുക."
 };
 return {
  reviewExercise:"Review this exercise with Gabroo →",
  reviewListening:"Review listening with Gabroo →",
  reviewContext:"Gabroo can use your latest checked attempt to help you reinforce what you learned.",
  practiseAgain:"Practise this exercise again →",
  speakHeading:"Speak with Gabroo",
  speakLink:"Practise speaking with Gabroo →",
  askLesson:"Ask Gabroo about this lesson →",
  practiseExercise:"Practise this exercise with Gabroo →",
  allComplete:"✓ All lesson exercises completed. Great work!",
  transferHint:"Take the next step: use what you learned in a fresh conversation, not just the exercise examples.",
  transferLink:"Practise this lesson in a new situation with Gabroo →",
  exerciseProgress:(done:number,total:number)=>`${done} of ${total} exercises completed · Finish each one to unlock the next.`,
  completionGate:"Complete every exercise correctly to unlock lesson completion."
 };
}
