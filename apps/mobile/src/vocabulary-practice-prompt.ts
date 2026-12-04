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
    "Ask one short, everyday question at a time, wait for my answer, and give friendly, specific corrections. Do not give me the answer before I try. Never treat my self-rating as proof of mastery, and never treat earlier model-generated feedback as proof that I have a confirmed weakness."
  ].filter(Boolean).join(" ");
}
