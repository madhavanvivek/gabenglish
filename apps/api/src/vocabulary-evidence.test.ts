import { describe, expect, it } from "vitest";
import { buildVocabularyEvidenceRecord } from "./vocabulary-evidence.js";

describe("buildVocabularyEvidenceRecord", () => {
  const row = {
    id: "item-1",
    source_term: "സന്തോഷം",
    target_term: "happiness",
    review_count: 4,
    again_count: 1,
    hard_count: 1,
    good_count: 1,
    easy_count: 1,
    latest_rating: "good" as const,
    last_reviewed_at: "2026-12-04T10:00:00.000Z",
    detected_use_count: 8,
    mention_count: 3,
    sentence_attempt_count: 5,
    conversation_count: 2,
    last_detected_at: "2026-12-04T11:00:00.000Z",
    feedback_count: 2,
    latest_feedback_created_at: "2026-12-04T12:00:00.000Z",
    latest_meaning_fit: "appropriate" as const,
    latest_grammar: "needs_work" as const,
    latest_context_naturalness: "appropriate" as const,
    latest_feedback: "The meaning fits; adjust the verb form.",
  };

  it("keeps self-ratings and detected usage as separate evidence sources", () => {
    const record = buildVocabularyEvidenceRecord(row);
    expect(record.evidence.learner_self_ratings.review_count).toBe(4);
    expect(record.evidence.learner_self_ratings.ratings).toEqual({ again: 1, hard: 1, good: 1, easy: 1 });
    expect(record.evidence.detected_usage.total).toBe(8);
    expect(record.evidence.detected_usage.sentence_context_attempts).toBe(5);
    expect(record.evidence.learner_self_ratings.source).not.toBe(record.evidence.detected_usage.source);
  });

  it("reports model-generated contextual feedback without claiming verified mastery", () => {
    const record = buildVocabularyEvidenceRecord(row);
    expect(record.evidence.contextual_feedback.status).toBe("persisted_model_generated");
    expect(record.evidence.contextual_feedback.recorded_count).toBe(2);
    expect(record.evidence.contextual_feedback.latest_dimensions).toEqual({
      meaning_fit: "appropriate", grammar: "needs_work", context_naturalness: "appropriate",
    });
    expect(record.evidence.contextual_feedback.latest_feedback).toBe("The meaning fits; adjust the verb form.");
    expect(record.mastery_status).toBe("not_assessed");
  });

  it("preserves an empty history as zero evidence rather than inferred mastery", () => {
    const record = buildVocabularyEvidenceRecord({
      ...row,
      review_count: 0,
      again_count: 0,
      hard_count: 0,
      good_count: 0,
      easy_count: 0,
      latest_rating: null,
      last_reviewed_at: null,
      detected_use_count: 0,
      mention_count: 0,
      sentence_attempt_count: 0,
      conversation_count: 0,
      last_detected_at: null,
      feedback_count: 0,
      latest_feedback_created_at: null,
      latest_meaning_fit: null,
      latest_grammar: null,
      latest_context_naturalness: null,
      latest_feedback: null,
    });
    expect(record.evidence.learner_self_ratings.review_count).toBe(0);
    expect(record.evidence.detected_usage.total).toBe(0);
    expect(record.evidence.contextual_feedback.recorded_count).toBe(0);
    expect(record.evidence.contextual_feedback.status).toBe("not_structured_or_persisted");
    expect(record.mastery_status).toBe("not_assessed");
  });
});
