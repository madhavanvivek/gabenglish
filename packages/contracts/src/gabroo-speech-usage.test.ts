import {describe,expect,it} from "vitest";
import {
 estimateGabrooConversationUsage,
 measureGabrooSpeechText
} from "./gabroo-speech-usage.js";

describe("Gabroo speech usage estimates",()=>{
 it("counts mixed Malayalam and English words and Unicode characters",()=>{
  expect(measureGabrooSpeechText("ഹായ്! How are you?")).toEqual({
   words:4,
   characters:17,
   nonWhitespaceCharacters:14
  });
 });
 it("returns zero usage for empty text",()=>{
  expect(measureGabrooSpeechText("  \n ")).toEqual({
   words:0,characters:3,nonWhitespaceCharacters:0
  });
 });
 it("estimates learner, Gabroo and TTS volume separately for a one-hour session",()=>{
  expect(estimateGabrooConversationUsage({
   sessionMinutes:60,
   learnerTalkSharePercent:50,
   learnerWordsPerMinute:100,
   gabrooWordsPerMinute:120,
   gabrooCharactersPerWord:6,
   pricePerMillionTtsCharacters:20
  })).toEqual({
   learnerTalkMinutes:30,
   gabrooTalkMinutes:30,
   estimatedLearnerWords:3000,
   estimatedGabrooWords:3600,
   estimatedGabrooTtsCharacters:21600,
   estimatedTtsCost:0.432
  });
 });
 it("rejects impossible shares, negative values and missing speech assumptions",()=>{
  expect(()=>estimateGabrooConversationUsage({
   sessionMinutes:60,learnerTalkSharePercent:101,
   learnerWordsPerMinute:100,gabrooWordsPerMinute:120,gabrooCharactersPerWord:6
  })).toThrow();
  expect(()=>estimateGabrooConversationUsage({
   sessionMinutes:60,learnerTalkSharePercent:50,
   learnerWordsPerMinute:-1,gabrooWordsPerMinute:120,gabrooCharactersPerWord:6
  })).toThrow();
 });
 it("omits cost when provider pricing has not been supplied",()=>{
  const result=estimateGabrooConversationUsage({
   sessionMinutes:60,learnerTalkSharePercent:50,
   learnerWordsPerMinute:100,gabrooWordsPerMinute:120,gabrooCharactersPerWord:6
  });
  expect(result).not.toHaveProperty("estimatedTtsCost");
 });
});
