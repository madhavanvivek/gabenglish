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

export type VocabularyTimelineEvent =
  | { id: string; type: "self_rating"; occurred_at: string; rating: string; evidence_note: string }
  | { id: string; type: "detected_usage"; occurred_at: string; usage_kind: string; evidence_note: string }
  | {
      id: string;
      type: "gabroo_feedback";
      occurred_at: string;
      dimensions: {
        meaning_fit: "appropriate" | "needs_work" | "unclear";
        grammar: "appropriate" | "needs_work" | "unclear";
        context_naturalness: "appropriate" | "needs_work" | "unclear";
      };
      feedback: string;
      evidence_note: string;
    };

export function buildVocabularyTimeline(events: VocabularyTimelineEventSource[]): VocabularyTimelineEvent[] {
  return events.slice(0, 50).flatMap(event => {
    const occurred_at = event.occurred_at instanceof Date ? event.occurred_at.toISOString() : new Date(event.occurred_at).toISOString();
    if (event.event_type === "self_rating" && event.rating) {
      return [{
        id: event.event_type + ":" + event.id,
        type: "self_rating" as const,
        occurred_at,
        rating: event.rating,
        evidence_note: "Learner self-rating; not an independent correctness check.",
      }];
    }
    if (event.event_type === "detected_usage" && event.usage_kind) {
      return [{
        id: event.event_type + ":" + event.id,
        type: "detected_usage" as const,
        occurred_at,
        usage_kind: event.usage_kind,
        evidence_note: "Detected word occurrence; not proof of correct use.",
      }];
    }
    if (event.event_type === "gabroo_feedback" && event.meaning_fit && event.grammar && event.context_naturalness && event.feedback) {
      return [{
        id: event.event_type + ":" + event.id,
        type: "gabroo_feedback" as const,
        occurred_at,
        dimensions: {
          meaning_fit: event.meaning_fit,
          grammar: event.grammar,
          context_naturalness: event.context_naturalness,
        },
        feedback: event.feedback,
        evidence_note: "Gabroo-generated feedback; not independently verified assessment.",
      }];
    }
    return [];
  });
}
