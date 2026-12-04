export type VocabularyUsageCandidate = { id: string; targetTerm: string };
export type VocabularyUsageMatch = { vocabularyItemId: string; matchedTerm: string };

function escapeRegex(value: string): string {
  return value.split("").map(character => /[|\\{}()[\]^$+*?.-]/.test(character) ? "\\" + character : character).join("");
}

/** Match saved target-language words or phrases as whole Unicode tokens. */
export function detectVocabularyUsage(message: string, candidates: VocabularyUsageCandidate[]): VocabularyUsageMatch[] {
  const normalizedMessage = message.normalize("NFKC").toLocaleLowerCase("en");
  const seen = new Set<string>();
  const matches: VocabularyUsageMatch[] = [];
  for (const candidate of candidates) {
    const term = candidate.targetTerm.normalize("NFKC").trim().replace(/\\s+/gu, " ");
    if (!candidate.id || !term || seen.has(candidate.id)) continue;
    const pattern = new RegExp("(^|[^\\\\p{L}\\\\p{N}])" + escapeRegex(term.toLocaleLowerCase("en")) + "($|[^\\\\p{L}\\\\p{N}])", "iu");
    if (pattern.test(normalizedMessage)) {
      seen.add(candidate.id);
      matches.push({ vocabularyItemId: candidate.id, matchedTerm: term });
    }
  }
  return matches;
}
