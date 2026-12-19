import {describe,expect,it} from "vitest";
import {getListeningAudioRate,getListeningAudioSource,isCurrentListeningPlayback,shouldBeginListeningPause,shouldDisableListeningControls,shouldPauseListeningAudio,shouldStartListeningAudio} from "./listening-audio-lifecycle.js";

describe("listening audio app lifecycle",()=>{
 it("keeps playback available while the app is active",()=>{
  expect(shouldPauseListeningAudio("active")).toBe(false);
 });
 it.each(["inactive","background","unknown","extension"])("pauses playback when the app enters %s",state=>{
  expect(shouldPauseListeningAudio(state)).toBe(true);
 });
 it("fails safe for unexpected future lifecycle states",()=>{
  expect(shouldPauseListeningAudio("future-state")).toBe(true);
 });
});

describe("listening audio startup guard",()=>{
 it("starts a newly loaded clip only while active and uninterrupted",()=>{
  expect(shouldStartListeningAudio("active",false)).toBe(true);
 });
 it.each(["inactive","background","unknown","extension","future-state"])("does not start audio in %s state",state=>{
  expect(shouldStartListeningAudio(state,false)).toBe(false);
 });
 it("does not auto-start after an interruption even if the app is active again",()=>{
  expect(shouldStartListeningAudio("active",true)).toBe(false);
 });
});

describe("listening audio pause serialization",()=>{
 it("starts one pause for a non-active app state",()=>{
  expect(shouldBeginListeningPause("inactive",false)).toBe(true);
  expect(shouldBeginListeningPause("background",false)).toBe(true);
 });
 it("does not overlap a pause already in progress",()=>{
  expect(shouldBeginListeningPause("background",true)).toBe(false);
 });
 it("does not pause when the app is active",()=>{
  expect(shouldBeginListeningPause("active",false)).toBe(false);
 });
});

describe("listening audio playback callback ownership",()=>{
 it("accepts completion only from the current mounted playback request",()=>{
  expect(isCurrentListeningPlayback(4,4,true)).toBe(true);
 });
 it("ignores callbacks from an older playback request",()=>{
  expect(isCurrentListeningPlayback(3,4,true)).toBe(false);
 });
 it("ignores callbacks after the activity unmounts",()=>{
  expect(isCurrentListeningPlayback(4,4,false)).toBe(false);
 });
});

describe("listening control busy state",()=>{
 it("disables controls while audio is loading",()=>{
  expect(shouldDisableListeningControls(true,false)).toBe(true);
 });
 it("disables controls while audio is pausing",()=>{
  expect(shouldDisableListeningControls(false,true)).toBe(true);
 });
 it("disables controls while the native player changes speed",()=>{
  expect(shouldDisableListeningControls(false,false,true)).toBe(true);
 });
 it("disables controls while playback is starting or resuming",()=>{
  expect(shouldDisableListeningControls(false,false,false,true)).toBe(true);
 });
 it("keeps controls available when no native operation is pending",()=>{
  expect(shouldDisableListeningControls(false,false,false,false)).toBe(false);
 });
});

describe("listening recording profile selection",()=>{
 const profiles={slow_clear:"https://cdn.example.com/slow-clear.wav",natural_paced:"https://cdn.example.com/natural-paced.wav"};
 it("selects the matching independently recorded asset for each profile",()=>{
  expect(getListeningAudioSource(undefined,profiles,"slow")).toBe(profiles.slow_clear);
  expect(getListeningAudioSource(undefined,profiles,"natural")).toBe(profiles.natural_paced);
 });
 it("uses native playback rate one for authored profile recordings",()=>{
  expect(getListeningAudioRate(profiles,"slow")).toBe(1);
  expect(getListeningAudioRate(profiles,"natural")).toBe(1);
 });
 it("retains rate-adjusted playback for legacy single-asset lessons",()=>{
  expect(getListeningAudioSource("https://cdn.example.com/legacy.wav",undefined,"slow")).toBe("https://cdn.example.com/legacy.wav");
  expect(getListeningAudioRate(undefined,"slow")).toBe(0.8);
  expect(getListeningAudioRate(undefined,"natural")).toBe(1);
 });
});
