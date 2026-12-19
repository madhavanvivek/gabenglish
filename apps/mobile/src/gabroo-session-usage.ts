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

function safeCounter(value: number): number {
  return Number.isFinite(value)
    ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(value)))
    : 0;
}

function safeAdd(left: number, right: number): number {
  return Math.min(Number.MAX_SAFE_INTEGER, safeCounter(left) + safeCounter(right));
}

function estimateWordsPerHour(wordCount: number, durationMs: number): number | null {
  const words = safeCounter(wordCount);
  const duration = safeCounter(durationMs);
  if (duration < 60_000) return null;
  const estimate = (words * 3_600_000) / duration;
  return Number.isFinite(estimate)
    ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.round(estimate)))
    : Number.MAX_SAFE_INTEGER;
}

function safeTextMetrics(metrics: GabrooSpeechTextMetrics): GabrooSpeechTextMetrics {
  return {
    wordCount: safeCounter(metrics.wordCount),
    unicodeCodePointCount: safeCounter(metrics.unicodeCodePointCount),
    utf8ByteCount: safeCounter(metrics.utf8ByteCount),
  };
}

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
  const safeDuration = safeCounter(recordingDurationMs);
  const metrics = measureGabrooSpeechText(reviewedText);
  const previousMetrics = safeTextMetrics(current.reviewedText);

  return {
    recordingDurationMs: safeAdd(current.recordingDurationMs, safeDuration),
    submittedTurnCount: safeAdd(current.submittedTurnCount, 1),
    reviewedText: {
      wordCount: safeAdd(previousMetrics.wordCount, metrics.wordCount),
      unicodeCodePointCount: safeAdd(previousMetrics.unicodeCodePointCount, metrics.unicodeCodePointCount),
      utf8ByteCount: safeAdd(previousMetrics.utf8ByteCount, metrics.utf8ByteCount),
    },
  };
}

/**
 * Combines learner recording and completed Gabroo playback only. Interrupted or
 * failed playback duration is visible separately but excluded from the rate
 * denominator because its full text is not included in the completed word count.
 * The hourly projection is withheld until one minute of recorded learner audio
 * plus completed Gabroo playback exists.
 */
export function estimateGabrooConversationSpeech(
  learner: GabrooLearnerSpeechUsage,
  playback: GabrooPlaybackUsage,
): GabrooConversationSpeechEstimate {
  const learnerRecordingMs = safeCounter(learner.recordingDurationMs);
  const gabrooPlaybackMs = safeCounter(playback.completedPlaybackMs);
  const learnerWordCount = safeCounter(learner.reviewedText.wordCount);
  const gabrooWordCount = safeCounter(playback.completedText.wordCount);
  const measuredAudioPlaybackMs = safeAdd(learnerRecordingMs, gabrooPlaybackMs);
  const combinedWordCount = safeAdd(learnerWordCount, gabrooWordCount);

  const estimatedWordsPerHour = estimateWordsPerHour(combinedWordCount, measuredAudioPlaybackMs);
  const estimatedLearnerWordsPerHour = estimateWordsPerHour(learnerWordCount, learnerRecordingMs);
  const estimatedGabrooWordsPerHour = estimateWordsPerHour(gabrooWordCount, gabrooPlaybackMs);

  return {
    learnerRecordingMs,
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
