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
  return value.match(/[\p{L}\p{M}\p{N}]+/gu)?.length ?? 0;
}

/**
 * Match saved target-language terms in learner-authored messages.
 * A sentence_attempt is only a sentence-length/context heuristic, never a correctness or mastery judgement.
 */
export function detectVocabularyUsage(message: string, candidates: VocabularyUsageCandidate[]): VocabularyUsageMatch[] {
  const normalizedMessage = message.normalize("NFKC").toLocaleLowerCase("en");
  const sentenceSegments = normalizedMessage.split(/[.!?؟。\n]+/u).map(segment => segment.trim()).filter(Boolean);
  const segments = sentenceSegments.length > 0 ? sentenceSegments : [normalizedMessage];
  const seen = new Set<string>();
  const matches: VocabularyUsageMatch[] = [];
  for (const candidate of candidates) {
    const term = candidate.targetTerm.normalize("NFKC").trim().replace(/\s+/gu, " ");
    if (!candidate.id || !term || seen.has(candidate.id)) continue;
    const pattern = new RegExp("(^|[^\\p{L}\\p{M}\\p{N}])" + escapeRegex(term.toLocaleLowerCase("en")) + "($|[^\\p{L}\\p{M}\\p{N}])", "iu");
    const containingSegments = segments.filter(segment => pattern.test(segment));
    if (containingSegments.length === 0) continue;
    seen.add(candidate.id);
    const termTokenCount = countWords(term);
    const evidence = containingSegments.map(segment => {
      const messageTokenCount = countWords(segment);
      const contextTokenCount = Math.max(0, messageTokenCount - termTokenCount);
      return { messageTokenCount, contextTokenCount, usageKind: messageTokenCount >= 5 && contextTokenCount >= 3 ? "sentence_attempt" as const : "mention" as const };
    }).sort((a, b) => Number(b.usageKind === "sentence_attempt") - Number(a.usageKind === "sentence_attempt") || b.contextTokenCount - a.contextTokenCount)[0];
    matches.push({ vocabularyItemId: candidate.id, matchedTerm: term, ...evidence });
  }
  return matches;
}

/** Build a brief, evidence-bounded coaching instruction for the learner's latest message. */
export function buildVocabularyUsageCoaching(matches: VocabularyUsageMatch[]): string[] {
  if (matches.length === 0) return [];
  const sentenceAttempts = matches.filter(match => match.usageKind === "sentence_attempt");
  const mentions = matches.filter(match => match.usageKind === "mention");
  const guidance: string[] = [];
  if (mentions.length > 0) {
    guidance.push("The learner's latest message mentions one or more of their saved target-language vocabulary items without enough surrounding words in the sentence containing the word to count as a sentence-context attempt. When it fits the conversation, gently invite the learner to use one of those words in their own short, meaningful sentence. Give a familiar everyday situation or a phrase starter only if helpful, ask one question, and wait. Do not turn a genuine meaning question into a forced quiz; answer the question first.");
  }
  if (sentenceAttempts.length > 0) {
    guidance.push("The learner's latest message contains saved vocabulary in a longer sentence context. Acknowledge the attempt specifically and respond to its meaning. Do not assume the use is correct just because it is long enough to meet a heuristic. If a meaningful correction is needed, offer one concise correction and invite a retry; otherwise ask one natural follow-up that lets the learner use the word in a different context.");
  }
  return guidance;
}
