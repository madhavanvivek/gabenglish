export type GabrooIndependentPractice = {
 title:string;
 prompt_ml:string;
 learner_instruction_en:string;
 constraints:string[];
 feedback_policy:string;
};

function clean(value:string,max:number):string{
 return value.replace(/\\s+/gu," ").trim().slice(0,max);
}

/** Build a bounded, formative-only Gabroo handoff. No answer key or assessment evidence is included. */
export function buildGabrooIndependentPracticePrompt(practice:GabrooIndependentPractice):string{
 const constraints=practice.constraints.slice(0,6).map((item,index)=>`${index+1}. ${clean(item,150)}`).join(" ");
 const guidance=[
  "Gabroo, guide this learner through independent Malayalam-to-English practice.",
  "First explain the task briefly in Malayalam, then invite the learner to try without showing a model answer or sentence frame.",
  `Task: ${clean(practice.learner_instruction_en,320)}`,
  `Malayalam guidance: ${clean(practice.prompt_ml,320)}`,
  constraints? `Task constraints: ${constraints}`: "",
  `Feedback approach: ${clean(practice.feedback_policy,320)}`
 ].filter(Boolean).join("\\n");
 // Keep the non-assessment guardrail intact even when authored text is unusually long.
 const guardrail="Keep this as formative practice: supportive and conversational. Do not grade, score, claim mastery or CEFR level, or treat it as formal assessment evidence.";
 const available=1150-guardrail.length-1;
 return `${guidance.slice(0,available).trimEnd()}\\n${guardrail}`;
}
