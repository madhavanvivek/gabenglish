import {describe,expect,it} from "vitest";
import {getFocusedPracticeCategoryLabel,getFocusedPracticeCopy} from "./focused-practice-copy.js";

describe("focused practice interface copy",()=>{
 it("uses Malayalam interface copy for Malayalam-to-English learners",()=>{
  const value=getFocusedPracticeCopy("ml_to_en");
  expect(value.title).toBe("കുറച്ചുകൂടി പരിശീലിക്കാം");
  expect(value.check).toBe("ഉത്തരം പരിശോധിക്കുക");
  expect(value.placeholder).toBe("നിങ്ങളുടെ ഉത്തരം എഴുതൂ…");
  expect(getFocusedPracticeCategoryLabel("ml_to_en","word_order")).toBe("വാക്കുകളുടെ ക്രമം");
 });
 it("uses English interface copy for English-to-Malayalam learners",()=>{
  const value=getFocusedPracticeCopy("en_to_ml");
  expect(value.title).toBe("A little extra practice");
  expect(value.check).toBe("Check answer");
  expect(value.placeholder).toBe("Write your answer…");
  expect(getFocusedPracticeCategoryLabel("en_to_ml","word_order")).toBe("Word order");
 });
 it("localizes every supported feedback focus for both learning directions",()=>{
  const categories=["grammar","vocabulary","spelling","meaning","word_order","other"] as const;
  const malayalam=["വ്യാകരണം","പദസമ്പത്ത്","അക്ഷരവിന്യാസം","അർത്ഥം","വാക്കുകളുടെ ക്രമം","പൊതുപരിശീലനം"];
  const english=["Grammar","Vocabulary","Spelling","Meaning","Word order","General practice"];
  categories.forEach((category,index)=>{
   expect(getFocusedPracticeCategoryLabel("ml_to_en",category)).toBe(malayalam[index]);
   expect(getFocusedPracticeCategoryLabel("en_to_ml",category)).toBe(english[index]);
  });
 });
 it("formats saved-attempt counts in the learner interface language",()=>{
  expect(getFocusedPracticeCopy("ml_to_en").historyCount(2)).toContain("2");
  expect(getFocusedPracticeCopy("en_to_ml").historyCount(1)).toBe("1 saved revision attempt.");
  expect(getFocusedPracticeCopy("en_to_ml").historyCount(3)).toBe("3 saved revision attempts.");
 });
});
