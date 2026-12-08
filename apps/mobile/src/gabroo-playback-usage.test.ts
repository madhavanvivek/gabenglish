import { describe, expect, it } from "vitest";
import { addGabrooPlaybackSegment, emptyGabrooPlaybackUsage } from "./gabroo-playback-usage.js";

describe("Gabroo playback usage", () => {
  it("counts text only after a device speech segment completes", () => {
    const initial = emptyGabrooPlaybackUsage();
    const interrupted = addGabrooPlaybackSegment(initial, "Hello ലോകം", 900, "interrupted");
    expect(interrupted.completedText.wordCount).toBe(0);
    expect(interrupted.interruptedSegmentCount).toBe(1);
    const completed = addGabrooPlaybackSegment(interrupted, "Hello 😊", 1_250, "completed");
    expect(completed).toMatchObject({
      elapsedPlaybackMs: 2_150,
      completedSegmentCount: 1,
      interruptedSegmentCount: 1,
      completedText: { wordCount: 2, unicodeCodePointCount: 7, utf8ByteCount: 10 },
    });
    expect(initial).toEqual(emptyGabrooPlaybackUsage());
  });

  it("records failed segments without counting their text as spoken", () => {
    const result = addGabrooPlaybackSegment(emptyGabrooPlaybackUsage(), "not played", -10, "failed");
    expect(result.elapsedPlaybackMs).toBe(0);
    expect(result.failedSegmentCount).toBe(1);
    expect(result.completedText.wordCount).toBe(0);
  });
});
