import {describe,expect,it} from "vitest";
import {getLessonTransferScenarios} from "./lesson-transfer-scenarios.js";

describe("getLessonTransferScenarios",()=>{
 it("offers five distinct, everyday Malayalam-first speaking situations",()=>{
  const scenarios=getLessonTransferScenarios("ml_to_en");
  expect(scenarios.map(item=>item.id)).toEqual(["home","work_study","shopping","travel","restaurant"]);
  expect(new Set(scenarios.map(item=>item.label)).size).toBe(5);
  expect(scenarios.every(item=>/ഒരു സമയം ഒരു ചോദ്യം|ഒരു ചോദ്യം മാത്രം|ഒരു ചെറിയ ചോദ്യം മാത്രം/.test(item.prompt))).toBe(true);
  expect(scenarios.every(item=>item.prompt.includes("ഇംഗ്ലീഷിൽ"))).toBe(true);
 });
 it("offers reverse-direction scenarios with English coaching instructions",()=>{
  const scenarios=getLessonTransferScenarios("en_to_ml");
  expect(scenarios).toHaveLength(5);
  expect(scenarios.every(item=>/one (short )?question at a time/.test(item.prompt))).toBe(true);
  expect(scenarios.every(item=>item.prompt.includes("Malayalam"))).toBe(true);
 });

 it("anchors each Malayalam-to-English role-play in a distinct practical task",()=>{
  const scenarios=getLessonTransferScenarios("ml_to_en");
  expect(scenarios[0]?.prompt).toContain("അതിഥിക്ക് ചായയോ വെള്ളമോ");
  expect(scenarios[0]?.prompt).toContain("നീ വീട്ടുകാരനായി ഇംഗ്ലീഷിൽ സംസാരിക്കൂ");
  expect(scenarios[0]?.prompt).toContain("ഞാൻ അതിഥിയായി മറുപടി പറയാം");
  expect(scenarios[1]?.prompt).toContain("സമയപരിധിയും സഹായവും");
  expect(scenarios[2]?.prompt).toContain("ഷർട്ടിന്റെ വിലയും");
  expect(scenarios[3]?.prompt).toContain("പ്ലാറ്റ്ഫോം");
  expect(scenarios[4]?.prompt).toContain("ഭക്ഷണവും പാനീയവും");
  expect(scenarios.every(item=>item.prompt.includes("ഒരു സമയം ഒരു ചോദ്യം"))).toBe(true);
 });
 it("anchors reverse-direction practice in the same everyday scenarios",()=>{
  const scenarios=getLessonTransferScenarios("en_to_ml");
  expect(scenarios[0]?.prompt).toContain("tea or water");
  expect(scenarios[1]?.prompt).toContain("work deadline");
  expect(scenarios[2]?.prompt).toContain("shirt");
  expect(scenarios[3]?.prompt).toContain("railway station");
  expect(scenarios[4]?.prompt).toContain("ordering food");
  expect(scenarios.every(item=>item.prompt.includes("one question at a time"))).toBe(true);
 });
});
