import { describe, expect, it } from "vitest";
import { createVocabularyPracticePrompt, createVocabularyConversationChallengePrompt } from "./vocabulary-practice-prompt";

describe("createVocabularyPracticePrompt", () => {
  it("creates a Malayalam-to-English speaking prompt", () => {
    const prompt = createVocabularyPracticePrompt({ direction: "ml_to_en", term: "സന്തോഷം", meaning: "happiness" 
  it("adapts the next vocabulary turn to actual meaning and context, not only review ratings", () => {
    const prompt = createVocabularyPracticePrompt({
      direction: "ml_to_en",
      term: "സന്തോഷം",
      meaning: "happiness",
      latestRating: "easy",
    });
    expect(prompt).toContain("ADAPT TO MY ACTUAL WORD USE");
    expect(prompt).toContain("invite one natural extension");
    expect(prompt).toContain("ask one neutral clarification");
    expect(prompt).toContain("current answer should guide the next turn");
    expect(prompt).toContain("one good answer must not trigger an automatic difficulty jump");
    expect(prompt).toContain("Do not invent mistakes");
  });
});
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
});


describe("createVocabularyConversationChallengePrompt", () => {
  it("builds a natural multi-turn role-play around two saved words", () => {
    const prompt = createVocabularyConversationChallengePrompt({
      direction: "ml_to_en",
      words: [
        { term: "സന്തോഷം", meaning: "happiness", recurringFocus: ["meaning_fit"] },
        { term: "beautiful", meaning: "സുന്ദരം", example: "The garden is beautiful.", recurringFocus: ["grammar"] },
      ],
    });
    expect(prompt).toContain("Malayalam-to-English speaking role-play");
    expect(prompt).toContain("സന്തോഷം = happiness");
    expect(prompt).toContain("beautiful = സുന്ദരം");
    expect(prompt).toContain("later turns");
    expect(prompt).toContain("Keep feedback about each word separate");
    expect(prompt).toContain("tentative coaching ideas");
  });

  it("requires at least two valid words and caps the challenge at three", () => {
    expect(createVocabularyConversationChallengePrompt({
      direction: "en_to_ml",
      words: [{ term: "beautiful", meaning: "സുന്ദരം" }],
    })).toBe("");
    const prompt = createVocabularyConversationChallengePrompt({
      direction: "en_to_ml",
      words: [
        { term: "one", meaning: "ഒന്ന്" },
        { term: "two", meaning: "രണ്ട്" },
        { term: "three", meaning: "മൂന്ന്" },
        { term: "four", meaning: "നാല്" },
      ],
    });
    expect(prompt).toContain("one = ഒന്ന്");
    expect(prompt).toContain("three = മൂന്ന്");
    expect(prompt).not.toContain("four = നാല്");
  });

  it("uses prior role-play activity to request fresh transfer without implying mastery", () => {
    const prompt = createVocabularyConversationChallengePrompt({
      direction: "ml_to_en",
      words: [
        { term: "സന്തോഷം", meaning: "happiness", priorChallengeCount: 2, priorChallengeUsageCount: 3 },
        { term: "beautiful", meaning: "സുന്ദരം", priorChallengeCount: 0, priorChallengeUsageCount: 0 },
      ],
    });
    expect(prompt).toContain("2 earlier role-play challenge(s)");
    expect(prompt).toContain("3 detected occurrence(s)");
    expect(prompt).toContain("fresh situation");
    expect(prompt).toContain("not proof of correct use or mastery");
  });

  it("sanitizes and bounds saved word context and ignores unknown feedback dimensions", () => {
    const prompt = createVocabularyConversationChallengePrompt({
      direction: "en_to_ml",
      words: [
        { term: "  word   ".repeat(30), meaning: "meaning", recurringFocus: ["unknown"] },
        { term: "phrase", meaning: "അർത്ഥം", example: "  context   ".repeat(30) },
      ],
    });
    expect(prompt).not.toContain("   ");
    expect(prompt).not.toContain("natural context and phrasing");
    expect(prompt.length).toBeLessThan(1800);
  });

  it("responds to actual contextual use in multi-word role-plays without assuming mastery", () => {
    const prompt = createVocabularyConversationChallengePrompt({
      direction: "en_to_ml",
      words: [
        { term: "beautiful", meaning: "സുന്ദരം", priorChallengeCount: 1, priorChallengeUsageCount: 2 },
        { term: "happy", meaning: "സന്തോഷം" },
      ],
    });
    expect(prompt).toContain("ADAPT THE ROLE-PLAY TO MY ACTUAL USE OF EACH WORD");
    expect(prompt).toContain("respond to what I meant in that sentence");
    expect(prompt).toContain("ask a neutral clarification");
    expect(prompt).toContain("one small clue in English");
    expect(prompt).toContain("never as evidence of correct use, recall, or mastery");
    expect(prompt).toContain("Do not increase difficulty from one successful turn");
  });
});
