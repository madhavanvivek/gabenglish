import {describe,expect,it} from "vitest";
import {classifyVocabularyRecall} from "./vocabulary-retention.js";

describe("classifyVocabularyRecall",()=>{
 const base={reviewCount:3,latestRating:"good",elapsedDays:6,scheduledIntervalDays:6};
 it("does not infer retention from a single review",()=>{
  expect(classifyVocabularyRecall({...base,reviewCount:1})).toBe("insufficient_history");
 });
 it("does not infer delayed recall when the learner practises before the scheduled interval",()=>{
  expect(classifyVocabularyRecall({...base,elapsedDays:5.99})).toBe("early_practice");
 });
 it("recognises learner-rated recall at the scheduled interval",()=>{
  expect(classifyVocabularyRecall(base)).toBe("recalled_after_interval");
 });
 it("keeps hard recall distinct from comfortable recall",()=>{
  expect(classifyVocabularyRecall({...base,latestRating:"hard"})).toBe("effortful_recall");
 });
 it("prioritises an Again rating as a revisit signal",()=>{
  expect(classifyVocabularyRecall({...base,latestRating:"again",reviewCount:1})).toBe("needs_revisit");
 });
 it("rejects missing or malformed timing evidence",()=>{
  expect(classifyVocabularyRecall({...base,elapsedDays:null})).toBe("insufficient_history");
  expect(classifyVocabularyRecall({...base,elapsedDays:Number.NaN})).toBe("insufficient_history");
  expect(classifyVocabularyRecall({...base,scheduledIntervalDays:0})).toBe("insufficient_history");
 });
});
