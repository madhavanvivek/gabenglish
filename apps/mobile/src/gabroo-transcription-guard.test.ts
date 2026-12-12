import {describe,expect,it} from "vitest";
import {getGabrooTranscriptionBackgroundAction,ownsGabrooTranscriptionCapture,shouldAcceptGabrooTranscriptionResult,shouldDiscardGabrooTranscriptionRequestAudio,shouldDiscardGabrooTranscriptionUploadAudio} from "./gabroo-transcription-guard.js";

const current={requestId:8,currentRequestId:8,captureConversationId:"conversation-a",currentConversationId:"conversation-a",screenFocused:true,appActive:true};

describe("Gabroo transcription response ownership",()=>{
 it("accepts a current result for the active conversation",()=>{
  expect(shouldAcceptGabrooTranscriptionResult(current.requestId,current.currentRequestId,current.captureConversationId,current.currentConversationId,current.screenFocused,current.appActive,true)).toBe(true);
 });
 it("rejects a superseded recognition request",()=>{
  expect(shouldAcceptGabrooTranscriptionResult(7,8,current.captureConversationId,current.currentConversationId,true,true,true)).toBe(false);
 });
 it("rejects a response after the learner switches conversations",()=>{
  expect(shouldAcceptGabrooTranscriptionResult(8,8,"conversation-a","conversation-b",true,true,true)).toBe(false);
 });
 it("rejects a response after its conversation is no longer selected",()=>{
  expect(shouldAcceptGabrooTranscriptionResult(8,8,"conversation-a",null,true,true,true)).toBe(false);
 });
 it("rejects a response after the screen loses focus",()=>{
  expect(shouldAcceptGabrooTranscriptionResult(8,8,"conversation-a","conversation-a",false,true,true)).toBe(false);
 });
 it("rejects a response when the app is backgrounded",()=>{
  expect(shouldAcceptGabrooTranscriptionResult(8,8,"conversation-a","conversation-a",true,false,true)).toBe(false);
 });
});

describe("Gabroo transcription background cleanup",()=>{
 it("waits for an active upload to handle its own abort cleanup",()=>{
  expect(getGabrooTranscriptionBackgroundAction(true,false,false,true)).toBe("wait-for-upload");
 });
 it("invalidates an active native operation instead of racing its recorder",()=>{
  expect(getGabrooTranscriptionBackgroundAction(false,true,true,true)).toBe("invalidate-native-operation");
 });
 it("discards an idle retained recording or temporary URI",()=>{
  expect(getGabrooTranscriptionBackgroundAction(false,false,false,true)).toBe("discard-audio");
  expect(getGabrooTranscriptionBackgroundAction(false,false,true,false)).toBe("discard-audio");
 });
 it("does nothing when no upload, operation, or audio is active",()=>{
  expect(getGabrooTranscriptionBackgroundAction(false,false,false,false)).toBe("none");
 });
});

describe("Gabroo transcription consent ownership",()=>{
 it("rejects a recognition response after consent is withdrawn even if its request token still matches",()=>{
  expect(shouldAcceptGabrooTranscriptionResult(8,8,"conversation-a","conversation-a",true,true,false)).toBe(false);
 });
});

describe("Gabroo transcription capture ownership",()=>{
 it("allows cleanup while the originating conversation still owns the capture",()=>{
  expect(ownsGabrooTranscriptionCapture("conversation-a","conversation-a")).toBe(true);
 });
 it("prevents stale cleanup from touching a newer conversation recording",()=>{
  expect(ownsGabrooTranscriptionCapture("conversation-a","conversation-b")).toBe(false);
  expect(ownsGabrooTranscriptionCapture("conversation-a",null)).toBe(false);
  expect(ownsGabrooTranscriptionCapture("","")).toBe(false);
 });
});

describe("Gabroo failed-request audio cleanup",()=>{
 it("allows the current failed request to discard its own capture",()=>{
  expect(shouldDiscardGabrooTranscriptionRequestAudio(8,8,"conversation-a","conversation-a")).toBe(true);
 });
 it("does not let a superseded request discard audio in the same conversation",()=>{
  expect(shouldDiscardGabrooTranscriptionRequestAudio(7,8,"conversation-a","conversation-a")).toBe(false);
 });
 it("does not let a current request discard audio after a conversation switch",()=>{
  expect(shouldDiscardGabrooTranscriptionRequestAudio(8,8,"conversation-a","conversation-b")).toBe(false);
  expect(shouldDiscardGabrooTranscriptionRequestAudio(8,8,"conversation-a",null)).toBe(false);
 });
});

describe("Gabroo upload-finally audio cleanup",()=>{
 it("keeps the capture after a successful current upload for transcript review",()=>{
  expect(shouldDiscardGabrooTranscriptionUploadAudio(8,8,"conversation-a","conversation-a",true,true,true)).toBe(false);
 });
 it("discards after the request is invalidated by navigation",()=>{
  expect(shouldDiscardGabrooTranscriptionUploadAudio(8,9,"conversation-a","conversation-a",true,true,true)).toBe(true);
 });
 it("discards when capture ownership is lost",()=>{
  expect(shouldDiscardGabrooTranscriptionUploadAudio(8,8,"conversation-a","conversation-b",true,true,true)).toBe(true);
 });
 it("discards after screen blur or app background",()=>{
  expect(shouldDiscardGabrooTranscriptionUploadAudio(8,8,"conversation-a","conversation-a",false,true,true)).toBe(true);
  expect(shouldDiscardGabrooTranscriptionUploadAudio(8,8,"conversation-a","conversation-a",true,false,true)).toBe(true);
 });
 it("discards immediately after consent is withdrawn",()=>{
  expect(shouldDiscardGabrooTranscriptionUploadAudio(8,8,"conversation-a","conversation-a",true,true,false)).toBe(true);
 });
});
