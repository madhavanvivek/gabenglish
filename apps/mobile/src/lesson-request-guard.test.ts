import {describe,expect,it} from "vitest";
import {isCurrentLessonRequest} from "./lesson-request-guard.js";

describe("lesson request guard",()=>{
 it("accepts a response while its lesson request is still current",()=>{
  expect(isCurrentLessonRequest(4,4,"lesson-a","lesson-a")).toBe(true);
 });
 it("rejects a delayed response after navigation changes the lesson",()=>{
  expect(isCurrentLessonRequest(4,4,"lesson-a","lesson-b")).toBe(false);
 });
 it("rejects a delayed response after a newer history request supersedes it",()=>{
  expect(isCurrentLessonRequest(7,8,"lesson-a","lesson-a")).toBe(false);
 });
});
