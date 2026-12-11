import {isGabrooLessonTransferSession,isGabrooModeAllowed,getGabrooInitialMode } from "./gabroo-initial-mode.js";
import {describe,expect,it} from "vitest";

describe("getGabrooInitialMode",()=>{
 it("prioritises role-play for lesson transfer sessions",()=>{
  expect(getGabrooInitialMode({isLessonTransfer:true,hasLessonContext:true,hasVocabularyPrompt:false})).toBe("role_play");
 });
 it("keeps lesson transfer in role-play mode even when another prompt is also present",()=>{
  expect(getGabrooInitialMode({isLessonTransfer:true,hasLessonContext:true,hasVocabularyPrompt:true})).toBe("role_play");
 });
 it("uses topic practice for ordinary lesson support",()=>{
  expect(getGabrooInitialMode({isLessonTransfer:false,hasLessonContext:true,hasVocabularyPrompt:false})).toBe("topic_practice");
 });
 it("uses vocabulary building for a standalone vocabulary prompt",()=>{
  expect(getGabrooInitialMode({isLessonTransfer:false,hasLessonContext:false,hasVocabularyPrompt:true})).toBe("vocabulary_building");
 });
 it("defaults to gentle correction for a general conversation",()=>{
  expect(getGabrooInitialMode({isLessonTransfer:false,hasLessonContext:false,hasVocabularyPrompt:false})).toBe("gentle_correction");
 });
});
describe("isGabrooLessonTransferSession",()=>{
 it("requires a valid attached lesson before treating a route as lesson transfer",()=>{
  expect(isGabrooLessonTransferSession({practiceMode:"lesson_transfer",hasLessonContext:true})).toBe(true);
  expect(isGabrooLessonTransferSession({practiceMode:"lesson_transfer",hasLessonContext:false})).toBe(false);
  expect(isGabrooLessonTransferSession({practiceMode:"revision",hasLessonContext:true})).toBe(false);
  expect(isGabrooLessonTransferSession({practiceMode:undefined,hasLessonContext:true})).toBe(false);
 });
});


describe("isGabrooModeAllowed",()=>{
 it("allows only role-play for lesson-transfer sessions",()=>{
  expect(isGabrooModeAllowed("role_play",true)).toBe(true);
  expect(isGabrooModeAllowed("gentle_correction",true)).toBe(false);
  expect(isGabrooModeAllowed("free_flow",true)).toBe(false);
 });
 it("preserves all conversation modes outside lesson transfer",()=>{
  for(const mode of ["role_play","gentle_correction","free_flow","topic_practice","vocabulary_building","confidence_practice","detailed_correction"]){
   expect(isGabrooModeAllowed(mode,false)).toBe(true);
  }
 });
});
