import type { GabenglishLearningDirection } from "./learner-settings";

export type SentenceReviewPrompt = {
  label: string;
  message: string;
};

/**
 * Evidence-led review instructions. Gabroo must quote the learner's actual text
 * before suggesting a correction; the prompt does not itself grade or score.
 */
export function getEvidenceBasedSentenceReviewPrompt(
  direction: GabenglishLearningDirection,
): SentenceReviewPrompt {
  return direction === "ml_to_en"
    ? {
        label: "എന്റെ വാക്യം തെളിവോടെ പരിശോധിക്കൂ",
        message: "Review only the English sentence I actually wrote. First acknowledge one specific part that is clear or effective. If you suggest a change, quote the exact words from my sentence that need attention; never invent a quote or claim I made a mistake that is not present. Choose at most one main point. Clearly label it as either a genuine language error or an optional naturalness/style improvement. If there is no genuine error, say so. Show one alternative that preserves my intended meaning, and explain the reason in simple Malayalam. If my meaning is unclear, ask one short clarification question instead of guessing. Do not assign a score, level, grade, streak, or mastery claim. Do not rewrite more than needed.",
      }
    : {
        label: "Review my sentence with evidence",
        message: "Review only the Malayalam sentence I actually wrote. First acknowledge one specific part that is clear or effective. If you suggest a change, quote the exact words from my sentence that need attention; never invent a quote or claim I made a mistake that is not present. Choose at most one main point. Clearly label it as either a genuine language error or an optional naturalness/style improvement. If there is no genuine error, say so. Show one alternative that preserves my intended meaning, and explain the reason in simple English. If my meaning is unclear, ask one short clarification question instead of guessing. Do not assign a score, level, grade, streak, or mastery claim. Do not rewrite more than needed.",
      };
}
