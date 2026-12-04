import {describe,expect,it} from "vitest";
import {classifyVocabularyRecall,vocabularyReviewAction} from "./vocabulary-retention.js";

describe("classifyVocabularyRecall",()=>{
 const base={reviewCount:3,latestRating:"good",elapsedDays:6,scheduledIntervalDays:6};
 it("does not infer retention from a single review",()=>{
  expect(classifyVocabularyRecall({...base,reviewCount:1})).toBe("insufficient_history");
 
 it("maps recall signals to bounded review priorities and coaching actions",()=>{
  expect(vocabularyReviewAction("needs_revisit")).toEqual({priority:1,action:"revisit_with_hint"});
  expect(vocabularyReviewAction("effortful_recall")).toEqual({priority:2,action:"practise_with_context"});
  expect(vocabularyReviewAction("recalled_after_interval")).toEqual({priority:3,action:"recall_without_hint"});
  expect(vocabularyReviewAction("early_practice")).toEqual({priority:3,action:"recall_without_hint"});
  expect(vocabularyReviewAction("insufficient_history")).toEqual({priority:4,action:"establish_recall_baseline"});
 });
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
