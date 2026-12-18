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


/** Revision coaching recalls the skill, transfers it to a new context, then returns to an independent retry. */
export function getRevisionCoachPrompts(learningDirection:"ml_to_en"|"en_to_ml"):ExerciseCoachPrompt[]{
 const languageGuidance=learningDirection==="ml_to_en"
  ?" Explain hints and corrections briefly in Malayalam when helpful, while keeping practice examples and the learner's final attempt in English."
  :" Explain hints and corrections briefly in English, show Malayalam in its native script (optionally with readable romanisation), and keep the learner's final attempt in Malayalam.";
 const codeSwitchGuidance=" I may naturally mix Malayalam and English in one sentence. Understand the intended meaning and do not treat ordinary code-switching as an error. Correct only mistakes relevant to the language I am practising, preserve natural expressions in the other language, and never force every sentence into a single language.";
 const feedback=" After I share my own attempt, acknowledge one specific thing I did well, then choose at most one important correction. Explain it briefly and show a natural improved version without changing my meaning. Ask exactly one simple, open follow-up question. Do not invent errors or force a correction when my attempt is already clear and correct.";
 const prompts:ExerciseCoachPrompt[]=[
  {stage:"hint",label:"1 · Recall a small hint",message:"Help me remember the key idea behind the exercise. Give one small clue and ask one guiding question. Do not reveal the original exercise answer, provide a model response, or solve it for me."},
  {stage:"reasoning",label:"2 · Explain what I remember",message:"Ask me to explain how I would use the skill from this exercise. Listen first and ask one clarifying question at a time. Do not judge unfinished thinking or reveal the original answer."},
  {stage:"correction",label:"3 · Practise in a fresh situation",message:"Create one short, different everyday situation that uses the same language skill, but not the original exercise wording or answer. Let me make my own sentence first. Give a hint only if I ask; do not provide a model answer before my attempt."},
  {stage:"independent_retry",label:"4 · Retry independently",message:"Ask me to return to the lesson and retry the original exercise independently. Do not provide its answer, choices, translation, or a model response. Wait for my own attempt before giving feedback."}
 ];
 return prompts.map(prompt=>({...prompt,message:prompt.message+languageGuidance+codeSwitchGuidance+feedback}));
}
