export type GabrooSpeechTextMetrics = {
  wordCount: number;
  unicodeCodePointCount: number;
  utf8ByteCount: number;
};

/**
 * Lightweight client-side speech analytics. It returns numeric metrics only;
 * callers should not persist the source transcript as part of usage reporting.
 * Whitespace-delimited words are estimates, not speech-provider billing units.
 */
export function measureGabrooSpeechText(text: string): GabrooSpeechTextMetrics {
  let wordCount = 0;
  let unicodeCodePointCount = 0;
  let utf8ByteCount = 0;
  let insideWord = false;

  for (const character of text) {
    const codePoint = character.codePointAt(0) ?? 0;
    unicodeCodePointCount += 1;
    utf8ByteCount += codePoint <= 0x7f ? 1 : codePoint <= 0x7ff ? 2 : codePoint <= 0xffff ? 3 : 4;

    if (/\\s/u.test(character)) {
      insideWord = false;
    } else if (!insideWord) {
      wordCount += 1;
      insideWord = true;
    }
  }

  return { wordCount, unicodeCodePointCount, utf8ByteCount };
}

export function formatGabrooRecordingDuration(durationMs: number): string {
  const safeDuration = Number.isFinite(durationMs) ? Math.max(0, Math.floor(durationMs / 1000)) : 0;
  const minutes = Math.floor(safeDuration / 60);
  const seconds = safeDuration % 60;
  return minutes > 0 ? `${minutes}m ${seconds.toString().padStart(2, "0")}s` : `${seconds}s`;
}
