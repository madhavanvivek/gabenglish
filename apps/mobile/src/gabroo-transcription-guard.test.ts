import {describe,expect,it} from "vitest";
import {shouldAcceptGabrooTranscriptionResult} from "./gabroo-transcription-guard.js";

const current={requestId:8,currentRequestId:8,captureConversationId:"conversation-a",currentConversationId:"conversation-a",screenFocused:true,appActive:true};

describe("Gabroo transcription response ownership",()=>{
 it("accepts a current result for the active conversation",()=>{
  expect(shouldAcceptGabrooTranscriptionResult(current.requestId,current.currentRequestId,current.captureConversationId,current.currentConversationId,current.screenFocused,current.appActive)).toBe(true);
 });
 it("rejects a superseded recognition request",()=>{
  expect(shouldAcceptGabrooTranscriptionResult(7,8,current.captureConversationId,current.currentConversationId,true,true)).toBe(false);
 });
 it("rejects a response after the learner switches conversations",()=>{
  expect(shouldAcceptGabrooTranscriptionResult(8,8,"conversation-a","conversation-b",true,true)).toBe(false);
 });
 it("rejects a response after its conversation is no longer selected",()=>{
  expect(shouldAcceptGabrooTranscriptionResult(8,8,"conversation-a",null,true,true)).toBe(false);
 });
 it("rejects a response after the screen loses focus",()=>{
  expect(shouldAcceptGabrooTranscriptionResult(8,8,"conversation-a","conversation-a",false,true)).toBe(false);
 });
 it("rejects a response when the app is backgrounded",()=>{
  expect(shouldAcceptGabrooTranscriptionResult(8,8,"conversation-a","conversation-a",true,false)).toBe(false);
 });
});

describe("Gabroo transcription cleanup ownership",()=>{
 it("allows cleanup while the original conversation still owns the capture",()=>{
  expect(shouldDiscardGabrooTranscriptionCapture("conversation-a","conversation-a")).toBe(true);
 });
 it("does not let an old request discard a different conversation's recording",()=>{
  expect(shouldDiscardGabrooTranscriptionCapture("conversation-a","conversation-b")).toBe(false);
 });
 it("does not let an old request discard a capture after ownership was cleared",()=>{
  expect(shouldDiscardGabrooTranscriptionCapture("conversation-a",null)).toBe(false);
 });
});
