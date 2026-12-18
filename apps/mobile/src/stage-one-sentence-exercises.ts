import type { GabenglishLearningDirection } from "./learner-settings";

export type SentenceBuildingExercise = {
  id: string;
  title: string;
  focus: "identity" | "routine" | "preference" | "past_event" | "future_plan" | "polite_request";
  difficulty: "foundation" | "developing";
  learnerPrompt: string;
  sentenceFrame: string;
  coachMessage: string;
  editorialStatus: "draft_pending_editorial_review";
};

const sharedStatus = "draft_pending_editorial_review" as const;

/**
 * Small, authored sentence-building starters for Gabroo.
 * These are in-app practice drafts, not published course lessons or educator-approved curriculum.
 */
const exercises: Record<GabenglishLearningDirection, SentenceBuildingExercise[]> = {
  ml_to_en: [
    {
      id: "en-foundation-identity",
      title: "പരിചയപ്പെടാം",
      focus: "identity",
      difficulty: "foundation",
      learnerPrompt: "നിങ്ങളെക്കുറിച്ച് രണ്ട് ലളിതമായ ഇംഗ്ലീഷ് വാക്യങ്ങൾ പറയൂ.",
      sentenceFrame: "My name is ___. I live in ___.",
      coachMessage: "Ask me to introduce myself in two short English sentences. Offer the frame only as optional support, then wait for my own answer. Explain any one important correction in Malayalam.",
      editorialStatus: sharedStatus,
    },
    {
      id: "en-foundation-routine",
      title: "ദിവസചര്യ",
      focus: "routine",
      difficulty: "foundation",
      learnerPrompt: "രാവിലെ നിങ്ങൾ സാധാരണ ചെയ്യുന്ന ഒരു കാര്യം ഇംഗ്ലീഷിൽ പറയൂ.",
      sentenceFrame: "I usually ___ in the morning.",
      coachMessage: "Ask what I usually do in the morning. Let me make one English sentence using a simple present routine. Give the frame only if I need help, then respond to my actual sentence in Malayalam.",
      editorialStatus: sharedStatus,
    },
    {
      id: "en-foundation-preference",
      title: "ഇഷ്ടങ്ങൾ",
      focus: "preference",
      difficulty: "foundation",
      learnerPrompt: "നിങ്ങൾക്ക് ഇഷ്ടമുള്ള ഒരു കാര്യം ഇംഗ്ലീഷിൽ പറയുകയും കാരണം ചേർക്കുകയും ചെയ്യൂ.",
      sentenceFrame: "I like ___ because ___.",
      coachMessage: "Ask me to say one thing I like and why, in English. Let me supply both the preference and reason. Offer the frame only as optional support and explain one useful improvement in Malayalam.",
      editorialStatus: sharedStatus,
    },
    {
      id: "en-developing-past",
      title: "ഇന്നലെ",
      focus: "past_event",
      difficulty: "developing",
      learnerPrompt: "ഇന്നലെ ചെയ്ത ഒരു കാര്യം ഇംഗ്ലീഷിൽ പറയൂ.",
      sentenceFrame: "Yesterday, I ___.",
      coachMessage: "Ask me about one thing I did yesterday and invite one detail. Let me form the English past-tense sentence myself. If I struggle, reduce it to one short sentence. Explain at most one important change in Malayalam.",
      editorialStatus: sharedStatus,
    },
    {
      id: "en-developing-future",
      title: "നാളത്തെ പദ്ധതി",
      focus: "future_plan",
      difficulty: "developing",
      learnerPrompt: "നാളെ ചെയ്യാൻ ഉദ്ദേശിക്കുന്ന ഒരു കാര്യം ഇംഗ്ലീഷിൽ പറയൂ.",
      sentenceFrame: "Tomorrow, I am going to ___.",
      coachMessage: "Ask about one plan for tomorrow in English. Let me create the sentence, then optionally invite one reason. Keep the first attempt simple and explain one important improvement in Malayalam.",
      editorialStatus: sharedStatus,
    },
    {
      id: "en-developing-request",
      title: "മര്യാദയുള്ള അഭ്യർത്ഥന",
      focus: "polite_request",
      difficulty: "developing",
      learnerPrompt: "ഒരു കടയിൽ നിന്ന് എന്തെങ്കിലും വാങ്ങുമ്പോൾ ഇംഗ്ലീഷിൽ എങ്ങനെ അഭ്യർത്ഥിക്കും?",
      sentenceFrame: "I would like ___, please.",
      coachMessage: "Set a simple shop role-play and ask me to make one polite request in English. Do not provide a completed answer before I try. Give a short Malayalam hint only if I need one.",
      editorialStatus: sharedStatus,
    },
  ],
  en_to_ml: [
    {
      id: "ml-foundation-identity",
      title: "Introduce yourself",
      focus: "identity",
      difficulty: "foundation",
      learnerPrompt: "Introduce yourself in two simple Malayalam sentences.",
      sentenceFrame: "എന്റെ പേര് ___. ഞാൻ ___ താമസിക്കുന്നു.",
      coachMessage: "Ask me to introduce myself in two short Malayalam sentences. Offer the frame only as optional support, then wait for my own answer. Explain any one important correction in English.",
      editorialStatus: sharedStatus,
    },
    {
      id: "ml-foundation-routine",
      title: "Daily routine",
      focus: "routine",
      difficulty: "foundation",
      learnerPrompt: "Say one thing you usually do in the morning, in Malayalam.",
      sentenceFrame: "ഞാൻ സാധാരണ രാവിലെ ___ ചെയ്യും.",
      coachMessage: "Ask what I usually do in the morning. Let me make one Malayalam sentence about a routine. Give the frame only if I need help, then respond to my actual sentence in English.",
      editorialStatus: sharedStatus,
    },
    {
      id: "ml-foundation-preference",
      title: "Things you like",
      focus: "preference",
      difficulty: "foundation",
      learnerPrompt: "Say one thing you like and give a reason, in Malayalam.",
      sentenceFrame: "എനിക്ക് ___ ഇഷ്ടമാണ്, കാരണം ___.",
      coachMessage: "Ask me to say one thing I like and why, in Malayalam. Let me supply both the preference and reason. Offer the frame only as optional support and explain one useful improvement in English.",
      editorialStatus: sharedStatus,
    },
    {
      id: "ml-developing-past",
      title: "Yesterday",
      focus: "past_event",
      difficulty: "developing",
      learnerPrompt: "Say one thing you did yesterday, in Malayalam.",
      sentenceFrame: "ഇന്നലെ ഞാൻ ___ ചെയ്തു.",
      coachMessage: "Ask me about one thing I did yesterday and invite one detail. Let me form the Malayalam past-tense sentence myself. If I struggle, reduce it to one short sentence. Explain at most one important change in English.",
      editorialStatus: sharedStatus,
    },
    {
      id: "ml-developing-future",
      title: "Tomorrow's plan",
      focus: "future_plan",
      difficulty: "developing",
      learnerPrompt: "Say one thing you plan to do tomorrow, in Malayalam.",
      sentenceFrame: "നാളെ ഞാൻ ___ ചെയ്യാൻ പോകുന്നു.",
      coachMessage: "Ask about one plan for tomorrow in Malayalam. Let me create the sentence, then optionally invite one reason. Keep the first attempt simple and explain one important improvement in English.",
      editorialStatus: sharedStatus,
    },
    {
      id: "ml-developing-request",
      title: "A polite request",
      focus: "polite_request",
      difficulty: "developing",
      learnerPrompt: "In a shop, how would you politely ask for something in Malayalam?",
      sentenceFrame: "ദയവായി എനിക്ക് ___ തരാമോ?",
      coachMessage: "Set a simple shop role-play and ask me to make one polite request in Malayalam. Do not provide a completed answer before I try. Give a short English hint only if I need one.",
      editorialStatus: sharedStatus,
    },
  ],
};

export function getStageOneSentenceBuildingExercises(
  direction: GabenglishLearningDirection,
): SentenceBuildingExercise[] {
  const targetLanguage = direction === "ml_to_en" ? "English" : "Malayalam";
  const supportLanguage = direction === "ml_to_en" ? "Malayalam" : "English";
  const attemptFirstGuidance = direction === "ml_to_en"
    ? "Do not give me a completed English sentence before I try. Wait for my attempt; offer the frame only as an optional hint."
    : "Do not give me a completed Malayalam sentence before I try. Wait for my attempt; offer the frame only as an optional hint.";
  const adaptiveGuidance = [
    "Adapt your next response to my actual sentence, not an assumed ability level.",
    "If my meaning is clear, acknowledge one specific thing I expressed and invite one small addition, such as a reason, time, or detail.",
    "If my meaning is unclear or I leave the sentence unfinished, simplify the task to one short step or offer one optional " + supportLanguage + " hint; do not call my attempt wrong.",
    "If I ask for an example, help, repetition, or slower speech, provide that support and let me try again before moving on.",
    "Accept understandable meaning and natural alternatives. Give at most one useful " + targetLanguage + " improvement, explaining it in " + supportLanguage + ".",
    "Do not reveal a complete model sentence before I attempt it unless I explicitly ask for the answer.",
    "Never infer a score, CEFR level, mastery, memory ability, or lasting learner profile from this exercise. Keep feedback warm, brief, and focused on one next step.",
  ].join(" ");
  return exercises[direction].map((exercise) => ({
    ...exercise,
    coachMessage: `${exercise.coachMessage} ${attemptFirstGuidance} ${adaptiveGuidance}`,
  }));
}
