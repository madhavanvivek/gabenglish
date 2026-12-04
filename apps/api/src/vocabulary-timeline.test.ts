import { describe, expect, it } from "vitest";
import { buildVocabularyTimeline, buildVocabularyTransferReport } from "./vocabulary-timeline.js";

const at = new Date("2026-12-04T12:00:00.000Z");
const event = {
  id: "event-1",
  occurred_at: at,
  rating: null,
  usage_kind: null,
  meaning_fit: null,
  grammar: null,
  context_naturalness: null,
  feedback: null,
};

describe("buildVocabularyTimeline", () => {
  it("preserves self-ratings as learner-reported events", () => {
    const result = buildVocabularyTimeline([{ ...event, event_type: "self_rating", rating: "hard" }])[0];
    if (!result) throw new Error("Expected a self-rating event");
    expect(result).toMatchObject({
      type: "self_rating",
      rating: "hard",
      occurred_at: at.toISOString(),
    });
    expect(result.evidence_note).toContain("Learner self-rating");
  });

  it("keeps detected usage separate from model feedback", () => {
    const result = buildVocabularyTimeline([{ ...event, event_type: "detected_usage", usage_kind: "sentence_attempt" }])[0];
    if (!result) throw new Error("Expected a detected usage event");
    expect(result.type).toBe("detected_usage");
    if (result.type !== "detected_usage") throw new Error("Expected detected usage event");
    expect(result.usage_kind).toBe("sentence_attempt");
    expect(result.evidence_note).toContain("not proof");
    expect("dimensions" in result).toBe(false);
  });

  it("records challenge selection separately from actual word use", () => {
    const result = buildVocabularyTimeline([{
      ...event,
      event_type: "challenge_selection",
      conversation_id: "conversation-42",
    }])[0];
    if (!result) throw new Error("Expected a challenge-selection event");
    expect(result).toMatchObject({
      type: "challenge_selection",
      conversation_id: "conversation-42",
      occurred_at: at.toISOString(),
    });
    expect(result.evidence_note).toContain("not evidence");
  });

  it("retains conversation identity on detected usage for role-play history", () => {
    const result = buildVocabularyTimeline([{
      ...event,
      event_type: "detected_usage",
      usage_kind: "sentence_attempt",
      conversation_id: "conversation-42",
    }])[0];
    if (!result || result.type !== "detected_usage") throw new Error("Expected detected usage");
    expect(result.conversation_id).toBe("conversation-42");
  });

  it("projects all three feedback dimensions without calling them verified", () => {
    const result = buildVocabularyTimeline([{
      ...event,
      event_type: "gabroo_feedback",
      meaning_fit: "appropriate",
      grammar: "needs_work",
      context_naturalness: "unclear",
      feedback: "Try a different verb form.",
    }])[0];
    if (!result) throw new Error("Expected a Gabroo feedback event");
    expect(result.type).toBe("gabroo_feedback");
    if (result.type !== "gabroo_feedback") throw new Error("Expected Gabroo feedback event");
    expect(result.dimensions).toEqual({
      meaning_fit: "appropriate",
      grammar: "needs_work",
      context_naturalness: "unclear",
    });
    expect(result.feedback).toBe("Try a different verb form.");
    expect(result.evidence_note).toContain("not independently verified");
  });

  it("limits the timeline to the latest fifty events supplied in chronological query order", () => {
    const rows = Array.from({ length: 55 }, (_, index) => ({
      ...event,
      id: "event-" + index,
      event_type: "self_rating" as const,
      rating: "good",
    }));
    const result = buildVocabularyTimeline(rows);
    expect(result).toHaveLength(50);
    expect(result[0]?.id).toBe("self_rating:event-0");
    expect(result[49]?.id).toBe("self_rating:event-49");
  });
});


describe("buildVocabularyTransferReport", () => {
  const feedback = {
    created_at: new Date("2026-12-04T12:00:00.000Z"),
    meaning_fit: "appropriate" as const,
    grammar: "needs_work" as const,
    context_naturalness: "appropriate" as const,
    feedback: "Try the past tense in this sentence.",
  };

  it("identifies a recurring coaching focus only across distinct conversations", () => {
    const report = buildVocabularyTransferReport([
      { ...feedback, conversation_id: "conversation-1" },
      { ...feedback, conversation_id: "conversation-1" },
      { ...feedback, conversation_id: "conversation-2" },
    ]);
    expect(report.feedback_events).toBe(3);
    expect(report.sample_scope).toBe("latest_30_feedback_events");
    expect(report.distinct_conversations).toBe(2);
    expect(report.dimensions.grammar.needs_work_events).toBe(3);
    expect(report.dimensions.grammar.conversations_with_needs_work).toBe(2);
    expect(report.dimensions.grammar.recurring_focus).toBe(true);
    expect(report.dimensions.meaning_fit.recurring_focus).toBe(false);
    expect(report.source).toBe("gabroo_model_generated_not_independently_verified");
  });

  it("does not call a single-conversation issue recurring", () => {
    const report = buildVocabularyTransferReport([
      { ...feedback, conversation_id: "conversation-1" },
      { ...feedback, conversation_id: "conversation-1" },
    ]);
    expect(report.distinct_conversations).toBe(1);
    expect(report.dimensions.grammar.recurring_focus).toBe(false);
  });

  it("keeps an empty report explicitly insufficient rather than implying a skill judgement", () => {
    const report = buildVocabularyTransferReport([]);
    expect(report.status).toBe("insufficient_feedback");
    expect(report.feedback_events).toBe(0);
    expect(report.distinct_conversations).toBe(0);
    expect(report.dimensions.grammar.recurring_focus).toBe(false);
    expect(report.recent_notes).toEqual([]);
  });

  it("keeps unclear model feedback separate from appropriate and needs-work events", () => {
    const report = buildVocabularyTransferReport([{
      ...feedback,
      conversation_id: "conversation-1",
      meaning_fit: "unclear",
    }]);
    expect(report.dimensions.meaning_fit).toMatchObject({
      appropriate_events: 0,
      needs_work_events: 0,
      unclear_events: 1,
      recurring_focus: false,
    });
  });
});
