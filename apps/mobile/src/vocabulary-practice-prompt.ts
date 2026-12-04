type Direction = "ml_to_en" | "en_to_ml";

function clean(value: string | undefined, maxLength: number): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, maxLength) : "";
}

export function createVocabularyPracticePrompt(input: {
  direction: Direction;
  term?: string;
  meaning?: string;
  example?: string;
}): string {
  const term = clean(input.term, 160);
  const meaning = clean(input.meaning, 240);
  const example = clean(input.example, 300);
  if (!term || !meaning) return "";
  const cue = input.direction === "ml_to_en" ? "Malayalam" : "English";
  const target = input.direction === "ml_to_en" ? "English" : "Malayalam";
  return [
    `Gabroo, help me practise the ${cue} word “${term}” and its ${target} meaning “${meaning}”.`,
    example ? `Example for context: “${example}”.` : "",
    "Ask me one short, everyday question at a time so I can use this word in my own sentence. Give me a moment to answer, then offer a friendly correction or a more natural phrase. Do not give me the answer before I try."
  ].filter(Boolean).join(" ");
}
