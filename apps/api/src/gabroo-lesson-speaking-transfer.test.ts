import {describe,it,expect} from "vitest";
import {buildGabrooTeachingPolicy} from "./gabroo-teaching-policy.js";

describe("Gabroo lesson-linked speaking transfer safeguards",()=>{
  it.each(["ml_to_en","en_to_ml"] as const)("keeps %s speaking transfer learner-led and separate from lesson progress",learningDirection=>{
    const policy=buildGabrooTeachingPolicy({
      mode:"topic_practice",
      supportLanguage:learningDirection==="ml_to_en"?"ml":"en",
      learningDirection,
      stage:1,
      lessonContext:[{title:"Daily routines"}]
    });
    const guidance=policy.responseGuidance.join(" ");
    expect(guidance).toContain("lesson-linked speaking conversation, not a lesson-completion action");
    expect(guidance).toContain("fresh, everyday situation that is different from the lesson examples");
    expect(guidance).toContain("let them attempt before offering a model");
    expect(guidance).toContain("do not mark an exercise complete");
    expect(guidance).toContain("do not mark an exercise complete or claim that this conversation changes lesson progress");
  });

  it("does not create a lesson-linked transfer when there is no lesson context",()=>{
    const policy=buildGabrooTeachingPolicy({
      mode:"topic_practice",
      supportLanguage:"ml",
      learningDirection:"ml_to_en",
      stage:1
    });
    expect(policy.responseGuidance.join(" ")).not.toContain("lesson-linked speaking conversation, not a lesson-completion action");
  });

  it("keeps free-flow conversation independent from lesson-linked transfer prompts",()=>{
    const policy=buildGabrooTeachingPolicy({
      mode:"free_flow",
      supportLanguage:"ml",
      learningDirection:"ml_to_en",
      lessonContext:[{title:"Daily routines"}]
    });
    expect(policy.responseGuidance.join(" ")).not.toContain("lesson-linked speaking conversation, not a lesson-completion action");
  });
});
