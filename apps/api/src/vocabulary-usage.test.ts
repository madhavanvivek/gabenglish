import { describe, expect, it } from "vitest";
import { detectVocabularyUsage } from "./vocabulary-usage";

describe("detectVocabularyUsage", () => {
  const candidates = [
    { id: "1", targetTerm: "happiness" },
    { id: "2", targetTerm: "look after" },
    { id: "3", targetTerm: "സന്തോഷം" },
  ];
  it("detects target-language words and multi-word phrases", () => {
    expect(detectVocabularyUsage("I feel happiness and I look after my sister.", candidates)).toEqual([
      { vocabularyItemId: "1", matchedTerm: "happiness" },
      { vocabularyItemId: "2", matchedTerm: "look after" },
    ]);
  });
  it("matches Malayalam script with Unicode boundaries", () => {
    expect(detectVocabularyUsage("ഇന്ന് എനിക്ക് സന്തോഷം തോന്നുന്നു", candidates)).toEqual([
      { vocabularyItemId: "3", matchedTerm: "സന്തോഷം" },
    ]);
  });
  it("does not count substrings inside longer words", () => {
    expect(detectVocabularyUsage("Unhappiness is different; I looked after them.", candidates)).toEqual([]);
  });
  it("normalizes case and whitespace and avoids duplicate candidates", () => {
    expect(detectVocabularyUsage("HAPPINESS is useful.", [
      { id: "1", targetTerm: "  happiness  " },
      { id: "1", targetTerm: "happiness" },
    ])).toEqual([{ vocabularyItemId: "1", matchedTerm: "happiness" }]);
  });
  it("ignores empty terms", () => {
    expect(detectVocabularyUsage("hello", [{ id: "x", targetTerm: " " }])).toEqual([]);
  });
});
