import {describe,expect,it} from "vitest";
import {isGabrooTranscriptionActive} from "./gabroo-transcription-state.js";

describe("isGabrooTranscriptionActive",()=>{
 it("returns false when no transcription stage is active",()=>{
  expect(isGabrooTranscriptionActive({uploadActive:false,operationActive:false,recordingPresent:false,audioUriPresent:false})).toBe(false);
 });
 it.each(["uploadActive","operationActive","recordingPresent","audioUriPresent"] as const)("detects an active %s stage",stage=>{
  expect(isGabrooTranscriptionActive({uploadActive:false,operationActive:false,recordingPresent:false,audioUriPresent:false,[stage]:true})).toBe(true);
 });
 it("detects overlapping stages",()=>{
  expect(isGabrooTranscriptionActive({uploadActive:true,operationActive:true,recordingPresent:true,audioUriPresent:true})).toBe(true);
 });
});
