import {describe,expect,it} from "vitest";
import {exerciseCoachPrompts} from "./exercise-coach-prompts.js";

describe("exercise coach prompts",()=>{
 it("offers the four guided stages in a deliberate learning order",()=>{
  expect(exerciseCoachPrompts.map(item=>item.stage)).toEqual(["hint","reasoning","correction","independent_retry"]);
 });
 it("keeps the learner responsible for the original exercise answer",()=>{
  for(const prompt of exerciseCoachPrompts)expect(prompt.message.toLowerCase()).toMatch(/do not|don't/);
  expect(exerciseCoachPrompts[3]!.message).toContain("independently");
  expect(exerciseCoachPrompts[3]!.message).toContain("submit my own attempt");
 });
 it("provides a distinct, non-empty editable prompt at every stage",()=>{
  expect(new Set(exerciseCoachPrompts.map(item=>item.message)).size).toBe(4);
  for(const prompt of exerciseCoachPrompts){expect(prompt.label.length).toBeGreaterThan(0);expect(prompt.message.length).toBeGreaterThan(30);}
 });
});
