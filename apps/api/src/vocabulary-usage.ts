export type VocabularyUsageCandidate = { id: string; targetTerm: string };
export type VocabularyUsageMatch = {
 vocabularyItemId: string;
 matchedTerm: string;
 messageTokenCount: number;
 contextTokenCount: number;
 usageKind: "mention" | "sentence_attempt";
};

function escapeRegex(value: string): string {
  const special = ".^$*+?()[]{}|\\";
  return value.split("").map(character => special.includes(character) ? "\\" + character : character).join("");
}

function normalizeVocabularyText(value: string): string {
  return value.normalize("NFKC")
    .replace(/[’‘‛＇]/gu, "'")
    .replace(/[‐‑‒–—―]/gu, "-")
    .replace(/\s+/gu, " ")
    .trim()
    .toLocaleLowerCase("en");
}

function countWords(value: string): number {
  return value.match(/[\p{L}\p{M}\p{N}]+/gu)?.length ?? 0;
}

/**
 * Match saved target-language terms in learner-authored messages.
 * A sentence_attempt is only a sentence-length/context heuristic, never a correctness or mastery judgement.
 */
export function detectVocabularyUsage(message: string, candidates: VocabularyUsageCandidate[]): VocabularyUsageMatch[] {
  const normalizedMessage = normalizeVocabularyText(message);
  const sentenceSegments = normalizedMessage.split(/[.!?؟。؛;\n]+/u).map(segment => segment.trim().replace(/\s+/gu, " ")).filter(Boolean);
  const segments = sentenceSegments.length > 0 ? sentenceSegments : [normalizedMessage];
  const seen = new Set<string>();
  const matches: VocabularyUsageMatch[] = [];
  for (const candidate of candidates) {
    const term = normalizeVocabularyText(candidate.targetTerm);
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

/**
 * Give Gabroo a three-dimension, response-time review rubric.
 * This is coaching guidance for the language model, not a persisted score or verified assessment.
 */
export function buildVocabularyTransferEvaluationGuidance(matches: VocabularyUsageMatch[]): string[] {
  if (!matches.some(match => match.usageKind === "sentence_attempt")) return [];
  return [
    "For each saved vocabulary item used in a sentence-context attempt, silently consider three separate dimensions before responding: (1) MEANING FIT — does the word or phrase express the learner's apparent intended meaning? (2) GRAMMAR — does its form and position fit the sentence? (3) CONTEXT & NATURALNESS — would a fluent speaker plausibly use it in this situation? Do not collapse these into one pass/fail judgement, and do not infer any dimension from sentence length or prior-use counts.",
    "Base feedback only on the learner's actual sentence. If meaning is clear but grammar needs work, preserve the learner's intended meaning and show one natural correction. If grammar is acceptable but the context sounds unnatural, explain the context nuance with one alternative. If the intended meaning is ambiguous, ask one short clarification rather than guessing. If all three dimensions seem appropriate, acknowledge the specific successful use and continue the conversation without inventing an error.",
    "This is an informal teaching review, not a formal assessment: do not produce numeric scores, mastery labels, CEFR claims, or database updates. Mention only the most useful feedback point, keep the learner's confidence intact, and ask at most one follow-up question."
  ];
}

/** Build a brief, evidence-bounded coaching instruction for the learner's latest message. */
export type PriorConversationVocabularyUse = {
  vocabularyItemId: string;
  useCount: number;
  conversationCount: number;
  sentenceAttemptCount: number;
};

export function buildVocabularyUsageCoaching(
  matches: VocabularyUsageMatch[],
  recentlyPractisedItemIds: string[] = [],
  priorConversationUsage: PriorConversationVocabularyUse[] = [],
): string[] {
  if (matches.length === 0) return [];
  const recentIds = new Set(recentlyPractisedItemIds);
  const priorById = new Map(priorConversationUsage.map(item => [item.vocabularyItemId, item]));
  const recentlyPractised = matches.filter(match => recentIds.has(match.vocabularyItemId));
  const crossConversation = matches.filter(match => !recentIds.has(match.vocabularyItemId) && priorById.has(match.vocabularyItemId));
  const fresh = matches.filter(match => !recentIds.has(match.vocabularyItemId) && !priorById.has(match.vocabularyItemId));
  const guidance: string[] = [];
  if (recentlyPractised.length > 0) {
    guidance.push("One or more saved vocabulary items in the learner's latest message have already appeared in their recent messages in this conversation. Do not repeat the same 'use this word in a sentence' prompt or restart its explanation. Respond to the learner's current meaning or question. If they have now written a sentence attempt, engage with that new context and offer at most one useful correction; otherwise answer directly and move the conversation forward. Only introduce a different saved word if it naturally fits the learner's intent.");
  }
  if (crossConversation.length > 0) {
    const evidence = crossConversation.map(match => {
      const prior = priorById.get(match.vocabularyItemId)!;
      return prior.conversationCount + " earlier conversation(s), " + prior.useCount + " detected use(s), " + prior.sentenceAttemptCount + " sentence-context attempt(s)";
    });
    const hasPriorSentencePractice = crossConversation.some(match => (priorById.get(match.vocabularyItemId)?.sentenceAttemptCount ?? 0) > 0);
    const repeatedTransferEvidence = crossConversation.some(match => {
      const prior = priorById.get(match.vocabularyItemId)!;
      return prior.conversationCount >= 2 && prior.sentenceAttemptCount >= 3;
    });
    const challenge = repeatedTransferEvidence
      ? "Offer a more demanding transfer opportunity: place the word in a genuinely different everyday situation, ask the learner to explain why it fits, or contrast it with a related expression. Evaluate the meaning and naturalness of the learner's new use from their actual response; do not award a score from history counts."
      : hasPriorSentencePractice
        ? "Invite a new sentence in a different personal or everyday context, rather than repeating the same example. Use the learner's actual response to decide whether the meaning and phrasing fit."
        : "Invite the learner to create their own short sentence in a familiar context, rather than simply repeat the definition.";
    guidance.push("Some saved words in the latest message have appeared in earlier conversations (" + evidence.join("; ") + "). Treat this only as prior exposure, never as proof of mastery or correctness. Do not restart a basic introduction automatically. " + challenge + " Respond to the learner's current question first, keep the tone encouraging, and ask only one question.");
  }
  const sentenceAttempts = fresh.filter(match => match.usageKind === "sentence_attempt");
  const mentions = fresh.filter(match => match.usageKind === "mention");
  if (mentions.length > 0) {
    guidance.push("The learner's latest message mentions one or more saved target-language vocabulary items with no detected use in the recent conversation window or prior conversation history available to Gabroo. When it fits the conversation, gently invite the learner to use one of those words in their own short, meaningful sentence. Give a familiar everyday situation or a phrase starter only if helpful, ask one question, and wait. Do not turn a genuine meaning question into a forced quiz; answer the question first.");
  }
  if (sentenceAttempts.length > 0) {
    guidance.push("The learner's latest message contains saved vocabulary in a longer sentence context with no detected use in the recent conversation window or prior conversation history available to Gabroo. Acknowledge the attempt specifically and respond to its meaning. Do not assume the use is correct just because it is long enough to meet a heuristic. If a meaningful correction is needed, offer one concise correction and invite a retry; otherwise ask one natural follow-up that lets the learner use the word in a different context.");
  }
  return guidance;
}
