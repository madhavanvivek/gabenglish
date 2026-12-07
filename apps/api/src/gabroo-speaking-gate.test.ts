import {describe,it,expect} from "vitest";
import {canChangeLessonTransferMode,requiresVerifiedSpeakingAttempt} from "./gabroo-speaking-gate.js";

describe("requiresVerifiedSpeakingAttempt",()=>{
 it("requires verified voice evidence for lesson-linked role-play",()=>{
  expect(requiresVerifiedSpeakingAttempt({mode:"role_play",currentLessonId:"lesson-1",currentExerciseId:null})).toBe(true);
 });
 it("does not gate ordinary lesson support or focused exercise coaching",()=>{
  expect(requiresVerifiedSpeakingAttempt({mode:"topic_practice",currentLessonId:"lesson-1",currentExerciseId:null})).toBe(false);
  expect(requiresVerifiedSpeakingAttempt({mode:"role_play",currentLessonId:"lesson-1",currentExerciseId:"exercise-1"})).toBe(false);
 });
 it("keeps lesson-transfer conversations in role-play mode",()=>{
  const base={currentMode:"role_play" as const,currentLessonId:"lesson-1",currentExerciseId:null};
  expect(canChangeLessonTransferMode({...base,nextMode:"role_play"})).toBe(true);
  expect(canChangeLessonTransferMode({...base,nextMode:"gentle_correction"})).toBe(false);
  expect(canChangeLessonTransferMode({...base,nextMode:undefined})).toBe(true);
 });
 it("does not lock ordinary conversations to role-play",()=>{
  expect(canChangeLessonTransferMode({currentMode:"gentle_correction",currentLessonId:"lesson-1",currentExerciseId:null,nextMode:"topic_practice"})).toBe(true);
  expect(canChangeLessonTransferMode({currentMode:"role_play",currentLessonId:null,currentExerciseId:null,nextMode:"gentle_correction"})).toBe(true);
 });
 it("does not gate free conversation without a lesson",()=>{
  expect(requiresVerifiedSpeakingAttempt({mode:"role_play",currentLessonId:null,currentExerciseId:null})).toBe(false);
 });
});
