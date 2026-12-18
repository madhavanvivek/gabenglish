import { describe, expect, it } from "vitest";
import {
  buildGabrooListenSpeakPrompt,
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
        const prompt = buildGabrooListenSpeakPrompt(item);
        expect(prompt).toContain("LISTEN FIRST, THEN SPEAK");
        expect(prompt).toContain("Do not reveal a transcript or model answer before I attempt");
        expect(prompt).toContain("Wait for my reply");
        expect(prompt).toContain("not a scored assessment or approved curriculum");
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

  it("accepts natural Malayalam-English code-switching in every listening exercise", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      for (const exercise of getGabrooListenSpeakExercises(direction)) {
        const prompt = buildGabrooListenSpeakPrompt(exercise);
        expect(prompt).toContain("naturally mix Malayalam and English");
        expect(prompt).toContain("do not treat ordinary code-switching as an error");
        expect(prompt).toContain("Focus feedback on the target-language listening-and-speaking practice");
        expect(prompt).toContain("preserve natural expressions in the other language");
        expect(prompt).toContain("do not force word-for-word translation");
        expect(prompt).toContain("Separate listening comprehension from sentence accuracy");
        expect(prompt).toContain("at most one useful target-language improvement");
        expect(prompt).toContain("Do not mark a correctly understood detail as wrong");
      }
    }
  });

  it("returns independent exercise objects", () => {
    const first = getGabrooListenSpeakExercises("ml_to_en");
    first[0].title = "changed";
    expect(getGabrooListenSpeakExercises("ml_to_en")[0].title).toBe("Listen: a work update");
  });
});
