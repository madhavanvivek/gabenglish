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
 it("ignores malformed persisted attempt records",()=>{
  expect(getListeningReviewSummary([{is_correct:true},null,{is_correct:"yes"},{is_correct:false}] as unknown as {is_correct:boolean}[])).toMatchObject({
   attemptCount:2,correctCount:1,accuracyPercent:50
  });
 });
 it("returns null when every persisted attempt record is malformed",()=>{
  expect(getListeningReviewSummary([null,{is_correct:1}] as unknown as {is_correct:boolean}[])).toBeNull();
 });
});
