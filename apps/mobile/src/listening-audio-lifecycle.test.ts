import {describe,expect,it} from "vitest";
import {shouldPauseListeningAudio,shouldStartListeningAudio} from "./listening-audio-lifecycle.js";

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
