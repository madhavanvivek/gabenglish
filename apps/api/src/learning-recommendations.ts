export type LearningRecommendationCandidate={
 course_id:string;course_code:string;course_title:string;course_description:string|null;
 course_sort:number;module_id:string;module_title:string;module_sort:number;
 lesson_id:string;lesson_slug:string|null;lesson_title:string;lesson_sort:number;
 progress_status:"not_started"|"in_progress"|"completed"|null;progress_percent:number|null;
 prerequisites?:string[];
 prerequisitesValid?:boolean;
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
export function normalizeLessonSlug(value:string):string{
 return value.toLowerCase().replace(/[^a-z0-9_-]+/g,"-").replace(/^-+|-+$/g,"");
}

export function selectLearningRecommendation(
 candidates:LearningRecommendationCandidate[],
 direction:"ml_to_en"|"en_to_ml"
):LearningRecommendation|null{
 const slugCountsByCourse=new Map<string,Map<string,number>>();
 const completedSlugsByCourse=new Map<string,Set<string>>();
 for(const item of candidates){
  if(!item.lesson_slug)continue;
  const normalizedSlug=normalizeLessonSlug(item.lesson_slug);
  if(!normalizedSlug)continue;
  const counts=slugCountsByCourse.get(item.course_id)??new Map<string,number>();
  counts.set(normalizedSlug,(counts.get(normalizedSlug)??0)+1);
  slugCountsByCourse.set(item.course_id,counts);
  if(item.progress_status==="completed"&&item.prerequisitesValid!==false){
   const completed=completedSlugsByCourse.get(item.course_id)??new Set<string>();
   completed.add(normalizedSlug);
   completedSlugsByCourse.set(item.course_id,completed);
  }
 }
 const ordered=[...candidates].filter(item=>{
  if(item.prerequisitesValid===false)return false;
  const completed=completedSlugsByCourse.get(item.course_id)??new Set<string>();
  const counts=slugCountsByCourse.get(item.course_id)??new Map<string,number>();
  return (item.prerequisites??[]).every(id=>{
   const normalizedPrerequisite=normalizeLessonSlug(id);
   return normalizedPrerequisite.length>0
    &&counts.get(normalizedPrerequisite)===1
    &&completed.has(normalizedPrerequisite);
  });
 }).sort((a,b)=>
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
