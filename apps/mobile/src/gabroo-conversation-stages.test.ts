import { describe, expect, it } from "vitest";
import {
  buildGabrooConversationStagePrompt,
  getGabrooConversationStageGuides,
} from "./gabroo-conversation-stages";

describe("Gabroo structured conversation stages", () => {
  it("provides five ordered stages in both learning directions", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      const stages = getGabrooConversationStageGuides(direction);
      expect(stages.map((stage) => stage.id)).toEqual([
        "opening", "exchange", "add_detail", "resolve", "reflection",
      ]);
      expect(stages.every((stage) => stage.label.length > 3)).toBe(true);
      expect(stages.every((stage) => stage.purpose.length > 15)).toBe(true);
    }
  });

  it("keeps the add-detail step conditional on the learner's actual response", () => {
    const stage = getGabrooConversationStageGuides("ml_to_en").find((item) => item.id === "add_detail")!;
    expect(stage.prompt).toContain("If my last response communicated its intended meaning clearly");
    expect(stage.prompt).toContain("If I struggled or my meaning was unclear");
    expect(stage.prompt).toContain("Do not increase difficulty automatically");
  });

  it("does not invent role-play outcomes when resolving a scenario", () => {
    const stage = getGabrooConversationStageGuides("ml_to_en").find((item) => item.id === "resolve")!;
    expect(stage.prompt).toContain("using only the facts established by my messages");
    expect(stage.prompt).toContain("Do not invent agreement, payment, directions");
  });

  it("reflects only on actual learner language and avoids formal assessment", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      const stage = getGabrooConversationStageGuides(direction).find((item) => item.id === "reflection")!;
      expect(stage.prompt).toContain("only the messages actually exchanged");
      expect(stage.prompt).toContain("quoting my exact words");
      expect(stage.prompt).toContain("If no clear example is available, do not invent one");
      expect(stage.prompt).toContain("Do not assign a score, grade, CEFR level");
    }
  });

  it("uses the learner's support language in both directions", () => {
    const english = getGabrooConversationStageGuides("ml_to_en");
    const malayalam = getGabrooConversationStageGuides("en_to_ml");
    expect(english.find((stage) => stage.id === "exchange")?.prompt).toContain("in Malayalam");
    expect(malayalam.find((stage) => stage.id === "exchange")?.prompt).toContain("in English");
  });

  it("keeps stage prompts attached to the existing role-play", () => {
    const stages = getGabrooConversationStageGuides("ml_to_en");
    for (const stage of stages) {
      const prompt = buildGabrooConversationStagePrompt(stage);
      expect(prompt).toContain("Continue the existing role-play");
      expect(prompt).toContain("Conversation stage: " + stage.id);
      expect(prompt).toContain("not a learner level or assessment");
      expect(prompt).toContain("wait for their next turn");
    }
  });

  it("accepts natural Malayalam-English code-switching at every conversation stage", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      for (const stage of getGabrooConversationStageGuides(direction)) {
        const prompt = buildGabrooConversationStagePrompt(stage);
        expect(prompt).toContain("naturally mix Malayalam and English");
        expect(prompt).toContain("do not treat ordinary code-switching as an error");
        expect(prompt).toContain("Focus feedback on the target-language practice");
        expect(prompt).toContain("preserve natural expressions in the other language");
        expect(prompt).toContain("do not force word-for-word translation");
      }
    }
  });

  it("preserves role-play continuity and limits each turn's difficulty change", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      for (const stage of getGabrooConversationStageGuides(direction)) {
        const prompt = buildGabrooConversationStagePrompt(stage);
        expect(prompt).toContain("Maintain the existing conversational thread");
        expect(prompt).toContain("Never repeat a question already answered");
        expect(prompt).toContain("Change at most one difficulty dimension at a time");
        expect(prompt).toContain("Increase challenge only when the learner clearly handles the current step");
      }
    }
  });

  it("returns independent stage objects", () => {
    const first = getGabrooConversationStageGuides("ml_to_en");
    first[0].label = "changed";
    expect(getGabrooConversationStageGuides("ml_to_en")[0].label).not.toBe("changed");
  });
});
