import {describe,expect,it} from "vitest";
import {shouldPauseListeningAudio} from "./listening-audio-lifecycle.js";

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
