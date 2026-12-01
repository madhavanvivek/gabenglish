import {describe,expect,it} from "vitest";
import {initialVocabularyReview,scheduleVocabularyReview,type RecallRating} from "./vocabulary-scheduler.js";
describe("vocabulary spaced repetition scheduler",()=>{
 const at=new Date("2026-11-25T00:00:00.000Z");
 it("starts new vocabulary as due immediately",()=>{expect(initialVocabularyReview(at)).toMatchObject({repetitions:0,intervalDays:0,easeFactor:2.5,dueAt:at});});
 it("schedules successful recall progressively",()=>{
  const first=scheduleVocabularyReview(initialVocabularyReview(at),4,at);
  expect(first.intervalDays).toBe(1);
  const second=scheduleVocabularyReview(first,5,first.dueAt);
  expect(second.intervalDays).toBe(3);
  const third=scheduleVocabularyReview(second,5,second.dueAt);
  expect(third.intervalDays).toBeGreaterThan(3);
 });
 it("resets the repetition run after a difficult recall",()=>{
  const prior={repetitions:4,intervalDays:12,easeFactor:2.5};
  const next=scheduleVocabularyReview(prior,2,at);
  expect(next).toMatchObject({repetitions:0,intervalDays:1,lastRating:2});
 });
 it("does not let ease factor fall below 1.3",()=>{
  const next=scheduleVocabularyReview({repetitions:2,intervalDays:3,easeFactor:1.31},0,at);
  expect(next.easeFactor).toBe(1.3);
 });
 it("caps ease factor at four",()=>{
  const next=scheduleVocabularyReview({repetitions:2,intervalDays:3,easeFactor:3.99},5,at);
  expect(next.easeFactor).toBe(4);
 });
 it("rejects invalid ratings and dates",()=>{
  expect(()=>scheduleVocabularyReview({repetitions:0,intervalDays:0,easeFactor:2.5},6 as unknown as RecallRating,at)).toThrow();
  expect(()=>scheduleVocabularyReview({repetitions:0,intervalDays:0,easeFactor:2.5},3,new Date("invalid"))).toThrow();
 });
 it("rejects corrupt persisted repetition counts and intervals",()=>{
  expect(()=>scheduleVocabularyReview({repetitions:-1,intervalDays:0,easeFactor:2.5},4,at)).toThrow("Repetition count");
  expect(()=>scheduleVocabularyReview({repetitions:1.5,intervalDays:0,easeFactor:2.5},4,at)).toThrow("Repetition count");
  expect(()=>scheduleVocabularyReview({repetitions:0,intervalDays:-1,easeFactor:2.5},4,at)).toThrow("Review interval");
  expect(()=>scheduleVocabularyReview({repetitions:0,intervalDays:Number.MAX_SAFE_INTEGER+1,easeFactor:2.5},4,at)).toThrow("Review interval");
 });
 it("rejects invalid persisted ease factors instead of propagating NaN",()=>{
  expect(()=>scheduleVocabularyReview({repetitions:0,intervalDays:0,easeFactor:NaN},4,at)).toThrow("Ease factor");
  expect(()=>scheduleVocabularyReview({repetitions:0,intervalDays:0,easeFactor:1.2},4,at)).toThrow("Ease factor");
  expect(()=>scheduleVocabularyReview({repetitions:0,intervalDays:0,easeFactor:4.1},4,at)).toThrow("Ease factor");
 });
 it("rejects intervals that overflow the supported JavaScript date range",()=>{
  expect(()=>scheduleVocabularyReview({repetitions:2,intervalDays:8_000_000_000,easeFactor:4},5,at)).toThrow("supported date range");
 });
 it("rejects repetition counter overflow and unsafe calculated intervals",()=>{
  expect(()=>scheduleVocabularyReview({repetitions:Number.MAX_SAFE_INTEGER,intervalDays:3,easeFactor:2.5},5,at)).toThrow("cannot be increased safely");
  expect(()=>scheduleVocabularyReview({repetitions:2,intervalDays:Number.MAX_SAFE_INTEGER,easeFactor:4},5,at)).toThrow("safe integer limits");
 });
 it("rejects an invalid initial review date",()=>{
  expect(()=>initialVocabularyReview(new Date("invalid"))).toThrow("valid date");
 });
});
