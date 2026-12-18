import {describe,expect,it} from "vitest";
import {getExerciseCoachPrompts,getRevisionCoachPrompts} from "./exercise-coach-prompts.js";

describe("exercise coach prompts",()=>{
 it("offers the four guided stages in a deliberate learning order",()=>{
  expect(getExerciseCoachPrompts("ml_to_en").map(item=>item.stage)).toEqual(["hint","reasoning","correction","independent_retry"]);
 });
 it("keeps the learner responsible for the original exercise answer",()=>{
  for(const prompt of getExerciseCoachPrompts("ml_to_en"))expect(prompt.message.toLowerCase()).toMatch(/do not|don't/);
  expect(getExerciseCoachPrompts("ml_to_en")[3]!.message).toContain("submit my own attempt");
 });
 it("provides a distinct, non-empty editable prompt at every stage",()=>{
  const prompts=getExerciseCoachPrompts("ml_to_en");
  expect(new Set(prompts.map(item=>item.message)).size).toBe(4);
  for(const prompt of prompts){expect(prompt.label.length).toBeGreaterThan(0);expect(prompt.message.length).toBeGreaterThan(30);}
 });
 it("keeps Malayalam support and English practice distinct for Malayalam-speaking English learners",()=>{
  const prompts=getExerciseCoachPrompts("ml_to_en");
  expect(prompts.every(item=>item.message.includes("in Malayalam"))).toBe(true);
  expect(prompts.every(item=>item.message.includes("in English"))).toBe(true);
 });
 it("uses English support and Malayalam script for English-speaking Malayalam learners",()=>{
  const prompts=getExerciseCoachPrompts("en_to_ml");
  expect(prompts.every(item=>item.message.includes("in English"))).toBe(true);
  expect(prompts.every(item=>item.message.includes("Malayalam in its native script"))).toBe(true);
  expect(prompts.every(item=>item.message.includes("in Malayalam"))).toBe(true);
 });
 it("sets a concise feedback loop after the learner shares an attempt",()=>{
  for(const direction of ["ml_to_en","en_to_ml"] as const){
   for(const prompt of getExerciseCoachPrompts(direction)){
    expect(prompt.message).toContain("one specific thing I did well");
    expect(prompt.message).toContain("at most one important correction");
    expect(prompt.message).toContain("exactly one simple, open follow-up question");
    expect(prompt.message).toContain("Do not invent errors");
    expect(prompt.message).toMatch(/(?:do not reveal|do not give|never reveal|do not provide)[^.!?]*answer/i);
   }
  }
 });
 it("allows positive feedback without manufacturing a correction",()=>{
  const prompts=getExerciseCoachPrompts("ml_to_en");
  expect(prompts.every(item=>item.message.includes("If my attempt is already clear and correct"))).toBe(true);
 });

 it("does not let the hint stage correct or reveal an answer before an attempt",()=>{
  const hint=getExerciseCoachPrompts("ml_to_en").find(item=>item.stage==="hint")!;
  expect(hint.message).toContain("give only one small clue and one guiding question");
  expect(hint.message).toContain("Do not provide a sample answer, rewrite, or correction yet");
 });
 it("keeps reasoning unfinished until the learner has explained their thinking",()=>{
  const reasoning=getExerciseCoachPrompts("en_to_ml").find(item=>item.stage==="reasoning")!;
  expect(reasoning.message).toContain("listen and ask only one clarifying question at a time");
  expect(reasoning.message).toContain("Do not judge or correct an unfinished explanation");
 });
 it("uses a different example for teaching without disclosing the exercise answer",()=>{
  const correction=getExerciseCoachPrompts("ml_to_en").find(item=>item.stage==="correction")!;
  expect(correction.message).toContain("Teach the principle with a different example");
  expect(correction.message).toContain("not the original exercise's answer");
 });

 it("handles natural Malayalam-English code-switching without treating it as an error",()=>{
  for(const direction of ["ml_to_en","en_to_ml"] as const){
   for(const prompt of getExerciseCoachPrompts(direction)){
    expect(prompt.message).toContain("naturally mix Malayalam and English");
    expect(prompt.message).toContain("do not treat ordinary code-switching as an error");
    expect(prompt.message).toContain("Correct only mistakes relevant to the language I am practising");
    expect(prompt.message).toContain("preserve natural expressions in the other language");
   }
  }
 });

});


describe("revision coach prompts",()=>{
 it("uses recall, reasoning, transfer, then an independent original retry",()=>{
  expect(getRevisionCoachPrompts("ml_to_en").map(item=>item.stage)).toEqual(["hint","reasoning","correction","independent_retry"]);
  expect(getRevisionCoachPrompts("ml_to_en").map(item=>item.label)).toEqual(["1 · Recall a small hint","2 · Explain what I remember","3 · Practise in a fresh situation","4 · Retry independently"]);
 });
 it("uses a fresh context without disclosing the original exercise answer",()=>{
  const transfer=getRevisionCoachPrompts("ml_to_en")[2]!.message;
  expect(transfer).toContain("different everyday situation");
  expect(transfer).toContain("not the original exercise wording or answer");
  expect(transfer).toContain("Let me make my own sentence first");
  expect(transfer).toContain("do not provide a model answer before my attempt");
 });
 it("keeps the original retry independent and unassisted",()=>{
  const retry=getRevisionCoachPrompts("en_to_ml")[3]!.message;
  expect(retry).toContain("retry the original exercise independently");
  expect(retry).toContain("Do not provide its answer, choices, translation, or a model response");
  expect(retry).toContain("Wait for my own attempt before giving feedback");
 });
 it("preserves practice-language boundaries and natural code-switching",()=>{
  const englishLearner=getRevisionCoachPrompts("ml_to_en");
  const malayalamLearner=getRevisionCoachPrompts("en_to_ml");
  expect(englishLearner.every(item=>item.message.includes("in Malayalam")&&item.message.includes("in English"))).toBe(true);
  expect(malayalamLearner.every(item=>item.message.includes("in English")&&item.message.includes("Malayalam in its native script"))).toBe(true);
  for(const prompt of [...englishLearner,...malayalamLearner]){
   expect(prompt.message).toContain("do not treat ordinary code-switching as an error");
   expect(prompt.message).toContain("at most one important correction");
   expect(prompt.message).toContain("Do not invent errors");
  }
 });
 it("offers four distinct editable revision prompts",()=>{
  const prompts=getRevisionCoachPrompts("ml_to_en");
  expect(new Set(prompts.map(item=>item.message)).size).toBe(4);
  for(const prompt of prompts){expect(prompt.label.length).toBeGreaterThan(0);expect(prompt.message.length).toBeGreaterThan(100);}
 });
});
