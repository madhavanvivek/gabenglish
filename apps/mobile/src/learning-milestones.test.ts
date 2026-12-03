import {describe,expect,it} from "vitest";
import {getLearningMilestones} from "./learning-milestones.js";

describe("getLearningMilestones",()=>{
 it("does not award progress without recorded learning activity",()=>{
  const result=getLearningMilestones({completedLessons:0,courses:[],vocabularyReviewsLast7Days:0,vocabularyPracticeDaysLast7Days:0});
  expect(result.every(item=>!item.achieved)).toBe(true);
 });
 it("awards lesson and course milestones only from completed published-course counts",()=>{
  const result=getLearningMilestones({completedLessons:2,courses:[{totalLessons:2,completedLessons:2}],vocabularyReviewsLast7Days:0,vocabularyPracticeDaysLast7Days:0});
  expect(result[0].achieved).toBe(true);
  expect(result[1].achieved).toBe(true);
 });
 it("uses rolling seven-day vocabulary evidence and caps malformed practice-day counts",()=>{
  const result=getLearningMilestones({completedLessons:0,courses:[{totalLessons:0,completedLessons:0}],vocabularyReviewsLast7Days:10,vocabularyPracticeDaysLast7Days:9});
  expect(result[2].achieved).toBe(true);
  expect(result[3].achieved).toBe(true);
  expect(result[3].progressLabel).toBe("Achieved");
 });
 it("does not mark an empty course as completed",()=>{
  const result=getLearningMilestones({completedLessons:0,courses:[{totalLessons:0,completedLessons:0}],vocabularyReviewsLast7Days:0,vocabularyPracticeDaysLast7Days:0});
  expect(result[1].achieved).toBe(false);
 });
});
