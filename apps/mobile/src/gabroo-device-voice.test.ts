import { describe, expect, it } from "vitest";
import { selectGabrooDeviceVoice, type GabrooDeviceVoice } from "./gabroo-device-voice";

const voices: GabrooDeviceVoice[] = [
  { identifier: "en-us-default", language: "en-US", name: "English US", quality: "Default" },
  { identifier: "en-in-default", language: "en-IN", name: "English India", quality: "Default" },
  { identifier: "en-in-enhanced", language: "en-IN", name: "English India Enhanced", quality: "Enhanced" },
  { identifier: "ml-in-default", language: "ml-IN", name: "Malayalam", quality: "Default" },
  { identifier: "ml-in-network", language: "ml-IN", name: "Malayalam Network", quality: "Network" },
  { identifier: "fr-fr", language: "fr-FR", name: "French", quality: "Enhanced" },
];

describe("Gabroo device voice selection", () => {
  it("prefers enhanced Indian English when installed", () => {
    expect(selectGabrooDeviceVoice(voices, "en")?.identifier).toBe("en-in-enhanced");
  });

  it("selects installed Malayalam and excludes network-only voices", () => {
    expect(selectGabrooDeviceVoice(voices, "ml")?.identifier).toBe("ml-in-default");
  });

  it("falls back to another installed English locale if Indian English is unavailable", () => {
    expect(selectGabrooDeviceVoice([voices[0]], "en")?.identifier).toBe("en-us-default");
  });

  it("never selects a network voice or a different language", () => {
    expect(selectGabrooDeviceVoice([voices[4], voices[5]], "ml")).toBeUndefined();
    expect(selectGabrooDeviceVoice([voices[4]], "ml")).toBeUndefined();
  });

  it("returns undefined when the requested language is not installed", () => {
    expect(selectGabrooDeviceVoice([voices[5]], "en")).toBeUndefined();
  });

  it("uses deterministic name and identifier ordering for equal metadata", () => {
    const choices: GabrooDeviceVoice[] = [
      { identifier: "b", language: "en-IN", name: "Beta", quality: "Default" },
      { identifier: "a", language: "en-IN", name: "Alpha", quality: "Default" },
    ];
    expect(selectGabrooDeviceVoice(choices, "en")?.identifier).toBe("a");
  });
});
