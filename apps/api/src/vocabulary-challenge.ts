export type VocabularyChallengeWordRow = {
  id: string;
  source_term: string;
  target_term: string;
  detected_use_count: number;
  mention_count: number;
  sentence_attempt_count: number;
  feedback_count: number;
  latest_meaning_fit: "appropriate" | "needs_work" | "unclear" | null;
  latest_grammar: "appropriate" | "needs_work" | "unclear" | null;
  latest_context_naturalness: "appropriate" | "needs_work" | "unclear" | null;
  latest_feedback: string | null;
  last_used_at: Date | string | null;
};

export function buildVocabularyChallengeReport(conversationId: string, rows: VocabularyChallengeWordRow[]) {
  const words = rows.map(row => {
    const detectedUseCount = Number(row.detected_use_count) || 0;
    return {
      vocabulary_item_id: row.id,
      source_term: row.source_term,
      target_term: row.target_term,
      detected_use_count: detectedUseCount,
      mention_count: Number(row.mention_count) || 0,
      sentence_attempt_count: Number(row.sentence_attempt_count) || 0,
      feedback_count: Number(row.feedback_count) || 0,
      latest_feedback: row.latest_feedback,
      latest_dimensions: {
        meaning_fit: row.latest_meaning_fit,
        grammar: row.latest_grammar,
        context_naturalness: row.latest_context_naturalness,
      },
      last_used_at: row.last_used_at === null
        ? null
        : row.last_used_at instanceof Date
          ? row.last_used_at.toISOString()
          : new Date(row.last_used_at).toISOString(),
      status: detectedUseCount > 0 ? "used_in_conversation" as const : "not_yet_detected" as const,
    };
  });
  return {
    conversation_id: conversationId,
    words,
    used_word_count: words.filter(word => word.detected_use_count > 0).length,
    selected_word_count: words.length,
    interpretation: "Conversation-scoped detected word occurrences and Gabroo-generated notes. A detected occurrence is not proof of correct meaning, grammar, or mastery; feedback is not independently verified.",
  };
}
