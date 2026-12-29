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
  it("matches typographic apostrophes and Unicode dashes consistently", () => {
    expect(detectVocabularyUsage("I don’t give up when learning English.", [
      { id: "4", targetTerm: "don't give up" },
    ])).toEqual([
      { vocabularyItemId: "4", matchedTerm: "don't give up", messageTokenCount: 8, contextTokenCount: 4, usageKind: "sentence_attempt" },
    ]);
    expect(detectVocabularyUsage("This is a well-known phrase.", [
      { id: "5", targetTerm: "well-known" },
    ])).toEqual([
      { vocabularyItemId: "5", matchedTerm: "well-known", messageTokenCount: 6, contextTokenCount: 4, usageKind: "sentence_attempt" },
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
  it("requires five words in the same sentence before classifying a vocabulary use as a sentence attempt", () => {
    expect(detectVocabularyUsage("I like happiness.", candidates)).toEqual([
      { vocabularyItemId: "1", matchedTerm: "happiness", messageTokenCount: 3, contextTokenCount: 2, usageKind: "mention" },
    ]);
    expect(detectVocabularyUsage("I find happiness in helping others.", candidates)).toEqual([
      { vocabularyItemId: "1", matchedTerm: "happiness", messageTokenCount: 6, contextTokenCount: 5, usageKind: "sentence_attempt" },
    ]);
  });
  it("matches multi-word vocabulary when learner spacing is irregular", () => {
    expect(detectVocabularyUsage("I will look   after my younger sister every day.", candidates)).toEqual([
      { vocabularyItemId: "2", matchedTerm: "look after", messageTokenCount: 9, contextTokenCount: 7, usageKind: "sentence_attempt" },
    ]);
    expect(detectVocabularyUsage("I will look\tafter my younger sister every day.", candidates)).toEqual([
      { vocabularyItemId: "2", matchedTerm: "look after", messageTokenCount: 9, contextTokenCount: 7, usageKind: "sentence_attempt" },
    ]);
  });
  it("does not combine clauses separated by semicolons into sentence-context evidence", () => {
    expect(detectVocabularyUsage("Happiness matters; I help my family every day.", candidates)).toEqual([
      { vocabularyItemId: "1", matchedTerm: "happiness", messageTokenCount: 2, contextTokenCount: 1, usageKind: "mention" },
    ]);
  });
  it("normalizes typographic punctuation in saved terms as well as learner messages", () => {
    expect(detectVocabularyUsage("I don’t give up when learning English.", [
      { id: "4", targetTerm: "don’t give up" },
    ])).toEqual([
      { vocabularyItemId: "4", matchedTerm: "don't give up", messageTokenCount: 8, contextTokenCount: 4, usageKind: "sentence_attempt" },
    ]);
    expect(detectVocabularyUsage("This is a well–known phrase.", [
      { id: "5", targetTerm: "well–known" },
    ])).toEqual([
      { vocabularyItemId: "5", matchedTerm: "well-known", messageTokenCount: 6, contextTokenCount: 4, usageKind: "sentence_attempt" },
    ]);
  });
  it("does not combine separate sentences to manufacture sentence-context evidence", () => {
    expect(detectVocabularyUsage("Happiness matters. I help my family every day.", candidates)).toEqual([
      { vocabularyItemId: "1", matchedTerm: "happiness", messageTokenCount: 2, contextTokenCount: 1, usageKind: "mention" },
    ]);
  });
  it("classifies a short question as a mention, not a sentence attempt", () => {
    expect(detectVocabularyUsage("What is happiness?", candidates)).toEqual([
      { vocabularyItemId: "1", matchedTerm: "happiness", messageTokenCount: 3, contextTokenCount: 2, usageKind: "mention" },
    ]);
  });
  it("normalizes case and whitespace and avoids duplicate candidates", () => {
    expect(detectVocabularyUsage("HAPPINESS is useful.", [
      { id: "1", targetTerm: "  happiness  " },
      { id: "1", targetTerm: "happiness" },
    ])).toEqual([{ vocabularyItemId: "1", matchedTerm: "happiness", messageTokenCount: 3, contextTokenCount: 2, usageKind: "mention" }]);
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
      sentenceAttemptCount: 1,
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
  it("does not add vocabulary coaching when no saved term is matched", () => {
    expect(buildVocabularyUsageCoaching([])).toEqual([]);
  });
});
