import { describe, expect, it } from "vitest";
import {
  buildGabrooConversationNextStepPrompt,
  getGabrooConversationNextStepOptions,
} from "./gabroo-conversation-progression";

describe("Gabroo learner-controlled conversation progression", () => {
  it("offers five clear next-step choices in both learning directions", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      const options = getGabrooConversationNextStepOptions(direction);
      expect(options.map((option) => option.id)).toEqual([
        "gentler", "one_step_up", "keep_talking", "clarify", "wrap_up",
      ]);
      expect(options.every((option) => option.label.trim().length > 3)).toBe(true);
      expect(options.every((option) => option.prompt.trim().length > 50)).toBe(true);
    }
  });

  it("only adds a challenge after a clear response and otherwise keeps support", () => {
    const up = getGabrooConversationNextStepOptions("ml_to_en").find((item) => item.id === "one_step_up");
    expect(up?.prompt).toContain("If my last response communicated the intended meaning clearly");
    expect(up?.prompt).toContain("If my meaning was unclear or I seemed to need help, do not increase difficulty");
    expect(up?.prompt).toContain("Never infer or announce my proficiency level");
  });

  it("keeps the gentler and explanation choices supportive without giving a full answer", () => {
    const options = getGabrooConversationNextStepOptions("ml_to_en");
    const gentler = options.find((item) => item.id === "gentler")!;
    const clarify = options.find((item) => item.id === "clarify")!;
    expect(gentler.prompt).toContain("Do not provide a complete answer for me");
    expect(gentler.prompt).toContain("Do not describe this as a low level or poor performance");
    expect(clarify.prompt).toContain("Do not assume what I misunderstood");
  });

  it("uses the learner's support language for feedback in both directions", () => {
    const englishLearner = getGabrooConversationNextStepOptions("ml_to_en");
    const malayalamLearner = getGabrooConversationNextStepOptions("en_to_ml");
    expect(englishLearner.find((item) => item.id === "keep_talking")?.prompt).toContain("in Malayalam");
    expect(malayalamLearner.find((item) => item.id === "keep_talking")?.prompt).toContain("in English");
  });

  it("closes with evidence from the actual conversation and no score or mastery claim", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      const option = getGabrooConversationNextStepOptions(direction).find((item) => item.id === "wrap_up")!;
      const prompt = buildGabrooConversationNextStepPrompt(option);
      expect(prompt).toContain("only what actually happened in this conversation");
      expect(prompt).toContain("Do not assign a score, level, streak, completion badge, or mastery claim");
      expect(prompt).toContain("do not invent learner responses or facts");
      expect(prompt).toContain("not an assessment result");
    }
  });

  it("accepts natural Malayalam-English code-switching in every learner-selected next step", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      for (const option of getGabrooConversationNextStepOptions(direction)) {
        const prompt = buildGabrooConversationNextStepPrompt(option);
        expect(prompt).toContain("naturally mix Malayalam and English");
        expect(prompt).toContain("do not treat ordinary code-switching as an error");
        expect(prompt).toContain("Keep feedback focused on the target-language practice");
        expect(prompt).toContain("preserve natural expressions in the other language");
        expect(prompt).toContain("do not force word-for-word translation");
      }
    }
  });

  it("preserves the conversation thread and changes only one difficulty dimension at a time", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      for (const option of getGabrooConversationNextStepOptions(direction)) {
        const prompt = buildGabrooConversationNextStepPrompt(option);
        expect(prompt).toContain("Maintain a simple conversational thread");
        expect(prompt).toContain("never ask again for information already supplied");
        expect(prompt).toContain("Change at most one difficulty dimension at a time");
        expect(prompt).toContain("do not make the conversation progressively harder");
      }
    }
  });

  it("returns independent option objects", () => {
    const first = getGabrooConversationNextStepOptions("ml_to_en");
    first[0].label = "changed";
    expect(getGabrooConversationNextStepOptions("ml_to_en")[0].label).not.toBe("changed");
  });
});
