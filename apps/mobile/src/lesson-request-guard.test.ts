import {describe,expect,it} from "vitest";
import {isCurrentLessonRequest} from "./lesson-request-guard.js";

describe("lesson request guard",()=>{
 it("accepts a response while its lesson request is still current",()=>{
  expect(isCurrentLessonRequest(4,4)).toBe(true);
 });
 it("rejects a delayed response after navigation starts a newer lesson request",()=>{
  expect(isCurrentLessonRequest(4,5)).toBe(false);
 });
 it("rejects a delayed response after a history retry supersedes the request",()=>{
  expect(isCurrentLessonRequest(7,8)).toBe(false);
 });
});
