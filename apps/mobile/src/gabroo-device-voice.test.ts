import { describe, expect, it } from "vitest";
import { getGabrooDeviceVoiceDiagnostic, selectGabrooDeviceVoice, type GabrooDeviceVoice } from "./gabroo-device-voice";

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


  it("trims locale and quality metadata before filtering network-only voices", () => {
    const paddedNetwork = { identifier: "remote", language: " ml-IN ", quality: " Network " };
    const paddedLocal = { identifier: "local", language: " ml-IN ", quality: " Enhanced " };
    expect(selectGabrooDeviceVoice([paddedNetwork, paddedLocal], "ml")?.identifier).toBe("local");
  });

  it("ignores blank identifiers and rejects locale strings without a language-region separator", () => {
    const candidates = [
      { identifier: " ", language: "en-IN", quality: "Default" },
      { identifier: "bad-locale", language: "english", quality: "Enhanced" },
    ];
    expect(selectGabrooDeviceVoice(candidates, "en")).toBeUndefined();
  });

  it("uses deterministic name and identifier ordering for equal metadata", () => {
    const choices: GabrooDeviceVoice[] = [
      { identifier: "b", language: "en-IN", name: "Beta", quality: "Default" },
      { identifier: "a", language: "en-IN", name: "Alpha", quality: "Default" },
    ];
    expect(selectGabrooDeviceVoice(choices, "en")?.identifier).toBe("a");
  });
});


describe("Gabroo device voice diagnostics", () => {
  it("identifies the exact installed voice and locale for both directions", () => {
    const ml = { identifier: "ml.voice.1", language: "ml-IN", name: "Malayalam Voice", quality: "Default" };
    const en = { identifier: "en.voice.2", language: "en-IN", name: "Indian English", quality: "Enhanced" };
    const malayalamCopy = getGabrooDeviceVoiceDiagnostic({ ml, en }, "ml_to_en");
    const englishCopy = getGabrooDeviceVoiceDiagnostic({ ml, en }, "en_to_ml");
    expect(malayalamCopy).toContain("Malayalam Voice (ml-IN; default)");
    expect(malayalamCopy).toContain("Indian English (en-IN; enhanced)");
    expect(malayalamCopy).toContain("ഉച്ചാരണ ഗുണനിലവാര പരിശോധനയല്ല");
    expect(englishCopy).toContain("Malayalam voice: Malayalam Voice");
    expect(englishCopy).toContain("English voice: Indian English");
  });

  it("falls back to the identifier when the device does not provide a name", () => {
    const copy = getGabrooDeviceVoiceDiagnostic({
      en: { identifier: "en.device.voice", language: "en-US" },
    }, "en_to_ml");
    expect(copy).toContain("en.device.voice (en-US; quality not reported)");
  });

  it("limits device-provided voice names and removes control characters", () => {
    const longName = "A".repeat(120) + "\\nInjected line";
    const copy = getGabrooDeviceVoiceDiagnostic({
      ml: { identifier: "ml.id", language: "ml-IN", name: longName },
    }, "en_to_ml");
    expect(copy).not.toContain("\\nInjected");
    expect(copy).toContain("A".repeat(80));
    expect(copy).not.toContain("A".repeat(81));
  });


  it("sanitizes control characters and bounds device-provided locale metadata", () => {
    const control = String.fromCharCode(10);
    const copy = getGabrooDeviceVoiceDiagnostic({
      en: { identifier: "id", language: "en-IN" + control + "Injected" + "x".repeat(40), name: "Voice" + String.fromCharCode(13) + control + "Name" },
    }, "en_to_ml");
    expect(copy).not.toContain("Injected");
    expect(copy).not.toContain(control);
    expect(copy).toContain("VoiceName");
    expect(copy).toContain("en-IN");
    expect(copy.length).toBeLessThan(180);
  });

  it("returns an empty diagnostic when no voice is selected", () => {
    expect(getGabrooDeviceVoiceDiagnostic({}, "ml_to_en")).toBe("");
  });
});
