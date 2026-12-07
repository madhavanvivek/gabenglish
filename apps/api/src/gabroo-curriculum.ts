import {projectLearnerLessonContent} from "@gabenglish/contracts";

export type GabrooLearningDirection="ml_to_en"|"en_to_ml";
export type GabrooCurriculumContextItem={
 lessonId:string;
 slug:string;
 title:string;
 version:number;
 stage:1|2|3|4|5;
 learningDirection:GabrooLearningDirection;
 learningObjectives:string[];
 speakingCompletionEvidence:string[];
 content:NonNullable<ReturnType<typeof projectLearnerLessonContent>>;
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

/** Extract only bounded, authored learner objectives; never expose educator-only metadata. */
function extractLearningObjectives(value:unknown):string[]{
 if(!value||typeof value!=="object"||Array.isArray(value))return [];
 const authoring=(value as Record<string,unknown>).authoring;
 if(!authoring||typeof authoring!=="object"||Array.isArray(authoring))return [];
 const raw=(authoring as Record<string,unknown>).learning_objectives;
 if(!Array.isArray(raw))return [];
 const seen=new Set<string>();
 return raw.filter((item):item is string=>typeof item==="string")
  .map(item=>item.normalize("NFKC").trim().replace(/\s+/gu," ").slice(0,240))
  .filter(item=>item.length>0)
  .filter(item=>{const key=item.toLocaleLowerCase("en");if(seen.has(key))return false;seen.add(key);return true;})
  .slice(0,5);
}

/** Extract only bounded machine-readable speaking evidence tags from private authoring metadata. */
function extractSpeakingCompletionEvidence(value:unknown):string[]{
 if(!value||typeof value!=="object"||Array.isArray(value))return [];
 const authoring=(value as Record<string,unknown>).authoring;
 if(!authoring||typeof authoring!=="object"||Array.isArray(authoring))return [];
 const raw=(authoring as Record<string,unknown>).speaking_completion_evidence;
 if(!Array.isArray(raw))return [];
 const seen=new Set<string>();
 return raw.filter((item):item is string=>typeof item==="string"&&/^[a-z][a-z0-9_]{1,79}$/i.test(item))
  .filter(item=>{if(seen.has(item))return false;seen.add(item);return true;})
  .slice(0,8);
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
   learningObjectives:extractLearningObjectives(row.content),
   speakingCompletionEvidence:extractSpeakingCompletionEvidence(row.content),
   content
  });
  seen.add(row.lesson_id);
  if(selected.length>=limit)break;
 }
 return selected;
}
