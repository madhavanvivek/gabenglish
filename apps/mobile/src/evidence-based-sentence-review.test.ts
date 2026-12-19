import { describe, expect, it } from "vitest";
import { getEvidenceBasedSentenceReviewPrompt } from "./evidence-based-sentence-review";

describe("evidence-based sentence review", () => {
  it("asks for exact evidence and Malayalam explanation for English learners", () => {
    const prompt = getEvidenceBasedSentenceReviewPrompt("ml_to_en");
    expect(prompt.label).toContain("വാക്യം");
    expect(prompt.message).toContain("Review only the English sentence I actually wrote");
    expect(prompt.message).toContain("quote the exact words from my sentence");
    expect(prompt.message).toContain("genuine language error");
    expect(prompt.message).toContain("optional naturalness/style improvement");
    expect(prompt.message).toContain("simple Malayalam");
  });

  it("asks for exact evidence and English explanation for Malayalam learners", () => {
    const prompt = getEvidenceBasedSentenceReviewPrompt("en_to_ml");
    expect(prompt.message).toContain("Review only the Malayalam sentence I actually wrote");
    expect(prompt.message).toContain("quote the exact words from my sentence");
    expect(prompt.message).toContain("simple English");
  });

  it("prevents invented mistakes, meaning drift, and unsupported scoring", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      const message = getEvidenceBasedSentenceReviewPrompt(direction).message;
      expect(message).toContain("never invent a quote");
      expect(message).toContain("at most one main point");
      expect(message).toContain("preserves my intended meaning");
      expect(message).toContain("ask one short clarification question");
      expect(message).toContain("Do not assign a score, level, grade, streak, or mastery claim");
    }
  });
});
