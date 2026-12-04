export type VocabularyUsageCandidate = { id: string; targetTerm: string };
export type VocabularyUsageMatch = {
 vocabularyItemId: string;
 matchedTerm: string;
 messageTokenCount: number;
 contextTokenCount: number;
 usageKind: "mention" | "sentence_attempt";
};

function escapeRegex(value: string): string {
  return value.split("").map(character => /[|\\{}()[\]^$+*?.-]/.test(character) ? "\\" + character : character).join("");
}

function countWords(value: string): number {
  return value.match(/[\\p{L}\\p{N}]+/gu)?.length ?? 0;
}

/**
 * Match saved target-language terms in learner-authored messages.
 * A sentence_attempt is only a length/context heuristic, never a correctness or mastery judgement.
 */
export function detectVocabularyUsage(message: string, candidates: VocabularyUsageCandidate[]): VocabularyUsageMatch[] {
  const normalizedMessage = message.normalize("NFKC").toLocaleLowerCase("en");
  const messageTokenCount = countWords(normalizedMessage);
  const seen = new Set<string>();
  const matches: VocabularyUsageMatch[] = [];
  for (const candidate of candidates) {
    const term = candidate.targetTerm.normalize("NFKC").trim().replace(/\\s+/gu, " ");
    if (!candidate.id || !term || seen.has(candidate.id)) continue;
    const pattern = new RegExp("(^|[^\\\\p{L}\\\\p{N}])" + escapeRegex(term.toLocaleLowerCase("en")) + "($|[^\\\\p{L}\\\\p{N}])", "iu");
    const match = pattern.exec(normalizedMessage);
    if (!match) continue;
    seen.add(candidate.id);
    const matchedText = match[0].trim();
    const termTokenCount = countWords(term);
    const contextTokenCount = Math.max(0, messageTokenCount - termTokenCount);
    const usageKind = messageTokenCount >= 5 && contextTokenCount >= 3 ? "sentence_attempt" : "mention";
    matches.push({ vocabularyItemId: candidate.id, matchedTerm: term, messageTokenCount, contextTokenCount, usageKind });
  }
  return matches;
}
