import { describe, expect, it } from "vitest";
import { measureSpeechText, SpeechUsageAccumulator, summarizeSpeechUsage } from "./speech-usage.js";

describe("speech usage metrics", () => {
  it("counts whitespace-delimited words and Unicode code points separately", () => {
    expect(measureSpeechText("  Hello,   ലോകം! 😊  ")).toEqual({
      wordCount: 3,
      unicodeCodePointCount: 20,
      utf8ByteCount: new TextEncoder().encode("  Hello,   ലോകം! 😊  ").length,
    });
  });

  it("returns zero words for empty or whitespace-only transcripts", () => {
    expect(measureSpeechText(" \n\t ")).toEqual({
      wordCount: 0,
      unicodeCodePointCount: 4,
      utf8ByteCount: 4,
    });
  });

  it("aggregates learner and Gabroo usage without retaining transcript text", () => {
    const summary = summarizeSpeechUsage([
      { direction: "learner", text: "Hello Gabroo" },
      { direction: "gabroo", text: "നമസ്കാരം! How are you?" },
      { direction: "learner", text: "I am fine." },
    ], 60);

    expect(summary).toMatchObject({
      learner: { wordCount: 5 },
      gabroo: { wordCount: 4 },
      total: { wordCount: 9 },
      durationSeconds: 60,
      learnerWordsPerMinute: 5,
      gabrooWordsPerMinute: 4,
    });
    expect(JSON.stringify(summary)).not.toContain("Hello Gabroo");
    expect(JSON.stringify(summary)).not.toContain("നമസ്കാരം");
  });

  it("counts word boundaries correctly across incremental chunks", () => {
    const accumulator = new SpeechUsageAccumulator();
    accumulator.addText("learner", "Hel");
    accumulator.addText("learner", "lo ");
    accumulator.addText("learner", "Gab");
    accumulator.addText("learner", "roo");
    accumulator.addText("gabroo", "നമസ്");
    accumulator.addText("gabroo", "കാരം!");

    expect(accumulator.snapshot(120)).toMatchObject({
      learner: { wordCount: 2, unicodeCodePointCount: 12 },
      gabroo: { wordCount: 1 },
      total: { wordCount: 3 },
      learnerWordsPerMinute: 1,
    });
  });

  it("counts an emoji correctly when its surrogate pair crosses chunk boundaries", () => {
    const accumulator = new SpeechUsageAccumulator();
    accumulator.addText("learner", "Hi ");
    accumulator.addText("learner", "\uD83D");
    accumulator.addText("learner", "\uDE0A");

    expect(accumulator.snapshot(60).learner).toEqual({
      wordCount: 2,
      unicodeCodePointCount: 4,
      utf8ByteCount: new TextEncoder().encode("Hi 😊").length,
    });
  });

  it("does not report a speaking rate when duration is missing or invalid", () => {
    const summary = summarizeSpeechUsage([{ direction: "learner", text: "One two" }], 0);
    expect(summary.durationSeconds).toBe(0);
    expect(summary.learnerWordsPerMinute).toBeNull();
    expect(summary.gabrooWordsPerMinute).toBeNull();
  });
});
