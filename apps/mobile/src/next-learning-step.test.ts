import {describe,expect,it} from "vitest";
import {getNextLearningStep,normalizeCountRatioPercentage,normalizeNonNegativeCount,normalizePercentage} from "./next-learning-step.js";

describe("normalizeNonNegativeCount",()=>{
 it.each([0,1,12,Number.MAX_SAFE_INTEGER])("preserves valid non-negative safe integer %s",value=>{
  expect(normalizeNonNegativeCount(value)).toBe(value);
 });
 it.each([-1,0.5,1.25,Number.NaN,Number.POSITIVE_INFINITY,Number.MAX_SAFE_INTEGER+1,"4",null])("rejects invalid progress count %s",value=>{
  expect(normalizeNonNegativeCount(value)).toBe(0);
 });
 it("caps valid counts at the supplied maximum",()=>{
  expect(normalizeNonNegativeCount(9,7)).toBe(7);
 });
 it("treats an invalid maximum as no cap",()=>{
  expect(normalizeNonNegativeCount(9,Number.NaN)).toBe(9);
 });
});

describe("normalizePercentage",()=>{
 it.each([[0,0],[42.5,42.5],[100,100],[-5,0],[125,100]])("normalizes %s to %s", (value,expected)=>{
  expect(normalizePercentage(value)).toBe(expected);
 });
 it.each([Number.NaN,Number.POSITIVE_INFINITY,Number.NEGATIVE_INFINITY,"50",null])("replaces invalid percentage %s with zero",value=>{
  expect(normalizePercentage(value)).toBe(0);
 });
});


describe("normalizeCountRatioPercentage",()=>{
 it("calculates a rounded percentage from valid counts",()=>{
  expect(normalizeCountRatioPercentage(3,4)).toBe(75);
  expect(normalizeCountRatioPercentage(1,3)).toBe(33);
 });
 it("does not report more positive signals than total reviews",()=>{
  expect(normalizeCountRatioPercentage(8,5)).toBe(100);
 });
 it.each([[0,0],[-1,4],[1,-4],[1.5,4],[1,2.5],[Number.NaN,4],[2,Number.POSITIVE_INFINITY],["2",4]])("returns zero for invalid counts %s / %s",(numerator,denominator)=>{
  expect(normalizeCountRatioPercentage(numerator,denominator)).toBe(0);
 });
});

describe("getNextLearningStep",()=>{
 it("prioritises vocabulary that is due for review",()=>{
  expect(getNextLearningStep({dueVocabularyCount:3,nextLesson:{id:"lesson-1",title:"Introductions",kind:"next"}})).toMatchObject({kind:"vocabulary",href:"/vocabulary",actionLabel:"Review saved words"});
 });
 it("keeps due vocabulary review available even when lesson context is malformed",()=>{
  const malformedLesson={id:"",title:"",kind:"unknown"} as unknown as {id:string;title:string;kind:"resume"|"next"};
  expect(getNextLearningStep({dueVocabularyCount:2,nextLesson:malformedLesson})).toMatchObject({kind:"vocabulary",href:"/vocabulary"});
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
 it("treats malformed negative review counts as zero",()=>{
  expect(getNextLearningStep({dueVocabularyCount:-4,nextLesson:null}).kind).toBe("conversation");
 });
 it.each([Number.NaN,Number.POSITIVE_INFINITY,0.5,1.25,Number.MAX_SAFE_INTEGER+1])("ignores invalid review count %s",count=>{
  expect(getNextLearningStep({dueVocabularyCount:count,nextLesson:null}).kind).toBe("conversation");
 });
 it("uses the next lesson when the review count is invalid",()=>{
  expect(getNextLearningStep({dueVocabularyCount:Number.NaN,nextLesson:{id:"lesson-4",title:"At home",kind:"next"}})).toMatchObject({kind:"lesson",href:"/lesson/lesson-4"});
 });
 it.each([
  {id:"",title:"Daily routines",kind:"next" as const},
  {id:"   ",title:"Daily routines",kind:"next" as const},
  {id:"lesson-5",title:"   ",kind:"resume" as const},
 ])("falls back to Gabroo when lesson context is incomplete: %o",nextLesson=>{
  expect(getNextLearningStep({dueVocabularyCount:0,nextLesson}).kind).toBe("conversation");
 });
 it("trims surrounding whitespace from valid lesson context",()=>{
  expect(getNextLearningStep({dueVocabularyCount:0,nextLesson:{id:" lesson-6 ",title:" At home ",kind:"resume"}})).toMatchObject({kind:"lesson",description:"At home",href:"/lesson/lesson-6"});
 });
 it("falls back to Gabroo when the lesson action is unknown at runtime",()=>{
  const malformedLesson={id:"lesson-7",title:"Shopping",kind:"unexpected"} as unknown as {id:string;title:string;kind:"resume"|"next"};
  expect(getNextLearningStep({dueVocabularyCount:0,nextLesson:malformedLesson}).kind).toBe("conversation");
 });
});
