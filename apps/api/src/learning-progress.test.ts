import {describe,expect,it} from "vitest";
import {classifySkillEvidence} from "./learning-progress.js";

describe("learner skill evidence classification",()=>{
 it("withholds a status until five exercises have evidence",()=>{
  expect(classifySkillEvidence(0,100)).toBe("insufficient_evidence");
  expect(classifySkillEvidence(4,100)).toBe("insufficient_evidence");
 });
 it("marks consistently accurate evidence as strong",()=>{
  expect(classifySkillEvidence(5,80)).toBe("strong");
  expect(classifySkillEvidence(8,100)).toBe("strong");
 });
 it("identifies low accuracy as needing practice",()=>{
  expect(classifySkillEvidence(5,50)).toBe("needs_practice");
  expect(classifySkillEvidence(7,0)).toBe("needs_practice");
 });
 it("keeps intermediate results developing",()=>{
  expect(classifySkillEvidence(5,50.1)).toBe("developing");
  expect(classifySkillEvidence(9,79.9)).toBe("developing");
 });
 it("rejects invalid evidence values",()=>{
  expect(()=>classifySkillEvidence(-1,50)).toThrow("non-negative safe integer");
  expect(()=>classifySkillEvidence(1.5,50)).toThrow("non-negative safe integer");
  expect(()=>classifySkillEvidence(5,101)).toThrow("percentage");
  expect(()=>classifySkillEvidence(5,Number.NaN)).toThrow("percentage");
 });
});
