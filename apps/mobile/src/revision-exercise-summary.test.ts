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

 it("prioritises exercises with incorrect attempts and then the most mistakes",()=>{
  const result=getRevisionExerciseSummary(["clean","one-mistake","two-mistakes"],{
   clean:[{response:"Good",is_correct:true,feedback:null,attempted_at:"2026-12-03T12:00:00Z"}],
   "one-mistake":[{response:"Nearly",is_correct:false,feedback:"Try again.",attempted_at:"2026-12-03T12:00:00Z"},{response:"Right",is_correct:true,feedback:null,attempted_at:"2026-12-02T12:00:00Z"}],
   "two-mistakes":[{response:"Again",is_correct:false,feedback:"Review this.",attempted_at:"2026-12-03T12:00:00Z"},{response:"No",is_correct:false,feedback:"Check the tense.",attempted_at:"2026-12-02T12:00:00Z"}]
  });
  expect(result.map(item=>item.exerciseId)).toEqual(["two-mistakes","one-mistake","clean"]);
 });
 it("does not label a correct-only history as a mistake",()=>{
  expect(getRevisionExerciseSummary(["one"],{one:[{response:"I went",is_correct:true,feedback:null,attempted_at:"2026-12-03T10:00:00Z"}]})[0]).toMatchObject({incorrectCount:0,correctCount:1,latestCorrect:true});
 });
});
