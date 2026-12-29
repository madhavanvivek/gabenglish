import {describe,it,expect} from "vitest";
import {buildGabrooTeachingPolicy} from "./gabroo-teaching-policy.js";

describe("Gabroo lesson-linked topic-practice direction",()=>{
  it.each([undefined,1,2,3,4,5] as const)("keeps Malayalam acquisition prompts in English support and Malayalam target language at stage %s",stage=>{
    const policy=buildGabrooTeachingPolicy({
      mode:"topic_practice",
      supportLanguage:"en",
      learningDirection:"en_to_ml",
      targetLanguage:"en",
      ...(stage===undefined?{}:{stage}),
      lessonContext:[{title:"Everyday greetings"}]
    });
    const guidance=policy.responseGuidance.join(" ");
    expect(policy.targetLanguage).toBe("ml");
    expect(guidance).toContain("Ask one short question in English");
    expect(guidance).toContain("answer in simple Malayalam using Malayalam script");
    expect(guidance).not.toContain("invite the learner to answer in simple English");
    expect(guidance).not.toContain("Ask one short question in Malayalam");
  });

  it("does not add lesson-transfer speaking prompts to a focused exercise",()=>{
    const policy=buildGabrooTeachingPolicy({
      mode:"topic_practice",
      supportLanguage:"en",
      learningDirection:"en_to_ml",
      currentExerciseId:"greetings-01",
      lessonContext:[{title:"Everyday greetings"}]
    });
    expect(policy.responseGuidance.join(" ")).not.toContain("lesson-linked speaking conversation, not a lesson-completion action");
  });

  it.each([undefined,1,2,3,4,5] as const)("keeps English acquisition prompts in Malayalam support and English target language at stage %s",stage=>{
    const policy=buildGabrooTeachingPolicy({
      mode:"topic_practice",
      supportLanguage:"ml",
      learningDirection:"ml_to_en",
      targetLanguage:"ml",
      ...(stage===undefined?{}:{stage}),
      lessonContext:[{title:"Everyday greetings"}]
    });
    const guidance=policy.responseGuidance.join(" ");
    expect(policy.targetLanguage).toBe("en");
    expect(guidance).toContain("Ask one short question in Malayalam");
    expect(guidance).toContain("invite the learner to answer in simple English");
    expect(guidance).not.toContain("Ask one short question in English");
    expect(guidance).not.toContain("answer in simple Malayalam using Malayalam script");
  });
});
