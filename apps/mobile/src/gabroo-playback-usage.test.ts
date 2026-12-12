import { describe, expect, it } from "vitest";
import { addGabrooPlaybackSegment, emptyGabrooPlaybackUsage, shouldContinueGabrooPlayback, shouldRecordGabrooPlaybackOutcome, shouldStartGabrooPlayback } from "./gabroo-playback-usage.js";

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

  it("saturates counters instead of overflowing or propagating invalid telemetry", () => {
    const maximum = Number.MAX_SAFE_INTEGER;
    const current = {
      elapsedPlaybackMs: maximum - 5,
      completedPlaybackMs: maximum - 5,
      completedSegmentCount: maximum,
      interruptedSegmentCount: Number.NaN,
      failedSegmentCount: -1,
      completedText: {
        wordCount: maximum,
        unicodeCodePointCount: maximum - 1,
        utf8ByteCount: maximum - 2,
      },
    };
    const result = addGabrooPlaybackSegment(current, "Hello 😊", 100, "completed");
    expect(result.elapsedPlaybackMs).toBe(maximum);
    expect(result.completedPlaybackMs).toBe(maximum);
    expect(result.completedSegmentCount).toBe(maximum);
    expect(result.interruptedSegmentCount).toBe(0);
    expect(result.failedSegmentCount).toBe(0);
    expect(result.completedText).toEqual({
      wordCount: maximum,
      unicodeCodePointCount: maximum,
      utf8ByteCount: maximum,
    });
  });
});

describe("Gabroo playback telemetry ownership",()=>{
 it("accepts outcomes from the active playback run and conversation",()=>{
  expect(shouldRecordGabrooPlaybackOutcome(4,4,"conversation-a","conversation-a",true,true)).toBe(true);
 });
 it("ignores outcomes from a superseded playback run",()=>{
  expect(shouldRecordGabrooPlaybackOutcome(3,4,"conversation-a","conversation-a",true,true)).toBe(false);
 });
 it("ignores outcomes after switching conversations",()=>{
  expect(shouldRecordGabrooPlaybackOutcome(4,4,"conversation-a","conversation-b",true,true)).toBe(false);
 });
 it("ignores outcomes when there is no active conversation",()=>{
  expect(shouldRecordGabrooPlaybackOutcome(4,4,"conversation-a",null,true,true)).toBe(false);
 });
 it("ignores outcomes after screen blur or app background",()=>{
  expect(shouldRecordGabrooPlaybackOutcome(4,4,"conversation-a","conversation-a",false,true)).toBe(false);
  expect(shouldRecordGabrooPlaybackOutcome(4,4,"conversation-a","conversation-a",true,false)).toBe(false);
 });
});


describe("Gabroo speech playback start guard",()=>{
 it("allows playback for a selected conversation in the foreground",()=>{
  expect(shouldStartGabrooPlayback(true,true,true)).toBe(true);
 });
 it("blocks playback when no conversation is selected",()=>{
  expect(shouldStartGabrooPlayback(false,true,true)).toBe(false);
 });
 it("blocks playback after screen blur or app background",()=>{
  expect(shouldStartGabrooPlayback(true,false,true)).toBe(false);
  expect(shouldStartGabrooPlayback(true,true,false)).toBe(false);
 });
});


describe("Gabroo playback continuation guard",()=>{
 it("continues only for the current foreground run and conversation",()=>{
  expect(shouldContinueGabrooPlayback(5,5,"conversation-a","conversation-a",true,true)).toBe(true);
 });
 it("stops after a newer run, conversation switch, blur, or background",()=>{
  expect(shouldContinueGabrooPlayback(4,5,"conversation-a","conversation-a",true,true)).toBe(false);
  expect(shouldContinueGabrooPlayback(5,5,"conversation-a","conversation-b",true,true)).toBe(false);
  expect(shouldContinueGabrooPlayback(5,5,"conversation-a","conversation-a",false,true)).toBe(false);
  expect(shouldContinueGabrooPlayback(5,5,"conversation-a","conversation-a",true,false)).toBe(false);
  expect(shouldContinueGabrooPlayback(5,5,"conversation-a",null,true,true)).toBe(false);
 });
});
