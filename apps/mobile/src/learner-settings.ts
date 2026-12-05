export const GABROO_SPEECH_RATE_MIN = 0.75;
export const GABROO_SPEECH_RATE_MAX = 1.5;
export const GABROO_SPEECH_RATE_STEP = 0.05;

export function clampGabrooSpeechRate(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const rounded = Math.round(value * 100) / 100;
  return Math.min(
    GABROO_SPEECH_RATE_MAX,
    Math.max(GABROO_SPEECH_RATE_MIN, rounded)
  );
}

export function adjustGabrooSpeechRate(current: number, delta: number): number {
  return clampGabrooSpeechRate(current + delta);
}

export type GabenglishLearningDirection = "ml_to_en" | "en_to_ml";

/** Direction-aware labels for Gabroo entry points and account states. */
export function getGabrooCompanionCopy(direction: GabenglishLearningDirection): { subtitle: string; unavailableTitle: string } {
  return direction === "en_to_ml"
    ? { subtitle: "Your everyday Malayalam companion", unavailableTitle: "Your Malayalam companion awaits" }
    : { subtitle: "Your everyday English companion", unavailableTitle: "Your English companion awaits" };
}


/** Direction-aware first-turn guidance for an empty Gabroo conversation. */
export function getGabrooConversationStarterCopy(direction: GabenglishLearningDirection): { message: string; placeholder: string } {
  return direction === "en_to_ml"
    ? {
        message: "Let's practise Malayalam together. Start in English or Malayalam, and I'll help you build a natural Malayalam reply.",
        placeholder: "Write in English or Malayalam…",
      }
    : {
        message: "Let's practise English together. Start in Malayalam or English, and I'll help you build a natural English reply.",
        placeholder: "Write in Malayalam or English…",
      };
}

/** Preserve the established English-learning default for older or incomplete profiles. */
export function resolveLearningDirection(value: unknown): GabenglishLearningDirection {
  return value === "en_to_ml" ? "en_to_ml" : "ml_to_en";
}

/** Select recognition language from the learner's speaking direction. */
export function getGabrooRecognitionLanguage(direction: GabenglishLearningDirection): "ml-en" | "en-IN" {
  return direction === "en_to_ml" ? "en-IN" : "ml-en";
}

/** Never show a course authored for the other learning direction. */
export function isCourseForLearningDirection(
  courseDirection: unknown,
  learnerDirection: GabenglishLearningDirection
): boolean {
  return courseDirection === learnerDirection;
}


export interface SearchableVocabularyItem {
  source_term: string;
  target_term: string;
  example?: string | null;
}

/** Match every search term across a saved word's source, meaning, and example. */
export function filterVocabularyItems<T extends SearchableVocabularyItem>(
  items: T[],
  query: string
): T[] {
  const terms = query.normalize("NFKC").trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
  if (terms.length === 0) return items;
  return items.filter((item) => {
    const searchableText = `${item.source_term} ${item.target_term} ${item.example ?? ""}`
      .normalize("NFKC")
      .toLocaleLowerCase();
    return terms.every((term) => searchableText.includes(term));
  });
}

/** Pick installed device voices by locale, accepting both short and regional Malayalam tags. */
export function selectGabrooDeviceVoices<T extends {language:string;identifier:string}>(voices:T[]):{malayalam:T|null;english:T|null}{
  const normalized=voices.map(voice=>({voice,locale:voice.language.trim().toLowerCase().replace(/_/g,"-")}));
  const malayalam=normalized
    .filter(voice=>voice.locale==="ml-in"||voice.locale==="ml"||voice.locale.startsWith("ml-"))
    .sort((left,right)=>Number(right.locale==="ml-in")-Number(left.locale==="ml-in"))[0]?.voice??null;
  const english=normalized
    .filter(voice=>voice.locale==="en-in"||voice.locale==="en"||voice.locale.startsWith("en-"))
    .sort((left,right)=>Number(right.locale==="en-in")-Number(left.locale==="en-in"))[0]?.voice??null;
  return {malayalam,english};
}
