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
  const sentenceSegments = normalizedMessage.split(/[.!?؟。\n]+/u).map(segment => segment.trim().replace(/\s+/gu, " ")).filter(Boolean);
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
    // Classify the latest sentence containing this term. An earlier long
    // attempt must not turn a later short mention into an assessable attempt.
    const latestContainingSegment = containingSegments[containingSegments.length - 1]!;
    const messageTokenCount = countWords(latestContainingSegment);
    const contextTokenCount = Math.max(0, messageTokenCount - termTokenCount);
    const usageKind = messageTokenCount >= 5 && contextTokenCount >= 3 ? "sentence_attempt" as const : "mention" as const;
    matches.push({ vocabularyItemId: candidate.id, matchedTerm: term, messageTokenCount, contextTokenCount, usageKind });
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
    const currentSentenceAttempts = crossConversation.filter(match => match.usageKind === "sentence_attempt");
    const previouslySeenMentions = crossConversation.filter(match => match.usageKind === "mention");
    const repeatedTransfer = previouslySeenMentions.filter(match => {
      const prior = priorById.get(match.vocabularyItemId)!;
      return prior.conversationCount >= 2 && prior.sentenceAttemptCount >= 3;
    });
    const someSentencePractice = previouslySeenMentions.filter(match => {
      const prior = priorById.get(match.vocabularyItemId)!;
      return prior.sentenceAttemptCount > 0 && !(prior.conversationCount >= 2 && prior.sentenceAttemptCount >= 3);
    });
    const exposureOnly = previouslySeenMentions.filter(match => (priorById.get(match.vocabularyItemId)?.sentenceAttemptCount ?? 0) === 0);
    const describeEvidence = (items: VocabularyUsageMatch[]) => items.map(match => {
      const prior = priorById.get(match.vocabularyItemId)!;
      return "\"" + match.matchedTerm + "\" (" + prior.conversationCount + " earlier conversation(s), " + prior.useCount + " detected use(s), " + prior.sentenceAttemptCount + " sentence-context attempt(s))";
    }).join("; ");
    if (currentSentenceAttempts.length > 0) {
      guidance.push("The learner has already supplied a current sentence-context attempt using these previously practised saved words: " + describeEvidence(currentSentenceAttempts) + ". Treat prior counts only as exposure, never as proof of mastery or correctness. Respond to and evaluate the sentence the learner just wrote: consider meaning fit, grammar, and context naturalness independently; acknowledge what works and give at most one useful correction. Do not ask the learner to write another sentence before responding to this attempt, and do not infer correctness from history counts.");
    }
    if (repeatedTransfer.length > 0) {
      guidance.push("These saved words have repeated sentence-context practice across conversations: " + describeEvidence(repeatedTransfer) + ". Treat this only as prior exposure, never as proof of mastery or correctness. Offer a more demanding transfer opportunity for these words: use a genuinely different everyday situation, ask why the word fits, or contrast it with a related expression. Evaluate meaning and naturalness only from the learner's new response; do not award a score from history counts. Respond to the learner's current question first, keep the tone encouraging, and ask only one question.");
    }
    if (someSentencePractice.length > 0) {
      guidance.push("These saved words have some earlier sentence-context practice: " + describeEvidence(someSentencePractice) + ". Treat this only as prior exposure, never as proof of mastery or correctness. Do not restart a basic introduction automatically; invite a new sentence in a different personal or everyday context rather than repeating the same example. Use the learner's actual response to decide whether meaning and phrasing fit. Respond to the current question first, keep the tone encouraging, and ask only one question.");
    }
    if (exposureOnly.length > 0) {
      guidance.push("These saved words have appeared before but have no recorded sentence-context attempts: " + describeEvidence(exposureOnly) + ". Treat this only as prior exposure, never as proof of mastery or correctness. Do not restart a basic introduction automatically; invite the learner to create their own short sentence in a different personal or everyday context rather than simply repeat the definition. Respond to the learner's current question first, keep the tone encouraging, and ask only one question.");
    }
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
