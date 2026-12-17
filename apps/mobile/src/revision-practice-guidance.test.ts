import {describe,expect,it} from "vitest";
import {getLatestRevisionFocusCategory,getRevisionFocusRouteParam,getRevisionRetryGuidance} from "./revision-practice-guidance.js";

const savedAttempt=(feedback_category:unknown,attempted_at:string,response:unknown="answer",is_correct:unknown=false)=>({feedback_category,attempted_at,response,is_correct,feedback:null});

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

describe("revision focus route parameter",()=>{
 it("preserves each supported feedback category for Gabroo",()=>{
  for(const category of ["grammar","vocabulary","spelling","meaning","word_order","other"] as const){expect(getRevisionFocusRouteParam(category)).toBe(category);}
 });
 it("omits missing or unknown feedback categories",()=>{
  expect(getRevisionFocusRouteParam(undefined)).toBeUndefined();
  expect(getRevisionFocusRouteParam(null)).toBeUndefined();
  expect(getRevisionFocusRouteParam("unsupported")).toBeUndefined();
 });
});

describe("latest saved revision focus category",()=>{
 it("uses the newest categorized attempt rather than an older array entry",()=>{
  expect(getLatestRevisionFocusCategory([
   savedAttempt("grammar","2026-12-15T10:00:00Z"),
   savedAttempt("spelling","2026-12-16T10:00:00Z")
  ])).toBe("spelling");
 });
 it("skips newer attempts without a supported category",()=>{
  expect(getLatestRevisionFocusCategory([
   savedAttempt("unsupported","2026-12-17T10:00:00Z"),
   savedAttempt("meaning","2026-12-16T10:00:00Z"),
   savedAttempt(undefined,"2026-12-15T10:00:00Z")
  ])).toBe("meaning");
 });
 it("returns no category for malformed or empty history",()=>{
  expect(getLatestRevisionFocusCategory(undefined)).toBeUndefined();
  expect(getLatestRevisionFocusCategory([savedAttempt("grammar","not-a-date")])).toBeUndefined();
 });
 it("orders valid attempts by absolute time across timezone offsets",()=>{
  expect(getLatestRevisionFocusCategory([
   savedAttempt("spelling","2026-12-16T10:00:00+05:30"),
   savedAttempt("meaning","2026-12-16T06:00:00Z")
  ])).toBe("meaning");
 });
 it("rejects impossible dates and incomplete saved-attempt records",()=>{
  expect(getLatestRevisionFocusCategory([
   savedAttempt("grammar","2026-02-30T10:00:00Z"),
   savedAttempt("spelling","2026-12-16T10:00:00"),
   savedAttempt("meaning","2026-12-15T10:00:00Z","answer",true)
  ])).toBe("meaning");
 });
 it("ignores malformed entries while retaining the newest fully valid categorized attempt",()=>{
  expect(getLatestRevisionFocusCategory([
   null,
   savedAttempt("grammar","2026-12-15T10:00:00Z"),
   savedAttempt("meaning","2026-12-16T10:00:00Z",42,true),
   savedAttempt("spelling","2026-12-14T10:00:00Z","answr")
  ])).toBe("grammar");
 });
});
