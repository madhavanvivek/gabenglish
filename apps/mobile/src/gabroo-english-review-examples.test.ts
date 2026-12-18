import { describe, expect, it } from "vitest";
import {
  buildGabrooReviewExamplePrompt,
  getGabrooEnglishReviewExamples,
} from "./gabroo-english-review-examples";

describe("Gabroo English usage review example bank", () => {
  it("provides a reviewed-context draft set for Malayalam-first English learners", () => {
    const examples = getGabrooEnglishReviewExamples("ml_to_en");
    expect(examples).toHaveLength(6);
    expect(new Set(examples.map((example) => example.id)).size).toBe(6);
    expect(examples.every((example) => example.editorialStatus === "draft_pending_editorial_review")).toBe(true);
    expect(examples.filter((example) => example.classification === "genuine_error")).toHaveLength(4);
    expect(examples.filter((example) => example.classification === "optional_style")).toHaveLength(2);
  });

  it("does not label established Indian English usage as automatically wrong", () => {
    const examples = getGabrooEnglishReviewExamples("ml_to_en");
    const doubtExample = examples.find((example) => example.id === "en-indian-english-doubt");
    const morningExample = examples.find((example) => example.id === "en-today-morning");
    expect(doubtExample?.classification).toBe("optional_style");
    expect(doubtExample?.explanation).toContain("Indian English");
    expect(morningExample?.classification).toBe("optional_style");
    expect(morningExample?.explanation).toContain("not a reason to mark");
  });

  it("keeps example teaching separate from learner-specific error claims", () => {
    const examples = getGabrooEnglishReviewExamples("ml_to_en");
    for (const example of examples) {
      const prompt = buildGabrooReviewExamplePrompt(example);
      expect(prompt).toContain("This is an example, not a sentence I wrote");
      expect(prompt).toContain(example.learnerVersion);
      expect(prompt).toContain(example.suggestedVersion);
      expect(prompt).toContain(example.context);
      expect(prompt).toContain("Do not score me");
    }
  });

  it("returns no English-specific examples for the reverse learning direction", () => {
    expect(getGabrooEnglishReviewExamples("en_to_ml")).toEqual([]);
  });

  it("returns independent objects and preserves classification in the teaching prompt", () => {
    const first = getGabrooEnglishReviewExamples("ml_to_en");
    first[0].learnerVersion = "mutated";
    const fresh = getGabrooEnglishReviewExamples("ml_to_en");
    expect(fresh[0].learnerVersion).toBe("She go to work every day.");
    expect(buildGabrooReviewExamplePrompt(fresh[0])).toContain("a genuine language error");
    expect(buildGabrooReviewExamplePrompt(fresh[4])).toContain("not automatically an error");
  });
});
