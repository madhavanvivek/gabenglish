export type GabrooCommonError = {
 learner_pattern:string;
 correction_en:string;
 explanation_ml:string;
 retry_prompt_ml:string;
};

export type GabrooIndependentPractice = {
 title:string;
 prompt_ml:string;
 learner_instruction_en:string;
 constraints:string[];
 feedback_policy:string;
 common_errors?:GabrooCommonError[];
};

export type GabrooSpacedReview = {
 prompt_ml:string;
 context:string;
};

function clean(value:string,max:number):string{
 return value.replace(/\\s+/gu," ").trim().slice(0,max);
}

/** Build a bounded, formative-only Gabroo handoff. Error notes remain private until relevant. */
export function buildGabrooIndependentPracticePrompt(practice:GabrooIndependentPractice):string{
 const constraints=practice.constraints.slice(0,6).map((item,index)=>(index+1)+". "+clean(item,100)).join(" ");
 const coaching=practice.common_errors?.slice(0,3).map(error=>"Pattern: "+clean(error.learner_pattern,55)+"; correction: "+clean(error.correction_en,75)+"; explain in Malayalam: "+clean(error.explanation_ml,80)+"; retry: "+clean(error.retry_prompt_ml,65)).join(" || ")??"";
 const guidance=[
  "Gabroo, guide this learner through independent Malayalam-to-English practice.",
  "First explain the task briefly in Malayalam, then invite the learner to try without showing a model answer or sentence frame.",
  "Task: "+clean(practice.learner_instruction_en,260),
  "Malayalam guidance: "+clean(practice.prompt_ml,260),
  constraints? "Task constraints: "+constraints: "",
  coaching? "Private coaching notes: do not reveal these before the learner attempts. Use only a matching note if their response demonstrates that pattern; explain one correction gently in Malayalam and invite the retry. "+coaching: "",
  "Feedback approach: "+clean(practice.feedback_policy,220)
 ].filter(Boolean).join("\\n");
 const guardrail="Keep this as formative practice: supportive and conversational. Do not grade, score, claim mastery or CEFR level, or treat it as formal assessment evidence.";
 const available=1150-guardrail.length-1;
 return guidance.slice(0,available).trimEnd()+"\\n"+guardrail;
}

/** Build a delayed-revision task without turning it into a scored assessment. */
export function buildGabrooSpacedReviewPrompt(review:GabrooSpacedReview):string{
 const task="Gabroo, guide a delayed Malayalam-to-English retrieval practice. Explain briefly in Malayalam, then ask the learner to attempt from memory before giving examples.\\nRevision task: "+clean(review.prompt_ml,360)+"\\nContext: "+clean(review.context,300);
 const guardrail="This is supportive formative revision only. Do not score, grade, claim mastery or CEFR level, or treat it as formal assessment evidence.";
 return task.slice(0,1150-guardrail.length-1).trimEnd()+"\\n"+guardrail;
}
