import {describe,expect,it} from "vitest";
import {getDueRevisionSummary} from "./due-revision-summary.js";

describe("due revision summary",()=>{
 it("labels a first scheduled review without implying an attempt",()=>{
  expect(getDueRevisionSummary(0,null)).toBe("First revision is due");
 });
 it("shows when the previous recall needs another look",()=>{
  expect(getDueRevisionSummary(2,"again")).toBe("2 revision attempts · Last recall needs another look");
 });
 it("shows a positive previous recall without claiming mastery",()=>{
  expect(getDueRevisionSummary(1,"good")).toBe("1 revision attempt · Last recall was marked good");
 });
 it("handles missing and invalid counts safely",()=>{
  expect(getDueRevisionSummary(3,null)).toBe("3 revision attempts · Ready to practise again");
  expect(getDueRevisionSummary(-5,null)).toBe("First revision is due");
  expect(getDueRevisionSummary(Number.NaN,null)).toBe("First revision is due");
 });
});
