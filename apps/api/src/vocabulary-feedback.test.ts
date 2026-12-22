import { describe, expect, it } from "vitest";
import { validateVocabularyFeedback } from "./vocabulary-feedback.js";

const eligibleId = "11111111-1111-4111-8111-111111111111";
const secondEligibleId = "33333333-3333-4333-8333-333333333333";
const otherId = "22222222-2222-4222-8222-222222222222";
const valid = {
  vocabulary_item_id: eligibleId,
  meaning_fit: "appropriate",
  grammar: "needs_work",
  context_naturalness: "unclear",
  feedback: "The intended meaning is clear; adjust the verb form.",
};
const secondValid = { ...valid, vocabulary_item_id: secondEligibleId, feedback: "Try the word in a complete sentence." };

describe("validateVocabularyFeedback", () => {
  it("accepts bounded dimension-specific feedback only for eligible vocabulary", () => {
    expect(validateVocabularyFeedback([valid], [eligibleId])).toEqual([valid]);
  });

  it("ignores model-invented vocabulary IDs", () => {
    expect(validateVocabularyFeedback([{ ...valid, vocabulary_item_id: otherId }], [eligibleId])).toEqual([]);
  });

  it("rejects malformed dimensions and unbounded feedback", () => {
    expect(validateVocabularyFeedback([{ ...valid, grammar: "mastered" }], [eligibleId])).toEqual([]);
    expect(validateVocabularyFeedback([{ ...valid, feedback: "x".repeat(501) }], [eligibleId])).toEqual([]);
  });

  it("preserves valid feedback when a different model entry is malformed", () => {
    expect(validateVocabularyFeedback([
      { ...valid, grammar: "mastered" },
      secondValid,
    ], [eligibleId, secondEligibleId])).toEqual([secondValid]);
  });

  it("represents grammatical but contextually unnatural use without inventing a grammar error", () => {
    const unnaturalButGrammatical = {
      ...valid,
      meaning_fit: "appropriate",
      grammar: "appropriate",
      context_naturalness: "needs_work",
      feedback: "The sentence is grammatical, but this word combination sounds unusual here.",
    };
    expect(validateVocabularyFeedback([unnaturalButGrammatical], [eligibleId])).toEqual([unnaturalButGrammatical]);
  });

  it("keeps only the first valid record when the model repeats an eligible item", () => {
    expect(validateVocabularyFeedback([valid, { ...valid, grammar: "appropriate" }], [eligibleId])).toEqual([valid]);
  });

  it("rejects a non-array payload", () => {
    expect(validateVocabularyFeedback(valid, [eligibleId])).toEqual([]);
  });

  it("rejects an oversized array instead of partially trusting its prefix", () => {
    expect(validateVocabularyFeedback(Array.from({ length: 26 }, () => valid), [eligibleId])).toEqual([]);
  });
});
