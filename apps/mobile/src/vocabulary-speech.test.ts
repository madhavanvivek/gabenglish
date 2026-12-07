import {describe,expect,it} from "vitest";
import {getVocabularySpeechLocales} from "./vocabulary-speech.js";

describe("getVocabularySpeechLocales",()=>{
 it("uses Malayalam for source words and Indian English for translations in Malayalam-to-English learning",()=>{
  expect(getVocabularySpeechLocales("ml_to_en")).toEqual({sourceLanguage:"ml-IN",targetLanguage:"en-IN"});
 });

 it("reverses the speech locales for English-to-Malayalam learning",()=>{
  expect(getVocabularySpeechLocales("en_to_ml")).toEqual({sourceLanguage:"en-IN",targetLanguage:"ml-IN"});
 });
});
