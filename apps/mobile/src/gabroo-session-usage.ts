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
  measuredAudioPlaybackMs: number;
  learnerWordCount: number;
  gabrooWordCount: number;
  combinedWordCount: number;
  estimatedWordsPerHour: number | null;
  estimatedLearnerWordsPerHour: number | null;
  estimatedGabrooWordsPerHour: number | null;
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
 * Combines learner recording and completed Gabroo playback only. Interrupted or
 * failed playback duration is visible separately but excluded from the rate
 * denominator because its full text is not included in the completed word count.
 * The hourly projection is withheld until one minute of recorded learner audio plus completed Gabroo playback exists.
 */
export function estimateGabrooConversationSpeech(
  learner: GabrooLearnerSpeechUsage,
  playback: GabrooPlaybackUsage,
): GabrooConversationSpeechEstimate {
  const gabrooPlaybackMs = playback.completedPlaybackMs;
  const measuredAudioPlaybackMs = learner.recordingDurationMs + gabrooPlaybackMs;
  const learnerWordCount = learner.reviewedText.wordCount;
  const gabrooWordCount = playback.completedText.wordCount;
  const combinedWordCount = learnerWordCount + gabrooWordCount;
  const estimatedWordsPerHour =
    measuredAudioPlaybackMs >= 60_000
      ? Math.round((combinedWordCount * 3_600_000) / measuredAudioPlaybackMs)
      : null;
  const estimatedLearnerWordsPerHour =
    learner.recordingDurationMs >= 60_000
      ? Math.round((learnerWordCount * 3_600_000) / learner.recordingDurationMs)
      : null;
  const estimatedGabrooWordsPerHour =
    gabrooPlaybackMs >= 60_000
      ? Math.round((gabrooWordCount * 3_600_000) / gabrooPlaybackMs)
      : null;

  return {
    learnerRecordingMs: learner.recordingDurationMs,
    gabrooPlaybackMs,
    measuredAudioPlaybackMs,
    learnerWordCount,
    gabrooWordCount,
    combinedWordCount,
    estimatedWordsPerHour,
    estimatedLearnerWordsPerHour,
    estimatedGabrooWordsPerHour,
    sampleDurationMs: measuredAudioPlaybackMs,
  };
}
