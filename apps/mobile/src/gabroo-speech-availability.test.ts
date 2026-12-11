import { describe, expect, it } from "vitest";
import { splitGabrooSpeechText } from "@gabenglish/contracts";
import { resolveGabrooSpeechAvailability } from "./gabroo-speech-availability.js";

describe("Gabroo speech voice availability", () => {
  it("keeps English runs playable and preserves punctuation without a Malayalam voice", () => {
    const segments = splitGabrooSpeechText("Hello, നമസ്കാരം! How are you?");

    expect(
      resolveGabrooSpeechAvailability(segments, {
        malayalam: false,
        english: true,
      }),
    ).toEqual({
      playableSegments: [
        { text: "Hello,! ", language: "en" },
        { text: " How are you?", language: "en" },
      ],
      unavailableLanguages: ["ml"],
    });
  });

  it("keeps Malayalam runs playable when English voice is unavailable", () => {
    const segments = splitGabrooSpeechText("Hello, നമസ്കാരം!");

    expect(
      resolveGabrooSpeechAvailability(segments, {
        malayalam: true,
        english: false,
      }),
    ).toEqual({
      playableSegments: [{ text: "നമസ്കാരം!", language: "ml" }],
      unavailableLanguages: ["en"],
    });
  });

  it("does not invent a fallback voice when no required voice is available", () => {
    const segments = splitGabrooSpeechText("Hello, നമസ്കാരം!");

    expect(
      resolveGabrooSpeechAvailability(segments, {
        malayalam: false,
        english: false,
      }),
    ).toEqual({
      playableSegments: [],
      unavailableLanguages: ["ml", "en"],
    });
  });

  it("does not report unavailable languages that are not present in the reply", () => {
    const segments = splitGabrooSpeechText("നമസ്കാരം");

    expect(
      resolveGabrooSpeechAvailability(segments, {
        malayalam: true,
        english: false,
      }),
    ).toEqual({
      playableSegments: [{ text: "നമസ്കാരം", language: "ml" }],
      unavailableLanguages: [],
    });
  });
});
