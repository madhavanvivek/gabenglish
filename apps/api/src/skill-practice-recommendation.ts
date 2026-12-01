import type {LearningStage} from "./learning-stage.js";
import {selectNextLessonRecommendation,type RecommendationCandidate} from "./lesson-recommendation.js";

export type SkillPracticeEvidence={skillKey:string;exerciseCount:number;accuracy:number};
export type SkillLessonCandidate=RecommendationCandidate&{skillKey:string};
export type SkillPracticeRecommendation={
 skillKey:string;
 exerciseCount:number;
 accuracy:number;
 lesson:NonNullable<ReturnType<typeof selectNextLessonRecommendation>>;
};

/**
 * Recommend a published lesson for a skill only when at least five distinct
 * exercise attempts show a clear practice opportunity (50% accuracy or less).
 * Candidate lessons must already be filtered by direction, stage and publication.
 */
export function selectSkillPracticeRecommendation(
 stage:LearningStage,
 evidence:readonly SkillPracticeEvidence[],
 candidates:readonly SkillLessonCandidate[],
):SkillPracticeRecommendation|null{
 const priorities=evidence
  .filter(item=>Number.isSafeInteger(item.exerciseCount)&&item.exerciseCount>=5
   &&Number.isFinite(item.accuracy)&&item.accuracy>=0&&item.accuracy<=50)
  .sort((a,b)=>a.accuracy-b.accuracy||b.exerciseCount-a.exerciseCount||a.skillKey.localeCompare(b.skillKey));
 for(const item of priorities){
  const lesson=selectNextLessonRecommendation(stage,candidates
   .filter(candidate=>candidate.skillKey===item.skillKey));
  if(lesson)return {skillKey:item.skillKey,exerciseCount:item.exerciseCount,accuracy:item.accuracy,lesson};
 }
 return null;
}
