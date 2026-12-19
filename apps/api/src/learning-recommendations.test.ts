import {describe,expect,it} from "vitest";
import {normalizeLessonSlug,selectLearningRecommendation,type LearningRecommendationCandidate} from "./learning-recommendations.js";

const lesson=(overrides:Partial<LearningRecommendationCandidate>={}):LearningRecommendationCandidate=>({
 course_id:"course-1",course_code:"beginner",course_title:"Everyday English",course_description:null,
 course_sort:1,module_id:"module-1",module_title:"Introductions",module_sort:1,
 lesson_id:"lesson-1",lesson_slug:"introductions",lesson_title:"Introducing yourself",lesson_sort:1,
 progress_status:null,progress_percent:null,...overrides
});

describe("normalizeLessonSlug",()=>{
 it("collapses punctuation runs and normalizes casing consistently",()=>{
  expect(normalizeLessonSlug(" ML.EN...Stage1__Introductions ")).toBe("ml-en-stage1__introductions");
 });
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
 it("normalizes case and punctuation consistently for completed lesson slugs",()=>{
  const result=selectLearningRecommendation([
   lesson({lesson_id:"intro",lesson_slug:"ML.EN.Stage1.Introductions",progress_status:"completed",progress_percent:100}),
   lesson({lesson_id:"advanced",lesson_slug:"advanced",lesson_sort:2,prerequisites:["ml-en.stage1.introductions"]})
  ],"ml_to_en");
  expect(result?.lesson.id).toBe("advanced");
 });
 it("does not let a completed lesson in another course unlock a prerequisite",()=>{
  const result=selectLearningRecommendation([
   lesson({course_id:"course-a",lesson_id:"completed-elsewhere",lesson_slug:"shared-intro",progress_status:"completed",progress_percent:100}),
   lesson({course_id:"course-b",lesson_id:"locked-lesson",lesson_slug:"next-step",prerequisites:["shared.intro"]})
  ],"ml_to_en");
  expect(result).toBeNull();
 });
 it("keeps prerequisites locked when published slugs collide after normalization",()=>{
  const result=selectLearningRecommendation([
   lesson({course_id:"course-a",lesson_id:"completed",lesson_slug:"intro.lesson",progress_status:"completed",progress_percent:100}),
   lesson({course_id:"course-a",lesson_id:"collision",lesson_slug:"intro-lesson",lesson_sort:2,progress_status:"completed",progress_percent:100}),
   lesson({course_id:"course-a",lesson_id:"next",lesson_slug:"next-step",lesson_sort:3,prerequisites:["INTRO__LESSON"]})
  ],"ml_to_en");
  expect(result).toBeNull();
 });
 it("does not treat one completed member of a normalized slug collision as an unambiguous prerequisite",()=>{
  const result=selectLearningRecommendation([
   lesson({course_id:"course-a",lesson_id:"completed",lesson_slug:"intro.lesson",progress_status:"completed",progress_percent:100}),
   lesson({course_id:"course-a",lesson_id:"collision",lesson_slug:"intro-lesson",lesson_sort:2,progress_status:"not_started"}),
   lesson({course_id:"course-a",lesson_id:"next",lesson_slug:"next-step",lesson_sort:3,prerequisites:["INTRO__LESSON"]})
  ],"ml_to_en");
  expect(result?.lesson.id).toBe("collision");
  expect(result?.lesson.id).not.toBe("next");
 });
 it("keeps lessons locked when prerequisite metadata is malformed",()=>{
  expect(selectLearningRecommendation([
   lesson({lesson_id:"bad-object",prerequisites:[],prerequisitesValid:false})
  ],"ml_to_en")).toBeNull();
  expect(selectLearningRecommendation([
   lesson({lesson_id:"bad-entry",prerequisites:["valid"],prerequisitesValid:false})
  ],"ml_to_en")).toBeNull();
 });
 it("skips a malformed lesson and recommends the next valid lesson instead",()=>{
  const result=selectLearningRecommendation([
   lesson({lesson_id:"malformed",lesson_slug:"malformed",lesson_sort:1,prerequisitesValid:false}),
   lesson({lesson_id:"valid",lesson_slug:"valid-next",lesson_sort:2,progress_status:"not_started"})
  ],"ml_to_en");
  expect(result?.lesson.id).toBe("valid");
 });
 it("does not accept completion of a malformed lesson as a prerequisite",()=>{
  const result=selectLearningRecommendation([
   lesson({lesson_id:"malformed-completed",lesson_slug:"intro",progress_status:"completed",progress_percent:100,prerequisitesValid:false}),
   lesson({lesson_id:"locked-next",lesson_slug:"next",lesson_sort:2,prerequisites:["intro"]})
  ],"ml_to_en");
  expect(result).toBeNull();
 });
 it("keeps a lesson locked when an authored prerequisite normalizes to an empty slug",()=>{
  const result=selectLearningRecommendation([
   lesson({lesson_id:"invalid-slug",lesson_slug:"---",progress_status:"completed",progress_percent:100}),
   lesson({lesson_id:"locked",lesson_slug:"next-step",prerequisites:["...!!!"]})
  ],"ml_to_en");
  expect(result).toBeNull();
 });
 it("keeps lessons with unavailable prerequisites locked",()=>{
  const result=selectLearningRecommendation([
   lesson({lesson_id:"advanced",lesson_slug:"advanced",prerequisites:["ml-en.stage1.missing"]})
  ],"ml_to_en");
  expect(result).toBeNull();
 });
 it("clamps malformed stored progress to a safe display range",()=>{
  expect(selectLearningRecommendation([lesson({progress_status:"in_progress",progress_percent:140})],"ml_to_en")?.lesson.progress_percent).toBe(100);
  expect(selectLearningRecommendation([lesson({progress_status:"in_progress",progress_percent:-3})],"ml_to_en")?.lesson.progress_percent).toBe(0);
 });
});
