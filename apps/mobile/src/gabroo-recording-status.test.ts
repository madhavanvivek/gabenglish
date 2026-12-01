import {describe,expect,it} from "vitest";
import {shouldFailClosedOnGabrooRecordingStatus} from "./gabroo-recording-status";

describe("Gabroo native recording status guard",()=>{
 it("fails closed when a capture expected to be active is no longer recording",()=>{
  expect(shouldFailClosedOnGabrooRecordingStatus({captureExpected:true,isRecording:false})).toBe(true);
 });
 it("does not treat active capture as interrupted",()=>{
  expect(shouldFailClosedOnGabrooRecordingStatus({captureExpected:true,isRecording:true})).toBe(false);
 });
 it("ignores status updates after intentional teardown begins",()=>{
  expect(shouldFailClosedOnGabrooRecordingStatus({captureExpected:false,isRecording:false})).toBe(false);
 });
});
