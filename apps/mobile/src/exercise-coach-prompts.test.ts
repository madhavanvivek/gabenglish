import {describe,expect,it} from "vitest";
import {getExerciseCoachPrompts} from "./exercise-coach-prompts.js";

describe("exercise coach prompts",()=>{
 it("offers the four guided stages in a deliberate learning order",()=>{
  expect(getExerciseCoachPrompts("ml_to_en").map(item=>item.stage)).toEqual(["hint","reasoning","correction","independent_retry"]);
 });
 it("keeps the learner responsible for the original exercise answer",()=>{
  for(const prompt of getExerciseCoachPrompts("ml_to_en"))expect(prompt.message.toLowerCase()).toMatch(/do not|don't/);
  expect(getExerciseCoachPrompts("ml_to_en")[3]!.message).toContain("submit my own attempt");
 });
 it("provides a distinct, non-empty editable prompt at every stage",()=>{
  const prompts=getExerciseCoachPrompts("ml_to_en");
  expect(new Set(prompts.map(item=>item.message)).size).toBe(4);
  for(const prompt of prompts){expect(prompt.label.length).toBeGreaterThan(0);expect(prompt.message.length).toBeGreaterThan(30);}
 });
 it("keeps Malayalam support and English practice distinct for Malayalam-speaking English learners",()=>{
  const prompts=getExerciseCoachPrompts("ml_to_en");
  expect(prompts.every(item=>item.message.includes("in Malayalam"))).toBe(true);
  expect(prompts.every(item=>item.message.includes("in English"))).toBe(true);
 });
 it("uses English support and Malayalam script for English-speaking Malayalam learners",()=>{
  const prompts=getExerciseCoachPrompts("en_to_ml");
  expect(prompts.every(item=>item.message.includes("in English"))).toBe(true);
  expect(prompts.every(item=>item.message.includes("Malayalam in its native script"))).toBe(true);
  expect(prompts.every(item=>item.message.includes("in Malayalam"))).toBe(true);
 });
});
