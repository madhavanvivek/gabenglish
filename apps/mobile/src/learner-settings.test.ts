import { describe, expect, it } from "vitest";
import {
  adjustGabrooSpeechRate,
  clampGabrooSpeechRate,
  GABROO_SPEECH_RATE_MAX,
  GABROO_SPEECH_RATE_MIN,
  resolveLearningDirection,
  isCourseForLearningDirection,
  filterVocabularyItems,
  getGabrooCompanionCopy,
  getGabrooConversationStarterCopy,
  getGabrooAdaptiveSentencePrompt,
  getGabrooCorrectionPrompts,
  getGabrooSpeakingHistoryCopy,
  getGabrooVoiceUnavailableCopy,
} from "./learner-settings";

describe("Gabroo speech-rate preference", () => {
  it("keeps the default pace at normal speed", () => {
    expect(clampGabrooSpeechRate(1)).toBe(1);
  });

  it("clamps values to the supported minimum and maximum", () => {
    expect(clampGabrooSpeechRate(0.2)).toBe(GABROO_SPEECH_RATE_MIN);
    expect(clampGabrooSpeechRate(2)).toBe(GABROO_SPEECH_RATE_MAX);
  });

  it("rounds to hundredths to avoid floating-point display drift", () => {
    expect(clampGabrooSpeechRate(1.149999)).toBe(1.15);
  });

  it("moves in the requested direction without crossing the limits", () => {
    expect(adjustGabrooSpeechRate(1, -0.05)).toBe(0.95);
    expect(adjustGabrooSpeechRate(1, 0.05)).toBe(1.05);
    expect(adjustGabrooSpeechRate(GABROO_SPEECH_RATE_MIN, -0.05)).toBe(GABROO_SPEECH_RATE_MIN);
    expect(adjustGabrooSpeechRate(GABROO_SPEECH_RATE_MAX, 0.05)).toBe(GABROO_SPEECH_RATE_MAX);
  });

  it("falls back to normal speed for non-finite values", () => {
    expect(clampGabrooSpeechRate(Number.NaN)).toBe(1);
    expect(clampGabrooSpeechRate(Number.POSITIVE_INFINITY)).toBe(1);
  });
});

describe("Gabroo direction-aware companion copy", () => {
  it("uses English companion wording for the default English-learning direction", () => {
    expect(getGabrooCompanionCopy("ml_to_en")).toEqual({
      subtitle: "Your everyday English companion",
      unavailableTitle: "Your English companion awaits",
    });
  });

  it("uses Malayalam companion wording for the Malayalam-learning direction", () => {
    expect(getGabrooCompanionCopy("en_to_ml")).toEqual({
      subtitle: "Your everyday Malayalam companion",
      unavailableTitle: "Your Malayalam companion awaits",
    });
  });
});


describe("Gabroo direction-aware conversation starter", () => {
  it("guides Malayalam-speaking learners into English practice", () => {
    expect(getGabrooConversationStarterCopy("ml_to_en")).toEqual({
      message: "Let's practise English together. Start in Malayalam or English, and I'll help you build a natural English reply.",
      placeholder: "Write in Malayalam or English…",
    });
  });

  it("guides English-speaking learners into Malayalam practice", () => {
    expect(getGabrooConversationStarterCopy("en_to_ml")).toEqual({
      message: "Let's practise Malayalam together. Start in English or Malayalam, and I'll help you build a natural Malayalam reply.",
      placeholder: "Write in English or Malayalam…",
    });
  });
});

describe("learner learning-direction safeguards", () => {
  it("keeps existing and incomplete profiles on English through Malayalam", () => {
    expect(resolveLearningDirection(undefined)).toBe("ml_to_en");
    expect(resolveLearningDirection(null)).toBe("ml_to_en");
    expect(resolveLearningDirection("unexpected")).toBe("ml_to_en");
  });

  it("preserves an explicit Malayalam-through-English selection", () => {
    expect(resolveLearningDirection("en_to_ml")).toBe("en_to_ml");
  });

  it("does not expose a course from the opposite learning direction", () => {
    expect(isCourseForLearningDirection("ml_to_en", "ml_to_en")).toBe(true);
    expect(isCourseForLearningDirection("en_to_ml", "ml_to_en")).toBe(false);
    expect(isCourseForLearningDirection("en_to_ml", "en_to_ml")).toBe(true);
    expect(isCourseForLearningDirection("ml_to_en", "en_to_ml")).toBe(false);
  });
});


describe("saved vocabulary search", () => {
  const words = [
    { id: "1", source_term: "hello", target_term: "നമസ്കാരം", example: "Hello, how are you?" },
    { id: "2", source_term: "beautiful", target_term: "സുന്ദരം", example: "A beautiful morning" },
    { id: "3", source_term: "thank you", target_term: "നന്ദി", example: null },
  ];

  it("returns the full collection for an empty or whitespace-only query", () => {
    expect(filterVocabularyItems(words, "")).toEqual(words);
    expect(filterVocabularyItems(words, "   ")).toEqual(words);
  });

  it("matches source words, Malayalam meanings, and example sentences without case sensitivity", () => {
    expect(filterVocabularyItems(words, "HELLO").map((word) => word.id)).toEqual(["1"]);
    expect(filterVocabularyItems(words, "സുന്ദരം").map((word) => word.id)).toEqual(["2"]);
    expect(filterVocabularyItems(words, "morning").map((word) => word.id)).toEqual(["2"]);
  });

  it("requires every query term to match somewhere in the word details", () => {
    expect(filterVocabularyItems(words, "beautiful morning").map((word) => word.id)).toEqual(["2"]);
    expect(filterVocabularyItems(words, "beautiful hello")).toEqual([]);
  });

  it("normalizes Unicode text and ignores repeated whitespace in the query", () => {
    expect(filterVocabularyItems(words, "  thank   YOU  ").map((word) => word.id)).toEqual(["3"]);
    expect(filterVocabularyItems(words, "  no   match ")).toEqual([]);
  });
});

describe("Gabroo speaking-history support-language copy", () => {
  it("provides Malayalam guidance for Malayalam-first English learners", () => {
    const copy = getGabrooSpeakingHistoryCopy("ml_to_en");
    expect(copy.title).toBe("സംസാര പരിശീലനത്തിന്റെ ചരിത്രം");
    expect(copy.turnLabel).toBe("ശ്രമം");
    expect(copy.learnerLabel).toBe("നിങ്ങൾ");
    expect(copy.tutorLabel).toBe("ഗബ്രൂ");
    expect(copy.turnCount(3)).toContain("3");
    expect(copy.showingLatest(4, 9)).toContain("4");
    expect(copy.showingLatest(4, 9)).toContain("9");
    expect(copy.empty).toContain("ശബ്ദ പരിശീലനങ്ങൾ");
    expect(copy.disclaimer).toContain("അധ്യാപകന്റെ അംഗീകാരമോ");
    expect(copy.loadOlder).toBe("പഴയ സംസാര പരിശീലനങ്ങൾ കാണുക");
    expect(copy.loadOlderHint).toContain("അടുത്ത ഭാഗം");
    expect(copy.loadOlderError).toContain("വീണ്ടും ശ്രമിക്കുക");
  });

  it("keeps English guidance for English-first Malayalam learners", () => {
    const copy = getGabrooSpeakingHistoryCopy("en_to_ml");
    expect(copy.title).toBe("Speaking practice history");
    expect(copy.turnCount(2)).toBe("2 verified speaking turn(s)");
    expect(copy.showingLatest(5, 12)).toBe("Showing 5 of 12 saved turns.");
    expect(copy.empty).toContain("No confirmed voice turns");
    expect(copy.disclaimer).toContain("not a score");
    expect(copy.loadOlder).toBe("Load older speaking turns");
    expect(copy.loadOlderHint).toContain("next page");
    expect(copy.loadOlderError).toContain("Please try again");
  });
});

describe("Gabroo bilingual sentence-coaching quick prompts", () => {
  it("offers Malayalam-first correction, explanation, and independent retry prompts", () => {
    const prompts = getGabrooCorrectionPrompts("ml_to_en");
    expect(prompts).toHaveLength(3);
    expect(prompts[0].label).toContain("വാക്യം");
    expect(prompts[0].message).toContain("ഏറ്റവും പ്രധാനപ്പെട്ട ഒരു വിഭാഗം");
    expect(prompts[0].message).toContain("യഥാർത്ഥ പിശകും");
    expect(prompts[0].message).toContain("ഇല്ലാത്ത പിശക് കണ്ടെത്തുകയോ");
    expect(prompts[1].message).toContain("ഉദാഹരണവും");
    expect(prompts[2].message).toContain("ആദ്യം ഉത്തരം പറഞ്ഞു തരേണ്ട");
  });

  it("offers English-first support for Malayalam sentence practice", () => {
    const prompts = getGabrooCorrectionPrompts("en_to_ml");
    expect(prompts).toHaveLength(3);
    expect(prompts[0].label).toContain("Malayalam");
    expect(prompts[0].message).toContain("single most important category");
    expect(prompts[0].message).toContain("Distinguish a true mistake");
    expect(prompts[0].message).toContain("Do not invent errors");
    expect(prompts[2].message).toContain("Do not give me the answer first");
  });
});

describe("Gabroo response-led adaptive sentence building", () => {
  it("adapts English practice from actual learner answers with Malayalam support", () => {
    const prompt = getGabrooAdaptiveSentencePrompt("ml_to_en");
    expect(prompt.label).toContain("English");
    expect(prompt.message).toContain("Read my actual answer before choosing what comes next");
    expect(prompt.message).toContain("one small challenge");
    expect(prompt.message).toContain("make the next task easier");
    expect(prompt.message).toContain("one brief Malayalam hint");
    expect(prompt.message).toContain("Never assign a level, score, streak");
  });

  it("adapts Malayalam practice from actual learner answers with English support", () => {
    const prompt = getGabrooAdaptiveSentencePrompt("en_to_ml");
    expect(prompt.label).toContain("Malayalam");
    expect(prompt.message).toContain("one brief English hint");
    expect(prompt.message).toContain("Accept natural Malayalam-English code-switching");
    expect(prompt.message).toContain("Never assign a level, score, streak");
  });

describe("Gabroo offline voice availability guidance", () => {
  it("explains missing English voice setup in Malayalam for Malayalam-first learners", () => {
    const copy = getGabrooVoiceUnavailableCopy("ml_to_en", ["en"]);
    expect(copy).toContain("ഇംഗ്ലീഷ്");
    expect(copy).toContain("ഓഫ്‌ലൈൻ ശബ്ദം");
    expect(copy).toContain("ക്രമീകരണങ്ങളിൽ");
  });

  it("explains missing Malayalam voice setup in English for Malayalam learners", () => {
    const copy = getGabrooVoiceUnavailableCopy("en_to_ml", ["ml"]);
    expect(copy).toContain("Malayalam");
    expect(copy).toContain("offline");
  });

  it("describes both missing voices without selecting network-only voices", () => {
    expect(getGabrooVoiceUnavailableCopy("ml_to_en", ["ml", "en"])).toContain("മലയാളവും ഇംഗ്ലീഷും");
    expect(getGabrooVoiceUnavailableCopy("en_to_ml", ["ml", "en"])).toContain("Network-only voices are not selected");
  });

  it("returns no warning when every required voice is available", () => {
    expect(getGabrooVoiceUnavailableCopy("ml_to_en", [])).toBe("");
  });
});
});
