import {describe,expect,it} from "vitest";
import {
 estimateGabrooConversationUsage,
 measureGabrooSpeechText,
 measureGabrooSpeechTexts
} from "./gabroo-speech-usage.js";

describe("Gabroo speech usage estimates",()=>{
 it("counts mixed Malayalam and English words and Unicode characters",()=>{
  expect(measureGabrooSpeechText("ഹായ്! How are you?")).toEqual({
   words:4,
   characters:18,
   nonWhitespaceCharacters:15
  });
 });
 it("returns zero usage for empty text",()=>{
  expect(measureGabrooSpeechText("  \n ")).toEqual({
   words:0,characters:4,nonWhitespaceCharacters:0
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
 it("aggregates actual Gabroo response chunks without counting inter-message separators",()=>{
  expect(measureGabrooSpeechTexts(["Hello there!","ഹായ്","How can I help?"])).toEqual({
   words:6,
   characters:29,
   nonWhitespaceCharacters:25
  });
 });
 it("counts repeated whitespace as separators rather than extra words",()=>{
  expect(measureGabrooSpeechText("Hello   there\n സുഹൃത്തേ")).toEqual({
   words:3,
   characters:23,
   nonWhitespaceCharacters:19
  });
 });
 it("omits cost when provider pricing has not been supplied",()=>{
  const result=estimateGabrooConversationUsage({
   sessionMinutes:60,learnerTalkSharePercent:50,
   learnerWordsPerMinute:100,gabrooWordsPerMinute:120,gabrooCharactersPerWord:6
  });
  expect(result).not.toHaveProperty("estimatedTtsCost");
 });
});
