import {describe,expect,it} from "vitest";
import {splitGabrooSpeechText} from "./gabroo-speech.js";

describe("Gabroo Malayalam-English speech segmentation",()=>{
 it("keeps a Malayalam-only reply in one Malayalam run",()=>{
  expect(splitGabrooSpeechText("നമസ്കാരം")).toEqual([{text:"നമസ്കാരം",language:"ml"}]);
 });
 it("splits code-switched speech in order and preserves separators",()=>{
  expect(splitGabrooSpeechText("Hello, സുഖമാണോ? How are you!")).toEqual([
   {text:"Hello, ",language:"en"},
   {text:"സുഖമാണോ? ",language:"ml"},
   {text:"How are you!",language:"en"}
  ]);
 });
 it("attaches leading punctuation to the first spoken run",()=>{
  expect(splitGabrooSpeechText("“ഹായ്”")).toEqual([{text:"“ഹായ്”",language:"ml"}]);
 });
 it("returns no speech runs for whitespace or punctuation alone",()=>{
  expect(splitGabrooSpeechText("   … — ")).toEqual([]);
 });
 it("preserves digits and punctuation alongside English text",()=>{
  expect(splitGabrooSpeechText("Room 204, please.")).toEqual([{text:"Room 204, please.",language:"en"}]);
 });
});

describe("Gabroo extended Latin speech segmentation",()=>{
 it("keeps extended Latin letters in the English voice run",()=>{
  expect(splitGabrooSpeechText("Łódź, déjà vu — señorita!")).toEqual([
   {text:"Łódź, déjà vu — señorita!",language:"en"}
  ]);
 });
 it("keeps decomposed Latin accents attached to the English run",()=>{
  expect(splitGabrooSpeechText("Cafe\u0301 is ready")).toEqual([
   {text:"Cafe\u0301 is ready",language:"en"}
  ]);
 });
 it("switches cleanly between Malayalam and extended Latin words",()=>{
  expect(splitGabrooSpeechText("കഫേ Łódź is ready")).toEqual([
   {text:"കഫേ ",language:"ml"},
   {text:"Łódź is ready",language:"en"}
  ]);
 });
});

 it("preserves emoji, dashes and whitespace across mixed-language speech",()=>{
  expect(splitGabrooSpeechText("കഫേ — Łódź 😊 is ready!")).toEqual([
   {text:"കഫേ — ",language:"ml"},
   {text:"Łódź 😊 is ready!",language:"en"}
  ]);
 });
 it("keeps a numeric room reference with the English run after Malayalam",()=>{
  expect(splitGabrooSpeechText("റൂം 204 is ready")).toEqual([
   {text:"റൂം ",language:"ml"},
   {text:"204 is ready",language:"en"}
  ]);
 });

 it("preserves emoji, dashes and whitespace across mixed-language speech",()=>{
  expect(splitGabrooSpeechText("കഫേ — Łódź 😊 is ready!")).toEqual([
   {text:"കഫേ — ",language:"ml"},
   {text:"Łódź 😊 is ready!",language:"en"}
  ]);
 });
 it("keeps a numeric room reference with the English run after Malayalam",()=>{
  expect(splitGabrooSpeechText("റൂം 204 is ready")).toEqual([
   {text:"റൂം ",language:"ml"},
   {text:"204 is ready",language:"en"}
  ]);
 });
});
