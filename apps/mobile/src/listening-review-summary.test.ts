import {describe,expect,it} from "vitest";
import {getListeningReviewSummary} from "./listening-review-summary.js";

describe("getListeningReviewSummary",()=>{
 it("returns null when no attempts have been saved",()=>{
  expect(getListeningReviewSummary([])).toBeNull();
 });
 it("summarises accuracy and encourages future review after a correct latest attempt",()=>{
  expect(getListeningReviewSummary([{is_correct:true},{is_correct:false},{is_correct:true}])).toEqual({
   attemptCount:3,correctCount:2,accuracyPercent:67,
   recommendation:"Your latest answer was correct. Keep the skill fresh by revisiting this listening activity in a future review."
  });
 });
 it("prioritises another slow listen when the latest attempt was incorrect",()=>{
  expect(getListeningReviewSummary([{is_correct:false},{is_correct:true}])).toMatchObject({
   attemptCount:2,correctCount:1,accuracyPercent:50,
   recommendation:"Your latest answer needs another try. Replay slowly, focus on key words, and answer again before moving on."
  });
 });
 it("fails closed for malformed attempt history instead of displaying misleading accuracy",()=>{
  for(const input of [null,undefined,"attempts",42,[null],[{}],[{is_correct:1}],[{is_correct:true},{is_correct:"false"}]]){
   expect(getListeningReviewSummary(input)).toBeNull();
  }
 });
 it("accepts an empty persisted history as no summary",()=>{
  expect(getListeningReviewSummary([])).toBeNull();
 });
});
