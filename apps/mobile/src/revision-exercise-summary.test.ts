import {describe,expect,it} from "vitest";
import {getRevisionExerciseSummary} from "./revision-exercise-summary.js";

describe("revision exercise summary",()=>{
 it("omits exercises without saved attempts",()=>{
  expect(getRevisionExerciseSummary(["one","two"],{})).toEqual([]);
 });
 it("counts incorrect attempts and preserves the latest saved feedback",()=>{
  expect(getRevisionExerciseSummary(["one"],{one:[
   {response:"I goed",is_correct:false,feedback:"Use went for the past tense.",attempted_at:"2026-12-03T10:00:00Z"},
   {response:"I went",is_correct:true,feedback:"Good correction.",attempted_at:"2026-12-02T10:00:00Z"}
  ]})).toEqual([{exerciseId:"one",attemptCount:2,incorrectCount:1,correctCount:1,latestCorrect:false,latestResponse:"I goed",latestFeedback:"Use went for the past tense.",lastAttemptedAt:"2026-12-03T10:00:00Z"}]);
 });
 it("does not label a correct-only history as a mistake",()=>{
  expect(getRevisionExerciseSummary(["one"],{one:[{response:"I went",is_correct:true,feedback:null,attempted_at:"2026-12-03T10:00:00Z"}]})[0]).toMatchObject({incorrectCount:0,correctCount:1,latestCorrect:true});
 });
});
