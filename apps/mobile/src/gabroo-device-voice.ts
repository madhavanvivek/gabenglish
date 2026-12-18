export type GabrooDeviceVoice = {
  identifier: string;
  language: string;
  name?: string;
  quality?: string;
};

/**
 * Select an installed Indian English/Malayalam device voice deterministically.
 * Prefer the requested locale and enhanced local voice metadata when available;
 * never download, install, or activate a remote speech provider.
 */
export function selectGabrooDeviceVoice<T extends GabrooDeviceVoice>(
  voices: readonly T[],
  language: "ml" | "en",
): T | undefined {
  const prefix = language === "ml" ? "ml" : "en";
  const region = language === "ml" ? "ml-in" : "en-in";
  return voices
    .filter((voice) => typeof voice.identifier === "string"
      && voice.identifier.length > 0
      && typeof voice.language === "string"
      && voice.language.toLowerCase().startsWith(prefix + "-")
      && voice.quality?.toLowerCase() !== "network")
    .map((voice) => ({
      voice,
      localeRank: voice.language.toLowerCase() === region ? 0 : 1,
      qualityRank: voice.quality?.toLowerCase() === "enhanced" ? 0
        : voice.quality?.toLowerCase() === "default" ? 1 : 2,
      name: (voice.name ?? voice.identifier).toLocaleLowerCase(),
    }))
    .sort((a, b) =>
      a.localeRank - b.localeRank
      || a.qualityRank - b.qualityRank
      || a.name.localeCompare(b.name)
      || a.voice.identifier.localeCompare(b.voice.identifier)
    )[0]?.voice;
}

/** Build a local-only diagnostic so testers can identify the installed voice used. */
export function getGabrooDeviceVoiceDiagnostic(
  selected: { ml?: GabrooDeviceVoice; en?: GabrooDeviceVoice },
  direction: "ml_to_en" | "en_to_ml",
): string {
  const describe = (label: string, voice: GabrooDeviceVoice) => {
    const rawName = voice.name?.trim() || voice.identifier;
    // Filter by code point instead of a regex character class so device text
    // cannot be accidentally interpreted as a range or strip ordinary letters.
    const name = Array.from(rawName)
      .filter((character) => {
        const codePoint = character.codePointAt(0) ?? 0;
        return codePoint >= 0x20 && codePoint !== 0x7f;
      })
      .join("")
      .slice(0, 80);
    const quality = voice.quality?.toLowerCase() === "enhanced" ? "enhanced"
      : voice.quality?.toLowerCase() === "default" ? "default"
      : "quality not reported";
    return label + ": " + name + " (" + voice.language + "; " + quality + ")";
  };
  const entries = [
    selected.ml ? describe(direction === "ml_to_en" ? "മലയാളം ശബ്ദം" : "Malayalam voice", selected.ml) : "",
    selected.en ? describe(direction === "ml_to_en" ? "ഇംഗ്ലീഷ് ശബ്ദം" : "English voice", selected.en) : "",
  ].filter(Boolean);
  if (entries.length === 0) return "";
  const prefix = direction === "ml_to_en" ? "ഉപകരണത്തിൽ തിരഞ്ഞെടുത്ത ശബ്ദങ്ങൾ: " : "Selected device voices: ";
  return prefix + entries.join(" · ") + ". ഇത് ഉപകരണത്തിലെ ശബ്ദത്തിന്റെ വിവരമാണ്; ഉച്ചാരണ ഗുണനിലവാര പരിശോധനയല്ല.";
}
