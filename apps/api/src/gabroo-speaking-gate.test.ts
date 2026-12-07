import {describe,it,expect} from "vitest";
import {requiresVerifiedSpeakingAttempt} from "./gabroo-speaking-gate.js";

describe("requiresVerifiedSpeakingAttempt",()=>{
 it("requires verified voice evidence for lesson-linked role-play",()=>{
  expect(requiresVerifiedSpeakingAttempt({mode:"role_play",currentLessonId:"lesson-1",currentExerciseId:null})).toBe(true);
 });
 it("does not gate ordinary lesson support or focused exercise coaching",()=>{
  expect(requiresVerifiedSpeakingAttempt({mode:"topic_practice",currentLessonId:"lesson-1",currentExerciseId:null})).toBe(false);
  expect(requiresVerifiedSpeakingAttempt({mode:"role_play",currentLessonId:"lesson-1",currentExerciseId:"exercise-1"})).toBe(false);
 });
 it("does not gate free conversation without a lesson",()=>{
  expect(requiresVerifiedSpeakingAttempt({mode:"role_play",currentLessonId:null,currentExerciseId:null})).toBe(false);
 });
});
