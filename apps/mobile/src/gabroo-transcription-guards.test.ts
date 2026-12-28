import {describe,expect,it} from "vitest";
import {
 canStartGabrooLocalMicrophoneTest,
 canStartGabrooTranscriptionCapture,
 isGabrooTranscriptionCaptureCurrent,
 takeGabrooTranscriptionResources,
 type GabrooLocalMicrophoneTestReadiness,
 type GabrooTranscriptionCaptureReadiness
} from "./gabroo-transcription-guards.js";

const ready:GabrooTranscriptionCaptureReadiness={
 hasConversation:true,consentGranted:true,recognitionAvailable:true,
 microphonePermissionGranted:true,operationBusy:false,recordingExists:false,uploadInFlight:false
};

describe("Gabroo transcription capture guard",()=>{
 it("allows a new capture when the session is ready and no prior work owns the audio",()=>{
  expect(canStartGabrooTranscriptionCapture(ready)).toBe(true);
 });
 it.each([
  ["no active conversation",{hasConversation:false}],
  ["consent withdrawn",{consentGranted:false}],
  ["recognition unavailable",{recognitionAvailable:false}],
  ["microphone permission missing",{microphonePermissionGranted:false}],
  ["capture operation busy",{operationBusy:true}],
  ["an existing recording still owns the microphone",{recordingExists:true}],
  ["a previous transcription upload is still unresolved",{uploadInFlight:true}]
 ] as const)("blocks capture when %s",(_reason,override)=>{
  expect(canStartGabrooTranscriptionCapture({...ready,...override})).toBe(false);
 });
});

const localReady:GabrooLocalMicrophoneTestReadiness={
 consentGranted:true,voiceSessionReady:true,localOperationBusy:false,localRecordingExists:false,
 transcriptionOperationBusy:false,transcriptionRecordingExists:false,transcriptionUploadInFlight:false
};

describe("Gabroo local microphone-test guard",()=>{
 it("allows a local test when no transcription operation owns the audio resources",()=>{
  expect(canStartGabrooLocalMicrophoneTest(localReady)).toBe(true);
 });
 it.each([
  ["local consent is absent",{consentGranted:false}],
  ["voice session is not ready",{voiceSessionReady:false}],
  ["another local capture operation is starting",{localOperationBusy:true}],
  ["a local recording already exists",{localRecordingExists:true}],
  ["transcription capture or stop is in progress",{transcriptionOperationBusy:true}],
  ["a transcription recording or review file exists",{transcriptionRecordingExists:true}],
  ["a transcription upload is unresolved",{transcriptionUploadInFlight:true}]
 ] as const)("blocks the local test when %s",(_reason,override)=>{
  expect(canStartGabrooLocalMicrophoneTest({...localReady,...override})).toBe(false);
 });
});


describe("Gabroo transcription resource cleanup",()=>{
 it("detaches the recording, temporary URI and conversation before async blur cleanup",()=>{
  const refs={
   recording:{current:{id:"recording-1"}},
   uri:{current:"file:///temporary/gabroo.m4a"},
   conversationId:{current:"conversation-1"}
  };
  expect(takeGabrooTranscriptionResources(refs)).toEqual({
   recording:{id:"recording-1"},
   uri:"file:///temporary/gabroo.m4a",
   conversationId:"conversation-1"
  });
  expect(refs).toEqual({
   recording:{current:null},
   uri:{current:null},
   conversationId:{current:null}
  });
 });
});

describe("Gabroo pending transcription startup",()=>{
 const current={
  captureConversationId:"conversation-1",currentConversationId:"conversation-1",
  captureFocusGeneration:4,currentFocusGeneration:4,screenFocused:true,appActive:true
 };
 it("accepts a native recording created for the still-current focused conversation",()=>{
  expect(isGabrooTranscriptionCaptureCurrent(current)).toBe(true);
 });
 it.each([
  ["the learner switched conversations",{currentConversationId:"conversation-2"}],
  ["the screen focus generation changed",{currentFocusGeneration:5}],
  ["the Gabroo screen blurred",{screenFocused:false}],
  ["the app moved to the background",{appActive:false}]
 ] as const)("rejects a late native recording when %s",(_reason,override)=>{
  expect(isGabrooTranscriptionCaptureCurrent({...current,...override})).toBe(false);
 });
});
