export type GabrooDeviceVoice = {
  identifier: string;
  language: string;
  name?: string;
  quality?: string;
};

function normalized(value: string | undefined): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function safeVoiceLabel(value: string, maximum = 80): string {
  let safe = "";
  for (const character of value) {
    const code = character.charCodeAt(0);
    if (code > 31 && (code < 127 || code > 159)) safe += character;
    if (safe.length >= maximum) break;
  }
  return safe.trim().slice(0, maximum);
}

function safeVoiceLocale(value: string, maximum = 24): string {
  let safe = "";
  for (const character of value) {
    const code = character.charCodeAt(0);
    if (code <= 31 || (code >= 127 && code <= 159)) break;
    safe += character;
    if (safe.length >= maximum) break;
  }
  return safe.trim().slice(0, maximum);
}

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
      && voice.identifier.trim().length > 0
      && typeof voice.language === "string"
      && normalized(voice.language).startsWith(prefix + "-")
      && normalized(voice.quality) !== "network")
    .map((voice) => ({
      voice,
      localeRank: normalized(voice.language) === region ? 0 : 1,
      qualityRank: normalized(voice.quality) === "enhanced" ? 0
        : normalized(voice.quality) === "default" ? 1 : 2,
      name: normalized(voice.name) || normalized(voice.identifier),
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
    const rawName = typeof voice.name === "string" && voice.name.trim()
      ? voice.name : voice.identifier;
    const name = safeVoiceLabel(rawName) || "Unnamed device voice";
    const locale = safeVoiceLocale(voice.language) || "locale unavailable";
    const qualityValue = normalized(voice.quality);
    const quality = qualityValue === "enhanced" ? "enhanced"
      : qualityValue === "default" ? "default"
      : "quality not reported";
    return label + ": " + name + " (" + locale + "; " + quality + ")";
  };
  const entries = [
    selected.ml ? describe(direction === "ml_to_en" ? "മലയാളം ശബ്ദം" : "Malayalam voice", selected.ml) : "",
    selected.en ? describe(direction === "ml_to_en" ? "ഇംഗ്ലീഷ് ശബ്ദം" : "English voice", selected.en) : "",
  ].filter(Boolean);
  if (entries.length === 0) return "";
  const prefix = direction === "ml_to_en" ? "ഉപകരണത്തിൽ തിരഞ്ഞെടുത്ത ശബ്ദങ്ങൾ: " : "Selected device voices: ";
  return prefix + entries.join(" · ") + ". ഇത് ഉപകരണത്തിലെ ശബ്ദത്തിന്റെ വിവരമാണ്; ഉച്ചാരണ ഗുണനിലവാര പരിശോധനയല്ല.";
}
