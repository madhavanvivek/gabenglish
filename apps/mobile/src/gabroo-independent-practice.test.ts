import {describe,expect,it} from "vitest";
import {buildGabrooIndependentPracticePrompt,buildGabrooSpacedReviewPrompt} from "./gabroo-independent-practice";

describe("Gabroo independent-practice handoff",()=>{
 it("invites an independent attempt and limits feedback to formative coaching",()=>{
  const prompt=buildGabrooIndependentPracticePrompt({title:"Introductions",prompt_ml:"നിങ്ങളെക്കുറിച്ച് മൂന്ന് വാക്യങ്ങൾ പറയൂ.",learner_instruction_en:"Say three sentences about yourself.",constraints:["Use your own details.","Do not show a model answer first."],feedback_policy:"Respond to meaning first and correct one useful pattern."});
  expect(prompt).toContain("Malayalam guidance:");
  expect(prompt).toContain("Do not show a model answer");
  expect(prompt).toContain("formative");
  expect(prompt).not.toMatch(/correct answer|answer key|score the learner/iu);
  expect(prompt.length).toBeLessThanOrEqual(1150);
 });
 it("keeps common-error corrections hidden until a matching learner attempt",()=>{
  const prompt=buildGabrooIndependentPracticePrompt({title:"Introductions",prompt_ml:"നിങ്ങളുടെ സ്വദേശം പറയൂ.",learner_instruction_en:"Say where you are from.",constraints:["Use your own district."],feedback_policy:"Correct one useful pattern at a time.",common_errors:[{learner_pattern:"I am come from Kozhikode.",correction_en:"I am from Kozhikode.",explanation_ml:"സ്ഥലം പറയാൻ am from ഉപയോഗിക്കുക.",retry_prompt_ml:"നിങ്ങളുടെ ജില്ല ഉപയോഗിച്ച് വീണ്ടും പറയൂ."}]});
  expect(prompt).toContain("Private coaching notes");
  expect(prompt).toContain("do not reveal these before the learner attempts");
  expect(prompt).toContain("I am from Kozhikode.");
  expect(prompt).toContain("formative");
  expect(prompt.length).toBeLessThanOrEqual(1150);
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
 it("keeps error coaching private until a matching learner attempt",()=>{
  const prompt=buildGabrooIndependentPracticePrompt({title:"Introductions",prompt_ml:"നിങ്ങളെക്കുറിച്ച് പറയൂ.",learner_instruction_en:"Say three sentences.",constraints:["Use your own details."],feedback_policy:"Correct one pattern gently.",common_errors:[{learner_pattern:"I am come from Kochi.",correction_en:"I am from Kochi.",explanation_ml:"ഇവിടെ am കഴിഞ്ഞ് come ചേർക്കരുത്.",retry_prompt_ml:"I am from എന്നുപയോഗിച്ച് വീണ്ടും പറയൂ."}]});
  expect(prompt).toContain("do not reveal these before the learner attempts");
  expect(prompt).toContain("I am from Kochi");
  expect(prompt.length).toBeLessThanOrEqual(1150);
 });
 it("builds a bounded, formative delayed-recall prompt",()=>{
  const prompt=buildGabrooSpacedReviewPrompt({prompt_ml:"മുമ്പ് പഠിച്ച കാര്യം ഓർത്ത് ഇംഗ്ലീഷിൽ പറയൂ.".repeat(50),context:"Return to the introductions lesson.".repeat(50)});
  expect(prompt).toContain("attempt from memory before giving examples");
  expect(prompt).toContain("Do not score, grade, claim mastery");
  expect(prompt.length).toBeLessThanOrEqual(1150);
 });
});
