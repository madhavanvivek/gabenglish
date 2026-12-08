import {describe,expect,it} from "vitest";
import {getListeningAttemptGuidance} from "./listening-feedback-guidance.js";

describe("listening attempt guidance",()=>{
 it("recommends slow replay after an incorrect listening answer",()=>{
  expect(getListeningAttemptGuidance({isListening:true,isCorrect:false})).toContain("slow practice pace");
 });
 it("encourages transcript review after a correct listening answer",()=>{
  expect(getListeningAttemptGuidance({isListening:true,isCorrect:true})).toContain("Review the transcript");
 });
 it("does not add listening-specific guidance to ordinary exercises",()=>{
  expect(getListeningAttemptGuidance({isListening:false,isCorrect:false})).toBeNull();
 });
});
