import {describe,expect,it} from "vitest";
import {getGabrooInitialMode} from "./gabroo-initial-mode.js";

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
