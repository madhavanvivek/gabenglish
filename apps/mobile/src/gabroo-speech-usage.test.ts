import { describe, expect, it } from "vitest";
import { formatGabrooRecordingDuration, measureGabrooSpeechText } from "./gabroo-speech-usage.js";

describe("Gabroo speech usage", () => {
  it("counts Malayalam, English and emoji without splitting Unicode code points", () => {
    const text = "Hello ലോകം 😊";
    expect(measureGabrooSpeechText(text)).toEqual({
      wordCount: 3,
      unicodeCodePointCount: Array.from(text).length,
      utf8ByteCount: 5 + 1 + 12 + 1 + 4,
    });
  });

  it("treats repeated whitespace as boundaries and empty text as zero usage", () => {
    expect(measureGabrooSpeechText("  one\n\ttwo  ")).toEqual({
      wordCount: 2,
      unicodeCodePointCount: 12,
      utf8ByteCount: 12,
    });
    expect(measureGabrooSpeechText(" \n ")).toEqual({
      wordCount: 0,
      unicodeCodePointCount: 3,
      utf8ByteCount: 3,
    });
  });

  it("formats captured recording duration safely", () => {
    expect(formatGabrooRecordingDuration(0)).toBe("0s");
    expect(formatGabrooRecordingDuration(65_900)).toBe("1m 05s");
    expect(formatGabrooRecordingDuration(Number.NaN)).toBe("0s");
  });

  it("matches platform UTF-8 encoding for combining marks, emoji sequences and unpaired surrogates", () => {
    const samples = ["e\u0301", "👩🏽‍💻", "😊", "\uD800", "\uDC00", "A\uD800B", "\uD83D\uDE00"];
    for (const sample of samples) {
      const metrics = measureGabrooSpeechText(sample);
      expect(metrics.unicodeCodePointCount).toBe(Array.from(sample).length);
      expect(metrics.utf8ByteCount).toBe(new TextEncoder().encode(sample).length);
    }
  });
});
