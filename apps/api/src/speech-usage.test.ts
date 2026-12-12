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

  it("saturates long-session counters and speaking rates at safe integer limits", () => {
    const accumulator = new SpeechUsageAccumulator();
    const internals = accumulator as unknown as {
      metrics: Record<"learner" | "gabroo", { wordCount: number; unicodeCodePointCount: number; utf8ByteCount: number }>;
    };
    internals.metrics.learner = {
      wordCount: Number.MAX_SAFE_INTEGER,
      unicodeCodePointCount: Number.MAX_SAFE_INTEGER - 1,
      utf8ByteCount: Number.MAX_SAFE_INTEGER - 2,
    };
    accumulator.addText("learner", "next 😊");
    const summary = accumulator.snapshot(Number.MIN_VALUE);
    expect(summary.learner).toEqual({
      wordCount: Number.MAX_SAFE_INTEGER,
      unicodeCodePointCount: Number.MAX_SAFE_INTEGER,
      utf8ByteCount: Number.MAX_SAFE_INTEGER,
    });
    expect(summary.total).toEqual(summary.learner);
    expect(summary.learnerWordsPerMinute).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("does not add synthetic spaces to character or UTF-8 byte totals between utterances", () => {
    const summary = summarizeSpeechUsage([
      { direction: "learner", text: "Hi" },
      { direction: "learner", text: "😊" },
    ], 60);

    expect(summary.learner).toEqual({
      wordCount: 2,
      unicodeCodePointCount: 3,
      utf8ByteCount: 6,
    });
  });

  it("keeps a split surrogate pending across snapshots without double counting", () => {
    const accumulator = new SpeechUsageAccumulator();
    accumulator.addText("learner", "Hi \uD83D");

    const beforePair = accumulator.snapshot(60).learner;
    expect(beforePair).toEqual({
      wordCount: 1,
      unicodeCodePointCount: 3,
      utf8ByteCount: 3,
    });

    accumulator.addText("learner", "\uDE0A there");
    const completed = accumulator.snapshot(60).learner;
    expect(completed).toEqual({
      wordCount: 3,
      unicodeCodePointCount: 10,
      utf8ByteCount: new TextEncoder().encode("Hi 😊 there").length,
    });
  });

  it("flushes an unmatched surrogate at an utterance boundary before the next utterance", () => {
    const accumulator = new SpeechUsageAccumulator();
    const high = String.fromCharCode(0xd83d);
    const low = String.fromCharCode(0xde0a);
    accumulator.addText("learner", high);
    accumulator.endUtterance("learner");
    accumulator.addText("learner", low);

    expect(accumulator.finish(60).learner).toEqual({
      wordCount: 2,
      unicodeCodePointCount: 2,
      utf8ByteCount: 6,
    });
  });

  it("keeps pending surrogate pairs isolated between learner and Gabroo streams", () => {
    const accumulator = new SpeechUsageAccumulator();
    const high = String.fromCharCode(0xd83d);
    const low = String.fromCharCode(0xde0a);

    accumulator.addText("learner", high);
    accumulator.addText("gabroo", low);

    const summary = accumulator.finish(60);
    expect(summary.learner).toEqual({
      wordCount: 1,
      unicodeCodePointCount: 1,
      utf8ByteCount: 3,
    });
    expect(summary.gabroo).toEqual({
      wordCount: 1,
      unicodeCodePointCount: 1,
      utf8ByteCount: 3,
    });
    expect(summary.total).toEqual({
      wordCount: 2,
      unicodeCodePointCount: 2,
      utf8ByteCount: 6,
    });
  });

  it("preserves one-decimal precision in speaking-rate estimates", () => {
    const summary = summarizeSpeechUsage([{ direction: "learner", text: "hello" }], 7);
    expect(summary.learnerWordsPerMinute).toBe(8.6);
  });

  it("counts an unmatched trailing high surrogate as the replacement character", () => {
    const accumulator = new SpeechUsageAccumulator();
    accumulator.addText("learner", "Hi \uD83D");
    expect(accumulator.snapshot(60).learner).toMatchObject({
      wordCount: 1,
      unicodeCodePointCount: 3,
      utf8ByteCount: 3,
    });
    expect(accumulator.finish(60).learner).toEqual({
      wordCount: 2,
      unicodeCodePointCount: 4,
      utf8ByteCount: 6,
    });
  });

  it("matches platform UTF-8 encoding for combining marks, emoji sequences and malformed surrogates", () => {
    const high = String.fromCharCode(0xd800);
    const low = String.fromCharCode(0xdc00);
    const pair = String.fromCharCode(0xd83d, 0xde0a);
    const samples = ["e\u0301", "👩🏽‍💻", "😊", high, low, `A${high}B`, pair];
    for (const sample of samples) {
      const metrics = measureSpeechText(sample);
      expect(metrics.unicodeCodePointCount).toBe(Array.from(sample).length);
      expect(metrics.utf8ByteCount).toBe(new TextEncoder().encode(sample).length);
    }
  });

  it("matches platform encoding when malformed and valid surrogate pairs cross chunks", () => {
    const high = String.fromCharCode(0xd800);
    const low = String.fromCharCode(0xdc00);
    const pair = String.fromCharCode(0xd83d, 0xde0a);
    const samples = [pair, `${high}A`, `A${high}`, `${low}B`];
    for (const sample of samples) {
      const accumulator = new SpeechUsageAccumulator();
      accumulator.addText("learner", sample.slice(0, 1));
      accumulator.addText("learner", sample.slice(1));
      const metrics = accumulator.finish(60).learner;
      expect(metrics.unicodeCodePointCount).toBe(Array.from(sample).length);
      expect(metrics.utf8ByteCount).toBe(new TextEncoder().encode(sample).length);
    }
  });
});
