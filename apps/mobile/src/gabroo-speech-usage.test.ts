import { describe, expect, it } from "vitest";
import { formatGabrooRecordingDuration, measureGabrooSpeechText } from "./gabroo-speech-usage.js";

describe("Gabroo speech usage", () => {
  it("counts Malayalam, English and emoji without splitting Unicode code points", () => {
    const text = "Hello ലോകം 😊";
    expect(measureGabrooSpeechText(text)).toEqual({
      wordCount: 3,
      unicodeCodePointCount: Array.from(text).length,
      utf8ByteCount: 5 + 1 + 15 + 1 + 4,
    });
  });

  it("treats repeated whitespace as boundaries and empty text as zero usage", () => {
    expect(measureGabrooSpeechText("  one\\n\\ttwo  ")).toEqual({
      wordCount: 2,
      unicodeCodePointCount: 12,
      utf8ByteCount: 12,
    });
    expect(measureGabrooSpeechText(" \\n ")).toEqual({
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
});
