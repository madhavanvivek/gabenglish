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
  it("normalizes whitespace and bounds learner-provided text", () => {
    const prompt = createVocabularyPracticePrompt({ direction: "ml_to_en", term: "  word   ".repeat(100), meaning: "meaning" });
    expect(prompt.length).toBeLessThan(700);
    expect(prompt).not.toContain("   ");
  });
});
