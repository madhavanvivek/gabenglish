import {describe,expect,it} from "vitest";
import {canAttemptListeningComprehension} from "./listening-practice-flow.js";

describe("listening comprehension gate",()=>{
 it("keeps the first question locked before a complete listen",()=>{
  expect(canAttemptListeningComprehension({playbackCompleted:false,priorAttempts:0})).toBe(false);
 });
 it("unlocks after the audio finishes once",()=>{
  expect(canAttemptListeningComprehension({playbackCompleted:true,priorAttempts:0})).toBe(true);
 });
 it("preserves access for learners who already submitted an attempt",()=>{
  expect(canAttemptListeningComprehension({playbackCompleted:false,priorAttempts:1})).toBe(true);
 });
 it("allows additional retries after an earlier attempt",()=>{
  expect(canAttemptListeningComprehension({playbackCompleted:false,priorAttempts:3})).toBe(true);
 });
 it.each([-1,Number.NaN,Number.POSITIVE_INFINITY,1.5])("does not unlock for an invalid saved-attempt count: %s",(priorAttempts)=>{
  expect(canAttemptListeningComprehension({playbackCompleted:false,priorAttempts})).toBe(false);
 });
 it("requires an explicit completed-playback boolean",()=>{
  expect(canAttemptListeningComprehension({playbackCompleted:1 as unknown as boolean,priorAttempts:0})).toBe(false);
 });
 it.each([null,undefined,{}])("fails closed for a missing progress record: %s",(progress)=>{
  expect(canAttemptListeningComprehension(progress as never)).toBe(false);
 });
});
