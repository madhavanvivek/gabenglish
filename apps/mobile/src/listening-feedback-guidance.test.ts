import {describe,expect,it} from "vitest";
import {getListeningAttemptGuidance} from "./listening-feedback-guidance.js";

describe("listening attempt guidance",()=>{
 it("recommends slow replay after the first incorrect listening answer",()=>{
  const guidance=getListeningAttemptGuidance({isListening:true,isCorrect:false,attemptNumber:1});
  expect(guidance).toContain("slow practice pace");
  expect(guidance).toContain("detail highlighted in your feedback");
  expect(guidance).not.toContain("A hint can help");
 });
 it("moves to transcript review and an oral retell after a second incorrect attempt",()=>{
  const guidance=getListeningAttemptGuidance({isListening:true,isCorrect:false,attemptNumber:2});
  expect(guidance).toContain("review the transcript");
  expect(guidance).toContain("saying the answer aloud");
 });
 it("encourages transcript review after a correct listening answer",()=>{
  expect(getListeningAttemptGuidance({isListening:true,isCorrect:true,attemptNumber:1})).toContain("Review the transcript");
 });
 it("does not add listening-specific guidance to ordinary exercises",()=>{
  expect(getListeningAttemptGuidance({isListening:false,isCorrect:false,attemptNumber:1})).toBeNull();
 });
 it("defaults invalid attempt numbers to the first-attempt guidance",()=>{
  expect(getListeningAttemptGuidance({isListening:true,isCorrect:false,attemptNumber:0})).toContain("slow practice pace");
 });
});
