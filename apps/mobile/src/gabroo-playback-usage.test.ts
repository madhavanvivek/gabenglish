import { describe, expect, it } from "vitest";
import {
  addGabrooPlaybackSegment,
  emptyGabrooPlaybackUsage,
} from "./gabroo-playback-usage.js";

describe("Gabroo playback usage", () => {
  it("counts text only after a device speech segment completes", () => {
    const initial = emptyGabrooPlaybackUsage();
    const interrupted = addGabrooPlaybackSegment(
      initial,
      "Hello ലോകം",
      900,
      "interrupted",
    );

    expect(interrupted.completedText.wordCount).toBe(0);
    expect(interrupted.interruptedSegmentCount).toBe(1);

    const completed = addGabrooPlaybackSegment(
      interrupted,
      "Hello 😊",
      1_250,
      "completed",
    );

    expect(completed).toMatchObject({
      elapsedPlaybackMs: 2_150,
      completedSegmentCount: 1,
      interruptedSegmentCount: 1,
      completedText: {
        wordCount: 2,
        unicodeCodePointCount: 7,
        utf8ByteCount: 10,
      },
    });
    expect(initial).toEqual(emptyGabrooPlaybackUsage());
  });

  it("records failed segments without counting their text as spoken", () => {
    const result = addGabrooPlaybackSegment(
      emptyGabrooPlaybackUsage(),
      "not played",
      -10,
      "failed",
    );

    expect(result.elapsedPlaybackMs).toBe(0);
    expect(result.failedSegmentCount).toBe(1);
    expect(result.completedText.wordCount).toBe(0);
  });

  it("repairs malformed playback counters before adding a completed segment", () => {
    const corrupted = {
      elapsedPlaybackMs: Number.NaN,
      completedPlaybackMs: -10,
      completedSegmentCount: Number.POSITIVE_INFINITY,
      interruptedSegmentCount: -2,
      failedSegmentCount: Number.NaN,
      completedText: {
        wordCount: -1,
        unicodeCodePointCount: Number.NaN,
        utf8ByteCount: Number.MAX_VALUE,
      },
    };

    expect(
      addGabrooPlaybackSegment(corrupted, "hello world", 1_500, "completed"),
    ).toEqual({
      elapsedPlaybackMs: 1_500,
      completedPlaybackMs: 1_500,
      completedSegmentCount: 1,
      interruptedSegmentCount: 0,
      failedSegmentCount: 0,
      completedText: {
        wordCount: 2,
        unicodeCodePointCount: 11,
        utf8ByteCount: Number.MAX_SAFE_INTEGER,
      },
    });
  });

  it("saturates elapsed time and segment counts at safe integer limits", () => {
    const oversized = {
      elapsedPlaybackMs: Number.MAX_SAFE_INTEGER,
      completedPlaybackMs: Number.MAX_SAFE_INTEGER,
      completedSegmentCount: Number.MAX_SAFE_INTEGER,
      interruptedSegmentCount: Number.MAX_SAFE_INTEGER,
      failedSegmentCount: Number.MAX_SAFE_INTEGER,
      completedText: {
        wordCount: Number.MAX_SAFE_INTEGER,
        unicodeCodePointCount: Number.MAX_SAFE_INTEGER,
        utf8ByteCount: Number.MAX_SAFE_INTEGER,
      },
    };

    const result = addGabrooPlaybackSegment(
      oversized,
      "hello",
      10,
      "interrupted",
    );

    expect(result.elapsedPlaybackMs).toBe(Number.MAX_SAFE_INTEGER);
    expect(result.interruptedSegmentCount).toBe(Number.MAX_SAFE_INTEGER);
    expect(result.completedText.utf8ByteCount).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("never retains speech text while recording failed outcomes", () => {
    const privateText = "PRIVATE spoken words";
    const result = addGabrooPlaybackSegment(
      emptyGabrooPlaybackUsage(),
      privateText,
      500,
      "failed",
    );

    expect(JSON.stringify(result)).not.toContain(privateText);
    expect(result.completedText.wordCount).toBe(0);
  });

  it.each(["interrupted", "failed"] as const)(
    "normalizes malformed prior counters for a %s segment",
    (outcome) => {
      const corrupted = {
        elapsedPlaybackMs: Number.NaN,
        completedPlaybackMs: -5,
        completedSegmentCount: Number.POSITIVE_INFINITY,
        interruptedSegmentCount: -2,
        failedSegmentCount: Number.NaN,
        completedText: {
          wordCount: -1,
          unicodeCodePointCount: Number.NaN,
          utf8ByteCount: -10,
        },
      };

      const result = addGabrooPlaybackSegment(
        corrupted,
        "not completed",
        250,
        outcome,
      );

      expect(result).toMatchObject({
        elapsedPlaybackMs: 250,
        completedPlaybackMs: 0,
        completedSegmentCount: 0,
        interruptedSegmentCount: outcome === "interrupted" ? 1 : 0,
        failedSegmentCount: outcome === "failed" ? 1 : 0,
        completedText: {
          wordCount: 0,
          unicodeCodePointCount: 0,
          utf8ByteCount: 0,
        },
      });
    },
  );
});
