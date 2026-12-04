import {describe,expect,it} from "vitest";
import {scheduleVocabularyReview} from "./vocabulary-review-schedule.js";

const now=new Date("2026-12-04T10:00:00.000Z");
const state={interval_days:6,ease_factor:2.5,repetitions:2,lapses:1};

describe("scheduleVocabularyReview",()=>{
 it("requeues Again answers in ten minutes and records a lapse",()=>{
  expect(scheduleVocabularyReview(state,"again",now)).toEqual({
   intervalDays:0,dueAt:"2026-12-04T10:10:00.000Z",repetitions:0,lapses:2,easeFactor:2.3
  });
 });
 it("schedules Hard answers for tomorrow and resets the success streak",()=>{
  expect(scheduleVocabularyReview(state,"hard",now)).toEqual({
   intervalDays:1,dueAt:"2026-12-05T10:00:00.000Z",repetitions:0,lapses:1,easeFactor:2.35
  });
 });
 it("progressively spaces Good answers",()=>{
  expect(scheduleVocabularyReview({...state,repetitions:0,interval_days:0},"good",now).intervalDays).toBe(1);
  expect(scheduleVocabularyReview({...state,repetitions:1,interval_days:1},"good",now).intervalDays).toBe(3);
  expect(scheduleVocabularyReview(state,"good",now).intervalDays).toBe(13);
 });
 it("uses wider intervals for Easy answers",()=>{
  expect(scheduleVocabularyReview({...state,repetitions:0,interval_days:0},"easy",now).intervalDays).toBe(2);
  expect(scheduleVocabularyReview({...state,repetitions:1,interval_days:2},"easy",now).intervalDays).toBe(5);
  expect(scheduleVocabularyReview(state,"easy",now).intervalDays).toBe(17);
 });
});
