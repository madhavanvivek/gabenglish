import {z} from "zod";

export const lessonTextBlockSchema=z.object({type:z.literal("text"),heading:z.string().trim().min(1).max(120).optional(),body:z.string().trim().min(1).max(4000)});
export const lessonVocabularyBlockSchema=z.object({type:z.literal("vocabulary"),items:z.array(z.object({term:z.string().trim().min(1).max(120),meaning:z.string().trim().min(1).max(240),pronunciation:z.string().trim().max(120).optional(),example:z.string().trim().max(500).optional(),example_translation:z.string().trim().max(500).optional()})).min(1).max(30)});
export const lessonExampleBlockSchema=z.object({type:z.literal("examples"),items:z.array(z.object({target:z.string().trim().min(1).max(500),support:z.string().trim().max(500).optional(),note:z.string().trim().max(500).optional(),alternatives:z.array(z.string().trim().min(1).max(500)).max(8).optional()})).min(1).max(20)});
export const lessonListeningBlockSchema=z.object({type:z.literal("listening"),id:z.string().regex(/^[a-z0-9_-]{1,64}$/i),title:z.string().trim().min(1).max(160),instruction:z.string().trim().min(1).max(500),turns:z.array(z.object({speaker:z.string().trim().min(1).max(80),target:z.string().trim().min(1).max(500),support:z.string().trim().max(500).optional()})).min(2).max(30),comprehension:z.array(z.object({id:z.string().regex(/^[a-z0-9_-]{1,64}$/i),prompt:z.string().trim().min(1).max(500)})).max(8).default([]),speaking_prompt:z.string().trim().max(800).optional(),speaking_sentence_frame:z.string().trim().max(300).optional()});
export const lessonExerciseBlockSchema=z.object({type:z.literal("exercise"),id:z.string().regex(/^[a-z0-9_-]{1,64}$/i),instruction:z.string().trim().min(1).max(500),prompt:z.string().trim().min(1).max(1000),response_type:z.enum(["text","single_choice"]),stage_one_domain:z.enum(["functional_vocabulary","grammar_and_patterns","sentence_construction"]).optional(),options:z.array(z.object({id:z.string().regex(/^[a-z0-9_-]{1,32}$/i),label:z.string().trim().min(1).max(300)})).max(8).optional()}).superRefine((value,ctx)=>{
 if(value.response_type==="single_choice"&&(!value.options||value.options.length<2))ctx.addIssue({code:z.ZodIssueCode.custom,path:["options"],message:"Choice exercises require at least two options."});
 if(value.response_type==="text"&&value.options!==undefined)ctx.addIssue({code:z.ZodIssueCode.custom,path:["options"],message:"Text exercises cannot include choice options."});
});
export const lessonContentBlockSchema=z.union([lessonTextBlockSchema,lessonVocabularyBlockSchema,lessonExampleBlockSchema,lessonListeningBlockSchema,lessonExerciseBlockSchema]);
export const learnerLessonContentSchema=z.object({schema_version:z.literal(1),blocks:z.array(lessonContentBlockSchema).min(1).max(80)});
export type LearnerLessonContent=z.infer<typeof learnerLessonContentSchema>;

/** Parse and project learner-safe content; authoring-only fields never pass through. */
export function projectLearnerLessonContent(input:unknown):LearnerLessonContent|null{
 const parsed=learnerLessonContentSchema.safeParse(input);
 if(!parsed.success)return null;
 return {...parsed.data,blocks:parsed.data.blocks.map(block=>{
  if(block.type!=="exercise")return block;
  const {stage_one_domain:_assessmentDomain,...learnerBlock}=block;
  return learnerBlock;
 })};
}
