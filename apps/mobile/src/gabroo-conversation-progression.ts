import type { GabenglishLearningDirection } from "./learner-settings";

export type GabrooConversationNextStep =
  | "gentler"
  | "one_step_up"
  | "keep_talking"
  | "clarify"
  | "wrap_up";

export type GabrooConversationNextStepOption = {
  id: GabrooConversationNextStep;
  label: string;
  prompt: string;
};

/**
 * Learner-controlled conversation pacing. These prompts guide the next turn
 * using the conversation context, but never infer a level or record mastery.
 */
export function getGabrooConversationNextStepOptions(
  direction: GabenglishLearningDirection,
): GabrooConversationNextStepOption[] {
  const targetLanguage = direction === "ml_to_en" ? "English" : "Malayalam";
  const supportLanguage = direction === "ml_to_en" ? "Malayalam" : "English";
  return [
    {
      id: "gentler",
      label: direction === "ml_to_en" ? "കുറച്ച് എളുപ്പമാക്കൂ" : "Make it easier",
      prompt: `Continue the current conversation in ${targetLanguage}, but make the next step easier. Respond to my actual last message first. Ask only one short question, use simpler vocabulary and shorter phrasing, and offer a small ${supportLanguage} hint only if useful. Do not provide a complete answer for me. Do not describe this as a low level or poor performance.`,
    },
    {
      id: "one_step_up",
      label: direction === "ml_to_en" ? "ഒരു പടി കൂടി മുന്നോട്ട്" : "One step more challenging",
      prompt: `Continue in ${targetLanguage} using the actual conversation so far. If my last response communicated the intended meaning clearly, acknowledge one specific strength and add just one small challenge, such as a detail, reason, time expression, or polite follow-up. If my meaning was unclear or I seemed to need help, do not increase difficulty; ask one simpler question or offer a brief ${supportLanguage} hint. Never infer or announce my proficiency level, score, or mastery.`,
    },
    {
      id: "keep_talking",
      label: direction === "ml_to_en" ? "സംഭാഷണം തുടരാം" : "Keep the conversation going",
      prompt: `Continue the same ${targetLanguage} conversation naturally from my actual last response. Ask one relevant follow-up question at a time. Keep the current difficulty steady, accept natural alternative wording, and avoid repeating a question I have already answered. Give at most one useful correction in ${supportLanguage} when it genuinely helps.`,
    },
    {
      id: "clarify",
      label: direction === "ml_to_en" ? "കൂടുതൽ വിശദീകരിക്കൂ" : "Explain that again",
      prompt: `Explain the last point Gabroo made in simple ${supportLanguage}, using the actual preceding conversation. Give one short example in ${targetLanguage}, then ask whether I want to try. Do not assume what I misunderstood and do not replace my own attempt with a model answer.`,
    },
    {
      id: "wrap_up",
      label: direction === "ml_to_en" ? "ഇന്നത്തേക്ക് നിർത്താം" : "Finish this practice",
      prompt: `Close this practice kindly using only what actually happened in this conversation. Mention one specific phrase or communication success from my messages if there is one, and one optional thing I could practise next time. If no clear example is available, say so simply. Do not assign a score, level, streak, completion badge, or mastery claim. Ask whether I would like to practise again another time.`,
    },
  ];
}

export function buildGabrooConversationNextStepPrompt(
  option: GabrooConversationNextStepOption,
): string {
  return [
    option.prompt,
    "When I naturally mix Malayalam and English, understand my intended meaning and do not treat ordinary code-switching as an error.",
    "Keep feedback focused on the target-language practice described above, preserve natural expressions in the other language, and do not force word-for-word translation or monolingual sentences.",
    "Use the existing conversation history; do not invent learner responses or facts.",
    "Maintain a simple conversational thread: remember the current situation, the learner’s latest answer, and any unanswered question or request. Acknowledge the latest answer before moving forward, never ask again for information already supplied, and do not abruptly restart or change the topic.",
    "Adapt only the next turn. Change at most one difficulty dimension at a time (for example, vocabulary, sentence length, or the amount of detail). Keep other dimensions steady, and do not make the conversation progressively harder unless the learner chooses a challenge or clearly handles the current step.",
    "This is a learner-selected pacing preference, not an assessment result. Keep the next response warm, concise, and focused on one step.",
  ].join("\n");
}
