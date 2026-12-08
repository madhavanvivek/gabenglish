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

export function emptyGabrooPlaybackUsage(): GabrooPlaybackUsage {
  return {
    elapsedPlaybackMs: 0,
    completedPlaybackMs: 0,
    completedSegmentCount: 0,
    interruptedSegmentCount: 0,
    failedSegmentCount: 0,
    completedText: { wordCount: 0, unicodeCodePointCount: 0, utf8ByteCount: 0 },
  };
}

/** Adds numeric playback telemetry only; source speech text is never retained. */
export function addGabrooPlaybackSegment(
  current: GabrooPlaybackUsage,
  text: string,
  elapsedMs: number,
  outcome: GabrooPlaybackSegmentOutcome,
): GabrooPlaybackUsage {
  const safeElapsed = Number.isFinite(elapsedMs) ? Math.max(0, Math.floor(elapsedMs)) : 0;
  const next = { ...current, elapsedPlaybackMs: current.elapsedPlaybackMs + safeElapsed };

  if (outcome === "completed") {
    const metrics = measureGabrooSpeechText(text);
    return {
      ...next,
      completedPlaybackMs: next.completedPlaybackMs + safeElapsed,
      completedSegmentCount: next.completedSegmentCount + 1,
      completedText: {
        wordCount: next.completedText.wordCount + metrics.wordCount,
        unicodeCodePointCount: next.completedText.unicodeCodePointCount + metrics.unicodeCodePointCount,
        utf8ByteCount: next.completedText.utf8ByteCount + metrics.utf8ByteCount,
      },
    };
  }

  return outcome === "interrupted"
    ? { ...next, interruptedSegmentCount: next.interruptedSegmentCount + 1 }
    : { ...next, failedSegmentCount: next.failedSegmentCount + 1 };
}
