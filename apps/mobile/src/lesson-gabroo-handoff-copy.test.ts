import {describe,expect,it} from "vitest";
import {getLessonGabrooHandoffCopy} from "./lesson-gabroo-handoff-copy.js";

describe("lesson Gabroo handoff copy",()=>{
 it("gives Malayalam-to-English learners a clear lesson-to-conversation handoff",()=>{
  const copy=getLessonGabrooHandoffCopy("ml_to_en");
  expect(copy.practiseExercise).toContain("ഗബ്രൂവിനൊപ്പം");
  expect(copy.transferLink).toContain("പുതിയ സാഹചര്യത്തിൽ");
  expect(copy.exerciseProgress(2,5)).toContain("2 / 5");
  expect(copy.completionGate).toContain("എല്ലാ പരിശീലനങ്ങൾക്കും");
 });
 it("preserves English copy for English-to-Malayalam learners",()=>{
  const copy=getLessonGabrooHandoffCopy("en_to_ml");
  expect(copy.practiseExercise).toBe("Practise this exercise with Gabroo →");
  expect(copy.exerciseProgress(2,5)).toContain("2 of 5");
  expect(copy.completionGate).toContain("every exercise correctly");
 });
});
