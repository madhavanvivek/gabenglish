import { describe, expect, it } from "vitest";
import { validateVocabularyFeedback } from "./vocabulary-feedback.js";

const eligibleId = "11111111-1111-4111-8111-111111111111";
const otherId = "22222222-2222-4222-8222-222222222222";
const valid = {
  vocabulary_item_id: eligibleId,
  meaning_fit: "appropriate",
  grammar: "needs_work",
  context_naturalness: "unclear",
  feedback: "The intended meaning is clear; adjust the verb form.",
};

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

  it("keeps only the first record when the model repeats an eligible item", () => {
    expect(validateVocabularyFeedback([valid, { ...valid, grammar: "appropriate" }], [eligibleId])).toEqual([valid]);
  });

  it("keeps valid evaluations when a sibling evaluation is malformed", () => {
    const malformed = { ...valid, vocabulary_item_id: otherId, grammar: "mastered" };
    expect(validateVocabularyFeedback([malformed, valid], [eligibleId])).toEqual([valid]);
  });

  it("ignores malformed entries without allowing them to reserve an eligible item ID", () => {
    const malformed = { ...valid, feedback: " " };
    expect(validateVocabularyFeedback([malformed, valid], [eligibleId])).toEqual([valid]);
  });

  it("rejects an oversized evaluation array", () => {
    expect(validateVocabularyFeedback(Array.from({ length: 26 }, () => valid), [eligibleId])).toEqual([]);
  });

  it("rejects a non-array payload", () => {
    expect(validateVocabularyFeedback(valid, [eligibleId])).toEqual([]);
  });
});
