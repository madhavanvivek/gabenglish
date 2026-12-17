import {describe,expect,it} from "vitest";
import {canAttemptListeningComprehension,getListeningPlaybackStatus} from "./listening-practice-flow.js";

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
 it("does not treat malformed or non-positive attempt counts as saved attempts",()=>{
  for(const priorAttempts of [-1,Number.NaN,Number.POSITIVE_INFINITY,1.5]){
   expect(canAttemptListeningComprehension({playbackCompleted:false,priorAttempts})).toBe(false);
  }
 });
 it("requires an explicit completed-playback state",()=>{
  expect(canAttemptListeningComprehension({playbackCompleted:1 as unknown as boolean,priorAttempts:0})).toBe(false);
 });
});

describe("listening playback status",()=>{
 it("explains that audio is being prepared",()=>{
  expect(getListeningPlaybackStatus({loading:true,playing:false,finished:false})).toContain("Preparing");
 });
 it("shows that the learner is listening and the question is still locked",()=>{
  const status=getListeningPlaybackStatus({loading:false,playing:true,finished:false});
  expect(status).toContain("Listening now");
  expect(status).toContain("finishes");
 });
 it("confirms completion and that the question is unlocked",()=>{
  const status=getListeningPlaybackStatus({loading:false,playing:false,finished:true});
  expect(status).toContain("Listening complete");
  expect(status).toContain("unlocked");
 });
 it("explains the first-listen requirement before playback",()=>{
  expect(getListeningPlaybackStatus({loading:false,playing:false,finished:false})).toContain("full audio once");
 });
});
