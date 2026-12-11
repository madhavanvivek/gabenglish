import type { GabrooSpeechSegment } from "@gabenglish/contracts";

export type GabrooSpeechVoiceAvailability = {
  malayalam: boolean;
  english: boolean;
};

export type GabrooSpeechAvailabilityResult = {
  playableSegments: GabrooSpeechSegment[];
  unavailableLanguages: Array<"ml" | "en">;
};

/** Keep supported language runs playable instead of dropping an entire mixed-language reply. */
export function resolveGabrooSpeechAvailability(
  segments: GabrooSpeechSegment[],
  availability: GabrooSpeechVoiceAvailability,
): GabrooSpeechAvailabilityResult {
  const unavailableLanguages: Array<"ml" | "en"> = [];
  if (
    !availability.malayalam &&
    segments.some((segment) => segment.language === "ml")
  ) {
    unavailableLanguages.push("ml");
  }
  if (
    !availability.english &&
    segments.some((segment) => segment.language === "en")
  ) {
    unavailableLanguages.push("en");
  }

  const playableSegments: GabrooSpeechSegment[] = [];
  let skippedSeparator = "";

  for (const segment of segments) {
    if (availability[segment.language === "ml" ? "malayalam" : "english"]) {
      const previousText = playableSegments.at(-1)?.text ?? "";
      let separator = playableSegments.length ? skippedSeparator : "";
      let nextText = segment.text;

      if (/\s$/u.test(previousText)) {
        separator = "";
        nextText = nextText.replace(/^\s+/u, "");
      } else if (/\s$/u.test(separator)) {
        nextText = nextText.replace(/^\s+/u, "");
      }

      playableSegments.push({ ...segment, text: separator + nextText });
      skippedSeparator = "";
      continue;
    }

    const trailingWhitespace = segment.text.match(/\s+$/u)?.[0] ?? "";
    const trailingPunctuation =
      segment.text.match(/[^\p{L}\p{N}\s]+(?=\s*$)/u)?.[0] ?? "";

    if (trailingPunctuation && playableSegments.length > 0) {
      const previous = playableSegments[playableSegments.length - 1];
      previous.text =
        previous.text.replace(/\s+$/u, "") +
        trailingPunctuation +
        trailingWhitespace;
      skippedSeparator = "";
    } else {
      skippedSeparator += trailingPunctuation + trailingWhitespace;
    }
  }

  return { playableSegments, unavailableLanguages };
}
