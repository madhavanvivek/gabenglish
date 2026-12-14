import {projectLearnerLessonContent} from "@gabenglish/contracts";

export type GabrooLearningDirection="ml_to_en"|"en_to_ml";
export type GabrooCurriculumContextItem={
 lessonId:string;
 slug:string;
 title:string;
 version:number;
 stage:1|2|3|4|5;
 learningDirection:GabrooLearningDirection;
 content:NonNullable<ReturnType<typeof projectLearnerLessonContent>>;
 /** Up to three target-language examples/terms from approved learner-facing blocks only. */
 roleplayFocusLanguage:"en"|"ml";
 roleplayFocus:string[];
};

export type GabrooCurriculumCandidate={
 lesson_id:unknown;
 slug:unknown;
 title:unknown;
 version_number:unknown;
 stage:unknown;
 learning_direction:unknown;
 lesson_status:unknown;
 course_status:unknown;
 version_status:unknown;
 educator_review_status:unknown;
 content:unknown;
};

/** Select a tiny, deterministic role-play focus from approved learner-facing examples and vocabulary. */
export function buildGabrooLessonRoleplayFocus(content:NonNullable<ReturnType<typeof projectLearnerLessonContent>>,learningDirection:GabrooLearningDirection):string[]{
 const candidates:string[]=[];
 for(const block of content.blocks){
  if(block.type==="examples")candidates.push(...block.items.map(item=>item.target));
 }
 for(const block of content.blocks){
  if(block.type==="vocabulary")candidates.push(...block.items.map(item=>item.term));
 }
 const seen=new Set<string>();
 const focus:string[]=[];
 for(const candidate of candidates){
  const normalized=candidate.normalize("NFKC").trim().replace(/\s+/gu," ");
  const hasLatin=/\p{Script=Latin}/u.test(normalized);
  const hasMalayalam=/\p{Script=Malayalam}/u.test(normalized);
  // Role-play anchors must use the learner's target script; mixed-script and
  // support-language entries remain lesson content, not target-language prompts.
  if(learningDirection==="ml_to_en"?!hasLatin||hasMalayalam:!hasMalayalam||hasLatin)continue;
  // Limit Unicode code points, not UTF-16 code units, so emoji and other
  // supplementary characters are never cut in half at the provider boundary.
  const phrase=Array.from(normalized).slice(0,240).join("");
  const key=phrase.toLocaleLowerCase("en");
  if(!phrase||seen.has(key))continue;
  seen.add(key);
  focus.push(phrase);
  if(focus.length===3)break;
 }
 return focus;
}

/**
 * Fail-closed projection for model context. SQL retrieval is already restricted
 * to published, educator-approved rows; this second gate protects the provider
 * boundary if a future query or fixture accidentally supplies draft material.
 */
export function buildGabrooCurriculumContext(
 rows:readonly GabrooCurriculumCandidate[],
 learningDirection:GabrooLearningDirection,
 maxItems=3
):GabrooCurriculumContextItem[]{
 const limit=Number.isInteger(maxItems)?Math.max(0,Math.min(6,maxItems)):3;
 if(limit===0)return [];
 const selected:GabrooCurriculumContextItem[]=[];
 const seen=new Set<string>();
 for(const row of rows){
  if(row.lesson_status!=="published"||row.course_status!=="published"||
     row.version_status!=="published"||row.educator_review_status!=="approved"||
     row.learning_direction!==learningDirection)continue;
  if(typeof row.lesson_id!=="string"||!row.lesson_id||seen.has(row.lesson_id))continue;
  if(typeof row.slug!=="string"||!row.slug||typeof row.title!=="string"||!row.title)continue;
  if(!Number.isInteger(row.version_number)||Number(row.version_number)<1)continue;
  if(!Number.isInteger(row.stage)||Number(row.stage)<1||Number(row.stage)>5)continue;
  const content=projectLearnerLessonContent(row.content);
  if(!content)continue;
  selected.push({
   lessonId:row.lesson_id,
   slug:row.slug.slice(0,120),
   title:row.title.slice(0,160),
   version:Number(row.version_number),
   stage:Number(row.stage) as 1|2|3|4|5,
   learningDirection,
   content,
   roleplayFocusLanguage:learningDirection==="ml_to_en"?"en":"ml",
   roleplayFocus:buildGabrooLessonRoleplayFocus(content,learningDirection)
  });
  seen.add(row.lesson_id);
  if(selected.length>=limit)break;
 }
 return selected;
}


/** Keep lesson-linked role-play bound to its explicit learner selection. */
export function selectGabrooRoleplayCurriculumContext(
 context:readonly GabrooCurriculumContextItem[],
 selectedLessonId:string|null
):GabrooCurriculumContextItem[]{
 if(selectedLessonId){
  const selected=context.find(item=>item.lessonId===selectedLessonId);
  return selected?[selected]:[];
 }
 return context.slice(0,1);
}
