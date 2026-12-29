import { z } from "zod";

const dimensionSchema = z.enum(["appropriate", "needs_work", "unclear"]);
const vocabularyFeedbackItemSchema = z.object({
  vocabulary_item_id: z.string().uuid(),
  meaning_fit: dimensionSchema,
  grammar: dimensionSchema,
  context_naturalness: dimensionSchema,
  feedback: z.string().trim().min(1).max(500),
}).strict();

export type ValidatedVocabularyFeedback = z.infer<typeof vocabularyFeedbackSchema>[number];

/**
 * Accept only bounded, structured feedback for vocabulary items that were
 * independently detected in the learner's current sentence-context attempt.
 * This validates shape and linkage, not the truth of the model's judgement.
 */
export function validateVocabularyFeedback(
  value: unknown,
  eligibleVocabularyItemIds: string[],
): ValidatedVocabularyFeedback[] {
  if (!Array.isArray(value) || value.length > 25) return [];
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
