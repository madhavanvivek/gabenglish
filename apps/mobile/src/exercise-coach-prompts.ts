export type ExerciseCoachStage="hint"|"reasoning"|"correction"|"independent_retry";
export type ExerciseCoachPrompt={stage:ExerciseCoachStage;label:string;message:string;};
const basePrompts:ExerciseCoachPrompt[]=[
 {stage:"hint",label:"1 · Get a hint",message:"Give me one small hint for this exercise. Do not reveal the answer or complete it for me. Ask one guiding question that helps me think."},
 {stage:"reasoning",label:"2 · Explain my thinking",message:"I will explain how I am approaching this exercise. Listen to my reasoning first. Ask one question at a time and do not reveal the answer."},
 {stage:"correction",label:"3 · Understand a correction",message:"Help me understand the mistake in my reasoning or English. Explain the principle briefly, show a different simple example if useful, and let me work out this exercise myself. Do not give me its answer."},
 {stage:"independent_retry",label:"4 · Try independently",message:"I am ready to try the original exercise independently. Please do not provide an answer, choices, or a model response. Remind me to return to the lesson and submit my own attempt."}
];
export function getExerciseCoachPrompts(learningDirection:"ml_to_en"|"en_to_ml"):ExerciseCoachPrompt[]{
 const languageGuidance=learningDirection==="ml_to_en"
  ?" Explain hints and corrections briefly in Malayalam when helpful, while keeping practice examples and the learner's final attempt in English."
  :" Explain hints and corrections briefly in English, show Malayalam in its native script (optionally with readable romanisation), and keep the learner's final attempt in Malayalam.";
 const codeSwitchGuidance=" I may naturally mix Malayalam and English in one sentence. Understand the intended meaning and do not treat ordinary code-switching as an error. Correct only mistakes relevant to the language I am practising, preserve natural expressions in the other language, and never force every sentence into a single language.";
 const attemptFeedback=" Only after I share my own attempt, acknowledge one specific thing I did well, then choose at most one important correction. Explain it in one short sentence and show a natural improved version without changing my meaning. Ask exactly one simple, open follow-up question that encourages me to say more. Keep the reply concise and supportive. Do not invent errors or correct every small detail. If my attempt is already clear and correct, say so and ask the follow-up question without forcing a correction.";
 const stageGuidance:Record<ExerciseCoachStage,string>={
  hint:" Before I attempt the exercise, give only one small clue and one guiding question. Do not provide a sample answer, rewrite, or correction yet.",
  reasoning:" Before I finish explaining my thinking, listen and ask only one clarifying question at a time. Do not judge or correct an unfinished explanation.",
  correction:" Use the feedback approach only on work I have actually shared. Teach the principle with a different example, not the original exercise's answer.",
  independent_retry:" Let me submit my independent attempt first. Then use concise feedback, but never reveal the original exercise's answer or provide a model response for it."
 };
 return basePrompts.map(prompt=>({...prompt,message:prompt.message+languageGuidance+codeSwitchGuidance+stageGuidance[prompt.stage]+attemptFeedback}));
}


export function getExerciseCoachUiCopy(direction:"ml_to_en"|"en_to_ml"){
 if(direction==="ml_to_en")return {
  title:"ഗബ്രൂ എങ്ങനെ സഹായിക്കണം?",revisionTitle:"ആവർത്തന പരിശീലനം",
  description:"നിങ്ങളുടെ വേഗത്തിൽ നാല് ഘട്ടങ്ങളിലൂടെ പരിശീലിക്കാം. ഓരോ നിർദ്ദേശവും തിരുത്താവുന്നതാണ്. വ്യായാമത്തിന്റെ ഉത്തരം ഗബ്രൂ നേരിട്ട് നൽകില്ല.",
  revisionDescription:"ഒരു സൂചന ചോദിക്കാം, നിങ്ങളുടെ ചിന്ത വിശദീകരിക്കാം, അല്ലെങ്കിൽ പുതിയ ഉദാഹരണം ആവശ്യപ്പെടാം. ഇവ തിരുത്താവുന്ന നിർദ്ദേശങ്ങളാണ്; നിങ്ങളുടെ ഉത്തരം സ്വയം സമർപ്പിക്കുകയോ പഴയ പാഠചരിത്രത്തിൽ ചേർക്കുകയോ ചെയ്യില്ല.",
  stages:["1 · ഒരു സൂചന നേടുക","2 · എന്റെ ചിന്ത വിശദീകരിക്കുക","3 · തിരുത്തൽ മനസ്സിലാക്കുക","4 · സ്വയം വീണ്ടും ശ്രമിക്കുക"]
 };
 return {
  title:"HOW WOULD YOU LIKE GABROO TO HELP?",revisionTitle:"REVISION COACHING",
  description:"Work through four small stages at your pace. Each prompt is editable; Gabroo guides you without answering the exercise for you.",
  revisionDescription:"Ask for a hint, explain your reasoning, or request a fresh example. These prompts are editable; your revision answer is not automatically submitted or added to the original lesson history.",
  stages:["1 · Get a hint","2 · Explain my thinking","3 · Understand a correction","4 · Try independently"]
 };
}

export function getGabrooConversationUiCopy(direction:"ml_to_en"|"en_to_ml"){
 if(direction==="ml_to_en")return {
  conversationStyle:"സംഭാഷണ രീതി",sendMessage:"സന്ദേശം അയയ്ക്കുക",greeting:"ഹായ്! ഞാൻ ഗബ്രൂ.",listen:"കേൾക്കുക · ഉപകരണ ശബ്ദം",stopSpeaking:"സംസാരം നിർത്തുക",
  modeLabels:{free_flow:"സ്വതന്ത്ര സംഭാഷണം",gentle_correction:"സൗമ്യമായ തിരുത്തൽ",detailed_correction:"വിശദമായ തിരുത്തൽ",topic_practice:"വിഷയ പരിശീലനം",role_play:"അഭിനയ സംഭാഷണം",vocabulary_building:"പദസമ്പത്ത്",confidence_practice:"ആത്മവിശ്വാസ പരിശീലനം"}
 };
 return {
  conversationStyle:"Conversation style",sendMessage:"Send message",greeting:"Hi! Gabroo here.",listen:"Listen · device voice",stopSpeaking:"Stop speaking",
  modeLabels:{free_flow:"Free flow",gentle_correction:"Gentle correction",detailed_correction:"Detailed correction",topic_practice:"Topic practice",role_play:"Role-play",vocabulary_building:"Vocabulary",confidence_practice:"Confidence"}
 };
}
