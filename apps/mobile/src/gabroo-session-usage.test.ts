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

  it("combines learner speech with completed Gabroo playback only", () => {
    const learner = addGabrooLearnerSpeechTurn(emptyGabrooLearnerSpeechUsage(), 30_000, "one two three");
    const playback = addGabrooPlaybackSegment(emptyGabrooPlaybackUsage(), "four five six", 30_000, "completed");
    expect(estimateGabrooConversationSpeech(learner, playback)).toMatchObject({
      learnerRecordingMs: 30_000,
      gabrooPlaybackMs: 30_000,
      measuredAudioPlaybackMs: 60_000,
      learnerWordCount: 3,
      gabrooWordCount: 3,
      combinedWordCount: 6,
      estimatedWordsPerHour: 360,
      estimatedLearnerWordsPerHour: null,
      estimatedGabrooWordsPerHour: null,
    });
  });

  it("excludes interrupted and failed playback from both completed words and the hourly-rate denominator", () => {
    const learner = addGabrooLearnerSpeechTurn(emptyGabrooLearnerSpeechUsage(), 20_000, "one two");
    let playback = addGabrooPlaybackSegment(emptyGabrooPlaybackUsage(), "not fully spoken", 10_000, "interrupted");
    playback = addGabrooPlaybackSegment(playback, "could not be played", 5_000, "failed");
    expect(playback.elapsedPlaybackMs).toBe(15_000);
    expect(playback.completedPlaybackMs).toBe(0);
    expect(estimateGabrooConversationSpeech(learner, playback)).toMatchObject({
      gabrooPlaybackMs: 0,
      measuredAudioPlaybackMs: 20_000,
      combinedWordCount: 2,
      estimatedWordsPerHour: null,
      estimatedLearnerWordsPerHour: null,
      estimatedGabrooWordsPerHour: null,
    });
  });

  it("withholds hourly projections for short recorded-audio samples", () => {
    const learner = addGabrooLearnerSpeechTurn(emptyGabrooLearnerSpeechUsage(), 20_000, "one two");
    const playback = addGabrooPlaybackSegment(emptyGabrooPlaybackUsage(), "three four", 10_000, "completed");
    expect(estimateGabrooConversationSpeech(learner, playback)).toMatchObject({
      measuredAudioPlaybackMs: 30_000,
      combinedWordCount: 4,
      estimatedWordsPerHour: null,
      estimatedLearnerWordsPerHour: null,
      estimatedGabrooWordsPerHour: null,
    });
  });

  it("clamps invalid and negative recording durations", () => {
    const usage = addGabrooLearnerSpeechTurn(emptyGabrooLearnerSpeechUsage(), Number.NaN, "hello");
    expect(usage.recordingDurationMs).toBe(0);
    expect(usage.submittedTurnCount).toBe(1);
  });

  it("projects each speaker's pace only from that speaker's own measured audio", () => {
    const learner = addGabrooLearnerSpeechTurn(emptyGabrooLearnerSpeechUsage(), 60_000, "one two three four");
    let playback = emptyGabrooPlaybackUsage();
    playback = addGabrooPlaybackSegment(playback, "five six", 60_000, "completed");
    playback = addGabrooPlaybackSegment(playback, "not fully spoken", 30_000, "interrupted");
    expect(estimateGabrooConversationSpeech(learner, playback)).toMatchObject({
      learnerWordCount: 4,
      gabrooWordCount: 2,
      estimatedLearnerWordsPerHour: 240,
      estimatedGabrooWordsPerHour: 120,
      estimatedWordsPerHour: 180,
    });
  });

  it("enforces the one-minute projection threshold at the exact boundary", () => {
    const justBelow = addGabrooLearnerSpeechTurn(emptyGabrooLearnerSpeechUsage(), 59_999, "one two");
    const atBoundary = addGabrooLearnerSpeechTurn(emptyGabrooLearnerSpeechUsage(), 60_000, "one two");
    expect(estimateGabrooConversationSpeech(justBelow, emptyGabrooPlaybackUsage()).estimatedWordsPerHour).toBeNull();
    expect(estimateGabrooConversationSpeech(justBelow, emptyGabrooPlaybackUsage()).estimatedLearnerWordsPerHour).toBeNull();
    expect(estimateGabrooConversationSpeech(atBoundary, emptyGabrooPlaybackUsage())).toMatchObject({
      measuredAudioPlaybackMs: 60_000,
      estimatedWordsPerHour: 120,
      estimatedLearnerWordsPerHour: 120,
      estimatedGabrooWordsPerHour: null,
    });
  });

  it("returns numeric aggregates only and never retains learner or Gabroo transcript text", () => {
    const learnerText = "PRIVATE learner transcript";
    const gabrooText = "PRIVATE Gabroo response";
    const learner = addGabrooLearnerSpeechTurn(emptyGabrooLearnerSpeechUsage(), 60_000, learnerText);
    const playback = addGabrooPlaybackSegment(emptyGabrooPlaybackUsage(), gabrooText, 60_000, "completed");
    const result = estimateGabrooConversationSpeech(learner, playback);
    const serialized = JSON.stringify({ learner, playback, result });
    expect(serialized).not.toContain(learnerText);
    expect(serialized).not.toContain(gabrooText);
    expect(Object.values(result).every(value => typeof value === "number" || value === null)).toBe(true);
    expect(Object.keys(learner)).toEqual(["recordingDurationMs", "submittedTurnCount", "reviewedText"]);
    expect(Object.keys(playback)).not.toContain("text");
  });

  it("repairs malformed prior counters before adding a new accepted turn", () => {
    const corrupted = {
      recordingDurationMs: Number.NaN,
      submittedTurnCount: Number.POSITIVE_INFINITY,
      reviewedText: { wordCount: -4, unicodeCodePointCount: Number.NaN, utf8ByteCount: Number.MAX_VALUE },
    };
    expect(addGabrooLearnerSpeechTurn(corrupted, 12_500, "hello world")).toEqual({
      recordingDurationMs: 12_500,
      submittedTurnCount: 1,
      reviewedText: {
        wordCount: 2,
        unicodeCodePointCount: 11,
        utf8ByteCount: Number.MAX_SAFE_INTEGER,
      },
    });
  });

  it("keeps accumulated counters within the safe integer range", () => {
    const oversized = {
      recordingDurationMs: Number.MAX_SAFE_INTEGER,
      submittedTurnCount: Number.MAX_SAFE_INTEGER,
      reviewedText: {
        wordCount: Number.MAX_SAFE_INTEGER,
        unicodeCodePointCount: Number.MAX_SAFE_INTEGER,
        utf8ByteCount: Number.MAX_SAFE_INTEGER,
      },
    };
    const next = addGabrooLearnerSpeechTurn(oversized, 1, "hello");
    expect(Number.isSafeInteger(next.recordingDurationMs)).toBe(true);
    expect(Number.isSafeInteger(next.submittedTurnCount)).toBe(true);
    expect(next.recordingDurationMs).toBe(Number.MAX_SAFE_INTEGER);
    expect(next.submittedTurnCount).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("normalizes malformed estimate inputs instead of returning NaN or Infinity", () => {
    const learner = {
      recordingDurationMs: Number.NaN,
      submittedTurnCount: -1,
      reviewedText: { wordCount: Number.POSITIVE_INFINITY, unicodeCodePointCount: 0, utf8ByteCount: 0 },
    };
    const playback = {
      ...emptyGabrooPlaybackUsage(),
      completedPlaybackMs: Number.NaN,
      completedText: { wordCount: -10, unicodeCodePointCount: 0, utf8ByteCount: 0 },
    };
    expect(estimateGabrooConversationSpeech(learner, playback)).toMatchObject({
      learnerRecordingMs: 0,
      gabrooPlaybackMs: 0,
      measuredAudioPlaybackMs: 0,
      learnerWordCount: 0,
      gabrooWordCount: 0,
      combinedWordCount: 0,
      estimatedWordsPerHour: null,
      estimatedLearnerWordsPerHour: null,
      estimatedGabrooWordsPerHour: null,
      sampleDurationMs: 0,
    });
  });

  it("keeps extreme hourly projections within the safe integer range", () => {
    const learner = {
      ...emptyGabrooLearnerSpeechUsage(),
      recordingDurationMs: 60_000,
      submittedTurnCount: Number.MAX_SAFE_INTEGER,
      reviewedText: {
        wordCount: Number.MAX_SAFE_INTEGER,
        unicodeCodePointCount: Number.MAX_SAFE_INTEGER,
        utf8ByteCount: Number.MAX_SAFE_INTEGER,
      },
    };
    const estimate = estimateGabrooConversationSpeech(learner, emptyGabrooPlaybackUsage());
    expect(estimate.estimatedWordsPerHour).toBe(Number.MAX_SAFE_INTEGER);
    expect(estimate.estimatedLearnerWordsPerHour).toBe(Number.MAX_SAFE_INTEGER);
    expect(Number.isSafeInteger(estimate.estimatedWordsPerHour)).toBe(true);
    expect(Number.isSafeInteger(estimate.estimatedLearnerWordsPerHour)).toBe(true);
  });

});
