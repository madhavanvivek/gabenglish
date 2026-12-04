import { describe, expect, it } from "vitest";
import { detectVocabularyUsage } from "./vocabulary-usage";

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
