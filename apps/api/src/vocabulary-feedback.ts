import { z } from "zod";

const dimensionSchema = z.enum(["appropriate", "needs_work", "unclear"]);
const vocabularyFeedbackSchema = z.array(z.object({
  vocabulary_item_id: z.string().uuid(),
  meaning_fit: dimensionSchema,
  grammar: dimensionSchema,
  context_naturalness: dimensionSchema,
  feedback: z.string().trim().min(1).max(500),
}).strict()).max(25);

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
  const parsed = vocabularyFeedbackSchema.safeParse(value);
  if (!parsed.success) return [];
  const eligible = new Set(eligibleVocabularyItemIds);
  const seen = new Set<string>();
  const accepted: ValidatedVocabularyFeedback[] = [];
  for (const item of parsed.data) {
    if (!eligible.has(item.vocabulary_item_id) || seen.has(item.vocabulary_item_id)) continue;
    seen.add(item.vocabulary_item_id);
    accepted.push(item);
  }
  return accepted;
}
