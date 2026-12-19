import type { GabenglishLearningDirection } from "./learner-settings";

export type SentenceBuildingSupportChoice = "hint" | "simpler_retry" | "next_challenge";

export type SentenceBuildingSupportPrompt = {
  label: string;
  message: string;
};

/**
 * Follow-up controls are learner-selected. They do not infer correctness,
 * proficiency, confidence, or mastery from a chat response.
 */
const prompts: Record<GabenglishLearningDirection, Record<SentenceBuildingSupportChoice, SentenceBuildingSupportPrompt>> = {
  ml_to_en: {
    hint: {
      label: "ഒരു ചെറിയ സൂചന വേണം",
      message: "I would like a small hint in Malayalam for the sentence I am trying to write in English. Do not give me the full answer. Give one useful word, a short clue, or an incomplete sentence frame, then let me try.",
    },
    simpler_retry: {
      label: "കുറച്ചുകൂടി എളുപ്പമാക്കൂ",
      message: "Please make this English sentence-building task simpler. Keep the same everyday meaning or topic, reduce it to one short sentence, and explain the instruction in Malayalam. Let me try again before showing an answer.",
    },
    next_challenge: {
      label: "അടുത്ത ചെറിയ വെല്ലുവിളി",
      message: "I would like to try one slightly more challenging English sentence. Add only one small step, such as a detail, time phrase, connector, or reason. Do not assume my previous sentence was correct; respond to what I actually wrote and explain at most one important correction in Malayalam.",
    },
  },
  en_to_ml: {
    hint: {
      label: "Give me a small hint",
      message: "I would like a small English hint for the Malayalam sentence I am trying to write. Do not give me the full answer. Give one useful word, a short clue, or an incomplete sentence frame, then let me try.",
    },
    simpler_retry: {
      label: "Make it a little easier",
      message: "Please make this Malayalam sentence-building task simpler. Keep the same everyday meaning or topic, reduce it to one short sentence, and explain the instruction in English. Let me try again before showing an answer.",
    },
    next_challenge: {
      label: "One small next challenge",
      message: "I would like to try one slightly more challenging Malayalam sentence. Add only one small step, such as a detail, time phrase, connector, or reason. Do not assume my previous sentence was correct; respond to what I actually wrote and explain at most one important correction in English.",
    },
  },
};

export function getSentenceBuildingSupportPrompt(
  direction: GabenglishLearningDirection,
  choice: SentenceBuildingSupportChoice,
): SentenceBuildingSupportPrompt {
  return { ...prompts[direction][choice] };
}
