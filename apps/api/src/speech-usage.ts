export type SpeechDirection = "learner" | "gabroo";

export type SpeechTextMetrics = {
  wordCount: number;
  unicodeCodePointCount: number;
  utf8ByteCount: number;
};

export type SpeechUsageSegment = {
  direction: SpeechDirection;
  text: string;
};

export type SpeechUsageSummary = {
  learner: SpeechTextMetrics;
  gabroo: SpeechTextMetrics;
  total: SpeechTextMetrics;
  durationSeconds: number;
  learnerWordsPerMinute: number | null;
  gabrooWordsPerMinute: number | null;
};

/**
 * Measure transcript size without retaining or logging the transcript itself.
 * Whitespace-delimited words are an analytics estimate, not a TTS vendor billing unit.
 */
export function measureSpeechText(text: string): SpeechTextMetrics {
  const trimmed = text.trim();
  return {
    wordCount: trimmed.length === 0 ? 0 : trimmed.split(/\\s+/u).length,
    unicodeCodePointCount: Array.from(text).length,
    utf8ByteCount: new TextEncoder().encode(text).length,
  };
}

function addMetrics(target: SpeechTextMetrics, next: SpeechTextMetrics): void {
  target.wordCount += next.wordCount;
  target.unicodeCodePointCount += next.unicodeCodePointCount;
  target.utf8ByteCount += next.utf8ByteCount;
}

/** Aggregate per-speaker transcript metrics; the caller supplies elapsed session time. */
export function summarizeSpeechUsage(
  segments: SpeechUsageSegment[],
  durationSeconds: number,
): SpeechUsageSummary {
  const learner: SpeechTextMetrics = { wordCount: 0, unicodeCodePointCount: 0, utf8ByteCount: 0 };
  const gabroo: SpeechTextMetrics = { wordCount: 0, unicodeCodePointCount: 0, utf8ByteCount: 0 };

  for (const segment of segments) {
    addMetrics(segment.direction === "learner" ? learner : gabroo, measureSpeechText(segment.text));
  }

  const total: SpeechTextMetrics = { wordCount: 0, unicodeCodePointCount: 0, utf8ByteCount: 0 };
  addMetrics(total, learner);
  addMetrics(total, gabroo);
  const validDuration = Number.isFinite(durationSeconds) && durationSeconds > 0 ? durationSeconds : 0;

  return {
    learner,
    gabroo,
    total,
    durationSeconds: validDuration,
    learnerWordsPerMinute: validDuration > 0 ? Math.round((learner.wordCount / validDuration) * 60 * 10) / 10 : null,
    gabrooWordsPerMinute: validDuration > 0 ? Math.round((gabroo.wordCount / validDuration) * 60 * 10) / 10 : null,
  };
}
