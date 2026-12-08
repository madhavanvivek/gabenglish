import { describe, expect, it } from "vitest";
import { measureSpeechText, summarizeSpeechUsage } from "./speech-usage.js";

describe("speech usage metrics", () => {
  it("counts whitespace-delimited words and Unicode code points separately", () => {
    expect(measureSpeechText("  Hello,   ലോകം! 😊  ")).toEqual({
      wordCount: 3,
      unicodeCodePointCount: 20,
      utf8ByteCount: new TextEncoder().encode("  Hello,   ലോകം! 😊  ").length,
    });
  });

  it("returns zero counts for empty or whitespace-only transcripts", () => {
    expect(measureSpeechText(" \n\t ")).toEqual({
      wordCount: 0,
      unicodeCodePointCount: 4,
      utf8ByteCount: 4,
    });
  });

  it("aggregates learner and Gabroo usage without retaining transcript text", () => {
    expect(summarizeSpeechUsage([
      { direction: "learner", text: "Hello Gabroo" },
      { direction: "gabroo", text: "നമസ്കാരം! How are you?" },
      { direction: "learner", text: "I am fine." },
    ], 60)).toMatchObject({
      learner: { wordCount: 5 },
      gabroo: { wordCount: 4 },
      total: { wordCount: 9 },
      durationSeconds: 60,
      learnerWordsPerMinute: 5,
      gabrooWordsPerMinute: 4,
    });
  });

  it("does not report a speaking rate when duration is missing or invalid", () => {
    const summary = summarizeSpeechUsage([{ direction: "learner", text: "One two" }], 0);
    expect(summary.durationSeconds).toBe(0);
    expect(summary.learnerWordsPerMinute).toBeNull();
    expect(summary.gabrooWordsPerMinute).toBeNull();
  });
});
