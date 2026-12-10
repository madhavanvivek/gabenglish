import { describe, expect, it } from "vitest";
import { addGabrooPlaybackSegment, emptyGabrooPlaybackUsage } from "./gabroo-playback-usage.js";
import {
  addGabrooLearnerSpeechTurn,
  emptyGabrooLearnerSpeechUsage,
  estimateGabrooConversationSpeech,
} from "./gabroo-session-usage.js";

describe("Gabroo conversation speech estimate", () => {
  it("aggregates only learner turns that the caller confirms were submitted", () => {
    const first = addGabrooLearnerSpeechTurn(emptyGabrooLearnerSpeechUsage(), 30_500, "Hello ലോകം");
    const second = addGabrooLearnerSpeechTurn(first, 29_500, "I am learning English");
    expect(second).toEqual({
      recordingDurationMs: 60_000,
      submittedTurnCount: 2,
      reviewedText: {
        wordCount: 6,
        unicodeCodePointCount: Array.from("Hello ലോകംI am learning English").length,
        utf8ByteCount: new TextEncoder().encode("Hello ലോകം").length + new TextEncoder().encode("I am learning English").length,
      },
    });
    expect(first.submittedTurnCount).toBe(1);
  });

  it("combines learner recording and completed Gabroo playback and estimates a pace only after one minute", () => {
    const learner = addGabrooLearnerSpeechTurn(emptyGabrooLearnerSpeechUsage(), 30_000, "one two three");
    const playback = addGabrooPlaybackSegment(emptyGabrooPlaybackUsage(), "four five six", 30_000, "completed");
    expect(estimateGabrooConversationSpeech(learner, playback)).toMatchObject({
      learnerRecordingMs: 30_000,
      gabrooPlaybackMs: 30_000,
      observedAudioMs: 60_000,
      learnerWordCount: 3,
      gabrooWordCount: 3,
      combinedWordCount: 6,
      estimatedWordsPerHour: 360,
    });
  });

  it("withholds hourly projections for short recordings and excludes interrupted Gabroo words", () => {
    const learner = addGabrooLearnerSpeechTurn(emptyGabrooLearnerSpeechUsage(), 20_000, "one two");
    const playback = addGabrooPlaybackSegment(emptyGabrooPlaybackUsage(), "not fully spoken", 10_000, "interrupted");
    expect(estimateGabrooConversationSpeech(learner, playback)).toMatchObject({
      observedSpeechMs: 20_000,
      combinedWordCount: 2,
      estimatedWordsPerHour: null,
    });
  });

  it("does not include interrupted playback duration in the words-per-hour sample", () => {
    const learner = addGabrooLearnerSpeechTurn(emptyGabrooLearnerSpeechUsage(), 60_000, "one two three four");
    const playback = addGabrooPlaybackSegment(emptyGabrooPlaybackUsage(), "partial response", 45_000, "interrupted");
    expect(playback.elapsedPlaybackMs).toBe(45_000);
    expect(playback.completedPlaybackMs).toBe(0);
    expect(estimateGabrooConversationSpeech(learner, playback)).toMatchObject({
      gabrooPlaybackMs: 0,
      observedSpeechMs: 60_000,
      combinedWordCount: 4,
      estimatedWordsPerHour: 240,
    });
  });

  it("clamps invalid and negative recording durations", () => {
    const usage = addGabrooLearnerSpeechTurn(emptyGabrooLearnerSpeechUsage(), Number.NaN, "hello");
    expect(usage.recordingDurationMs).toBe(0);
    expect(usage.submittedTurnCount).toBe(1);
  });
});
