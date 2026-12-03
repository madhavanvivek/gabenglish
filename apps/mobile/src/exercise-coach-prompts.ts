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
 return basePrompts.map(prompt=>({...prompt,message:prompt.message+languageGuidance}));
}
