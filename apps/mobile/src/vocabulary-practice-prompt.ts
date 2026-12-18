type Direction = "ml_to_en" | "en_to_ml";
type RecallSignal = "insufficient_history" | "needs_revisit" | "early_practice" | "effortful_recall" | "recalled_after_interval";
type ReviewRating = "again" | "hard" | "good" | "easy";

function clean(value: string | undefined, maxLength: number): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, maxLength) : "";
}

export function createVocabularyPracticePrompt(input: {
  direction: Direction;
  term?: string;
  meaning?: string;
  example?: string;
  latestRating?: ReviewRating | null;
  recallSignal?: RecallSignal;
  recurringFocus?: string[];
}): string {
  const term = clean(input.term, 160);
  const meaning = clean(input.meaning, 240);
  const example = clean(input.example, 300);
  if (!term || !meaning) return "";
  const cue = input.direction === "ml_to_en" ? "Malayalam" : "English";
  const target = input.direction === "ml_to_en" ? "English" : "Malayalam";
  const coaching = input.recallSignal === "needs_revisit" || input.latestRating === "again"
    ? "I found this word difficult last time. Start with a gentle clue or a simple choice, then let me try using it in a short sentence. Do not reveal the answer until I have tried."
    : input.recallSignal === "effortful_recall" || input.latestRating === "hard"
      ? "I remembered this word with effort. Give me a familiar everyday situation first, then ask me to use it in a sentence. Gradually remove hints if I do well."
      : input.recallSignal === "recalled_after_interval" || input.latestRating === "easy"
        ? "I recently rated this word as easy. Challenge me with a less obvious everyday situation and ask a follow-up question that makes me use the word naturally."
        : input.recallSignal === "early_practice"
          ? "I practised this word before its previous review interval. Keep the activity light: give me one clear context and one short sentence attempt."
          : "Build a gentle recall baseline. Start with a familiar situation, let me attempt a sentence, and add a hint only if I need one.";
  const focusLabels = new Set(["meaning_fit", "grammar", "context_naturalness"]);
  const focus = [...new Set((input.recurringFocus ?? []).filter(value => focusLabels.has(value)))].slice(0, 2);
  const adaptiveCoaching = focus.length > 0
    ? "Earlier Gabroo-generated coaching notes mentioned this word in more than one conversation. Treat those notes only as tentative practice ideas, not a confirmed weakness. Choose a fresh, everyday speaking activity that gently explores " + focus.map(value => value === "meaning_fit" ? "choosing the intended meaning" : value === "grammar" ? "using the right word form and sentence structure" : "choosing a natural situation and phrasing").join(" and ") + ". Do not repeat a correction automatically; listen to the learner's current answer and respond to what they actually say."
    : "";
  return [
    `Gabroo, help me practise the ${cue} word “${term}” and its ${target} meaning “${meaning}”.`,
    example ? `Example for context: “${example}”.` : "",
    coaching,
    adaptiveCoaching,
    "ADAPT TO MY ACTUAL WORD USE IN THIS CONVERSATION:",
    "If I use the word with the intended meaning in a clear sentence, acknowledge the specific meaning I expressed and invite one natural extension, such as a reason, time, or related detail.",
    "If I use a different meaning, an unclear form, or leave the sentence unfinished, ask one neutral clarification or offer one small " + cue + " hint. Do not assume I misunderstood the word.",
    "If I ask for a clue, example, repetition, or slower explanation, provide that support and let me try again before moving to a new word.",
    "Accept natural paraphrases and contextually valid uses. Distinguish a genuine meaning mismatch from an optional style preference; do not force one memorized example sentence.",
    "Use my review rating only to choose an initial amount of support. My current answer should guide the next turn; one good answer must not trigger an automatic difficulty jump.",
    "Keep feedback to at most one useful language point in " + cue + ". Do not invent mistakes, count an occurrence as correct recall, or infer a score, CEFR level, mastery, or lasting learner profile.",
    "Ask one short, everyday question at a time, wait for my answer, and give friendly, specific corrections. Do not give me the answer before I try. Never treat my self-rating as proof of mastery, and never treat earlier model-generated feedback as proof that I have a confirmed weakness."
  ].filter(Boolean).join(" ");
}


export type VocabularyChallengeWord = {
  term: string;
  meaning: string;
  example?: string;
  recurringFocus?: string[];
  priorChallengeCount?: number;
  priorChallengeUsageCount?: number;
};

/** Create a natural role-play prompt from two or three saved words. */
export function createVocabularyConversationChallengePrompt(input: {
  direction: Direction;
  words: VocabularyChallengeWord[];
}): string {
  const words = input.words.slice(0, 3).map(word => ({
    term: clean(word.term, 100),
    meaning: clean(word.meaning, 140),
    example: clean(word.example, 180),
    focus: [...new Set((word.recurringFocus ?? []).filter(value =>
      value === "meaning_fit" || value === "grammar" || value === "context_naturalness"
    ))].slice(0, 2),
    priorChallengeCount: Math.max(0, Math.min(50, Math.floor(Number(word.priorChallengeCount) || 0))),
    priorChallengeUsageCount: Math.max(0, Math.min(50, Math.floor(Number(word.priorChallengeUsageCount) || 0))),
  })).filter(word => word.term && word.meaning);
  if (words.length < 2) return "";
  const source = input.direction === "ml_to_en" ? "Malayalam" : "English";
  const target = input.direction === "ml_to_en" ? "English" : "Malayalam";
  const list = words.map((word, index) =>
    String(index + 1) + ". " + word.term + " = " + word.meaning + (word.example ? " (context: " + word.example + ")" : "") + (word.priorChallengeCount > 0 ? " (recent timeline: selected for " + word.priorChallengeCount + " earlier role-play challenge(s), with " + word.priorChallengeUsageCount + " detected occurrence(s) in those challenge conversations)" : "")
  ).join("\n");
  const focus = words.flatMap(word => word.focus);
  const hasPriorChallenge = words.some(word => word.priorChallengeCount > 0);
  const historyGuidance = hasPriorChallenge
    ? "The recent saved-word timeline shows earlier challenge selections and detected word occurrences. This is activity evidence only, not proof of correct use or mastery. Choose a meaningfully different everyday setting from a generic repeat drill, invite transfer into a fresh situation, and respond to the learner's current answer rather than assuming progress or difficulty."
    : "";
  const coaching = focus.length
    ? "Use earlier Gabroo feedback only as tentative coaching ideas. Across the role-play, gently notice " + [...new Set(focus)].map(value =>
      value === "meaning_fit" ? "meaning choice" : value === "grammar" ? "word form and sentence structure" : "natural context and phrasing"
    ).join(", ") + "; do not assume a problem or repeat an old correction."
    : "Listen to the learner's current use before offering any correction; do not infer correctness from review ratings or usage counts.";
  return [
    "Gabroo, run a friendly " + source + "-to-" + target + " speaking role-play using these saved words:",
    list,
    "Choose one believable everyday situation where at least two of these words can arise naturally. Briefly set the scene, then ask one short question and wait for my reply. Do not ask me to put every word into one sentence.",
    "Keep the conversation moving naturally. Invite me to use the remaining word or words in later turns without turning this into a checklist or quiz. If I do not use a target word, gently create another relevant opening.",
    "When I use a target word, respond to the meaning first and give at most one concise, useful correction for that word. Keep feedback about each word separate; do not assign scores, mastery labels, or a learner level.",
    coaching,
    historyGuidance,
    "ADAPT THE ROLE-PLAY TO MY ACTUAL USE OF EACH WORD:",
    "When I use a target word, first respond to what I meant in that sentence. If the meaning fits, acknowledge the specific context and invite one natural follow-up; do not force another use immediately.",
    "If the meaning is unclear or seems different from the supplied meaning, ask a neutral clarification in context instead of declaring it wrong. Accept valid alternate meanings and paraphrases.",
    "If I need help, give one small clue in " + source + " and let me attempt the word before showing a model sentence. If I ask for an example, provide one brief example and then invite my own attempt.",
    "Use previous challenge counts and detected occurrences only to avoid repetitive settings, never as evidence of correct use, recall, or mastery. Do not increase difficulty from one successful turn.",
    "Keep the tone warm, playful and encouraging. Let me speak more than you. Ask only one question at a time. Do not assign scores, CEFR levels, mastery, or a lasting learner profile."
  ].join(" ");
}
