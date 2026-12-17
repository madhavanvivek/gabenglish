import {describe,expect,it} from "vitest";
import {canRevealListeningTranscript,getListeningTranscriptGuidance} from "./listening-transcript-access.js";

describe("listening transcript access",()=>{
 it("keeps the transcript hidden before an answer",()=>{
  expect(canRevealListeningTranscript([])).toBe(false);
 });
 it("keeps the transcript hidden after the first incorrect answer",()=>{
  expect(canRevealListeningTranscript([{is_correct:false}])).toBe(false);
 });
 it("reveals transcript review after a correct first answer",()=>{
  expect(canRevealListeningTranscript([{is_correct:true}])).toBe(true);
 });
 it("reveals transcript review after a second attempt, even if both were incorrect",()=>{
  expect(canRevealListeningTranscript([{is_correct:false},{is_correct:false}])).toBe(true);
 });
 it("uses the latest attempt when deciding whether mastery was reached",()=>{
  expect(canRevealListeningTranscript([{is_correct:true},{is_correct:false}])).toBe(true);
  expect(canRevealListeningTranscript([{is_correct:false},{is_correct:true}])).toBe(true);
 });
});

describe("listening transcript guidance",()=>{
 it("explains the first-correct-or-second-attempt unlock rule",()=>{
  const guidance=getListeningTranscriptGuidance(false);
  expect(guidance).toContain("correctly on your first try");
  expect(guidance).toContain("second attempt");
 });
 it("confirms transcript review is available after the gate is met",()=>{
  expect(getListeningTranscriptGuidance(true)).toContain("Transcript review is now available");
 });
});
