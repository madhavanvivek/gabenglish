import {describe,expect,it} from "vitest";
import {getLessonTransferScenarios} from "./lesson-transfer-scenarios.js";

describe("getLessonTransferScenarios",()=>{
 it("offers five distinct, everyday Malayalam-first speaking situations",()=>{
  const scenarios=getLessonTransferScenarios("ml_to_en");
  expect(scenarios.map(item=>item.id)).toEqual(["home","work_study","shopping","travel","restaurant"]);
  expect(new Set(scenarios.map(item=>item.label)).size).toBe(5);
  expect(scenarios.every(item=>item.prompt.includes("ഒരു സമയം ഒരു ചോദ്യം"))).toBe(true);
  expect(scenarios.every(item=>item.prompt.includes("ഇംഗ്ലീഷിൽ"))).toBe(true);
  expect(scenarios.every(item=>item.prompt.includes("മാതൃകാ ഉത്തരം"))).toBe(true);
 });
 it("offers reverse-direction scenarios with English coaching instructions",()=>{
  const scenarios=getLessonTransferScenarios("en_to_ml");
  expect(scenarios).toHaveLength(5);
  expect(scenarios.every(item=>item.prompt.includes("one question at a time"))).toBe(true);
  expect(scenarios.every(item=>item.prompt.includes("Malayalam"))).toBe(true);
  expect(scenarios.every(item=>item.prompt.includes("Do not provide a model answer")||item.prompt.includes("Do not give a model answer"))).toBe(true);
 });
});
