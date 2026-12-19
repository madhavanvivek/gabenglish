import {z} from "zod";

export const lessonTextBlockSchema=z.object({type:z.literal("text"),heading:z.string().trim().min(1).max(120).optional(),body:z.string().trim().min(1).max(4000)});
export const lessonVocabularyBlockSchema=z.object({type:z.literal("vocabulary"),items:z.array(z.object({term:z.string().trim().min(1).max(120),meaning:z.string().trim().min(1).max(240),pronunciation:z.string().trim().max(120).optional(),example:z.string().trim().max(500).optional(),example_translation:z.string().trim().max(500).optional()})).min(1).max(30)});
export const lessonExampleBlockSchema=z.object({type:z.literal("examples"),items:z.array(z.object({target:z.string().trim().min(1).max(500),support:z.string().trim().max(500).optional(),note:z.string().trim().max(500).optional(),alternatives:z.array(z.string().trim().min(1).max(500)).max(8).optional()})).min(1).max(20)});
export const lessonSpeakingBlockSchema=z.object({type:z.literal("speaking"),id:z.string().regex(/^[a-z0-9_-]{1,64}$/i),title:z.string().trim().min(1).max(120),instruction:z.string().trim().min(1).max(500).refine(value=>/[ഀ-ൿ]/u.test(value),"Speaking instructions must contain Malayalam-script guidance."),prompt:z.string().trim().min(1).max(500),sentence_frame:z.string().trim().min(1).max(500)});
const listeningAudioUrlSchema=z.string().url().refine(value=>{
 try{
  const parsed=new URL(value);
  return parsed.protocol==="https:"&&Boolean(parsed.hostname)&&parsed.pathname!=="/"&&!parsed.username&&!parsed.password&&!parsed.search&&!parsed.hash;
 }catch{return false;}
},"Listening audio must use a durable HTTPS object URL without credentials, query parameters or fragments.");
export const lessonListeningBlockSchema=z.object({
 type:z.literal("listening"),
 id:z.string().regex(/^[a-z0-9_-]{1,64}$/i),
 title:z.string().trim().min(1).max(120),
 instruction:z.string().trim().min(1).max(500),
 audio_url:listeningAudioUrlSchema.optional(),
 audio_profiles:z.object({
  slow_clear:listeningAudioUrlSchema,
  natural_paced:listeningAudioUrlSchema
 }).optional(),
 transcript_policy:z.literal("hide_until_first_attempt")
}).superRefine((value,ctx)=>{
 if(!value.audio_url&&!value.audio_profiles)ctx.addIssue({code:z.ZodIssueCode.custom,path:["audio_profiles"],message:"Listening activities require a legacy audio URL or both reviewed playback profile URLs."});
 if(value.audio_profiles&&value.audio_profiles.slow_clear===value.audio_profiles.natural_paced)ctx.addIssue({code:z.ZodIssueCode.custom,path:["audio_profiles"],message:"Slow-clear and natural-paced profiles must reference separate recordings."});
});
export const lessonExerciseBlockSchema=z.object({type:z.literal("exercise"),id:z.string().regex(/^[a-z0-9_-]{1,64}$/i),instruction:z.string().trim().min(1).max(500),prompt:z.string().trim().min(1).max(1000),response_type:z.enum(["text","single_choice"]),listening_activity_id:z.string().regex(/^[a-z0-9_-]{1,64}$/i).optional(),stage_one_domain:z.enum(["functional_vocabulary","grammar_and_patterns","sentence_construction"]).optional(),options:z.array(z.object({id:z.string().regex(/^[a-z0-9_-]{1,32}$/i),label:z.string().trim().min(1).max(300)})).max(8).optional()}).superRefine((value,ctx)=>{
 if(value.response_type==="single_choice"&&(!value.options||value.options.length<2))ctx.addIssue({code:z.ZodIssueCode.custom,path:["options"],message:"Choice exercises require at least two options."});
 if(value.response_type==="text"&&value.options!==undefined)ctx.addIssue({code:z.ZodIssueCode.custom,path:["options"],message:"Text exercises cannot include choice options."});
});
export const lessonContentBlockSchema=z.union([lessonTextBlockSchema,lessonVocabularyBlockSchema,lessonExampleBlockSchema,lessonSpeakingBlockSchema,lessonListeningBlockSchema,lessonExerciseBlockSchema]);
export const learnerLessonContentSchema=z.object({schema_version:z.literal(1),blocks:z.array(lessonContentBlockSchema).min(1).max(80)}).superRefine((content,ctx)=>{
 const ids=new Set<string>();
 const listeningIndexes=new Map(content.blocks.flatMap((block,index)=>block.type==="listening"?[[block.id,index] as const]:[]));
 for(const [index,block] of content.blocks.entries()){
  if(block.type!=="listening"&&block.type!=="exercise"&&block.type!=="speaking")continue;
  if(ids.has(block.id))ctx.addIssue({code:z.ZodIssueCode.custom,path:["blocks",index,"id"],message:"Lesson block IDs must be unique."});
  ids.add(block.id);
  if(block.type==="exercise"&&block.listening_activity_id){
   const listeningIndex=listeningIndexes.get(block.listening_activity_id);
   if(listeningIndex===undefined)ctx.addIssue({code:z.ZodIssueCode.custom,path:["blocks",index,"listening_activity_id"],message:"Listening exercise must reference a listening activity in the same lesson."});
   else if(listeningIndex>=index)ctx.addIssue({code:z.ZodIssueCode.custom,path:["blocks",index,"listening_activity_id"],message:"Listening activity must appear before its comprehension exercise."});
   if(block.response_type!=="single_choice")ctx.addIssue({code:z.ZodIssueCode.custom,path:["blocks",index,"response_type"],message:"Listening comprehension exercises must use single-choice responses."});
  }
 }
});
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
