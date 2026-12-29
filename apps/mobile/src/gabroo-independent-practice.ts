export type GabrooIndependentPractice = {
 title:string;
 prompt_ml:string;
 learner_instruction_en:string;
 constraints:string[];
 feedback_policy:string;
};

export type GabrooSpacedReview = {
 title?:string;
 prompt_ml:string;
 context:string;
};

function clean(value:string,max:number):string{
 return value.replace(/\s+/gu," ").trim().slice(0,max);
}

/** Build a bounded, formative-only Gabroo handoff. Error notes remain private until relevant. */
export function buildGabrooIndependentPracticePrompt(practice:GabrooIndependentPractice):string{
 const constraints=practice.constraints
  .map(item=>clean(item,100))
  .filter(Boolean)
  .slice(0,6)
  .map((item,index)=>(index+1)+". "+item)
  .join(" ");
 const guidance=[
  "Gabroo, guide this learner through independent Malayalam-to-English practice.",
  "Lesson task: "+clean(practice.title,100),
  "First explain the task briefly in Malayalam, then invite the learner to try without showing a model answer or sentence frame.",
  "Task: "+clean(practice.learner_instruction_en,260),
  "Malayalam guidance: "+clean(practice.prompt_ml,260),
  constraints? "Task constraints: "+constraints: "",
  "Feedback approach: "+clean(practice.feedback_policy,220)
 ].filter(Boolean).join("\n");
 const guardrail="Keep this as formative practice: supportive and conversational. Do not grade, score, claim mastery or CEFR level, or treat it as formal assessment evidence.";
 const available=1150-guardrail.length-1;
 return guidance.slice(0,available).trimEnd()+"\n"+guardrail;
}

/** Build a delayed-revision task without turning it into a scored assessment. */
export function buildGabrooSpacedReviewPrompt(review:GabrooSpacedReview):string{
 const task=[
  "Gabroo, guide a delayed Malayalam-to-English retrieval practice.",
  review.title? "Lesson task: "+clean(review.title,100):"",
  "Explain briefly in Malayalam, then ask the learner to attempt from memory before giving examples.",
  "Revision task: "+clean(review.prompt_ml,360),
  "Context: "+clean(review.context,300)
 ].filter(Boolean).join("\n");
 const guardrail="This is supportive formative revision only. Do not score, grade, claim mastery or CEFR level, or treat it as formal assessment evidence.";
 return task.slice(0,1150-guardrail.length-1).trimEnd()+"\n"+guardrail;
}


/** Hand off listening practice without exposing the transcript or answer key. */
export function buildGabrooListeningPracticePrompt(input:{title:string;instruction:string;questionPrompt?:string|null}):string{
 const task=[
  "Gabroo, help the learner practise understanding this Malayalam-to-English listening activity.",
  "Listening activity: "+clean(input.title,100),
  "Learner instruction: "+clean(input.instruction,260),
  input.questionPrompt? "Linked comprehension question: "+clean(input.questionPrompt,240):"",
  "Ask the learner to explain in their own English what they understood. Let them try before offering a small hint. If they struggle, guide them with one focused question at a time.",
  "Do not reveal, request or reconstruct the hidden transcript or answer key. Do not answer the linked comprehension question for the learner."
 ].filter(Boolean).join("\n");
 const guardrail="This is supportive speaking/listening practice only. Do not score, grade, claim mastery or CEFR level, or submit a lesson answer.";
 return task.slice(0,1150-guardrail.length-1).trimEnd()+"\n"+guardrail;
}
