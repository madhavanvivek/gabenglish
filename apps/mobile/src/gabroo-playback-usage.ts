import { measureGabrooSpeechText, type GabrooSpeechTextMetrics } from "./gabroo-speech-usage.js";

export type GabrooPlaybackSegmentOutcome = "completed" | "interrupted" | "failed";

export type GabrooPlaybackUsage = {
  elapsedPlaybackMs: number;
  completedPlaybackMs: number;
  completedSegmentCount: number;
  interruptedSegmentCount: number;
  failedSegmentCount: number;
  completedText: GabrooSpeechTextMetrics;
};

function safeCounter(value: number): number {
  return Number.isFinite(value)
    ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(value)))
    : 0;
}

function safeAdd(left: number, right: number): number {
  return Math.min(Number.MAX_SAFE_INTEGER, safeCounter(left) + safeCounter(right));
}

function safeMetrics(metrics: GabrooSpeechTextMetrics): GabrooSpeechTextMetrics {
  return {
    wordCount: safeCounter(metrics.wordCount),
    unicodeCodePointCount: safeCounter(metrics.unicodeCodePointCount),
    utf8ByteCount: safeCounter(metrics.utf8ByteCount),
  };
}

export function emptyGabrooPlaybackUsage(): GabrooPlaybackUsage {
  return {
    elapsedPlaybackMs: 0,
    completedPlaybackMs: 0,
    completedSegmentCount: 0,
    interruptedSegmentCount: 0,
    failedSegmentCount: 0,
    completedText: {
      wordCount: 0,
      unicodeCodePointCount: 0,
      utf8ByteCount: 0,
    },
  };
}

/** Adds numeric playback telemetry only; source speech text is never retained. */
export function addGabrooPlaybackSegment(
  current: GabrooPlaybackUsage,
  text: string,
  elapsedMs: number,
  outcome: GabrooPlaybackSegmentOutcome,
): GabrooPlaybackUsage {
  const safeElapsed = safeCounter(elapsedMs);
  const previousText = safeMetrics(current.completedText);
  const next = {
    elapsedPlaybackMs: safeAdd(current.elapsedPlaybackMs, safeElapsed),
    completedPlaybackMs: safeCounter(current.completedPlaybackMs),
    completedSegmentCount: safeCounter(current.completedSegmentCount),
    interruptedSegmentCount: safeCounter(current.interruptedSegmentCount),
    failedSegmentCount: safeCounter(current.failedSegmentCount),
    completedText: previousText,
  };

  if (outcome === "completed") {
    const metrics = measureGabrooSpeechText(text);
    return {
      ...next,
      completedPlaybackMs: safeAdd(next.completedPlaybackMs, safeElapsed),
      completedSegmentCount: safeAdd(next.completedSegmentCount, 1),
      completedText: {
        wordCount: safeAdd(previousText.wordCount, metrics.wordCount),
        unicodeCodePointCount: safeAdd(
          previousText.unicodeCodePointCount,
          metrics.unicodeCodePointCount,
        ),
        utf8ByteCount: safeAdd(previousText.utf8ByteCount, metrics.utf8ByteCount),
      },
    };
  }

  return outcome === "interrupted"
    ? {
        ...next,
        interruptedSegmentCount: safeAdd(next.interruptedSegmentCount, 1),
      }
    : {
        ...next,
        failedSegmentCount: safeAdd(next.failedSegmentCount, 1),
      };
}
