import { measureGabrooSpeechText, type GabrooSpeechTextMetrics } from "./gabroo-speech-usage.js";
import type { GabrooPlaybackUsage } from "./gabroo-playback-usage.js";

export type GabrooLearnerSpeechUsage = {
  recordingDurationMs: number;
  submittedTurnCount: number;
  reviewedText: GabrooSpeechTextMetrics;
};

export type GabrooConversationSpeechEstimate = {
  learnerRecordingMs: number;
  gabrooPlaybackMs: number;
  observedAudioMs: number;
  learnerWordCount: number;
  gabrooWordCount: number;
  combinedWordCount: number;
  estimatedWordsPerHour: number | null;
  sampleDurationMs: number;
};

export function emptyGabrooLearnerSpeechUsage(): GabrooLearnerSpeechUsage {
  return {
    recordingDurationMs: 0,
    submittedTurnCount: 0,
    reviewedText: { wordCount: 0, unicodeCodePointCount: 0, utf8ByteCount: 0 },
  };
}

/** Adds a learner turn only after the reviewed transcript was accepted by Gabroo. */
export function addGabrooLearnerSpeechTurn(
  current: GabrooLearnerSpeechUsage,
  recordingDurationMs: number,
  reviewedText: string,
): GabrooLearnerSpeechUsage {
  const safeDuration = Number.isFinite(recordingDurationMs)
    ? Math.max(0, Math.floor(recordingDurationMs))
    : 0;
  const metrics = measureGabrooSpeechText(reviewedText);
  return {
    recordingDurationMs: current.recordingDurationMs + safeDuration,
    submittedTurnCount: current.submittedTurnCount + 1,
    reviewedText: {
      wordCount: current.reviewedText.wordCount + metrics.wordCount,
      unicodeCodePointCount: current.reviewedText.unicodeCodePointCount + metrics.unicodeCodePointCount,
      utf8ByteCount: current.reviewedText.utf8ByteCount + metrics.utf8ByteCount,
    },
  };
}

/**
 * Combines measured learner recording and Gabroo device playback. The hourly
 * projection is withheld until at least one minute of recorded audio exists.
 * It is an analytics estimate, not a provider invoice or wall-clock session time. Learner recording duration can include pauses, and reviewed text can differ from the original transcript.
 */
export function estimateGabrooConversationSpeech(
  learner: GabrooLearnerSpeechUsage,
  playback: GabrooPlaybackUsage,
): GabrooConversationSpeechEstimate {
  // Interrupted and failed segments contribute neither full text nor duration to the recorded-audio rate estimate.
  const observedSpeechMs = learner.recordingDurationMs + playback.completedPlaybackMs;
  const learnerWordCount = learner.reviewedText.wordCount;
  const gabrooWordCount = playback.completedText.wordCount;
  const combinedWordCount = learnerWordCount + gabrooWordCount;
  const estimatedWordsPerHour =
    observedSpeechMs >= 60_000
      ? Math.round((combinedWordCount * 3_600_000) / observedSpeechMs)
      : null;

  return {
    learnerRecordingMs: learner.recordingDurationMs,
    gabrooPlaybackMs: playback.completedPlaybackMs,
    observedSpeechMs,
    learnerWordCount,
    gabrooWordCount,
    combinedWordCount,
    estimatedWordsPerHour,
    sampleDurationMs: observedSpeechMs,
  };
}
