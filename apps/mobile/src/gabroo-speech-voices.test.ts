import {describe,expect,it} from "vitest";
import {getMissingGabrooSpeechLanguages,selectGabrooSpeechVoice} from "./gabroo-speech-voices.js";

const voices=[
 {identifier:"en-us",language:"en-US"},
 {identifier:"ml-in",language:"ml-IN"},
 {identifier:"en-in",language:"en-IN"},
 {identifier:"ml-my",language:"ml-MY"}
];

describe("Gabroo speech voice selection",()=>{
 it("prefers the Indian locale when it is installed",()=>{
  expect(selectGabrooSpeechVoice(voices,"ml")?.identifier).toBe("ml-in");
  expect(selectGabrooSpeechVoice(voices,"en")?.identifier).toBe("en-in");
 });
 it("falls back to another installed voice for the same language",()=>{
  expect(selectGabrooSpeechVoice([{identifier:"english-australia",language:"en-AU"}],"en")?.identifier).toBe("english-australia");
  expect(selectGabrooSpeechVoice([{identifier:"malayalam",language:"ml"}],"ml")?.identifier).toBe("malayalam");
 });
 it("normalizes case and underscore locale separators",()=>{
  expect(selectGabrooSpeechVoice([{identifier:"indian",language:"ML_in"}],"ml")?.identifier).toBe("indian");
 });
 it("never substitutes a voice from the wrong language",()=>{
  expect(selectGabrooSpeechVoice([{identifier:"english",language:"en-US"}],"ml")).toBeNull();
  expect(selectGabrooSpeechVoice([{identifier:"malayalam",language:"ml-IN"}],"en")).toBeNull();
  expect(selectGabrooSpeechVoice([],"en")).toBeNull();
 });
 it("reports only required languages without an installed matching voice",()=>{
  expect(getMissingGabrooSpeechLanguages(["ml","en","ml"],voices)).toEqual([]);
  expect(getMissingGabrooSpeechLanguages(["ml","en"],[{identifier:"english",language:"en-IN"}])).toEqual(["ml"]);
  expect(getMissingGabrooSpeechLanguages(["en"],[])).toEqual(["en"]);
 });
 it("ignores malformed voice language values",()=>{
  expect(selectGabrooSpeechVoice([
   {identifier:"blank",language:" "},
   {identifier:"good",language:"en-GB"}
  ],"en")?.identifier).toBe("good");
 });
});
