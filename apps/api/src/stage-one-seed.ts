import {z} from "zod";

const hasMalayalam=(value:string)=>/[\u0D00-\u0D7F]/u.test(value);
const seedExerciseSchema=z.object({
 prompt:z.string().trim().min(1),
 answers:z.array(z.string().trim().min(1)).min(1),
 accepted_answers:z.array(z.string().trim().min(1)).optional(),
 hint:z.string().optional(),
 feedback:z.string().optional(),
 stage_one_domain:z.enum(["functional_vocabulary","grammar_and_patterns","sentence_construction"])
});
const seedItemSchema=z.object({
 id:z.string().regex(/^[a-z0-9._-]{1,100}$/i),
 version:z.string().min(1),
 type:z.literal("lesson"),
 title:z.string().trim().min(1),
 summary:z.string().trim().min(1),
 locale:z.string().min(2),
 language_pair:z.tuple([z.literal("ml"),z.literal("en")]),
 stage:z.literal(1),
 difficulty:z.string().min(1),
 skills:z.array(z.string().min(1)).min(1),
 topic_tags:z.array(z.string().min(1)).min(1),
 age_suitability:z.array(z.string().min(1)).min(1),
 learning_objectives:z.array(z.string().min(1)).min(1),
 prerequisites:z.array(z.string()),
 body:z.object({
  explanation_ml:z.string().min(1),
  explanation_en:z.string().min(1),
  examples:z.array(z.object({en:z.string().min(1),ml:z.string().min(1)})).min(1),
  vocabulary:z.array(z.object({en:z.string().trim().min(1).refine(value=>/[A-Za-z]/u.test(value),"must contain an English term"),ml:z.string().trim().min(1).refine(hasMalayalam,"must contain a Malayalam meaning"),example:z.string().trim().min(1).refine(value=>/[A-Za-z]/u.test(value),"must contain an English example"),example_ml:z.string().trim().min(1).refine(hasMalayalam,"must contain a Malayalam example translation")})).min(3).max(12),
  teaching_points:z.array(z.object({prompt_ml:z.string().trim().min(1).refine(hasMalayalam,"must contain Malayalam-script text"),target_en:z.string().trim().min(1).refine(value=>/[A-Za-z]/u.test(value),"must contain English text"),accepted_alternatives:z.array(z.string().trim().min(1)),note_ml:z.string().trim().min(1).refine(hasMalayalam,"must contain a Malayalam-script teaching note")})).min(2),
  guided_practice:z.array(seedExerciseSchema).min(1),
  speaking_prompt:z.string().min(1),
  speaking_sentence_frame:z.string().min(1),
  quick_check:z.object({prompt:z.string().min(1),reference_answer:z.string().min(1)}),
  listening_activity:z.object({id:z.string().regex(/^[a-z0-9_-]{1,64}$/i),title:z.string().min(1),instruction:z.string().min(1),turns:z.array(z.object({speaker:z.string().min(1),target:z.string().min(1),support:z.string().optional()})).min(2).max(30),comprehension:z.array(z.object({id:z.string().min(1),prompt:z.string().min(1),accepted_meanings:z.array(z.string().min(1)).min(1)})).max(8),speaking_prompt:z.string().min(1),speaking_sentence_frame:z.string().min(1)}).optional()
 }),
 editorial:z.object({author:z.string().optional(),source_notes:z.string().optional(),review_status:z.literal("pending"),reviewer_roles:z.array(z.string()).min(1)}),
 status:z.literal("draft")
});
export const stageOneSeedSchema=z.object({
 schema_version:z.literal("1.0"),
 locale:z.literal("ml-IN"),
 language_pair:z.tuple([z.literal("ml"),z.literal("en")]),
 content_id:z.string().min(1),
 version:z.string().min(1),
 correction_policy:z.record(z.string(),z.unknown()),
 items:z.array(seedItemSchema).min(1)
});
export type StageOneSeed=z.infer<typeof stageOneSeedSchema>;
export type StageOneSeedItem=z.infer<typeof seedItemSchema>;

export function mapStageOneSeedItem(item:StageOneSeedItem){
 const examples=item.body.teaching_points?.length
  ?item.body.teaching_points.map(point=>({target:point.target_en,support:point.prompt_ml,note:point.note_ml,...(point.accepted_alternatives.length?{alternatives:point.accepted_alternatives}:{})}))
  :item.body.examples.map(example=>({target:example.en,support:example.ml}));
 const blocks=[
  {type:"text" as const,heading:"മലയാളത്തിൽ മനസ്സിലാക്കാം",body:item.body.explanation_ml},
  {type:"text" as const,heading:"Learning note",body:item.body.explanation_en},
  {type:"examples" as const,items:examples},
  ...(item.body.listening_activity?[
   {type:"listening" as const,id:item.body.listening_activity.id,title:item.body.listening_activity.title,instruction:item.body.listening_activity.instruction,turns:item.body.listening_activity.turns.map(turn=>({speaker:turn.speaker,target:turn.target,...(turn.support?{support:turn.support}:{})})),comprehension:item.body.listening_activity.comprehension.map(question=>({id:question.id,prompt:question.prompt})),speaking_prompt:item.body.listening_activity.speaking_prompt,speaking_sentence_frame:item.body.listening_activity.speaking_sentence_frame},
   ...item.body.listening_activity.comprehension.map((question,index)=>({
    type:"exercise" as const,
    id:(item.body.listening_activity!.id+"-"+question.id).replace(/[^a-z0-9_-]/gi,"-").slice(0,64),
    instruction:"Answer after listening. Use your own words; exact wording is not required.",
    prompt:question.prompt,
    response_type:"text" as const,
    accepted_answers:[...new Set(question.accepted_meanings)],
    correct_feedback:"ശരി! You understood the conversation.",
    incorrect_feedback:"Listen again and try to explain the meaning in your own words.",
    incorrect_feedback_category:"meaning" as const
   }))
  ]:[]),
  {type:"vocabulary" as const,items:item.body.vocabulary.map(entry=>({term:entry.en,meaning:entry.ml,example:entry.example,example_translation:entry.example_ml}))},
  ...item.body.guided_practice.map((exercise,index)=>({
   type:"exercise" as const,
   id:item.id.replace(/[^a-z0-9_-]/gi,"-")+"-"+String(index+1).padStart(2,"0"),
   instruction:"Translate the Malayalam sentence into English.",
   prompt:exercise.prompt,
   response_type:"text" as const,
   stage_one_domain:exercise.stage_one_domain,
   accepted_answers:[...new Set([...exercise.answers,...(exercise.accepted_answers??[])])],
   correct_feedback:exercise.feedback??"ശരി! നല്ല ശ്രമം.",
   incorrect_feedback:exercise.hint??"സാരമില്ല. സൂചന നോക്കി വീണ്ടും ശ്രമിക്കൂ.",
   incorrect_feedback_category:"other" as const
  })),
  {type:"text" as const,heading:"Speak with Gabroo",body:item.body.speaking_prompt+" "+item.body.speaking_sentence_frame},
  {type:"text" as const,heading:"Quick check",body:item.body.quick_check.prompt,reference_answer:item.body.quick_check.reference_answer}
 ];
 return {schema_version:1,content_version:item.version,source_content_id:item.id,authoring:{stage:item.stage,difficulty:item.difficulty,skills:item.skills,topic_tags:item.topic_tags,age_suitability:item.age_suitability,learning_objectives:item.learning_objectives,prerequisites:item.prerequisites,editorial:item.editorial,quick_check_reference_answer:item.body.quick_check.reference_answer},blocks};
}

export function canonicalJson(value:unknown):string{
 if(Array.isArray(value))return "["+value.map(canonicalJson).join(",")+"]";
 if(value&&typeof value==="object")return "{"+Object.entries(value as Record<string,unknown>).sort(([a],[b])=>a.localeCompare(b)).map(([key,val])=>JSON.stringify(key)+":"+canonicalJson(val)).join(",")+"}";
 return JSON.stringify(value) ?? "null";
}
