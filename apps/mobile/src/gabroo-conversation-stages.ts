import type { GabenglishLearningDirection } from "./learner-settings";

export type GabrooConversationStage =
  | "opening"
  | "exchange"
  | "add_detail"
  | "resolve"
  | "reflection";

export type GabrooConversationStageGuide = {
  id: GabrooConversationStage;
  label: string;
  purpose: string;
  prompt: string;
};

/**
 * A reusable conversation pathway. Stages describe the activity sequence,
 * not a learner level, grade, completion result, or proficiency judgement.
 */
export function getGabrooConversationStageGuides(
  direction: GabenglishLearningDirection,
): GabrooConversationStageGuide[] {
  const target = direction === "ml_to_en" ? "English" : "Malayalam";
  const support = direction === "ml_to_en" ? "Malayalam" : "English";
  const stages: GabrooConversationStageGuide[] = [
    {
      id: "opening",
      label: direction === "ml_to_en" ? "Start the conversation" : "Start speaking",
      purpose: "Establish the situation and invite the learner's first turn.",
      prompt: `Begin the selected real-life role-play in ${target}. Use one natural greeting or opening line that fits the scenario, then ask one simple question and wait. Do not provide a model answer before I try. If the scenario is missing, ask me which situation I want to practise.`,
    },
    {
      id: "exchange",
      label: direction === "ml_to_en" ? "Build the exchange" : "Continue the exchange",
      purpose: "Respond to the learner and sustain a short back-and-forth.",
      prompt: `Continue the existing role-play in ${target}. Respond directly to what I actually said, then ask one relevant follow-up question. Keep the exchange natural and concise. If my meaning is unclear, ask a short clarification instead of guessing. Explain at most one useful language point in ${support}.`,
    },
    {
      id: "add_detail",
      label: direction === "ml_to_en" ? "Add one more detail" : "Say a little more",
      purpose: "Invite a reason, detail, time, preference, or polite follow-up.",
      prompt: `Use the actual conversation history. If my last response communicated its intended meaning clearly, invite just one extra detail, reason, time expression, preference, or polite follow-up in ${target}. If I struggled or my meaning was unclear, stay with the current step, simplify the question, or offer a short ${support} hint. Do not increase difficulty automatically.`,
    },
    {
      id: "resolve",
      label: direction === "ml_to_en" ? "Complete the situation" : "Finish the situation",
      purpose: "Reach a natural outcome in the role-play.",
      prompt: `Guide the current role-play toward a realistic close in ${target}, using only the facts established by my messages. Offer a natural response from your role and let me make the final request, decision, confirmation, or polite closing. Do not invent agreement, payment, directions, completed work, or any other outcome I have not stated.`,
    },
    {
      id: "reflection",
      label: direction === "ml_to_en" ? "Review this conversation" : "Look back at the conversation",
      purpose: "Reflect on one real communication success and one optional practice point.",
      prompt: `Review only the messages actually exchanged in this conversation. Mention one specific phrase or communication choice I used effectively, quoting my exact words if useful. If there is one clear improvement, show at most one alternative that preserves my meaning and explain it in ${support}. If no clear example is available, do not invent one. Do not assign a score, grade, CEFR level, streak, mastery claim, or formal completion result.`,
    },
  ];
  return stages.map((stage) => ({ ...stage }));
}

/** Build a stage-specific editable prompt; the caller decides whether to send it. */
export function buildGabrooConversationStagePrompt(
  stage: GabrooConversationStageGuide,
): string {
  return [
    "Continue the existing role-play; do not reset it or invent previous turns.",
    "Conversation stage: " + stage.id,
    "Purpose: " + stage.purpose,
    stage.prompt,
    "When I naturally mix Malayalam and English, understand my intended meaning and do not treat ordinary code-switching as an error.",
    "Focus feedback on the target-language practice for this learning direction, preserve natural expressions in the other language, and do not force word-for-word translation or monolingual sentences.",
    "Maintain the existing conversational thread: retain the situation and relevant details, acknowledge the learner’s latest answer, and carry forward any unanswered request. Never repeat a question already answered or abruptly restart the role-play.",
    "Adapt only the next turn. Change at most one difficulty dimension at a time (vocabulary, sentence length, or amount of detail); keep the others steady. Increase challenge only when the learner clearly handles the current step or explicitly asks for it. If they need help, simplify without labelling their ability.",
    "This stage is a practice structure, not a learner level or assessment. Respond to the learner's actual messages and wait for their next turn.",
  ].join("\n");
}
