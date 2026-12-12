import {describe,expect,it} from "vitest";
import {shouldStartGabrooCapture,type GabrooCaptureStartConditions} from "./gabroo-capture-guard.js";

const ready:GabrooCaptureStartConditions={
 consentGranted:true,
 permissionGranted:true,
 sessionReady:true,
 appActive:true,
 screenFocused:true,
 operationInFlight:false,
 recordingExists:false,
 transcriptionRecordingExists:false,
 transcriptionUriExists:false
};

describe("Gabroo microphone capture start guard",()=>{
 it("starts only when consent, permission, session and app lifecycle are ready",()=>{
  expect(shouldStartGabrooCapture(ready)).toBe(true);
 });
 it.each([
  ["learner consent", {consentGranted:false}],
  ["OS permission", {permissionGranted:false}],
  ["voice session", {sessionReady:false}],
  ["foreground app", {appActive:false}],
  ["focused screen", {screenFocused:false}],
  ["native operation lock", {operationInFlight:true}],
  ["existing local recording", {recordingExists:true}],
  ["transcription recording", {transcriptionRecordingExists:true}],
  ["pending transcription audio", {transcriptionUriExists:true}]
 ] as const)("blocks capture when %s is not ready",(_name,override)=>{
  expect(shouldStartGabrooCapture({...ready,...override})).toBe(false);
 });
});
