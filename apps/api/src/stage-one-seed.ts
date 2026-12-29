import {z} from "zod";

const hasMalayalam=(value:string)=>/[\u0D00-\u0D7F]/u.test(value);
const normaliseQuickCheckAnswer=(value:string)=>value.normalize("NFKC").replace(/[’‘‛＇]/gu,"'").replace(/[‐‑‒–—―]/gu,"-").trim().toLocaleLowerCase("en").replace(/\s+/gu," ").replace(/[.!?。！？]+$/u,"").trim();
const seedExerciseSchema=z.object({
 prompt:z.string().trim().min(1).refine(hasMalayalam,"must contain a Malayalam-script learner prompt"),
 answers:z.array(z.string().trim().min(1).refine(value=>/[A-Za-z]/u.test(value),"must contain an English reference answer")).min(1),
 accepted_answers:z.array(z.string().trim().min(1).refine(value=>/[A-Za-z]/u.test(value),"must contain an English accepted answer")).optional(),
 hint:z.string().optional(),
 feedback:z.string().optional(),
 stage_one_domain:z.enum(["functional_vocabulary","grammar_and_patterns","sentence_construction"])
}).superRefine((value,ctx)=>{
 const answers=[...value.answers,...(value.accepted_answers??[])].map(normaliseQuickCheckAnswer);
 if(new Set(answers).size!==answers.length){
  ctx.addIssue({code:z.ZodIssueCode.custom,path:["accepted_answers"],message:"Guided-practice answers must be unique after answer normalisation."});
 }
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
  teaching_goal:z.string().trim().min(1).refine(value=>/[A-Za-z]/u.test(value),"must contain an English teaching goal").optional(),
  explanation_ml:z.string().trim().min(1).refine(hasMalayalam,"must contain Malayalam-script teaching text"),
  explanation_en:z.string().trim().min(1).refine(value=>/[A-Za-z]/u.test(value),"must contain English teaching text"),
  examples:z.array(z.object({en:z.string().trim().min(1).refine(value=>/[A-Za-z]/u.test(value),"must contain an English example"),ml:z.string().trim().min(1).refine(hasMalayalam,"must contain a Malayalam example translation")})).min(1),
  vocabulary:z.array(z.object({en:z.string().trim().min(1).refine(value=>/[A-Za-z]/u.test(value),"must contain an English term"),ml:z.string().trim().min(1).refine(hasMalayalam,"must contain a Malayalam meaning"),example:z.string().trim().min(1).refine(value=>/[A-Za-z]/u.test(value),"must contain an English example"),example_ml:z.string().trim().min(1).refine(hasMalayalam,"must contain a Malayalam example translation")})).min(3).max(12),
  teaching_points:z.array(z.object({prompt_ml:z.string().trim().min(1).refine(hasMalayalam,"must contain Malayalam-script text"),target_en:z.string().trim().min(1).refine(value=>/[A-Za-z]/u.test(value),"must contain English text"),accepted_alternatives:z.array(z.string().trim().min(1).refine(value=>/[A-Za-z]/u.test(value),"must contain an English accepted alternative")),note_ml:z.string().trim().min(1).refine(hasMalayalam,"must contain a Malayalam-script teaching note")})).min(2),
  guided_practice:z.array(seedExerciseSchema).min(1),
  speaking_prompt:z.string().trim().min(1).max(500),
  speaking_prompt_ml:z.string().trim().min(1).max(500).refine(hasMalayalam,"must contain Malayalam-script learner guidance"),
  speaking_sentence_frame:z.string().trim().min(1).max(500),
  speaking_completion_evidence:z.array(z.string().regex(/^[a-z][a-z0-9_]{2,63}$/)).min(1).max(8).superRefine((tags,ctx)=>{
   if(new Set(tags).size!==tags.length)ctx.addIssue({code:z.ZodIssueCode.custom,message:"Speaking completion evidence tags must be unique."});
  }),
  quick_check:z.object({prompt:z.string().min(1),reference_answer:z.string().trim().min(1).refine(value=>/[A-Za-z]/u.test(value),"must contain an English reference answer"),accepted_answers:z.array(z.string().trim().min(1).refine(value=>/[A-Za-z]/u.test(value),"must contain an English alternative answer")).optional()}).superRefine((value,ctx)=>{
   const answers=[value.reference_answer,...(value.accepted_answers??[])].map(normaliseQuickCheckAnswer);
   if(new Set(answers).size!==answers.length)ctx.addIssue({code:z.ZodIssueCode.custom,path:["accepted_answers"],message:"Quick-check answers must be unique after answer normalisation."});
  })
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
}).superRefine((seed,ctx)=>{
 const indexById=new Map<string,number>();
 seed.items.forEach((item,index)=>{
  const first=indexById.get(item.id);
  if(first!==undefined){
   ctx.addIssue({code:z.ZodIssueCode.custom,path:["items",index,"id"],message:`duplicate lesson id: ${item.id}`});
  }else indexById.set(item.id,index);
 });
 const edges=new Map<string,string[]>();
 seed.items.forEach((item,index)=>{
  const seen=new Set<string>();
  for(const prerequisite of item.prerequisites){
   if(seen.has(prerequisite)){
    ctx.addIssue({code:z.ZodIssueCode.custom,path:["items",index,"prerequisites"],message:`duplicate prerequisite: ${prerequisite}`});
    continue;
   }
   seen.add(prerequisite);
   if(!indexById.has(prerequisite)){
    ctx.addIssue({code:z.ZodIssueCode.custom,path:["items",index,"prerequisites"],message:`unknown prerequisite: ${prerequisite}`});
    continue;
   }
   if(prerequisite===item.id){
    ctx.addIssue({code:z.ZodIssueCode.custom,path:["items",index,"prerequisites"],message:"a lesson cannot require itself"});
    continue;
   }
  }
  edges.set(item.id,item.prerequisites.filter(id=>indexById.has(id)&&id!==item.id));
 });
 const state=new Map<string,0|1|2>();
 const visit=(id:string)=>{
  state.set(id,1);
  for(const prerequisite of edges.get(id)??[]){
   const nextState=state.get(prerequisite)??0;
   if(nextState===1){
    const index=indexById.get(id);
    if(index!==undefined)ctx.addIssue({code:z.ZodIssueCode.custom,path:["items",index,"prerequisites"],message:`prerequisite cycle detected through ${prerequisite}`});
   }else if(nextState===0)visit(prerequisite);
  }
  state.set(id,2);
 };
 for(const item of seed.items)if((state.get(item.id)??0)===0)visit(item.id);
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
  {type:"speaking" as const,id:item.id.replace(/[^a-z0-9_-]/gi,"-")+"-speaking",title:"Speak with Gabroo",instruction:item.body.speaking_prompt_ml,prompt:item.body.speaking_prompt,sentence_frame:item.body.speaking_sentence_frame},
  {type:"text" as const,heading:"Quick check",body:item.body.quick_check.prompt,reference_answer:item.body.quick_check.reference_answer},
  {type:"exercise" as const,id:item.id.replace(/[^a-z0-9_-]/gi,"-")+"-quick-check",instruction:"നൽകിയിരിക്കുന്ന വാചകം വായിച്ച് ഇംഗ്ലീഷിൽ ഉത്തരം ടൈപ്പ് ചെയ്യൂ.",prompt:item.body.quick_check.prompt,response_type:"text" as const,accepted_answers:[...new Set([item.body.quick_check.reference_answer,...(item.body.quick_check.accepted_answers??[])])],correct_feedback:"ശരി! പഠിച്ച കാര്യങ്ങൾ നന്നായി ഉപയോഗിച്ചു.",incorrect_feedback:"സാരമില്ല. പാഠത്തിലെ ഉദാഹരണങ്ങൾ നോക്കി വീണ്ടും ശ്രമിക്കൂ.",incorrect_feedback_category:"other" as const}
 ];
 return {schema_version:1,content_version:item.version,source_content_id:item.id,authoring:{stage:item.stage,difficulty:item.difficulty,skills:item.skills,topic_tags:item.topic_tags,age_suitability:item.age_suitability,learning_objectives:item.learning_objectives,prerequisites:item.prerequisites,editorial:item.editorial,speaking_completion_evidence:item.body.speaking_completion_evidence,quick_check_reference_answer:item.body.quick_check.reference_answer},blocks};
}

export function canonicalJson(value:unknown):string{
 if(Array.isArray(value))return "["+value.map(canonicalJson).join(",")+"]";
 if(value&&typeof value==="object")return "{"+Object.entries(value as Record<string,unknown>).sort(([a],[b])=>a.localeCompare(b)).map(([key,val])=>JSON.stringify(key)+":"+canonicalJson(val)).join(",")+"}";
 return JSON.stringify(value) ?? "null";
}
