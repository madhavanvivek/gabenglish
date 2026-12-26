import { describe, expect, it } from "vitest";
import { buildVocabularyTransferEvaluationGuidance, buildVocabularyUsageCoaching, detectVocabularyUsage } from "./vocabulary-usage.js";

describe("detectVocabularyUsage", () => {
  const candidates = [
    { id: "1", targetTerm: "happiness" },
    { id: "2", targetTerm: "look after" },
    { id: "3", targetTerm: "സന്തോഷം" },
  ];
  it("detects target-language words and multi-word phrases as sentence attempts when context is substantial", () => {
    expect(detectVocabularyUsage("I feel happiness when I look after my family every day.", candidates)).toEqual([
      { vocabularyItemId: "1", matchedTerm: "happiness", messageTokenCount: 11, contextTokenCount: 10, usageKind: "sentence_attempt" },
      { vocabularyItemId: "2", matchedTerm: "look after", messageTokenCount: 11, contextTokenCount: 9, usageKind: "sentence_attempt" },
    ]);
  });
  it("matches Malayalam script with Unicode boundaries", () => {
    expect(detectVocabularyUsage("ഇന്ന് എനിക്ക് സന്തോഷം തോന്നുന്നു", candidates)).toEqual([
      { vocabularyItemId: "3", matchedTerm: "സന്തോഷം", messageTokenCount: 4, contextTokenCount: 3, usageKind: "mention" },
    ]);
  });
  it("does not match a Malayalam term inside a longer inflected word", () => {
    expect(detectVocabularyUsage("സന്തോഷമുള്ള ദിവസം", candidates)).toEqual([]);
  });
  it("does not count substrings inside longer words", () => {
    expect(detectVocabularyUsage("Unhappiness is different; I looked after them.", candidates)).toEqual([]);
  });
  it("classifies a short question as a mention, not a sentence attempt", () => {
    expect(detectVocabularyUsage("What is happiness?", candidates)).toEqual([
      { vocabularyItemId: "1", matchedTerm: "happiness", messageTokenCount: 3, contextTokenCount: 2, usageKind: "mention" },
    ]);
  });

  it("classifies only the latest sentence containing a term, not an earlier longer attempt", () => {
    expect(detectVocabularyUsage(
      "I feel happiness when I spend time with my family every day. Happiness?",
      [{ id: "1", targetTerm: "happiness" }],
    )).toEqual([
      { vocabularyItemId: "1", matchedTerm: "happiness", messageTokenCount: 1, contextTokenCount: 0, usageKind: "mention" },
    ]);
  });
  it("keeps a sentence attempt when the latest sentence containing the term has enough context", () => {
    expect(detectVocabularyUsage(
      "What is happiness? I feel happiness when I help my family every day.",
      [{ id: "1", targetTerm: "happiness" }],
    )).toEqual([
      { vocabularyItemId: "1", matchedTerm: "happiness", messageTokenCount: 10, contextTokenCount: 9, usageKind: "sentence_attempt" },
    ]);
  });
  it("normalizes case and whitespace and avoids duplicate candidates", () => {
    expect(detectVocabularyUsage("HAPPINESS is useful.", [
      { id: "1", targetTerm: "  happiness  " },
      { id: "1", targetTerm: "happiness" },
    ])).toEqual([{ vocabularyItemId: "1", matchedTerm: "happiness", messageTokenCount: 3, contextTokenCount: 2, usageKind: "mention" }]);
  });
  it("matches multi-word vocabulary when learner spacing differs from the saved phrase", () => {
    expect(detectVocabularyUsage("I will look   after\tmy younger brother every day.", [
      { id: "2", targetTerm: "look after" },
    ])).toEqual([
      { vocabularyItemId: "2", matchedTerm: "look after", messageTokenCount: 9, contextTokenCount: 7, usageKind: "sentence_attempt" },
    ]);
  });
  it("matches vocabulary terms containing regex metacharacters literally", () => {
    expect(detectVocabularyUsage("I use C++ at work every day.", [
      { id: "cpp", targetTerm: "C++" },
    ])).toEqual([
      { vocabularyItemId: "cpp", matchedTerm: "C++", messageTokenCount: 7, contextTokenCount: 6, usageKind: "sentence_attempt" },
    ]);
  });
  it("matches canonically equivalent Unicode vocabulary text", () => {
    expect(detectVocabularyUsage("I feel cafe\u0301 is a nice word today.", [
      { id: "cafe", targetTerm: "café" },
    ])).toEqual([
      { vocabularyItemId: "cafe", matchedTerm: "café", messageTokenCount: 8, contextTokenCount: 7, usageKind: "sentence_attempt" },
    ]);
  });
  it("ignores empty terms", () => {
    expect(detectVocabularyUsage("hello", [{ id: "x", targetTerm: " " }])).toEqual([]);
  });
});


describe("buildVocabularyTransferEvaluationGuidance", () => {
  it("does not evaluate a short mention as a sentence attempt", () => {
    const matches = detectVocabularyUsage("What is happiness?", [{ id: "1", targetTerm: "happiness" }]);
    expect(buildVocabularyTransferEvaluationGuidance(matches)).toEqual([]);
  });
  it("reviews meaning, grammar, and context independently for a sentence attempt", () => {
    const matches = detectVocabularyUsage("I feel happiness when I help my family.", [
      { id: "1", targetTerm: "happiness" },
    ]);
    const guidance = buildVocabularyTransferEvaluationGuidance(matches);
    expect(guidance).toHaveLength(3);
    expect(guidance[0]).toContain("MEANING FIT");
    expect(guidance[0]).toContain("GRAMMAR");
    expect(guidance[0]).toContain("CONTEXT & NATURALNESS");
    expect(guidance[1]).toContain("ask one short clarification rather than guessing");
    expect(guidance[2]).toContain("do not produce numeric scores, mastery labels");
  });
});

describe("buildVocabularyUsageCoaching", () => {
  it("invites a learner to make their own sentence after a short mention", () => {
    const matches = detectVocabularyUsage("What is happiness?", [{ id: "1", targetTerm: "happiness" }]);
    const guidance = buildVocabularyUsageCoaching(matches);
    expect(guidance).toHaveLength(1);
    expect(guidance[0]).toContain("invite the learner to use one of those words in their own short, meaningful sentence");
    expect(guidance[0]).toContain("answer the question first");
  });
  it("responds to a longer attempt without assuming correctness", () => {
    const matches = detectVocabularyUsage("I feel happiness when I look after my family every day.", [
      { id: "1", targetTerm: "happiness" },
    ]);
    const guidance = buildVocabularyUsageCoaching(matches);
    expect(guidance).toHaveLength(1);
    expect(guidance[0]).toContain("Do not assume the use is correct");
    expect(guidance[0]).toContain("different context");
  });
  it("combines mention and sentence-attempt coaching when both signals occur", () => {
    const matches = detectVocabularyUsage("What is happiness? I look after my little sister every day.", [
      { id: "1", targetTerm: "happiness" },
      { id: "2", targetTerm: "look after" },
    ]);
    expect(matches.map(match => match.usageKind)).toEqual(["mention", "sentence_attempt"]);
    const guidance = buildVocabularyUsageCoaching(matches);
    expect(guidance).toHaveLength(2);
    expect(guidance[0]).toContain("answer the question first");
    expect(guidance[1]).toContain("different context");
  });
  it("avoids repeating a prompt for a word used in recent turns", () => {
    const matches = detectVocabularyUsage("What is happiness?", [{ id: "1", targetTerm: "happiness" }]);
    const guidance = buildVocabularyUsageCoaching(matches, ["1"]);
    expect(guidance).toHaveLength(1);
    expect(guidance[0]).toContain("Do not repeat the same");
    expect(guidance[0]).toContain("Respond to the learner's current meaning or question");
  });
  it("engages with a new sentence attempt without repeating the old prompt", () => {
    const matches = detectVocabularyUsage("I feel happiness when I help my family.", [
      { id: "1", targetTerm: "happiness" },
    ]);
    const guidance = buildVocabularyUsageCoaching(matches, ["1"]);
    expect(matches[0].usageKind).toBe("sentence_attempt");
    expect(guidance).toHaveLength(1);
    expect(guidance[0]).toContain("engage with that new context");
    expect(guidance[0]).not.toContain("invite the learner to use one of those words");
  });
  it("continues coaching for a fresh saved word while suppressing a recently practised one", () => {
    const matches = detectVocabularyUsage("What is happiness? Beautiful?", [
      { id: "1", targetTerm: "happiness" },
      { id: "2", targetTerm: "beautiful" },
    ]);
    const guidance = buildVocabularyUsageCoaching(matches, ["1"]);
    expect(guidance.some(item => item.includes("already appeared in their recent messages"))).toBe(true);
    expect(guidance.some(item => item.includes("no detected use in the recent conversation window"))).toBe(true);
  });
  it("encourages flexible use when a saved word appeared in another conversation", () => {
    const matches = detectVocabularyUsage("What does happiness mean?", [{ id: "1", targetTerm: "happiness" }]);
    const guidance = buildVocabularyUsageCoaching(matches, [], [{
      vocabularyItemId: "1",
      useCount: 4,
      conversationCount: 2,
      sentenceAttemptCount: 0,
    }]);
    expect(guidance).toHaveLength(1);
    expect(guidance[0]).toContain("prior exposure, never as proof of mastery or correctness");
    expect(guidance[0]).toContain("different personal or everyday context");
    expect(guidance[0]).toContain("Do not restart a basic introduction automatically");
  });
  it("raises the transfer challenge after repeated sentence-context attempts across conversations", () => {
    const matches = detectVocabularyUsage("What does happiness mean?", [{ id: "1", targetTerm: "happiness" }]);
    const guidance = buildVocabularyUsageCoaching(matches, [], [{
      vocabularyItemId: "1",
      useCount: 6,
      conversationCount: 2,
      sentenceAttemptCount: 3,
    }]);
    expect(guidance).toHaveLength(1);
    expect(guidance[0]).toContain("more demanding transfer opportunity");
    expect(guidance[0]).toContain("genuinely different everyday situation");
    expect(guidance[0]).toContain("do not award a score from history counts");
  });
  it("uses a lighter new-context prompt when there is some prior sentence practice", () => {
    const matches = detectVocabularyUsage("What does happiness mean?", [{ id: "1", targetTerm: "happiness" }]);
    const guidance = buildVocabularyUsageCoaching(matches, [], [{
      vocabularyItemId: "1",
      useCount: 2,
      conversationCount: 1,
      sentenceAttemptCount: 1,
    }]);
    expect(guidance[0]).toContain("different personal or everyday context");
    expect(guidance[0]).not.toContain("more demanding transfer opportunity");
  });
  it("responds to all current sentence attempts before applying different history-based transfer prompts", () => {
    const matches = detectVocabularyUsage(
      "I feel happiness when I look after my little sister every day.",
      [
        { id: "1", targetTerm: "happiness" },
        { id: "2", targetTerm: "look after" },
      ],
    );
    expect(matches.map(match => match.usageKind)).toEqual(["sentence_attempt", "sentence_attempt"]);
    const guidance = buildVocabularyUsageCoaching(matches, [], [
      { vocabularyItemId: "1", useCount: 6, conversationCount: 2, sentenceAttemptCount: 3 },
      { vocabularyItemId: "2", useCount: 2, conversationCount: 1, sentenceAttemptCount: 1 },
    ]);
    expect(guidance).toHaveLength(1);
    expect(guidance[0]).toContain('"happiness"');
    expect(guidance[0]).toContain('"look after"');
    expect(guidance[0]).toContain("evaluate the sentence the learner just wrote");
    expect(guidance[0]).not.toContain("more demanding transfer opportunity");
    expect(guidance[0]).not.toContain("invite a new sentence");
  });
  it("evaluates a current sentence attempt instead of asking for another sentence because of prior history", () => {
    const matches = detectVocabularyUsage("I feel happiness when I help my family every day.", [
      { id: "1", targetTerm: "happiness" },
    ]);
    const guidance = buildVocabularyUsageCoaching(matches, [], [{
      vocabularyItemId: "1",
      useCount: 6,
      conversationCount: 2,
      sentenceAttemptCount: 3,
    }]);
    expect(guidance).toHaveLength(1);
    expect(guidance[0]).toContain("evaluate the sentence the learner just wrote");
    expect(guidance[0]).toContain('"happiness"');
    expect(guidance[0]).not.toContain("invite a new sentence");
    expect(guidance[0]).not.toContain("Offer a more demanding transfer opportunity");
  });
  it("keeps a current sentence attempt separate from another word's cross-conversation transfer prompt", () => {
    const matches = detectVocabularyUsage(
      "I feel happiness when I help my family every day. Look after?",
      [
        { id: "1", targetTerm: "happiness" },
        { id: "2", targetTerm: "look after" },
      ],
    );
    expect(matches.map(match => [match.vocabularyItemId, match.usageKind])).toEqual([
      ["1", "sentence_attempt"],
      ["2", "mention"],
    ]);
    const guidance = buildVocabularyUsageCoaching(matches, [], [
      { vocabularyItemId: "1", useCount: 6, conversationCount: 2, sentenceAttemptCount: 3 },
      { vocabularyItemId: "2", useCount: 2, conversationCount: 1, sentenceAttemptCount: 1 },
    ]);
    expect(guidance).toHaveLength(2);
    expect(guidance[0]).toContain('"happiness"');
    expect(guidance[0]).toContain("evaluate the sentence the learner just wrote");
    expect(guidance[0]).not.toContain("more demanding transfer opportunity");
    expect(guidance[1]).toContain('"look after"');
    expect(guidance[1]).toContain("some earlier sentence-context practice");
    expect(guidance[1]).not.toContain("more demanding transfer opportunity");
  });
  it("does not let cross-conversation history override a recent same-conversation signal", () => {
    const matches = detectVocabularyUsage("What is happiness?", [{ id: "1", targetTerm: "happiness" }]);
    const guidance = buildVocabularyUsageCoaching(matches, ["1"], [{
      vocabularyItemId: "1",
      useCount: 5,
      conversationCount: 3,
      sentenceAttemptCount: 4,
    }]);
    expect(guidance).toHaveLength(1);
    expect(guidance[0]).toContain("Do not repeat the same");
    expect(guidance[0]).not.toContain("earlier conversations");
  });
  it("applies repeated-transfer difficulty only to the individual word that meets its history threshold", () => {
    const matches = detectVocabularyUsage(
      "What does happiness mean? What does beautiful mean?",
      [
        { id: "1", targetTerm: "happiness" },
        { id: "2", targetTerm: "beautiful" },
      ],
    );
    expect(matches.map(match => [match.vocabularyItemId, match.usageKind])).toEqual([
      ["1", "mention"],
      ["2", "mention"],
    ]);
    const guidance = buildVocabularyUsageCoaching(matches, [], [
      { vocabularyItemId: "1", useCount: 6, conversationCount: 2, sentenceAttemptCount: 3 },
      { vocabularyItemId: "2", useCount: 2, conversationCount: 1, sentenceAttemptCount: 1 },
    ]);
    expect(guidance).toHaveLength(2);
    expect(guidance[0]).toContain('"happiness"');
    expect(guidance[0]).toContain("more demanding transfer opportunity");
    expect(guidance[0]).not.toContain('"beautiful"');
    expect(guidance[1]).toContain('"beautiful"');
    expect(guidance[1]).toContain("some earlier sentence-context practice");
    expect(guidance[1]).toContain("different personal or everyday context");
    expect(guidance[1]).not.toContain("more demanding transfer opportunity");
    expect(guidance[1]).not.toContain('"happiness"');
  });
  it("does not add vocabulary coaching when no saved term is matched", () => {
    expect(buildVocabularyUsageCoaching([])).toEqual([]);
  });
});
