import {describe,expect,it} from "vitest";
import {selectLearningRecommendation,type LearningRecommendationCandidate} from "./learning-recommendations.js";

const lesson=(overrides:Partial<LearningRecommendationCandidate>={}):LearningRecommendationCandidate=>({
 course_id:"course-1",course_code:"beginner",course_title:"Everyday English",course_description:null,
 course_sort:1,module_id:"module-1",module_title:"Introductions",module_sort:1,
 lesson_id:"lesson-1",lesson_slug:"introductions",lesson_title:"Introducing yourself",lesson_sort:1,
 progress_status:null,progress_percent:null,...overrides
});

describe("selectLearningRecommendation",()=>{
 it("returns the earliest unfinished published lesson when no lesson is in progress",()=>{
  const result=selectLearningRecommendation([
   lesson({lesson_id:"lesson-2",lesson_sort:2,progress_status:"not_started"}),
   lesson({lesson_id:"lesson-1",lesson_sort:1,progress_status:"completed",progress_percent:100})
  ],"ml_to_en");
  expect(result).toMatchObject({kind:"next",lesson:{id:"lesson-2",progress_percent:0},learning_direction:"ml_to_en"});
 });
 it("resumes an in-progress lesson before suggesting a new one",()=>{
  const result=selectLearningRecommendation([
   lesson({lesson_id:"lesson-1",lesson_sort:1,progress_status:"not_started"}),
   lesson({lesson_id:"lesson-2",lesson_sort:2,progress_status:"in_progress",progress_percent:45})
  ],"ml_to_en");
  expect(result).toMatchObject({kind:"resume",lesson:{id:"lesson-2",progress_percent:45},reason:"Pick up where you left off."});
 });
 it("does not recommend completed lessons and returns null when all are complete",()=>{
  expect(selectLearningRecommendation([lesson({progress_status:"completed",progress_percent:100})],"en_to_ml")).toBeNull();
 });
 it("orders by course, module and lesson sequence, not input order",()=>{
  const result=selectLearningRecommendation([
   lesson({course_id:"later",course_sort:2,lesson_id:"later-lesson"}),
   lesson({module_id:"later-module",module_sort:2,lesson_id:"later-module-lesson"}),
   lesson({lesson_id:"first-lesson",lesson_sort:1})
  ],"ml_to_en");
  expect(result?.lesson.id).toBe("first-lesson");
 });
 it("does not recommend lessons until every prerequisite is completed",()=>{
  const result=selectLearningRecommendation([
   lesson({lesson_id:"advanced",lesson_slug:"advanced",lesson_sort:2,prerequisites:["ml-en.stage1.introductions"]}),
   lesson({lesson_id:"intro",lesson_slug:"ml-en-stage1-introductions",lesson_sort:1,progress_status:"in_progress",progress_percent:80})
  ],"ml_to_en");
  expect(result?.lesson.id).toBe("intro");
 });
 it("unlocks the next lesson after its prerequisite is completed",()=>{
  const result=selectLearningRecommendation([
   lesson({lesson_id:"intro",lesson_slug:"ml-en-stage1-introductions",lesson_sort:1,progress_status:"completed",progress_percent:100}),
   lesson({lesson_id:"advanced",lesson_slug:"advanced",lesson_sort:2,prerequisites:["ml-en.stage1.introductions"]})
  ],"ml_to_en");
  expect(result?.lesson.id).toBe("advanced");
 });
 it("rejects duplicate prerequisites after slug normalization",()=>{
  const result=selectLearningRecommendation([
   lesson({lesson_id:"intro",lesson_slug:"ml-en-stage1-introductions",progress_status:"completed",progress_percent:100}),
   lesson({lesson_id:"advanced",lesson_slug:"advanced",lesson_sort:2,prerequisites:["ml-en.stage1.introductions","ml-en-stage1-introductions"]})
  ],"ml_to_en");
  expect(result).toBeNull();
 });
 it("does not resume an in-progress lesson while its prerequisite is incomplete",()=>{
  const result=selectLearningRecommendation([
   lesson({lesson_id:"advanced",lesson_slug:"advanced",lesson_sort:2,progress_status:"in_progress",progress_percent:65,prerequisites:["ml-en.stage1.introductions"]}),
   lesson({lesson_id:"intro",lesson_slug:"ml-en-stage1-introductions",lesson_sort:1,progress_status:"not_started"})
  ],"ml_to_en");
  expect(result?.lesson.id).toBe("intro");
  expect(result?.kind).toBe("next");
 });
 it("does not satisfy a prerequisite using a completed lesson from another course",()=>{
  const result=selectLearningRecommendation([
   lesson({course_id:"course-other",lesson_id:"other-intro",lesson_slug:"ml-en-stage1-introductions",progress_status:"completed",progress_percent:100}),
   lesson({course_id:"course-1",lesson_id:"advanced",lesson_slug:"advanced",lesson_sort:2,prerequisites:["ml-en.stage1.introductions"]})
  ],"ml_to_en");
  expect(result).toBeNull();
 });
 it("keeps lessons with unavailable prerequisites locked",()=>{
  const result=selectLearningRecommendation([
   lesson({lesson_id:"advanced",lesson_slug:"advanced",prerequisites:["ml-en.stage1.missing"]})
  ],"ml_to_en");
  expect(result).toBeNull();
 });
 it("fails closed when prerequisite metadata is malformed",()=>{
  expect(selectLearningRecommendation([
   lesson({lesson_id:"advanced",lesson_slug:"advanced",prerequisites:"ml-en.stage1.introductions" as unknown as string[]})
  ],"ml_to_en")).toBeNull();
  expect(selectLearningRecommendation([
   lesson({lesson_id:"advanced",lesson_slug:"advanced",prerequisites:[" "]})
  ],"ml_to_en")).toBeNull();
  expect(selectLearningRecommendation([
   lesson({lesson_id:"advanced",lesson_slug:"advanced",prerequisites:["invalid prerequisite id"]})
  ],"ml_to_en")).toBeNull();
  expect(selectLearningRecommendation([
   lesson({lesson_id:"advanced",lesson_slug:"advanced",prerequisites:[null] as unknown as string[]})
  ],"ml_to_en")).toBeNull();
 });
 it("clamps malformed stored progress to a safe display range",()=>{
  expect(selectLearningRecommendation([lesson({progress_status:"in_progress",progress_percent:140})],"ml_to_en")?.lesson.progress_percent).toBe(100);
  expect(selectLearningRecommendation([lesson({progress_status:"in_progress",progress_percent:-3})],"ml_to_en")?.lesson.progress_percent).toBe(0);
 });
});
