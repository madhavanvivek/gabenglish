import {projectLearnerLessonContent} from "@gabenglish/contracts";

export type GabrooLearningDirection="ml_to_en"|"en_to_ml";
export type GabrooTutorCoachingError={learner_pattern:string;correction_en:string;explanation_ml:string;retry_prompt_ml:string};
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
 /** Private educator-authored speaking objectives; never projected into learner content or treated as scored evidence. */
 speakingCompletionEvidence?:string[];
 /** Server-only correction hints; never included in learner-facing content. */
 tutorCoaching?:{commonErrors:GabrooTutorCoachingError[]}|null;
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

function readSpeakingCompletionEvidence(input:unknown):string[]{
 if(!input||typeof input!=="object"||Array.isArray(input))return [];
 const authoring=(input as Record<string,unknown>).authoring;
 if(!authoring||typeof authoring!=="object"||Array.isArray(authoring))return [];
 const raw=(authoring as Record<string,unknown>).speaking_completion_evidence;
 if(!Array.isArray(raw))return [];
 const seen=new Set<string>();
 const tags:string[]=[];
 for(const value of raw){
  if(typeof value!=="string"||!/^[a-z][a-z0-9_]{2,63}$/.test(value)||seen.has(value))continue;
  seen.add(value);tags.push(value);
  if(tags.length===8)break;
 }
 return tags;
}

function readTutorCoaching(input:unknown):{commonErrors:GabrooTutorCoachingError[]}|null{
 if(!input||typeof input!=="object"||Array.isArray(input))return null;
 const authoring=(input as Record<string,unknown>).authoring;
 if(!authoring||typeof authoring!=="object"||Array.isArray(authoring))return null;
 const coaching=(authoring as Record<string,unknown>).tutor_coaching;
 if(!coaching||typeof coaching!=="object"||Array.isArray(coaching))return null;
 const raw=(coaching as Record<string,unknown>).common_errors;
 if(!Array.isArray(raw))return null;
 const errors:GabrooTutorCoachingError[]=[];
 const seenPatterns=new Set<string>();
 const bounded=(value:string,maxCodePoints:number)=>{
  let output="";
  let count=0;
  let started=false;
  let inspected=0;
  // Cap total scanning as well as retained text; otherwise a hostile field
  // with a huge leading-whitespace prefix bypasses the output-size bound.
  for(const point of value){
   inspected+=1;
   if(inspected>maxCodePoints+512)break;
   if(!started&&/\s/u.test(point))continue;
   started=true;
   if(count>=maxCodePoints)break;
   output+=point;
   count+=1;
  }
  return output.trimEnd();
 };
 // Bound the amount of untrusted authoring metadata inspected, even when
 // malformed entries never contribute to the 18 accepted coaching records.
 for(const candidate of raw.slice(0,72)){
  if(errors.length>=18)break;
  if(!candidate||typeof candidate!=="object"||Array.isArray(candidate))continue;
  const item=candidate as Record<string,unknown>;
  const fields=["learner_pattern","correction_en","explanation_ml","retry_prompt_ml"] as const;
  if(fields.some(field=>typeof item[field]!=="string"))continue;
  const learnerPattern=bounded(item.learner_pattern as string,200);
  const correction=bounded(item.correction_en as string,300);
  const explanation=bounded(item.explanation_ml as string,400);
  const retry=bounded(item.retry_prompt_ml as string,300);
  if(!learnerPattern.trim()||!correction.trim()||!explanation.trim()||!retry.trim())continue;
  // English coaching fields must remain English after truncation; Malayalam
  // explanations and retry prompts are checked independently below.
  const hasLatinOnlyText=(value:string)=>/\p{Script=Latin}/u.test(value)
    &&!(/[^\p{Script=Latin}\p{M}\p{N}\p{P}\p{Zs}\p{S}\u200D]/u.test(value));
  if(!hasLatinOnlyText(learnerPattern)||!hasLatinOnlyText(correction))continue;
  if(!/[\u0D00-\u0D7F]/u.test(explanation)||!/[\u0D00-\u0D7F]/u.test(retry))continue;
  const patternKey=[learnerPattern,correction].map(value=>value.normalize("NFKC").trim().replace(/\s+/gu," ").toLocaleLowerCase("en-US")).join("\u0000");
  if(seenPatterns.has(patternKey))continue;
  seenPatterns.add(patternKey);
  errors.push({
   learner_pattern:learnerPattern,
   correction_en:correction,
   explanation_ml:explanation,
   retry_prompt_ml:retry
  });
 }
 return errors.length?{commonErrors:errors}:null;
}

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
   roleplayFocus:buildGabrooLessonRoleplayFocus(content,learningDirection),
   speakingCompletionEvidence:readSpeakingCompletionEvidence(row.content),
   tutorCoaching:readTutorCoaching(row.content)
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
