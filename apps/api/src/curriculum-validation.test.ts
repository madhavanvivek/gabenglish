import {describe,expect,it} from "vitest";
import {containsMalayalamScript,validateVocabularyEntry} from "../../../scripts/curriculum-validation.mjs";

describe("curriculum Malayalam vocabulary validation",()=>{
 it("recognises Malayalam Unicode text rather than Latin lookalikes",()=>{
  expect(containsMalayalamScript("പേര്")).toBe(true);
  expect(containsMalayalamScript("u0D00")).toBe(false);
  expect(containsMalayalamScript("name")).toBe(false);
  expect(containsMalayalamScript("")).toBe(false);
 });
 it("accepts a complete legacy bilingual vocabulary entry",()=>{
  expect(validateVocabularyEntry({en:"name",ml:"പേര്",example:"My name is Anu.",example_ml:"എന്റെ പേര് അനു ആണ്."})).toEqual([]);
 });
 it("rejects a legacy entry whose Malayalam fields contain only Latin text",()=>{
  expect(validateVocabularyEntry({en:"name",ml:"name",example:"My name is Anu.",example_ml:"My name is Anu."})).toEqual([
   "ml must contain Malayalam-script text",
   "example_ml must contain Malayalam-script text",
  ]);
 });
 it("accepts the learner-facing vocabulary shape with Malayalam example translation",()=>{
  expect(validateVocabularyEntry({term:"name",meaning:"പേര്",example:"My name is Anu.",example_translation:"എന്റെ പേര് അനു ആണ്."})).toEqual([]);
 });
 it("rejects incomplete learner-facing translations",()=>{
  expect(validateVocabularyEntry({term:"name",meaning:"പേര്",example:"My name is Anu.",example_translation:"My name is Anu."})).toEqual([
   "example translation must contain Malayalam-script text",
  ]);
 });
 it("rejects malformed vocabulary values",()=>{
  expect(validateVocabularyEntry(null)).toEqual(["expected a vocabulary object"]);
 });
});
