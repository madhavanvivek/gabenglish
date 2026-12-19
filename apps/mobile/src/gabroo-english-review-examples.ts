import type { GabenglishLearningDirection } from "./learner-settings";

export type GabrooReviewExample = {
  id: string;
  focus: "subject_verb_agreement" | "past_tense" | "auxiliary_verb" | "stative_verb" | "regional_usage";
  classification: "genuine_error" | "optional_style";
  learnerVersion: string;
  suggestedVersion: string;
  context: string;
  explanation: string;
  malayalamExplanation: string;
  editorialStatus: "draft_pending_editorial_review";
};

const reviewExamples: GabrooReviewExample[] = [
  {
    id: "en-present-third-person",
    focus: "subject_verb_agreement",
    classification: "genuine_error",
    learnerVersion: "She go to work every day.",
    suggestedVersion: "She goes to work every day.",
    context: "A regular habit in the present simple tense.",
    explanation: "With he, she, or it in a present-simple statement, the main verb usually takes -s or -es. This is a genuine subject–verb agreement error in this sentence.",
    malayalamExplanation: "Present simple-ൽ he, she, it എന്നിവയോടൊപ്പം സാധാരണയായി ക്രിയയ്ക്ക് -s അല്ലെങ്കിൽ -es ചേർക്കണം. അതിനാൽ ഇവിടെ goes ആണ് ശരി.",
    editorialStatus: "draft_pending_editorial_review",
  },
  {
    id: "en-past-time-marker",
    focus: "past_tense",
    classification: "genuine_error",
    learnerVersion: "Yesterday I go to the market.",
    suggestedVersion: "Yesterday I went to the market.",
    context: "The speaker is describing a completed event yesterday.",
    explanation: "Yesterday places the event in the past, so the irregular past form went is needed here. Go is the base form.",
    malayalamExplanation: "Yesterday കഴിഞ്ഞുപോയ സമയത്തെ സൂചിപ്പിക്കുന്നു. അതിനാൽ go എന്നതിന്റെ past രൂപമായ went ഉപയോഗിക്കണം.",
    editorialStatus: "draft_pending_editorial_review",
  },
  {
    id: "en-did-base-verb",
    focus: "auxiliary_verb",
    classification: "genuine_error",
    learnerVersion: "I didn't went there.",
    suggestedVersion: "I didn't go there.",
    context: "A negative statement about a completed past event.",
    explanation: "After did not (didn't), use the base form of the main verb. The past tense is already carried by did.",
    malayalamExplanation: "Didn't വന്നാൽ അതിന് ശേഷം ക്രിയയുടെ അടിസ്ഥാന രൂപം ഉപയോഗിക്കണം. Past tense ഇതിനകം did-ൽ ഉണ്ട്; അതിനാൽ went അല്ല, go ആണ് വേണ്ടത്.",
    editorialStatus: "draft_pending_editorial_review",
  },
  {
    id: "en-stative-have",
    focus: "stative_verb",
    classification: "genuine_error",
    learnerVersion: "I am having two brothers.",
    suggestedVersion: "I have two brothers.",
    context: "The speaker is describing family relationships, not an activity or experience happening now.",
    explanation: "Have normally describes possession or family relationships in the simple form. The progressive form can be correct in other meanings, such as having dinner, so do not generalize this correction to every use of have.",
    malayalamExplanation: "കുടുംബബന്ധം പറയുമ്പോൾ have എന്ന ക്രിയ സാധാരണ simple രൂപത്തിലാണ് ഉപയോഗിക്കുന്നത്. എന്നാൽ having dinner പോലുള്ള പ്രവർത്തനങ്ങളിൽ -ing രൂപം ശരിയായിരിക്കും.",
    editorialStatus: "draft_pending_editorial_review",
  },
  {
    id: "en-indian-english-doubt",
    focus: "regional_usage",
    classification: "optional_style",
    learnerVersion: "I have a doubt about this question.",
    suggestedVersion: "I have a question about this problem.",
    context: "The speaker wants to ask for clarification in an international or broadly understood context.",
    explanation: "I have a doubt is established and widely understood in Indian English. It is not automatically a grammar error. In many international contexts, I have a question may communicate the intended meaning more clearly.",
    malayalamExplanation: "I have a doubt എന്നത് ഇന്ത്യൻ ഇംഗ്ലീഷിൽ സാധാരണയും മനസ്സിലാക്കാവുന്നതുമായ പ്രയോഗമാണ്. ഇത് സ്വതവേ വ്യാകരണപ്പിശകല്ല. അന്താരാഷ്ട്ര സാഹചര്യത്തിൽ I have a question കൂടുതൽ വ്യക്തമായേക്കാം.",
    editorialStatus: "draft_pending_editorial_review",
  },
  {
    id: "en-today-morning",
    focus: "regional_usage",
    classification: "optional_style",
    learnerVersion: "I spoke to her today morning.",
    suggestedVersion: "I spoke to her this morning.",
    context: "The speaker means the morning of the current day.",
    explanation: "Today morning is common in Indian English. This morning is the more widely used phrasing across many international varieties. Treat this as a usage choice, not a reason to mark the learner's meaning or grammar as wrong.",
    malayalamExplanation: "Today morning ഇന്ത്യൻ ഇംഗ്ലീഷിൽ കേൾക്കാറുള്ള പ്രയോഗമാണ്. പല അന്താരാഷ്ട്ര സാഹചര്യങ്ങളിലും this morning കൂടുതലായി ഉപയോഗിക്കുന്നു. ഇത് പ്രയോഗശൈലിയിലെ വ്യത്യാസമാണ്; അർത്ഥം തെറ്റാണെന്ന് പറയരുത്.",
    editorialStatus: "draft_pending_editorial_review",
  },
];

/** Examples are teaching references, never evidence that a learner made the same error. */
export function getGabrooEnglishReviewExamples(
  direction: GabenglishLearningDirection,
): GabrooReviewExample[] {
  if (direction !== "ml_to_en") return [];
  return reviewExamples.map((example) => ({ ...example }));
}

/** Build an editable teaching request from an example without treating it as learner evidence. */
export function buildGabrooReviewExamplePrompt(example: GabrooReviewExample): string {
  const classification = example.classification === "genuine_error"
    ? "a genuine language error in this stated context"
    : "an optional style or regional-usage alternative, not automatically an error";
  return [
    "Teach me using this draft example from the review library. This is an example, not a sentence I wrote; do not claim I made this mistake.",
    "Example sentence: " + example.learnerVersion,
    "Suggested alternative: " + example.suggestedVersion,
    "Context: " + example.context,
    "Classification: " + classification,
    "Explanation: " + example.explanation,
    "Malayalam explanation: " + example.malayalamExplanation,
    "Explain why the classification depends on context, give one short additional example, and ask me to create my own sentence. Do not score me.",
  ].join("\n");
}
