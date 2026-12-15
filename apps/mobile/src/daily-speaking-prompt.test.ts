import {describe,it,expect} from "vitest";
import {getDailySpeakingPrompt,getDailySpeakingUiCopy} from "./daily-speaking-prompt.js";

describe("daily speaking prompt",()=>{
 it("returns the same prompt throughout one local calendar day",()=>{
  const morning=new Date(2026,11,3,8,0);
  const evening=new Date(2026,11,3,21,30);
  expect(getDailySpeakingPrompt("ml_to_en",morning)).toEqual(getDailySpeakingPrompt("ml_to_en",evening));
 });
 it("rotates prompts across days without randomness",()=>{
  const first=getDailySpeakingPrompt("ml_to_en",new Date(2026,11,3));
  const next=getDailySpeakingPrompt("ml_to_en",new Date(2026,11,4));
  expect(first).not.toEqual(next);
  expect(getDailySpeakingPrompt("ml_to_en",new Date(2026,11,3))).toEqual(first);
 });
 it("keeps prompts aligned to the learner's selected direction",()=>{
  const date=new Date(2026,11,3);
  const english=getDailySpeakingPrompt("ml_to_en",date);
  const malayalam=getDailySpeakingPrompt("en_to_ml",date);
  expect(english.prompt).toContain("ഇംഗ്ലീഷിൽ");
  expect(malayalam.prompt).toContain("Reply in Malayalam");
 });
 it("keeps a complete week of prompts varied and actionable",()=>{
  const days=Array.from({length:7},(_,index)=>getDailySpeakingPrompt("ml_to_en",new Date(2026,11,3+index)));
  expect(new Set(days.map(item=>item.title)).size).toBe(7);
  for(const item of days){
   expect(item.prompt.trim().length).toBeGreaterThan(12);
   expect(item.practiceHint.trim().length).toBeGreaterThan(12);
  }
 });
 it("prioritises due vocabulary without exposing or inventing saved terms",()=>{
  const prompt=getDailySpeakingPrompt("ml_to_en",new Date(2026,11,3),{dueVocabularyCount:2});
  expect(prompt.title).toBe("Use a word you're reviewing");
  expect(prompt.prompt).toContain("ഇംഗ്ലീഷ് വാക്ക്");
  expect(prompt.practiceHint).toContain("clue");
 });
 it("adapts vocabulary practice in the Malayalam-learning direction",()=>{
  const prompt=getDailySpeakingPrompt("en_to_ml",new Date(2026,11,3),{dueVocabularyCount:1});
  expect(prompt.title).toBe("Practise a word you're reviewing");
  expect(prompt.prompt).toContain("Reply in Malayalam");
 });
 it("adapts lesson practice in the Malayalam-learning direction",()=>{
  const prompt=getDailySpeakingPrompt("en_to_ml",new Date(2026,11,3),{inProgressLessonCount:2});
  expect(prompt.title).toBe("Explain what you're learning");
  expect(prompt.prompt).toContain("Reply in Malayalam");
 });
 it("uses current lesson progress when no vocabulary is due",()=>{
  const prompt=getDailySpeakingPrompt("ml_to_en",new Date(2026,11,3),{dueVocabularyCount:0,inProgressLessonCount:1});
  expect(prompt.title).toBe("Explain what you're learning");
  expect(prompt.prompt).toContain("പാഠത്തിൽ");
 });
 it("falls back to the daily prompt when no adaptive learning signal exists",()=>{
  const date=new Date(2026,11,3);
  expect(getDailySpeakingPrompt("ml_to_en",date,{})).toEqual(getDailySpeakingPrompt("ml_to_en",date));
 });
 it("provides a small practical hint without assigning a proficiency level",()=>{
  const prompt=getDailySpeakingPrompt("ml_to_en",new Date(2026,11,3));
  expect(prompt.title.length).toBeGreaterThan(0);
  expect(prompt.practiceHint.length).toBeGreaterThan(0);
  expect(prompt.practiceHint.toLowerCase()).not.toContain("level");
 });
 it("ignores negative and non-finite progress counts",()=>{
  const date=new Date(2026,11,3);
  const baseline=getDailySpeakingPrompt("ml_to_en",date);
  for(const value of [-1,Number.NaN,Number.POSITIVE_INFINITY]){
   expect(getDailySpeakingPrompt("ml_to_en",date,{dueVocabularyCount:value})).toEqual(baseline);
   expect(getDailySpeakingPrompt("ml_to_en",date,{inProgressLessonCount:value})).toEqual(baseline);
  }
 });
 it("keeps due vocabulary as the first priority when both progress signals exist",()=>{
  const prompt=getDailySpeakingPrompt("ml_to_en",new Date(2026,11,3),{dueVocabularyCount:1,inProgressLessonCount:3});
  expect(prompt.title).toBe("Use a word you're reviewing");
 });
 it("falls back to a stable first prompt for an invalid date",()=>{
  const invalidDate=new Date(Number.NaN);
  expect(getDailySpeakingPrompt("ml_to_en",invalidDate)).toEqual(getDailySpeakingPrompt("ml_to_en",new Date(0)));
 });

 it("uses the learner timezone when an instant falls on different calendar days",()=>{
  const instant=new Date("2026-12-04T00:30:00.000Z");
  const india=getDailySpeakingPrompt("ml_to_en",instant,{},"Asia/Kolkata");
  const losAngeles=getDailySpeakingPrompt("ml_to_en",instant,{},"America/Los_Angeles");
  expect(india).not.toEqual(losAngeles);
  expect(india).toEqual(getDailySpeakingPrompt("ml_to_en",new Date("2026-12-04T18:00:00.000Z"),{},"Asia/Kolkata"));
 });
 it("falls back to device-local rotation for an invalid saved timezone",()=>{
  const date=new Date("2026-12-04T00:30:00.000Z");
  expect(getDailySpeakingPrompt("ml_to_en",date,{},"Not/A_Timezone")).toEqual(getDailySpeakingPrompt("ml_to_en",date));
 });

 it("keeps one prompt across the repeated hour when daylight saving time ends",()=>{
  const firstOneThirty=new Date("2026-11-01T08:30:00.000Z");
  const secondOneThirty=new Date("2026-11-01T09:30:00.000Z");
  const nextLocalDay=new Date("2026-11-02T08:30:00.000Z");
  const first=getDailySpeakingPrompt("ml_to_en",firstOneThirty,{},"America/Los_Angeles");
  const repeated=getDailySpeakingPrompt("ml_to_en",secondOneThirty,{},"America/Los_Angeles");
  const next=getDailySpeakingPrompt("ml_to_en",nextLocalDay,{},"America/Los_Angeles");
  expect(first).toEqual(repeated);
  expect(next).not.toEqual(first);
 });


 it("localizes the daily speaking card metadata and controls for Malayalam learners",()=>{
  const copy=getDailySpeakingUiCopy("ml_to_en");
  expect(copy.eyebrow).toContain("സംസാര പരിശീലനം");
  expect(copy.startButton).toContain("ഗബ്രൂ");
  expect(copy.accessibilityLabel).toContain("തുടങ്ങുക");
  expect(copy.title("A small win")).toContain("സന്തോഷം");
  expect(copy.practiceHint("Try two or three sentences. Start with “Today, I…”")).toContain("വാക്യങ്ങൾ");
 });
 it("preserves English daily speaking card copy for Malayalam learners studying Malayalam",()=>{
  const copy=getDailySpeakingUiCopy("en_to_ml");
  expect(copy.eyebrow).toContain("TODAY");
  expect(copy.startButton).toBe("Practise with Gabroo");
  expect(copy.title("A small win")).toBe("A small win");
  expect(copy.practiceHint("Try two or three sentences.")).toBe("Try two or three sentences.");
 });

});
