import { describe, expect, it } from "vitest";
import {
  buildGabrooListenSpeakPrompt,
  buildGabrooListenFirstFeedbackGuidance,
  buildGabrooAdaptiveConversationGuidance,
  getGabrooListenSpeakExercises,
} from "./gabroo-listen-speak-loop";

describe("Gabroo listen-first speaking loop", () => {
  it("provides five listening-and-speaking exercises in both directions", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      const items = getGabrooListenSpeakExercises(direction);
      expect(items).toHaveLength(5);
      expect(items.every((item) => item.situation.length > 15)).toBe(true);
      expect(items.every((item) => item.listeningGoal.length > 10)).toBe(true);
      expect(items.every((item) => item.responseTask.length > 10)).toBe(true);
      expect(items.every((item) => item.editorialStatus === "draft_pending_editorial_review")).toBe(true);
    }
  });

  it("covers practical listening contexts with unique IDs", () => {
    const items = getGabrooListenSpeakExercises("ml_to_en");
    expect(new Set(items.map((item) => item.id)).size).toBe(5);
    expect(items.map((item) => item.id)).toEqual([
      "listen-work-update", "listen-shop-question", "listen-travel-direction",
      "listen-polite-request", "listen-past-event",
    ]);
  });

  it("requires Gabroo to speak first and withhold transcript until the learner tries", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      for (const item of getGabrooListenSpeakExercises(direction)) {
        const prompt = buildGabrooListenSpeakPrompt(item, direction);
        expect(prompt).toContain("LISTEN FIRST, THEN SPEAK");
        expect(prompt).toContain("Do not reveal a transcript or model answer before I attempt");
        expect(prompt).toContain("Wait for my reply");
        expect(prompt).toContain("not a scored assessment or approved curriculum");
        expect(prompt).toContain("Accept correct paraphrases, synonyms, and different sentence structures");
        expect(prompt).toContain("Never invent a mistake");
      }
    }
  });

  it("checks only details actually spoken and does not invent learner mistakes", () => {
    const work = getGabrooListenSpeakExercises("ml_to_en")[0];
    const travel = getGabrooListenSpeakExercises("ml_to_en")[2];
    const story = getGabrooListenSpeakExercises("ml_to_en")[4];
    expect(work.prompt).toContain("actual information you gave");
    expect(travel.prompt).toContain("directions you actually gave");
    expect(story.prompt).toContain("Do not infer memory ability, level, or mastery");
  });

  it("labels fictional practice prices and route details appropriately", () => {
    const shop = getGabrooListenSpeakExercises("ml_to_en")[1];
    const travel = getGabrooListenSpeakExercises("ml_to_en")[2];
    expect(shop.prompt).toContain("fictional practice information");
    expect(travel.situation).toContain("nearby public place");
  });

  it("returns independent exercise objects", () => {
    const first = getGabrooListenSpeakExercises("ml_to_en");
    first[0].title = "changed";
    expect(getGabrooListenSpeakExercises("ml_to_en")[0].title).toBe("Listen: a work update");
  });
});

describe("Gabroo listening feedback guidance", () => {
  it("uses Malayalam for English-learning feedback and English for Malayalam-learning feedback", () => {
    expect(buildGabrooListenFirstFeedbackGuidance("ml_to_en")).toContain("explain it in Malayalam");
    expect(buildGabrooListenFirstFeedbackGuidance("en_to_ml")).toContain("explain it in English");
  });

  it("requires evidence-based semantic feedback without scoring", () => {
    const guidance = buildGabrooListenFirstFeedbackGuidance("ml_to_en");
    expect(guidance).toContain("immediately preceding spoken line");
    expect(guidance).toContain("correct paraphrases, synonyms");
    expect(guidance).toContain("ask one neutral clarification question");
    expect(guidance).toContain("Do not infer a score");
    expect(guidance).toContain("repeat the same information more slowly");
  });
});

describe("Gabroo adaptive conversation progression", () => {
  it("uses a slightly more open follow-up after a meaningful response without jumping levels", () => {
    const guidance = buildGabrooAdaptiveConversationGuidance("ml_to_en");
    expect(guidance).toContain("one slightly more open, natural follow-up");
    expect(guidance).toContain("Add only one new conversational demand at a time");
    expect(guidance).toContain("Do not increase difficulty solely because of one fluent or correct answer");
  });

  it("scaffolds unclear, help-seeking, and off-topic replies without shaming", () => {
    const guidance = buildGabrooAdaptiveConversationGuidance("ml_to_en");
    expect(guidance).toContain("ask for one detail");
    expect(guidance).toContain("provide that support first");
    expect(guidance).toContain("reconnect it to the current situation");
    expect(guidance).toContain("Do not label the response wrong");
  });

  it("localizes language support and prohibits unsupported learner profiling", () => {
    expect(buildGabrooAdaptiveConversationGuidance("ml_to_en")).toContain("explain it in Malayalam");
    const englishGuidance = buildGabrooAdaptiveConversationGuidance("en_to_ml");
    expect(englishGuidance).toContain("explain it in English");
    expect(englishGuidance).toContain("Never assign or imply a score, CEFR level, mastery");
  });

  it("separates adaptive guidance instructions with real line breaks", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      const guidance = buildGabrooAdaptiveConversationGuidance(direction);
      expect(guidance).toContain("\n1. Respond to the meaning");
      expect(guidance).toContain("\n8. Never assign or imply");
      expect(guidance).not.toContain("\\\\n");
    }
  });
});
