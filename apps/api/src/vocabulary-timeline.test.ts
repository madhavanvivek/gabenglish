import { describe, expect, it } from "vitest";
import { buildVocabularyTimeline } from "./vocabulary-timeline";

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
