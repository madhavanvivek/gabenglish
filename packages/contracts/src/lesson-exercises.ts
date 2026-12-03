import {z} from "zod";

export const incorrectFeedbackCategorySchema=z.enum(["grammar","vocabulary","spelling","meaning","word_order","other"]);
export type IncorrectFeedbackCategory=z.infer<typeof incorrectFeedbackCategorySchema>;

export const authoredChoiceExerciseSchema=z.object({
 type:z.literal("exercise"),id:z.string().regex(/^[a-z0-9_-]{1,64}$/i),
 instruction:z.string().trim().min(1).max(500),prompt:z.string().trim().min(1).max(1000),
 response_type:z.literal("single_choice"),
 options:z.array(z.object({id:z.string().regex(/^[a-z0-9_-]{1,32}$/i),label:z.string().trim().min(1).max(300)})).min(2).max(8),
 correct_option_id:z.string().regex(/^[a-z0-9_-]{1,32}$/i),
 correct_feedback:z.string().trim().max(1000).optional(),incorrect_feedback:z.string().trim().max(1000).optional(),incorrect_feedback_category:incorrectFeedbackCategorySchema.optional(),incorrect_feedback_category:incorrectFeedbackCategorySchema.optional()
}).superRefine((value,ctx)=>{
 if(!value.options.some(option=>option.id===value.correct_option_id))ctx.addIssue({code:z.ZodIssueCode.custom,path:["correct_option_id"],message:"Correct option must be one of the exercise options."});
 if(new Set(value.options.map(option=>option.id)).size!==value.options.length)ctx.addIssue({code:z.ZodIssueCode.custom,path:["options"],message:"Exercise option IDs must be unique."});
});
export const authoredTextExerciseSchema=z.object({
 type:z.literal("exercise"),id:z.string().regex(/^[a-z0-9_-]{1,64}$/i),
 instruction:z.string().trim().min(1).max(500),prompt:z.string().trim().min(1).max(1000),
 response_type:z.literal("text"),accepted_answers:z.array(z.string().trim().min(1).max(500)).min(1).max(30),
 correct_feedback:z.string().trim().max(1000).optional(),incorrect_feedback:z.string().trim().max(1000).optional()
}).superRefine((value,ctx)=>{
 const normalized=value.accepted_answers.map(normaliseTextAnswer);
 if(new Set(normalized).size!==normalized.length)ctx.addIssue({code:z.ZodIssueCode.custom,path:["accepted_answers"],message:"Accepted answers must be unique after answer normalisation."});
});
export const authoredExerciseSchema=z.union([authoredChoiceExerciseSchema,authoredTextExerciseSchema]);
export type AuthoredExercise=z.infer<typeof authoredExerciseSchema>;

function normaliseTextAnswer(value:string):string{
 return value.normalize("NFKC")
  .replace(/[’‘‛＇]/gu,"'")
  .replace(/[‐‑‒–—―]/gu,"-")
  .trim()
  .toLocaleLowerCase("en")
  .replace(/\s+/gu," ")
  .replace(/[.!?。！？]+$/u,"")
  .trim();
}

export function evaluateAuthoredExercise(input:unknown,response:unknown):{correct:boolean;feedback:string;feedback_category?:IncorrectFeedbackCategory}|null{
 const parsed=authoredExerciseSchema.safeParse(input);
 if(!parsed.success||typeof response!=="string")return null;
 const exercise=parsed.data;
 const submitted=response.trim();
 if(!submitted||submitted.length>2000)return null;
 const correct=exercise.response_type==="single_choice"
  ?exercise.options.some(option=>option.id===submitted)&&submitted===exercise.correct_option_id
  :exercise.accepted_answers.some(answer=>normaliseTextAnswer(answer)===normaliseTextAnswer(submitted));
 if(exercise.response_type==="single_choice"&&!exercise.options.some(option=>option.id===submitted))return null;
 return {correct,feedback:correct?(exercise.correct_feedback??"Good work. Your answer is correct."):(exercise.incorrect_feedback??"Not quite. Review the lesson and try again."),...(!correct&&exercise.incorrect_feedback_category?{feedback_category:exercise.incorrect_feedback_category}:{})};
}
