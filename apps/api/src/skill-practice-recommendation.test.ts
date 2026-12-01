import {describe,expect,it} from "vitest";
import {selectSkillPracticeRecommendation,type SkillLessonCandidate,type SkillPracticeEvidence} from "./skill-practice-recommendation.js";

const evidence=(overrides:Partial<SkillPracticeEvidence>={}):SkillPracticeEvidence=>({skillKey:"grammar",exerciseCount:5,accuracy:40,...overrides});
const candidate=(overrides:Partial<SkillLessonCandidate>={}):SkillLessonCandidate=>({
 lessonId:"lesson-a",courseId:"course-a",title:"Everyday sentences",slug:"everyday-sentences",
 moduleTitle:"Everyday English",progressStatus:null,progressPercent:0,
 courseSort:1,moduleSort:1,lessonSort:1,skillKey:"grammar",...overrides
});

describe("skill-aware lesson practice recommendation",()=>{
 it("recommends a matching unfinished lesson for a sufficiently evidenced weak skill",()=>{
  const result=selectSkillPracticeRecommendation(2,[evidence({skillKey:"grammar",exerciseCount:6,accuracy:33.3})],[candidate({skillKey:"grammar"})]);
  expect(result).toMatchObject({skillKey:"grammar",exerciseCount:6,accuracy:33.3,lesson:{lessonId:"lesson-a",stage:2}});
 });
 it("prioritizes the lowest accuracy and skips skills without an available lesson",()=>{
  const result=selectSkillPracticeRecommendation(2,[
   evidence({skillKey:"grammar",accuracy:20}),
   evidence({skillKey:"vocabulary",accuracy:40})
  ],[
   candidate({lessonId:"vocab",skillKey:"vocabulary"})
  ]);
  expect(result?.skillKey).toBe("vocabulary");
 });
 it("does not infer a weakness from fewer than five exercises",()=>{
  expect(selectSkillPracticeRecommendation(1,[evidence({exerciseCount:4,accuracy:0})],[candidate()])).toBeNull();
 });
 it("does not label developing or strong evidence as a practice need",()=>{
  expect(selectSkillPracticeRecommendation(1,[evidence({accuracy:50.1})],[candidate()])).toBeNull();
  expect(selectSkillPracticeRecommendation(1,[evidence({accuracy:80})],[candidate()])).toBeNull();
 });
 it("does not recommend completed lessons",()=>{
  expect(selectSkillPracticeRecommendation(1,[evidence({})],[candidate({progressStatus:"completed"})])).toBeNull();
 });
 it("returns no focus when no published lesson matches the skill",()=>{
  expect(selectSkillPracticeRecommendation(1,[evidence({})],[candidate({skillKey:"vocabulary"})])).toBeNull();
 });
});
