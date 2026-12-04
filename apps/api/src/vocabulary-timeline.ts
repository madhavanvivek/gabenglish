export type VocabularyTimelineEventSource = {
  id: string;
  event_type: "self_rating" | "detected_usage" | "gabroo_feedback" | "challenge_selection";
  conversation_id?: string | null;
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
  | { id: string; type: "detected_usage"; occurred_at: string; usage_kind: string; conversation_id?: string; evidence_note: string }
  | { id: string; type: "challenge_selection"; occurred_at: string; conversation_id: string; evidence_note: string }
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
  return events.slice(0, 50).flatMap<VocabularyTimelineEvent>(event => {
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
        ...(event.conversation_id ? { conversation_id: event.conversation_id } : {}),
        evidence_note: "Detected word occurrence; not proof of correct use.",
      }];
    }
    if (event.event_type === "challenge_selection" && event.conversation_id) {
      return [{
        id: event.event_type + ":" + event.id,
        type: "challenge_selection" as const,
        occurred_at,
        conversation_id: event.conversation_id,
        evidence_note: "Selected for a multi-word role-play; selection alone is not evidence that the word was used or learned.",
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

export type VocabularyTransferFeedbackSource = {
  conversation_id: string;
  created_at: Date | string;
  meaning_fit: "appropriate" | "needs_work" | "unclear";
  grammar: "appropriate" | "needs_work" | "unclear";
  context_naturalness: "appropriate" | "needs_work" | "unclear";
  feedback: string;
};

type FeedbackDimension = "meaning_fit" | "grammar" | "context_naturalness";
type DimensionSummary = {
  appropriate_events: number;
  needs_work_events: number;
  unclear_events: number;
  conversations_with_needs_work: number;
  recurring_focus: boolean;
};

export function buildVocabularyTransferReport(rows: VocabularyTransferFeedbackSource[]) {
  const dimensions: Record<FeedbackDimension, DimensionSummary> = {
    meaning_fit: { appropriate_events: 0, needs_work_events: 0, unclear_events: 0, conversations_with_needs_work: 0, recurring_focus: false },
    grammar: { appropriate_events: 0, needs_work_events: 0, unclear_events: 0, conversations_with_needs_work: 0, recurring_focus: false },
    context_naturalness: { appropriate_events: 0, needs_work_events: 0, unclear_events: 0, conversations_with_needs_work: 0, recurring_focus: false },
  };
  const needsWorkConversations: Record<FeedbackDimension, Set<string>> = {
    meaning_fit: new Set(),
    grammar: new Set(),
    context_naturalness: new Set(),
  };
  for (const row of rows) {
    for (const key of Object.keys(dimensions) as FeedbackDimension[]) {
      const value = row[key];
      if (value === "appropriate") dimensions[key].appropriate_events += 1;
      else if (value === "needs_work") {
        dimensions[key].needs_work_events += 1;
        needsWorkConversations[key].add(row.conversation_id);
      } else dimensions[key].unclear_events += 1;
    }
  }
  for (const key of Object.keys(dimensions) as FeedbackDimension[]) {
    dimensions[key].conversations_with_needs_work = needsWorkConversations[key].size;
    dimensions[key].recurring_focus = needsWorkConversations[key].size >= 2;
  }
  return {
    source: "gabroo_model_generated_not_independently_verified" as const,
    status: rows.length > 0 ? "available" as const : "insufficient_feedback" as const,
    feedback_events: rows.length,
    sample_scope: "latest_30_feedback_events" as const,
    distinct_conversations: new Set(rows.map(row => row.conversation_id)).size,
    dimensions,
    recent_notes: rows.slice(0, 5).map(row => ({
      occurred_at: row.created_at instanceof Date ? row.created_at.toISOString() : new Date(row.created_at).toISOString(),
      feedback: row.feedback,
    })),
    interpretation: "Descriptive summary of Gabroo-generated feedback only. A recurring focus means needs_work appeared in at least two distinct conversations; it is a coaching prompt, not a verified skill gap, trend, score, or mastery judgement.",
  };
}
