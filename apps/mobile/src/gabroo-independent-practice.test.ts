import {describe,expect,it} from "vitest";
import {buildGabrooIndependentPracticePrompt} from "./gabroo-independent-practice";

describe("Gabroo independent-practice handoff",()=>{
 it("invites an independent attempt and limits feedback to formative coaching",()=>{
  const prompt=buildGabrooIndependentPracticePrompt({title:"Introductions",prompt_ml:"നിങ്ങളെക്കുറിച്ച് മൂന്ന് വാക്യങ്ങൾ പറയൂ.",learner_instruction_en:"Say three sentences about yourself.",constraints:["Use your own details.","Do not show a model answer first."],feedback_policy:"Respond to meaning first and correct one useful pattern."});
  expect(prompt).toContain("Malayalam guidance:");
  expect(prompt).toContain("Do not show a model answer");
  expect(prompt).toContain("formative");
  expect(prompt).not.toMatch(/correct answer|answer key|score the learner/iu);
  expect(prompt.length).toBeLessThanOrEqual(1150);
 });
 it("bounds long authored practice text before it is passed as a route parameter",()=>{
  const prompt=buildGabrooIndependentPracticePrompt({title:"Long task",prompt_ml:"മലയാളം ".repeat(100),learner_instruction_en:"Write ".repeat(100),constraints:Array(6).fill("Use your own words. ".repeat(20)),feedback_policy:"Encourage ".repeat(100)});
  expect(prompt.length).toBeLessThanOrEqual(1150);
  expect(prompt).toContain("Do not grade, score, claim mastery or CEFR level");
 });
});
