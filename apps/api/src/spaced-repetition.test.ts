import {describe,expect,it} from "vitest";
import {isReviewDue,scheduleNextReview} from "./spaced-repetition.js";

const start=new Date("2026-12-04T10:00:00.000Z");

describe("scheduleNextReview",()=>{
 it("brings an incorrect answer back after ten minutes",()=>{
  expect(scheduleNextReview({repetitions:4,intervalDays:14},0,start)).toEqual({
   repetitions:0,intervalDays:0,intervalMinutes:10,dueAt:"2026-12-04T10:10:00.000Z"
  });
 });
 it("schedules difficult recall for the next day and resets the successful streak",()=>{
  expect(scheduleNextReview({repetitions:3,intervalDays:7},1,start)).toMatchObject({
   repetitions:0,intervalDays:1,intervalMinutes:null,dueAt:"2026-12-05T10:00:00.000Z"
  });
 });
 it("uses a gentle progression for correct recall",()=>{
  expect(scheduleNextReview({repetitions:0,intervalDays:0},2,start).intervalDays).toBe(1);
  expect(scheduleNextReview({repetitions:1,intervalDays:1},2,start).intervalDays).toBe(3);
  expect(scheduleNextReview({repetitions:2,intervalDays:3},2,start).intervalDays).toBe(7);
 });
 it("gives easy recall a wider interval",()=>{
  expect(scheduleNextReview({repetitions:0,intervalDays:0},3,start).intervalDays).toBe(2);
  expect(scheduleNextReview({repetitions:1,intervalDays:2},3,start).intervalDays).toBe(5);
 });
 it("caps long intervals to avoid an unbounded review gap",()=>{
  expect(scheduleNextReview({repetitions:20,intervalDays:80},2,start).intervalDays).toBe(60);
  expect(scheduleNextReview({repetitions:20,intervalDays:80},3,start).intervalDays).toBe(90);
 });
 it("rejects invalid dates and malformed review state",()=>{
  expect(()=>scheduleNextReview({repetitions:-1,intervalDays:1},2,start)).toThrow();
  expect(()=>scheduleNextReview({repetitions:0,intervalDays:1},2,new Date("invalid"))).toThrow();
  expect(()=>scheduleNextReview({repetitions:0,intervalDays:1},4 as 2,start)).toThrow();
 });
});

describe("isReviewDue",()=>{
 it("returns true at or after the due timestamp",()=>{
  expect(isReviewDue("2026-12-04T10:00:00.000Z",start)).toBe(true);
  expect(isReviewDue("2026-12-04T09:59:59.000Z",start)).toBe(true);
 });
 it("returns false before due time or for invalid timestamps",()=>{
  expect(isReviewDue("2026-12-04T10:01:00.000Z",start)).toBe(false);
  expect(isReviewDue("not-a-date",start)).toBe(false);
 });
});
