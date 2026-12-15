import {describe,expect,it} from "vitest";
import {getRevisionFocusCategory,getRevisionRetryGuidance} from "./revision-practice-guidance.js";

describe("direction-aware revision retry guidance",()=>{
 it("guides Malayalam-to-English learners in Malayalam without giving an answer",()=>{
  expect(getRevisionRetryGuidance("ml_to_en","grammar")).toBe("വാക്യത്തിന്റെ വ്യാകരണക്രമം വീണ്ടും പരിശോധിച്ച് ഇംഗ്ലീഷിൽ ഒരിക്കൽ കൂടി ശ്രമിക്കൂ.");
 });
 it("guides English-to-Malayalam learners in English and asks for a Malayalam retry",()=>{
  expect(getRevisionRetryGuidance("en_to_ml","word_order")).toBe("Reconsider the natural word order and try expressing the idea in Malayalam again.");
 });
 it("uses a safe general prompt when the category is absent or unknown",()=>{
  expect(getRevisionRetryGuidance("ml_to_en",null)).toBe("അർത്ഥം മനസ്സിൽ വെച്ച് നിങ്ങളുടെ സ്വന്തം വാക്കുകളിൽ വീണ്ടും ശ്രമിക്കൂ.");
  expect(getRevisionRetryGuidance("en_to_ml","unknown" as never)).toBe("Keep the intended meaning in mind and try again in your own Malayalam words.");
 });
 it("does not include a model answer or exercise-specific content",()=>{
  const value=getRevisionRetryGuidance("ml_to_en","vocabulary");
  expect(value).not.toMatch(/\bI am\b|\bYou are\b|\bmodel answer\b/i);
 });
});

describe("restoring Gabroo revision focus",()=>{
 it("prefers the category from the current answer result",()=>{
  expect(getRevisionFocusCategory("grammar",[{feedback_category:"spelling"}])).toBe("grammar");
 });
 it("restores the latest saved category when there is no current result",()=>{
  expect(getRevisionFocusCategory(null,[{feedback_category:"meaning"},{feedback_category:"grammar"}])).toBe("meaning");
 });
 it("skips invalid saved categories and uses the next valid one",()=>{
  expect(getRevisionFocusCategory(undefined,[{feedback_category:"unknown"},{feedback_category:"word_order"}])).toBe("word_order");
 });
 it("returns no focus when neither current nor saved feedback has a category",()=>{
  expect(getRevisionFocusCategory(undefined,[{}, {feedback_category:null}])).toBeUndefined();
 });
});
