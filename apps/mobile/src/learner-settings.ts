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

/** Learner-facing speaking-history guidance in the learner's support language. */
export function getGabrooSpeakingHistoryCopy(direction: GabenglishLearningDirection) {
  return direction === "en_to_ml"
    ? {
        title: "Speaking practice history",
        turnLabel: "Turn",
        learnerLabel: "You",
        tutorLabel: "Gabroo",
        unavailable: "Verified lesson speaking history will appear when this conversation is reopened.",
        turnCount: (count: number) => `${count} verified speaking turn(s)`,
        started: "Started",
        active: "In progress",
        completed: "Completed",
        abandoned: "Paused",
        showingLatest: (visible: number, total: number) => `Showing ${visible} of ${total} saved turns.`,
        empty: "No confirmed voice turns have been saved in this conversation yet.",
        loadOlder: "Load older speaking turns",
        loadingOlder: "Loading older turns…",
        loadOlderHint: "Loads the next page of previously confirmed speaking practice.",
        loadOlderError: "Could not load older speaking turns. Please try again.",
        disclaimer: "This is a record of voice practice you confirmed. It is not a score, educator approval, or proof that a lesson is complete.",
      }
    : {
        title: "സംസാര പരിശീലനത്തിന്റെ ചരിത്രം",
        turnLabel: "ശ്രമം",
        learnerLabel: "നിങ്ങൾ",
        tutorLabel: "ഗബ്രൂ",
        unavailable: "ഈ സംഭാഷണം വീണ്ടും തുറക്കുമ്പോൾ സ്ഥിരീകരിച്ച സംസാര പരിശീലന ചരിത്രം ഇവിടെ കാണാം.",
        turnCount: (count: number) => `${count} സ്ഥിരീകരിച്ച സംസാര ശ്രമങ്ങൾ`,
        started: "ആരംഭിച്ചത്",
        active: "തുടരുന്നു",
        completed: "പൂർത്തിയായി",
        abandoned: "താൽക്കാലികമായി നിർത്തി",
        showingLatest: (visible: number, total: number) => `സൂക്ഷിച്ചിട്ടുള്ള ${total} ശ്രമങ്ങളിൽ ${visible} എണ്ണം കാണിക്കുന്നു.`,
        empty: "ഈ സംഭാഷണത്തിൽ ഇതുവരെ സ്ഥിരീകരിച്ച ശബ്ദ പരിശീലനങ്ങൾ സൂക്ഷിച്ചിട്ടില്ല.",
        loadOlder: "പഴയ സംസാര പരിശീലനങ്ങൾ കാണുക",
        loadingOlder: "പഴയ ശ്രമങ്ങൾ തുറക്കുന്നു…",
        loadOlderHint: "മുമ്പ് സ്ഥിരീകരിച്ച സംസാര പരിശീലനത്തിന്റെ അടുത്ത ഭാഗം തുറക്കുന്നു.",
        loadOlderError: "പഴയ സംസാര പരിശീലനങ്ങൾ തുറക്കാനായില്ല. ദയവായി വീണ്ടും ശ്രമിക്കുക.",
        disclaimer: "നിങ്ങൾ സ്ഥിരീകരിച്ച ശബ്ദ പരിശീലനങ്ങളുടെ വിവരമാണിത്. ഇത് പരീക്ഷാ മാർക്കോ അധ്യാപകന്റെ അംഗീകാരമോ പാഠം പൂർത്തിയായതിന്റെ തെളിവോ അല്ല.",
      };
}

/** Editable quick-start prompts for supportive, bilingual sentence feedback. */
export function getGabrooCorrectionPrompts(direction: GabenglishLearningDirection) {
  return direction === "en_to_ml"
    ? [
        {
          label: "Correct my Malayalam gently",
          message: "Please review the Malayalam sentence I share. First say what is already clear or good. If a change is needed, identify the single most important category (grammar, word order, vocabulary, or natural phrasing), explain why in simple English, and show one natural Malayalam version that preserves my meaning. Distinguish a true mistake from an optional style improvement. Do not invent errors or correct everything.",
        },
        {
          label: "Explain the sentence",
          message: "Please explain how this Malayalam sentence is built, in simple English. Give me one short example I can compare.",
        },
        {
          label: "Let me try again",
          message: "Please give me a small everyday prompt so I can try writing a new Malayalam sentence myself. Do not give me the answer first.",
        },
      ]
    : [
        {
          label: "വാക്യം സൗമ്യമായി തിരുത്തൂ",
          message: "ഞാൻ എഴുതിയ ഇംഗ്ലീഷ് വാക്യം പരിശോധിക്കൂ. ആദ്യം ശരിയായതോ വ്യക്തമായതോ ആയ ഭാഗം പറയൂ. മാറ്റം ആവശ്യമെങ്കിൽ ഏറ്റവും പ്രധാനപ്പെട്ട ഒരു വിഭാഗം മാത്രം തിരഞ്ഞെടുക്കൂ: വ്യാകരണം, വാക്കുകളുടെ ക്രമം, പദപ്രയോഗം, അല്ലെങ്കിൽ സ്വാഭാവികത. എന്തുകൊണ്ടെന്ന് ലളിതമായ മലയാളത്തിൽ വിശദീകരിച്ച്, എന്റെ അർത്ഥം നിലനിർത്തുന്ന സ്വാഭാവികമായ ഇംഗ്ലീഷ് വാക്യം കാണിക്കൂ. യഥാർത്ഥ പിശകും ഐച്ഛികമായ ശൈലി മെച്ചപ്പെടുത്തലും വേർതിരിക്കണം. ഇല്ലാത്ത പിശക് കണ്ടെത്തുകയോ എല്ലാം തിരുത്തുകയോ വേണ്ട.",
        },
        {
          label: "മലയാളത്തിൽ വിശദീകരിക്കൂ",
          message: "ഈ ഇംഗ്ലീഷ് വാക്യം എങ്ങനെ നിർമ്മിക്കാമെന്ന് ലളിതമായ മലയാളത്തിൽ വിശദീകരിക്കാമോ? താരതമ്യം ചെയ്യാൻ ഒരു ചെറിയ ഉദാഹരണവും തരൂ.",
        },
        {
          label: "ഞാൻ വീണ്ടും ശ്രമിക്കട്ടെ",
          message: "ദൈനംദിന ജീവിതവുമായി ബന്ധപ്പെട്ട ഒരു ചെറിയ ചോദ്യം ചോദിക്കൂ. ഞാൻ തന്നെ പുതിയൊരു ഇംഗ്ലീഷ് വാക്യം എഴുതട്ടെ; ആദ്യം ഉത്തരം പറഞ്ഞു തരേണ്ട.",
        },
      ];
}

/**
 * Response-led sentence-building practice. Gabroo adapts the next prompt from
 * the learner's actual answer, without assigning a proficiency score.
 */
export function getGabrooAdaptiveSentencePrompt(direction: GabenglishLearningDirection) {
  if (direction === "en_to_ml") {
    return {
      label: "Build Malayalam step by step",
      message: "Let's build Malayalam sentences step by step through a short everyday conversation. Start with one very simple prompt that I can answer in one Malayalam sentence. Read my actual answer before choosing what comes next. If my meaning is clear and the sentence works, acknowledge one specific strength and add just one small challenge to the next prompt (for example, a useful detail, a time expression, a connector, or a reason). Increase difficulty gradually, one change at a time. If I struggle or my meaning is unclear, make the next task easier: give one brief English hint or a simple sentence frame, then let me try again. After each attempt, mention at most one important correction and explain it briefly in English. Accept natural Malayalam-English code-switching when it does not interfere with the Malayalam target. Preserve my intended meaning, do not invent errors, and ask only one question at a time. Never assign a level, score, streak, or claim mastery from this chat. Keep the conversation encouraging and let me decide when to stop.",
    };
  }
  return {
    label: "Build English step by step",
    message: "Let's build English sentences step by step through a short everyday conversation. Start with one very simple prompt that I can answer in one short English sentence. Read my actual answer before choosing what comes next. If my meaning is clear and the sentence works, acknowledge one specific strength and add just one small challenge to the next prompt (for example, a useful detail, a time expression, a connector, or a reason). Increase difficulty gradually, one change at a time. If I struggle or my meaning is unclear, make the next task easier: give one brief Malayalam hint or a simple sentence frame, then let me try again. After each attempt, mention at most one important correction and explain it briefly in Malayalam. Accept natural Malayalam-English code-switching when it does not interfere with the English target. Preserve my intended meaning, do not invent errors, and ask only one question at a time. Never assign a level, score, streak, or claim mastery from this chat. Keep the conversation encouraging and let me decide when to stop.",
  };
}

/** Explain missing offline device voices in the learner's support language. */
export function getGabrooVoiceUnavailableCopy(
 direction: GabenglishLearningDirection,
 missingLanguages: readonly ("ml"|"en")[]
): string {
 const missing = new Set(missingLanguages);
 if (missing.size === 0) return "";
 if (direction === "ml_to_en") {
  const languages = missing.has("ml") && missing.has("en") ? "മലയാളവും ഇംഗ്ലീഷും" : missing.has("ml") ? "മലയാളം" : "ഇംഗ്ലീഷ്";
  return `നിങ്ങളുടെ ഉപകരണത്തിൽ ${languages} ഓഫ്‌ലൈൻ ശബ്ദം ലഭ്യമല്ല. ഉപകരണത്തിലെ ടെക്സ്റ്റ്-ടു-സ്പീച്ച് ക്രമീകരണങ്ങളിൽ ആവശ്യമായ ഭാഷാ ശബ്ദം ഇൻസ്റ്റാൾ ചെയ്ത് വീണ്ടും ശ്രമിക്കൂ. നെറ്റ്‌വർക്ക് മാത്രം ഉപയോഗിക്കുന്ന ശബ്ദങ്ങൾ തിരഞ്ഞെടുക്കില്ല.`;
 }
 const languages = [missing.has("ml") ? "Malayalam" : "", missing.has("en") ? "English" : ""].filter(Boolean).join(" and ");
 return `No installed offline ${languages} voice is available. Install the required language voice in your device's text-to-speech settings, then try again. Network-only voices are not selected.`;
}
