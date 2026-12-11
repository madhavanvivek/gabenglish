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

const emptyMetrics = (): SpeechTextMetrics => ({
  wordCount: 0,
  unicodeCodePointCount: 0,
  utf8ByteCount: 0,
});

function safeCounter(value: number): number {
  return Number.isFinite(value)
    ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(value)))
    : 0;
}

function safeAdd(left: number, right: number): number {
  return Math.min(Number.MAX_SAFE_INTEGER, safeCounter(left) + safeCounter(right));
}

function utf8ByteLength(codePoint: number): number {
  return codePoint <= 0x7f ? 1 : codePoint <= 0x7ff ? 2 : codePoint <= 0xffff ? 3 : 4;
}

function wordsPerMinute(wordCount: number, durationSeconds: number): number | null {
  if (durationSeconds <= 0) return null;
  const rate = Math.round((wordCount / durationSeconds) * 600) / 10;
  return Number.isFinite(rate) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, rate)) : Number.MAX_SAFE_INTEGER;
}

function addMetrics(target: SpeechTextMetrics, next: SpeechTextMetrics): void {
  target.wordCount = safeAdd(target.wordCount, next.wordCount);
  target.unicodeCodePointCount = safeAdd(target.unicodeCodePointCount, next.unicodeCodePointCount);
  target.utf8ByteCount = safeAdd(target.utf8ByteCount, next.utf8ByteCount);
}

/**
 * Incremental, transcript-free counters for long speech sessions.
 * Only numeric counters, word-boundary state and a possible split surrogate pair are kept.
 * Whitespace-delimited words are an analytics estimate, not a vendor billing unit.
 */
export class SpeechUsageAccumulator {
  private readonly metrics: Record<SpeechDirection, SpeechTextMetrics> = {
    learner: emptyMetrics(),
    gabroo: emptyMetrics(),
  };
  private readonly insideWord: Record<SpeechDirection, boolean> = {
    learner: false,
    gabroo: false,
  };
  private readonly pendingHighSurrogate: Record<SpeechDirection, string> = {
    learner: "",
    gabroo: "",
  };

  addText(direction: SpeechDirection, chunk: string): void {
    let text = this.pendingHighSurrogate[direction] + chunk;
    this.pendingHighSurrogate[direction] = "";

    // Keep a trailing high surrogate until the next chunk so a pair split across
    // transport frames is counted as one Unicode code point and encoded correctly.
    if (/[\uD800-\uDBFF]$/u.test(text)) {
      this.pendingHighSurrogate[direction] = text.slice(-1);
      text = text.slice(0, -1);
    }

    this.consume(direction, text);
  }

  private consume(direction: SpeechDirection, text: string): void {
    const metrics = this.metrics[direction];
    for (const character of text) {
      const codePoint = character.codePointAt(0) ?? 0;
      metrics.unicodeCodePointCount = safeAdd(metrics.unicodeCodePointCount, 1);
      metrics.utf8ByteCount = safeAdd(metrics.utf8ByteCount, utf8ByteLength(codePoint));

      if (/\s/u.test(character)) {
        this.insideWord[direction] = false;
      } else if (!this.insideWord[direction]) {
        metrics.wordCount = safeAdd(metrics.wordCount, 1);
        this.insideWord[direction] = true;
      }
    }
  }

  /** End one complete utterance without adding synthetic characters to its metrics. */
  endUtterance(direction: SpeechDirection): void {
    const pending = this.pendingHighSurrogate[direction];
    if (pending) {
      this.consume(direction, pending);
      this.pendingHighSurrogate[direction] = "";
    }
    this.insideWord[direction] = false;
  }

  /** Finalize both completed streams, counting unmatched trailing surrogates as U+FFFD. */
  finish(durationSeconds: number): SpeechUsageSummary {
    this.endUtterance("learner");
    this.endUtterance("gabroo");
    return this.snapshot(durationSeconds);
  }

  /** Read current complete-code-point metrics without changing stream state. */
  snapshot(durationSeconds: number): SpeechUsageSummary {
    const learner = { ...this.metrics.learner };
    const gabroo = { ...this.metrics.gabroo };
    const total = emptyMetrics();
    addMetrics(total, learner);
    addMetrics(total, gabroo);
    const validDuration = Number.isFinite(durationSeconds) && durationSeconds > 0 ? durationSeconds : 0;

    return {
      learner,
      gabroo,
      total,
      durationSeconds: validDuration,
      learnerWordsPerMinute: wordsPerMinute(learner.wordCount, validDuration),
      gabrooWordsPerMinute: wordsPerMinute(gabroo.wordCount, validDuration),
    };
  }
}

/** Measure one complete transcript using the same incremental counting rules. */
export function measureSpeechText(text: string): SpeechTextMetrics {
  const accumulator = new SpeechUsageAccumulator();
  accumulator.addText("learner", text);
  return { ...accumulator.finish(1).learner };
}

/** Aggregate complete transcript segments; each segment is a distinct utterance. */
export function summarizeSpeechUsage(
  segments: SpeechUsageSegment[],
  durationSeconds: number,
): SpeechUsageSummary {
  const accumulator = new SpeechUsageAccumulator();
  for (const segment of segments) {
    accumulator.addText(segment.direction, segment.text);
    // Keep utterance boundaries for word counts without inflating character/byte totals.
    // Streaming integrations should call addText for chunks within one utterance.
    accumulator.endUtterance(segment.direction);
  }
  return accumulator.finish(durationSeconds);
}
