import {describe,expect,it} from "vitest";
import {getLessonTransferScenarios} from "./lesson-transfer-scenarios.js";

describe("getLessonTransferScenarios",()=>{
 it("puts an approved lesson-focus practice option first in both directions",()=>{
  const english=getLessonTransferScenarios("ml_to_en")[0];
  expect(english?.id).toBe("lesson_focus");
  expect(english?.prompt).toContain("അംഗീകരിച്ച പാഠത്തിലെ");
  expect(english?.prompt).toContain("പാഠവുമായി ബന്ധമുണ്ടെന്ന് നടിക്കരുത്");
  const malayalam=getLessonTransferScenarios("en_to_ml")[0];
  expect(malayalam?.id).toBe("lesson_focus");
  expect(malayalam?.prompt).toContain("approved lesson");
  expect(malayalam?.prompt).toContain("do not pretend this role-play is lesson-aligned");
 });
 it("offers a lesson-focus option and five distinct everyday Malayalam-first speaking situations",()=>{
  const scenarios=getLessonTransferScenarios("ml_to_en");
  expect(scenarios.map(item=>item.id)).toEqual(["lesson_focus","home","work_study","shopping","travel","restaurant"]);
  expect(new Set(scenarios.map(item=>item.label)).size).toBe(6);
  expect(scenarios.every(item=>item.prompt.includes("ഒരു സമയം ഒരു ചോദ്യം"))).toBe(true);
  expect(scenarios.every(item=>item.prompt.includes("ഇംഗ്ലീഷിൽ"))).toBe(true);
 });
 it("offers reverse-direction scenarios with English coaching instructions",()=>{
  const scenarios=getLessonTransferScenarios("en_to_ml");
  expect(scenarios).toHaveLength(6);
  expect(scenarios.every(item=>item.prompt.includes("one question at a time"))).toBe(true);
  expect(scenarios.every(item=>item.prompt.includes("Malayalam"))).toBe(true);
 });

 it("anchors each Malayalam-to-English role-play in a distinct practical task",()=>{
  const scenarios=getLessonTransferScenarios("ml_to_en");
  expect(scenarios.find(item=>item.id==="home")?.prompt).toContain("അതിഥിക്ക് ചായയോ വെള്ളമോ");
  expect(scenarios.find(item=>item.id==="work_study")?.prompt).toContain("സമയപരിധിയും സഹായവും");
  expect(scenarios.find(item=>item.id==="shopping")?.prompt).toContain("ഷർട്ടിന്റെ വിലയും");
  expect(scenarios.find(item=>item.id==="travel")?.prompt).toContain("പ്ലാറ്റ്ഫോം");
  expect(scenarios.find(item=>item.id==="restaurant")?.prompt).toContain("ഭക്ഷണവും പാനീയവും");
  expect(scenarios.every(item=>item.prompt.includes("ഒരു സമയം ഒരു ചോദ്യം"))).toBe(true);
 });
 it("anchors reverse-direction practice in the same everyday scenarios",()=>{
  const scenarios=getLessonTransferScenarios("en_to_ml");
  expect(scenarios.find(item=>item.id==="home")?.prompt).toContain("tea or water");
  expect(scenarios.find(item=>item.id==="work_study")?.prompt).toContain("work deadline");
  expect(scenarios.find(item=>item.id==="shopping")?.prompt).toContain("shirt");
  expect(scenarios.find(item=>item.id==="travel")?.prompt).toContain("railway station");
  expect(scenarios.find(item=>item.id==="restaurant")?.prompt).toContain("ordering food");
  expect(scenarios.every(item=>item.prompt.includes("one question at a time"))).toBe(true);
 });

 it("does not reveal the answer before an attempt and avoids unnecessary corrections",()=>{
  const ml=getLessonTransferScenarios("ml_to_en");
  expect(ml.every(item=>item.prompt.includes("ഞാൻ ശ്രമിക്കുന്നതിന് മുമ്പ് പൂർണ്ണമായ ഉത്തരം പറഞ്ഞുകൊടുക്കരുത്"))).toBe(true);
  expect(ml.every(item=>item.prompt.includes("തിരുത്തൽ നിർബന്ധിക്കരുത്"))).toBe(true);
  const en=getLessonTransferScenarios("en_to_ml");
  expect(en.every(item=>item.prompt.includes("Do not give me the full answer before I attempt it"))).toBe(true);
  expect(en.every(item=>item.prompt.includes("do not force a correction"))).toBe(true);
 });
 it("keeps role-play feedback gentle and retry-oriented in both directions",()=>{
  const ml=getLessonTransferScenarios("ml_to_en");
  expect(ml.every(item=>item.prompt.includes("ഏറ്റവും പ്രധാനപ്പെട്ട ഒരു കാര്യം മാത്രം സൗമ്യമായി പറയൂ"))).toBe(true);
  expect(ml.every(item=>item.prompt.includes("അതേ ആശയം വീണ്ടും പറയാൻ ക്ഷണിക്കൂ"))).toBe(true);
  const en=getLessonTransferScenarios("en_to_ml");
  expect(en.every(item=>item.prompt.includes("only one important correction gently"))).toBe(true);
  expect(en.every(item=>item.prompt.includes("invite me to try again"))).toBe(true);
 });

});
