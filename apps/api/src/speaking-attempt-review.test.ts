import {describe,it,expect} from "vitest";
import {speakingAttemptReviewSchema} from "./speaking-attempt-review.js";

describe("educator speaking-attempt review contract",()=>{
 it("accepts a reviewed outcome with optional concise feedback",()=>{
  expect(speakingAttemptReviewSchema.safeParse({decision:"reviewed",feedback:"Clear sentence and understandable meaning."}).success).toBe(true);
  expect(speakingAttemptReviewSchema.safeParse({decision:"reviewed"}).success).toBe(true);
 });
 it("requires actionable feedback when asking the learner to retry",()=>{
  expect(speakingAttemptReviewSchema.safeParse({decision:"revision_requested"}).success).toBe(false);
  expect(speakingAttemptReviewSchema.safeParse({decision:"revision_requested",feedback:"Try using the past tense in your second sentence."}).success).toBe(true);
 });
 it("rejects unsupported scoring, progression and extra fields",()=>{
  expect(speakingAttemptReviewSchema.safeParse({decision:"reviewed",score:90}).success).toBe(false);
  expect(speakingAttemptReviewSchema.safeParse({decision:"mastered"}).success).toBe(false);
  expect(speakingAttemptReviewSchema.safeParse({decision:"reviewed",feedback:"",lesson_completed:true}).success).toBe(false);
 });
 it("bounds educator feedback to 2,000 characters",()=>{
  expect(speakingAttemptReviewSchema.safeParse({decision:"reviewed",feedback:"x".repeat(2001)}).success).toBe(false);
 });
});
