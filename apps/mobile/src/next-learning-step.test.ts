import {describe,expect,it} from "vitest";
import {getNextLearningStep} from "./next-learning-step.js";

describe("getNextLearningStep",()=>{
 it("prioritises vocabulary that is due for review",()=>{
  expect(getNextLearningStep({dueVocabularyCount:3,nextLesson:{id:"lesson-1",title:"Introductions",kind:"next"}})).toMatchObject({kind:"vocabulary",href:"/vocabulary",actionLabel:"Review saved words"});
 });
 it("resumes an in-progress lesson when no vocabulary is due",()=>{
  expect(getNextLearningStep({dueVocabularyCount:0,nextLesson:{id:"lesson-2",title:"At the market",kind:"resume"}})).toMatchObject({kind:"lesson",href:"/lesson/lesson-2",actionLabel:"Resume lesson"});
 });
 it("suggests the next published lesson when appropriate",()=>{
  expect(getNextLearningStep({dueVocabularyCount:0,nextLesson:{id:"lesson 3",title:"Daily routines",kind:"next"}})).toMatchObject({href:"/lesson/lesson%203",actionLabel:"Start next lesson"});
 });
 it("offers conversation practice when no lesson or review is waiting",()=>{
  expect(getNextLearningStep({dueVocabularyCount:0,nextLesson:null})).toMatchObject({kind:"conversation",href:"/gabroo"});
 });
 it("falls back to Gabroo when lesson recommendation details are invalid",()=>{
  expect(getNextLearningStep({dueVocabularyCount:0,nextLesson:{id:" ",title:"Daily routines",kind:"next"}}).kind).toBe("conversation");
  expect(getNextLearningStep({dueVocabularyCount:0,nextLesson:{id:"lesson-1",title:" ",kind:"next"}}).kind).toBe("conversation");
  expect(getNextLearningStep({dueVocabularyCount:0,nextLesson:{id:"lesson-1",title:"Daily routines",kind:"invalid"} as never}).kind).toBe("conversation");
 });
 it("treats non-finite vocabulary review counts as zero",()=>{
  expect(getNextLearningStep({dueVocabularyCount:Number.NaN,nextLesson:null}).kind).toBe("conversation");
  expect(getNextLearningStep({dueVocabularyCount:Number.POSITIVE_INFINITY,nextLesson:null}).kind).toBe("conversation");
  expect(getNextLearningStep({dueVocabularyCount:Number.NEGATIVE_INFINITY,nextLesson:null}).kind).toBe("conversation");
 });
 it("treats malformed negative review counts as zero",()=>{
  expect(getNextLearningStep({dueVocabularyCount:-4,nextLesson:null}).kind).toBe("conversation");
 });
});
