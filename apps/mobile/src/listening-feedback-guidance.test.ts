import {describe,expect,it} from "vitest";
import {getListeningAttemptGuidance} from "./listening-feedback-guidance.js";

describe("listening attempt guidance",()=>{
 it("recommends slow replay after an incorrect English listening answer",()=>{
  expect(getListeningAttemptGuidance({isListening:true,isCorrect:false,learningDirection:"en_to_ml"})).toContain("slow practice pace");
 });
 it("encourages transcript review after a correct English listening answer",()=>{
  expect(getListeningAttemptGuidance({isListening:true,isCorrect:true,learningDirection:"en_to_ml"})).toContain("Review the transcript");
 });
 it("gives Malayalam next-step guidance for Malayalam-to-English learners",()=>{
  expect(getListeningAttemptGuidance({isListening:true,isCorrect:false,learningDirection:"ml_to_en"})).toContain("ഓഡിയോ");
  expect(getListeningAttemptGuidance({isListening:true,isCorrect:true,learningDirection:"ml_to_en"})).toContain("ട്രാൻസ്ക്രിപ്റ്റ്");
 });
 it("does not add listening-specific guidance to ordinary exercises",()=>{
  expect(getListeningAttemptGuidance({isListening:false,isCorrect:false,learningDirection:"ml_to_en"})).toBeNull();
 });
});
