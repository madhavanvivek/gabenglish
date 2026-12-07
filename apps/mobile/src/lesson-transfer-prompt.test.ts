import {describe,expect,it} from "vitest";
import {getLessonTransferPrompt} from "./lesson-transfer-prompt.js";

describe("getLessonTransferPrompt",()=>{
 it("starts Malayalam-to-English transfer practice in natural Malayalam",()=>{
  const prompt=getLessonTransferPrompt("ml_to_en");
  expect(prompt).toContain("ഒരു സമയം ഒരു ചോദ്യം മാത്രം");
  expect(prompt).toContain("ഇംഗ്ലീഷിൽ മറുപടി");
  expect(prompt).toContain("ഉത്തരം മുൻകൂട്ടി പറയരുത്");
 });
 it("supports the reverse learning direction",()=>{
  const prompt=getLessonTransferPrompt("en_to_ml");
  expect(prompt).toContain("answer in Malayalam first");
  expect(prompt).toContain("one question at a time");
  expect(prompt).not.toContain("ഇംഗ്ലീഷിൽ മറുപടി");
 });
});
