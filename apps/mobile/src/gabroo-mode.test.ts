import {describe,expect,it} from "vitest";
import {getInitialGabrooMode} from "./gabroo-mode.js";

describe("getInitialGabrooMode",()=>{
 it("starts lesson transfer scenarios in role-play mode",()=>{
  expect(getInitialGabrooMode({isLessonTransfer:true,hasLessonContext:true,hasVocabularyChallenge:false,hasVocabularyPracticePrompt:false})).toBe("role_play");
 });
 it("keeps ordinary lesson support in topic-practice mode",()=>{
  expect(getInitialGabrooMode({isLessonTransfer:false,hasLessonContext:true,hasVocabularyChallenge:false,hasVocabularyPracticePrompt:false})).toBe("topic_practice");
 });
 it("prioritises vocabulary challenges and practice when no lesson transfer is active",()=>{
  expect(getInitialGabrooMode({isLessonTransfer:false,hasLessonContext:false,hasVocabularyChallenge:true,hasVocabularyPracticePrompt:false})).toBe("vocabulary_building");
  expect(getInitialGabrooMode({isLessonTransfer:false,hasLessonContext:false,hasVocabularyChallenge:false,hasVocabularyPracticePrompt:true})).toBe("vocabulary_building");
 });
 it("uses gentle correction for a general new conversation",()=>{
  expect(getInitialGabrooMode({isLessonTransfer:false,hasLessonContext:false,hasVocabularyChallenge:false,hasVocabularyPracticePrompt:false})).toBe("gentle_correction");
 });
});
