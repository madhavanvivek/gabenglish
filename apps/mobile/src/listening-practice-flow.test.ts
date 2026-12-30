import {describe,expect,it} from "vitest";
import {addCompletedListeningActivity,canAttemptListeningComprehension,canRequestListeningTranscript} from "./listening-practice-flow.js";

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
 it("does not unlock from malformed or fractional saved-attempt counts",()=>{
  for(const priorAttempts of [-1,0,0.5,Number.NaN,Number.POSITIVE_INFINITY]){
   expect(canAttemptListeningComprehension({playbackCompleted:false,priorAttempts})).toBe(false);
  }
 });
 it("still unlocks from a positive safe-integer saved-attempt count",()=>{
  expect(canAttemptListeningComprehension({playbackCompleted:false,priorAttempts:1})).toBe(true);
  expect(canAttemptListeningComprehension({playbackCompleted:false,priorAttempts:Number.MAX_SAFE_INTEGER})).toBe(true);
 });
 it("requires an explicit completed-playback boolean",()=>{
  expect(canAttemptListeningComprehension({playbackCompleted:false,priorAttempts:0})).toBe(false);
 });
 it("fails closed for null, undefined and malformed progress containers",()=>{
  for(const progress of [null,undefined,"complete",42]){
   expect(canAttemptListeningComprehension(progress as never)).toBe(false);
  }
 });

});


describe("listening transcript request guard",()=>{
 it("allows a transcript request after it is unlocked",()=>{
  expect(canRequestListeningTranscript(true,false,false)).toBe(true);
 });
 it("does not request a transcript before it is unlocked",()=>{
  expect(canRequestListeningTranscript(false,false,false)).toBe(false);
 });
 it("does not request a transcript that is already loaded",()=>{
  expect(canRequestListeningTranscript(true,true,false)).toBe(false);
 });
 it("prevents duplicate requests while one is in flight",()=>{
  expect(canRequestListeningTranscript(true,false,true)).toBe(false);
 });
 it("requires literal boolean gate values rather than truthy or falsy substitutes",()=>{
  expect(canRequestListeningTranscript(1 as never,false,false)).toBe(false);
  expect(canRequestListeningTranscript(true,0 as never,false)).toBe(false);
  expect(canRequestListeningTranscript(true,false,0 as never)).toBe(false);
  expect(canRequestListeningTranscript(true,false,null as never)).toBe(false);
 });
});

describe("listening completion state",()=>{
 it("adds an activity once after its first completed playback",()=>{
  expect(addCompletedListeningActivity([],"listen-1")).toEqual(["listen-1"]);
 });
 it("preserves completion across replay callbacks and duplicate completion events",()=>{
  expect(addCompletedListeningActivity(["listen-1"],"listen-1")).toEqual(["listen-1"]);
 });
 it("tracks multiple completed listening activities independently",()=>{
  expect(addCompletedListeningActivity(["listen-1"],"listen-2")).toEqual(["listen-1","listen-2"]);
 });
 it("does not add blank activity identifiers",()=>{
  expect(addCompletedListeningActivity(["listen-1"],"  ")).toEqual(["listen-1"]);
 });
});
