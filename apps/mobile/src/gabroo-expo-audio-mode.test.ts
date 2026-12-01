import {describe,expect,it} from "vitest";
import {mapGabrooAudioMode} from "./gabroo-expo-audio-mode";

describe("Gabroo expo-audio mode mapping",()=>{
 it("maps recording mode and Android ducking consistently",()=>{
  expect(mapGabrooAudioMode({allowsRecordingIOS:true,playsInSilentModeIOS:true,shouldDuckAndroid:true})).toEqual({
   allowsRecording:true,playsInSilentMode:true,interruptionMode:"duckOthers",interruptionModeAndroid:"duckOthers"
  });
 });
 it("maps playback-only mode to non-recording and no-mix defaults",()=>{
  expect(mapGabrooAudioMode({allowsRecordingIOS:false,playsInSilentModeIOS:true})).toEqual({
   allowsRecording:false,playsInSilentMode:true,interruptionMode:"doNotMix",interruptionModeAndroid:"doNotMix"
  });
 });
 it("fails closed on omitted recording permission and preserves silent playback by default",()=>{
  expect(mapGabrooAudioMode({})).toEqual({
   allowsRecording:false,playsInSilentMode:true,interruptionMode:"doNotMix",interruptionModeAndroid:"doNotMix"
  });
 });
});
