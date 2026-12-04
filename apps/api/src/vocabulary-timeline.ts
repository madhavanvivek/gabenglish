export type VocabularyTimelineEventSource = {
  id: string;
  event_type: "self_rating" | "detected_usage" | "gabroo_feedback";
  occurred_at: Date | string;
  rating: string | null;
  usage_kind: string | null;
  meaning_fit: "appropriate" | "needs_work" | "unclear" | null;
  grammar: "appropriate" | "needs_work" | "unclear" | null;
  context_naturalness: "appropriate" | "needs_work" | "unclear" | null;
  feedback: string | null;
};

export function buildVocabularyTimeline(events: VocabularyTimelineEventSource[]) {
  return events.slice(0, 50).map(event => ({
    id: event.id,
    type: event.event_type,
    occurred_at: new Date(event.occurred_at).toISOString(),
    ...(event.rating ? { rating: event.rating } : {}),
    ...(event.usage_kind ? { usage_kind: event.usage_kind } : {}),
    ...(event.meaning_fit ? {
      dimensions: {
        meaning_fit: event.meaning_fit,
        grammar: event.grammar,
        context_naturalness: event.context_naturalness,
      },
      feedback: event.feedback,
    } : {}),
    evidence_note: event.event_type === "self_rating"
      ? "Learner self-rating; not an independent correctness check."
      : event.event_type === "detected_usage"
        ? "Detected word occurrence; not proof of correct use."
        : "Gabroo-generated feedback; not independently verified assessment.",
  }));
}
