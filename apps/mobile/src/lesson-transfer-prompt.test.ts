import {describe,expect,it} from "vitest";
import {getLessonTransferPrompt} from "./lesson-transfer-prompt.js";

describe("getLessonTransferPrompt",()=>{
 it("starts Malayalam-to-English transfer practice in natural Malayalam",()=>{
  const prompt=getLessonTransferPrompt("ml_to_en");
  expect(prompt).toContain("ഒരു സമയം ഒരു ചോദ്യം മാത്രം");
  expect(prompt).toContain("ഇംഗ്ലീഷിൽ മറുപടി");
  expect(prompt).toContain("ഉത്തരം മുൻകൂട്ടി പറയരുത്");
 });
 it("keeps Malayalam-to-English feedback attempt-first and proportionate",()=>{
  const prompt=getLessonTransferPrompt("ml_to_en");
  expect(prompt).toContain("അർത്ഥം ആദ്യം അംഗീകരിക്കൂ");
  expect(prompt).toContain("തിരുത്തൽ നിർബന്ധിക്കരുത്");
  expect(prompt).toContain("ഒരു കാര്യം മാത്രം സൗമ്യമായി");
  expect(prompt).toContain("വീണ്ടും പറയാൻ ക്ഷണിക്കൂ");
 });
 it("supports the reverse learning direction",()=>{
  const prompt=getLessonTransferPrompt("en_to_ml");
  expect(prompt).toContain("answer in Malayalam first");
  expect(prompt).toContain("one question at a time");
  expect(prompt).not.toContain("ഇംഗ്ലീഷിൽ മറുപടി");
 });
 it("keeps reverse-direction feedback attempt-first and proportionate",()=>{
  const prompt=getLessonTransferPrompt("en_to_ml");
  expect(prompt).toContain("Acknowledge what I meant before giving feedback");
  expect(prompt).toContain("do not force a correction");
  expect(prompt).toContain("single most important point gently");
  expect(prompt).toContain("invite me to express the same idea again");
  expect(prompt).toContain("Do not give me the answer before I try");
 });
});
