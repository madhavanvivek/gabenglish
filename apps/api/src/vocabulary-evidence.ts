export type VocabularyEvidenceSourceRow = {
  id: string;
  source_term: string;
  target_term: string;
  review_count: number;
  again_count: number;
  hard_count: number;
  good_count: number;
  easy_count: number;
  latest_rating: "again" | "hard" | "good" | "easy" | null;
  last_reviewed_at: string | null;
  detected_use_count: number;
  mention_count: number;
  sentence_attempt_count: number;
  conversation_count: number;
  last_detected_at: string | null;
};

export function buildVocabularyEvidenceRecord(row: VocabularyEvidenceSourceRow) {
  return {
    id: row.id,
    source_term: row.source_term,
    target_term: row.target_term,
    evidence: {
      learner_self_ratings: {
        source: "spaced_repetition_review",
        review_count: row.review_count,
        ratings: {
          again: row.again_count,
          hard: row.hard_count,
          good: row.good_count,
          easy: row.easy_count,
        },
        latest_rating: row.latest_rating,
        last_reviewed_at: row.last_reviewed_at,
        interpretation: "Learner-reported recall at review time; not an independent correctness check.",
      },
      detected_usage: {
        source: "learner_authored_conversation_messages",
        total: row.detected_use_count,
        mentions: row.mention_count,
        sentence_context_attempts: row.sentence_attempt_count,
        conversation_count: row.conversation_count,
        last_detected_at: row.last_detected_at,
        interpretation: "Text occurrence and sentence-length context only; not proof of correct meaning, grammar, or mastery.",
      },
      contextual_feedback: {
        source: "gabroo_response",
        status: "not_structured_or_persisted",
        recorded_count: 0,
        interpretation: "Gabroo may give conversational feedback, but structured meaning, grammar, and naturalness outcomes are not yet persisted as assessment evidence.",
      },
    },
    mastery_status: "not_assessed",
  } as const;
}
