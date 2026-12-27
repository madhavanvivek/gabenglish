import {describe,expect,it} from "vitest";
import {canStartGabrooTranscriptionCapture,type GabrooTranscriptionCaptureReadiness} from "./gabroo-transcription-guards.js";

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
