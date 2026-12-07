import {describe,expect,it} from "vitest";
import {getGabrooSpeechPreview} from "./gabroo-speech-preview.js";

describe("getGabrooSpeechPreview",()=>{
 it("previews Malayalam when Malayalam is the learner's support language",()=>{
  expect(getGabrooSpeechPreview("ml",0.85)).toEqual({text:"നമുക്ക് ഇംഗ്ലീഷ് പരിശീലിക്കാം.",language:"ml-IN",rate:0.85});
 });
 it("previews Indian English when English is the learner's support language",()=>{
  expect(getGabrooSpeechPreview("en",1.1)).toEqual({text:"Let’s practise English together.",language:"en-IN",rate:1.1});
 });
 it("clamps out-of-range and invalid saved rates safely",()=>{
  expect(getGabrooSpeechPreview("en",0.2).rate).toBe(0.75);
  expect(getGabrooSpeechPreview("en",2).rate).toBe(1.5);
  expect(getGabrooSpeechPreview("en",Number.NaN).rate).toBe(1);
 });
 it("uses English as the safe fallback when support language is unavailable",()=>{
  expect(getGabrooSpeechPreview(undefined,1)).toEqual({text:"Let’s practise English together.",language:"en-IN",rate:1});
 });
});
