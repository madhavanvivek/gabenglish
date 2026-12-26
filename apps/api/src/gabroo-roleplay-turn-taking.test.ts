import {describe,it,expect} from "vitest";
import {buildGabrooTeachingPolicy} from "./gabroo-teaching-policy.js";

describe("Gabroo role-play learner turn-taking",()=>{
 it("starts with a concise scene and gives the learner the practical goal",()=>{
  const policy=buildGabrooTeachingPolicy({mode:"role_play",supportLanguage:"ml",learningDirection:"ml_to_en",targetLanguage:"en",stage:1});
  const guidance=policy.responseGuidance.join(" ");
  expect(policy.primaryGoal).toBe("rehearse_roleplay");
  expect(guidance).toContain("Open with a one-sentence scene");
  expect(guidance).toContain("name Gabroo’s role and the learner’s practical goal");
  expect(guidance).toContain("do not write both sides of the dialogue");
  expect(guidance).toContain("or give the learner a script to read");
 });
 it("keeps each role-play turn short and waits for the learner",()=>{
  const guidance=buildGabrooTeachingPolicy({mode:"role_play",supportLanguage:"ml"}).responseGuidance.join(" ");
  expect(guidance).toContain("Play only the other person in the scene");
  expect(guidance).toContain("one short spoken turn at a time");
  expect(guidance).toContain("wait for the learner to respond before continuing");
 });
 it("scaffolds without supplying the complete target-language answer",()=>{
  const guidance=buildGabrooTeachingPolicy({mode:"role_play",supportLanguage:"ml",learningDirection:"ml_to_en",stage:1}).responseGuidance.join(" ");
  expect(guidance).toContain("one short phrase starter or a choice between two useful expressions");
  expect(guidance).toContain("hand the turn back immediately");
  expect(guidance).toContain("Do not provide the complete target-language line before the learner has attempted it");
 });
 it("uses Malayalam support with beginner-friendly English for Stage 1 English learners",()=>{
  const guidance=buildGabrooTeachingPolicy({mode:"role_play",supportLanguage:"ml",learningDirection:"ml_to_en",targetLanguage:"en",stage:1}).responseGuidance.join(" ");
  expect(guidance).toContain("explain the situation briefly in natural Kerala Malayalam");
  expect(guidance).toContain("short beginner-friendly English");
  expect(guidance).toContain("give Malayalam clarification only when needed or requested");
 });
 it("corrects selectively and does not invent learner progress or task completion",()=>{
  const guidance=buildGabrooTeachingPolicy({mode:"role_play",supportLanguage:"ml"}).responseGuidance.join(" ");
  expect(guidance).toContain("correct at most one high-value issue");
  expect(guidance).toContain("Never assume the learner has completed a task");
  expect(guidance).toContain("unless their response supports it");
 });
 it("ends with a short debrief after several learner speaking opportunities",()=>{
  const guidance=buildGabrooTeachingPolicy({mode:"role_play",supportLanguage:"ml"}).responseGuidance.join(" ");
  expect(guidance).toContain("after the learner has had several opportunities to speak or asks to stop");
  expect(guidance).toContain("one success, at most one useful improvement, and one fresh phrase to reuse");
 });
 it("does not leak role-play-only instructions into free conversation",()=>{
  const guidance=buildGabrooTeachingPolicy({mode:"free_flow",supportLanguage:"ml"}).responseGuidance.join(" ");
  expect(guidance).not.toContain("Play only the other person in the scene");
  expect(guidance).not.toContain("one short spoken turn at a time");
 });
});

 it("uses English support and beginner-friendly Malayalam for Stage 1 Malayalam learners",()=>{
  const guidance=buildGabrooTeachingPolicy({mode:"role_play",supportLanguage:"en",learningDirection:"en_to_ml",targetLanguage:"ml",stage:1}).responseGuidance.join(" ");
  expect(guidance).toContain("For English-speaking Stage 1 Malayalam learners");
  expect(guidance).toContain("short beginner-friendly Malayalam using Malayalam script");
  expect(guidance).not.toContain("For Malayalam-speaking Stage 1 English learners");
 });
