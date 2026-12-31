import {describe,expect,it} from "vitest";
import {buildGabrooIndependentPracticePrompt,buildGabrooListeningPracticePrompt,buildGabrooSpacedReviewPrompt} from "./gabroo-independent-practice";

describe("Gabroo independent-practice handoff",()=>{
 it("invites an independent attempt and limits feedback to formative coaching",()=>{
  const prompt=buildGabrooIndependentPracticePrompt({title:"Introductions",prompt_ml:"നിങ്ങളെക്കുറിച്ച് മൂന്ന് വാക്യങ്ങൾ പറയൂ.",learner_instruction_en:"Say three sentences about yourself.",constraints:["Use your own details.","Do not show a model answer first."],feedback_policy:"Respond to meaning first and correct one useful pattern."});
  expect(prompt).toContain("Malayalam guidance:");
  expect(prompt).toContain("Do not show a model answer");
  expect(prompt).toContain("formative");
  expect(prompt).not.toMatch(/correct answer|answer key|score the learner/iu);
  expect(prompt.length).toBeLessThanOrEqual(1150);
 });
 it("includes the authored task title and removes blank constraints",()=>{
  const prompt=buildGabrooIndependentPracticePrompt({title:"Ask for directions",prompt_ml:"വഴി ചോദിക്കൂ.",learner_instruction_en:"Ask someone for directions.",constraints:["  ","Use a polite question.","   "],feedback_policy:"Correct one useful pattern."});
  expect(prompt).toContain("Lesson task: Ask for directions");
  expect(prompt).toContain("1. Use a polite question.");
  expect(prompt).not.toContain("2. ");
 });
 it("never embeds private correction answers in the learner-visible route prompt",()=>{
  const prompt=buildGabrooIndependentPracticePrompt({title:"Introductions",prompt_ml:"നിങ്ങളുടെ സ്വദേശം പറയൂ.",learner_instruction_en:"Say where you are from.",constraints:["Use your own district."],feedback_policy:"Correct one useful pattern at a time."});
  expect(prompt).not.toContain("Private coaching notes");
  expect(prompt).not.toContain("I am from Kozhikode.");
  expect(prompt).toContain("formative");
  expect(prompt.length).toBeLessThanOrEqual(1150);
 });
 it("creates a listening handoff without transcript or answer-key access",()=>{
  const prompt=buildGabrooListeningPracticePrompt({title:"At the railway station",instruction:"Listen to the conversation and identify the platform.",questionPrompt:"Which platform should the passenger use?"});
  expect(prompt).toContain("Listening activity: At the railway station");
  expect(prompt).toContain("Which platform should the passenger use?");
  expect(prompt).toContain("Do not reveal, request or reconstruct the hidden transcript or answer key");
  expect(prompt).toContain("Do not score, grade");
  expect(prompt.length).toBeLessThanOrEqual(1150);
 });
 it("bounds listening handoff text and keeps its release guardrail",()=>{
  const prompt=buildGabrooListeningPracticePrompt({title:"Long".repeat(100),instruction:"Listen ".repeat(200),questionPrompt:"Which? ".repeat(100)});
  expect(prompt.length).toBeLessThanOrEqual(1150);
  expect(prompt).toContain("or submit a lesson answer");
 });
 it("builds delayed spaced revision as supportive recall, not an assessment",()=>{
  const prompt=buildGabrooSpacedReviewPrompt({prompt_ml:"നിങ്ങളുടെ പേര്, താമസിക്കുന്ന സ്ഥലം, പഠിക്കുന്ന കാര്യം എന്നിവ പറയൂ.",context:"A short introduction at a community class; use a different place."});
  expect(prompt).toContain("attempt from memory");
  expect(prompt).toContain("Revision task:");
  expect(prompt).toContain("formative revision only");
  expect(prompt).not.toMatch(/success criteria|score the learner/iu);
  expect(prompt.length).toBeLessThanOrEqual(1150);
 });
 it("bounds long authored practice text before it is passed as a route parameter",()=>{
  const prompt=buildGabrooIndependentPracticePrompt({title:"Long task",prompt_ml:"മലയാളം ".repeat(100),learner_instruction_en:"Write ".repeat(100),constraints:Array(6).fill("Use your own words. ".repeat(20)),feedback_policy:"Encourage ".repeat(100)});
  expect(prompt.length).toBeLessThanOrEqual(1150);
  expect(prompt).toContain("Do not grade, score, claim mastery or CEFR level");
 });
 it("builds a bounded, formative delayed-recall prompt",()=>{
  const prompt=buildGabrooSpacedReviewPrompt({prompt_ml:"മുമ്പ് പഠിച്ച കാര്യം ഓർത്ത് ഇംഗ്ലീഷിൽ പറയൂ.".repeat(50),context:"Return to the introductions lesson.".repeat(50)});
  expect(prompt).toContain("attempt from memory before giving examples");
  expect(prompt).toContain("Do not score, grade, claim mastery");
  expect(prompt.length).toBeLessThanOrEqual(1150);
 });
});
