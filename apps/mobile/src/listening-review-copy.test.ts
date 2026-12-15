import {describe,expect,it} from "vitest";
import {getListeningReviewCopy} from "./listening-review-copy.js";

describe("getListeningReviewCopy",()=>{
 it("provides Malayalam guidance for Malayalam-to-English learners",()=>{
  const copy=getListeningReviewCopy("ml_to_en");
  expect(copy.progressHeading).toContain("ശ്രവണ");
  expect(copy.latestIncorrectRecommendation).toContain("പതുക്കെ");
  expect(copy.correctStatus).toBe("ശരി");
  expect(copy.yourAnswer).toContain("ഉത്തരം");
  expect(copy.completedSuffix).toBe("പൂർത്തിയായി");
  expect(copy.practiceAgain).toContain("വീണ്ടും");
 });
 it("provides English guidance for English-to-Malayalam learners",()=>{
  const copy=getListeningReviewCopy("en_to_ml");
  expect(copy.progressHeading).toBe("LISTENING PRACTICE PROGRESS");
  expect(copy.latestIncorrectRecommendation).toContain("Replay slowly");
  expect(copy.correctStatus).toBe("Correct");
  expect(copy.completedSuffix).toBe("Completed");
  expect(copy.practiceAgain).toContain("Practise");
 });
 it("keeps the same complete UI contract in both directions",()=>{
  const malayalam=getListeningReviewCopy("ml_to_en");
  const english=getListeningReviewCopy("en_to_ml");
  expect(Object.keys(malayalam).sort()).toEqual(Object.keys(english).sort());
  for(const copy of [malayalam,english])for(const value of Object.values(copy))expect(value.trim().length).toBeGreaterThan(0);
 });
});
