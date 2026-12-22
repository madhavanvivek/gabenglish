import { z } from "zod";

const dimensionSchema = z.enum(["appropriate", "needs_work", "unclear"]);
const vocabularyFeedbackItemSchema = z.object({
  vocabulary_item_id: z.string().uuid(),
  meaning_fit: dimensionSchema,
  grammar: dimensionSchema,
  context_naturalness: dimensionSchema,
  feedback: z.string().trim().min(1).max(500),
}).strict();
const MAX_VOCABULARY_FEEDBACK_ITEMS = 25;

export type ValidatedVocabularyFeedback = z.infer<typeof vocabularyFeedbackItemSchema>;

/**
 * Accept only bounded, structured feedback for vocabulary items that were
 * independently detected in the learner's current sentence-context attempt.
 * Invalid individual model entries are discarded without losing valid
 * feedback for other eligible items. This validates shape and linkage, not
 * the truth of the model's judgement.
 */
export function validateVocabularyFeedback(
  value: unknown,
  eligibleVocabularyItemIds: string[],
): ValidatedVocabularyFeedback[] {
  if (!Array.isArray(value) || value.length > MAX_VOCABULARY_FEEDBACK_ITEMS) return [];
  const eligible = new Set(eligibleVocabularyItemIds);
  const seen = new Set<string>();
  const accepted: ValidatedVocabularyFeedback[] = [];
  for (const candidate of value) {
    const parsed = vocabularyFeedbackItemSchema.safeParse(candidate);
    if (!parsed.success) continue;
    const item = parsed.data;
    if (!eligible.has(item.vocabulary_item_id) || seen.has(item.vocabulary_item_id)) continue;
    seen.add(item.vocabulary_item_id);
    accepted.push(item);
  }
  return accepted;
}
