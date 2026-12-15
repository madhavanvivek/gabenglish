import {describe,expect,it} from "vitest";
import {getListeningFeedbackCategoryCopy} from "./listening-feedback-category-copy.js";

describe("listening feedback category copy",()=>{
 it("shows Malayalam category labels for Malayalam-to-English learners",()=>{
  expect(getListeningFeedbackCategoryCopy("grammar","ml_to_en")).toEqual({heading:"പരിശീലന മേഖല",label:"വ്യാകരണം"});
  expect(getListeningFeedbackCategoryCopy("word_order","ml_to_en").label).toBe("പദക്രമം");
  expect(getListeningFeedbackCategoryCopy("other","ml_to_en").label).toBe("പൊതുപരിശീലനം");
 });
 it("keeps English category labels for English-to-Malayalam learners",()=>{
  expect(getListeningFeedbackCategoryCopy("vocabulary","en_to_ml")).toEqual({heading:"Practice focus",label:"Vocabulary"});
  expect(getListeningFeedbackCategoryCopy("spelling","en_to_ml").label).toBe("Spelling");
 });
});
