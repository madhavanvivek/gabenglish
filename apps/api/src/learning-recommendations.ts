export type LearningRecommendationCandidate={
 course_id:string;course_code:string;course_title:string;course_description:string|null;
 course_sort:number;module_id:string;module_title:string;module_sort:number;
 lesson_id:string;lesson_slug:string|null;lesson_title:string;lesson_sort:number;
 progress_status:"not_started"|"in_progress"|"completed"|null;progress_percent:number|null;
 prerequisites?:unknown;
};

export type LearningRecommendation={
 kind:"resume"|"next";
 learning_direction:"ml_to_en"|"en_to_ml";
 course:{id:string;code:string;title:string;description:string|null};
 module:{id:string;title:string};
 lesson:{id:string;slug:string|null;title:string;progress_percent:number};
 reason:string;
};

/**
 * Selects a learner's next published lesson from actual lesson progress.
 * It never assigns a proficiency stage or infers ability from activity volume.
 */
export function selectLearningRecommendation(
 candidates:LearningRecommendationCandidate[],
 direction:"ml_to_en"|"en_to_ml"
):LearningRecommendation|null{
 const completedSlugsByCourse=new Map<string,Set<string>>();
 for(const item of candidates){
  if(item.progress_status!=="completed"||!item.lesson_slug)continue;
  const completed=completedSlugsByCourse.get(item.course_id)??new Set<string>();
  completed.add(item.lesson_slug);
  completedSlugsByCourse.set(item.course_id,completed);
 }
 const prerequisitesAreSatisfied=(item:LearningRecommendationCandidate)=>{
  if(item.prerequisites===undefined||item.prerequisites===null)return true;
  if(!Array.isArray(item.prerequisites)||item.prerequisites.some(id=>typeof id!=="string"||!id.trim()||id.trim().length>100||!/^[a-z0-9._-]+$/i.test(id.trim())))return false;
  const completed=completedSlugsByCourse.get(item.course_id)??new Set<string>();
  const normalized=item.prerequisites.map(id=>id.trim().replace(/[^a-z0-9_-]/gi,"-").toLowerCase());
  if(new Set(normalized).size!==normalized.length)return false;
  return normalized.every(id=>completed.has(id));
 };
 const ordered=[...candidates].filter(prerequisitesAreSatisfied).sort((a,b)=>
  a.course_sort-b.course_sort||a.module_sort-b.module_sort||a.lesson_sort-b.lesson_sort
 );
 const resumable=ordered.find(item=>item.progress_status==="in_progress");
 const next=resumable??ordered.find(item=>item.progress_status!=="completed");
 if(!next)return null;
 const percent=Math.max(0,Math.min(100,Math.round(next.progress_percent??0)));
 return {
  kind:resumable?"resume":"next",
  learning_direction:direction,
  course:{id:next.course_id,code:next.course_code,title:next.course_title,description:next.course_description},
  module:{id:next.module_id,title:next.module_title},
  lesson:{id:next.lesson_id,slug:next.lesson_slug,title:next.lesson_title,progress_percent:percent},
  reason:resumable
   ?"Pick up where you left off."
   :"Continue with the next lesson in your published learning path."
 };
}
