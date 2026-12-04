import { describe, expect, it } from "vitest";
import { createVocabularyPracticePrompt } from "./vocabulary-practice-prompt";

describe("createVocabularyPracticePrompt", () => {
  it("creates a Malayalam-to-English speaking prompt", () => {
    const prompt = createVocabularyPracticePrompt({ direction: "ml_to_en", term: "സന്തോഷം", meaning: "happiness" });
    expect(prompt).toContain("Malayalam word “സന്തോഷം”");
    expect(prompt).toContain("English meaning “happiness”");
    expect(prompt).toContain("Do not give me the answer before I try.");
  });
  it("includes an example as optional context", () => {
    const prompt = createVocabularyPracticePrompt({ direction: "en_to_ml", term: "beautiful", meaning: "സുന്ദരം", example: "The garden is beautiful." });
    expect(prompt).toContain("Example for context");
    expect(prompt).toContain("one short, everyday question at a time");
  });
  it("does not create a prompt when either word is missing", () => {
    expect(createVocabularyPracticePrompt({ direction: "ml_to_en", term: "സന്തോഷം" })).toBe("");
  });
  it("starts with a gentle hint after an Again rating", () => {
    const prompt = createVocabularyPracticePrompt({ direction: "ml_to_en", term: "സന്തോഷം", meaning: "happiness", latestRating: "again", recallSignal: "needs_revisit" });
    expect(prompt).toContain("I found this word difficult last time");
    expect(prompt).toContain("gentle clue");
  });
  it("increases challenge after an Easy rating without assuming mastery", () => {
    const prompt = createVocabularyPracticePrompt({ direction: "en_to_ml", term: "beautiful", meaning: "സുന്ദരം", latestRating: "easy", recallSignal: "recalled_after_interval" });
    expect(prompt).toContain("less obvious everyday situation");
    expect(prompt).toContain("Never treat my self-rating as proof");
  });
  it("uses a light activity for early practice", () => {
    const prompt = createVocabularyPracticePrompt({ direction: "ml_to_en", term: "സന്തോഷം", meaning: "happiness", recallSignal: "early_practice" });
    expect(prompt).toContain("Keep the activity light");
  });
  it("normalizes whitespace and bounds learner-provided text", () => {
    const prompt = createVocabularyPracticePrompt({ direction: "ml_to_en", term: "  word   ".repeat(100), meaning: "meaning" });
    expect(prompt.length).toBeLessThan(700);
    expect(prompt).not.toContain("   ");
  });
});


  it("adapts to recurring grammar feedback without treating it as a confirmed weakness", () => {
    const prompt = createVocabularyPracticePrompt({
      direction: "ml_to_en",
      term: "സന്തോഷം",
      meaning: "happiness",
      recurringFocus: ["grammar"],
    });
    expect(prompt).toContain("fresh, everyday speaking activity");
    expect(prompt).toContain("right word form and sentence structure");
    expect(prompt).toContain("not a confirmed weakness");
  });

  it("supports meaning and context transfer prompts together", () => {
    const prompt = createVocabularyPracticePrompt({
      direction: "en_to_ml",
      term: "beautiful",
      meaning: "സുന്ദരം",
      recurringFocus: ["meaning_fit", "context_naturalness"],
    });
    expect(prompt).toContain("choosing the intended meaning");
    expect(prompt).toContain("choosing a natural situation and phrasing");
  });

  it("ignores unknown coaching dimensions and limits focus count", () => {
    const prompt = createVocabularyPracticePrompt({
      direction: "ml_to_en",
      term: "സന്തോഷം",
      meaning: "happiness",
      recurringFocus: ["unknown", "grammar", "meaning_fit", "context_naturalness"],
    });
    expect(prompt).toContain("right word form");
    expect(prompt).toContain("choosing the intended meaning");
    expect(prompt).not.toContain("choosing a natural situation");
  });
