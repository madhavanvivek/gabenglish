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
