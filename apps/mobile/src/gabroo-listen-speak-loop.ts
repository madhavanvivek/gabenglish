import type { GabenglishLearningDirection } from "./learner-settings";

export type GabrooListenSpeakExercise = {
  id: string;
  title: string;
  situation: string;
  listeningGoal: string;
  responseTask: string;
  prompt: string;
  editorialStatus: "draft_pending_editorial_review";
};

const exercises: Record<GabenglishLearningDirection, GabrooListenSpeakExercise[]> = {
  ml_to_en: [
    {
      id: "listen-work-update",
      title: "Listen: a work update",
      situation: "A colleague gives a short update about a task.",
      listeningGoal: "Listen for what is finished and what still needs attention.",
      responseTask: "Reply with one sentence summarising the update, then ask one relevant follow-up.",
      prompt: "Create a short, natural workplace update in simple English, no more than two sentences. Speak it as a colleague, then stop and wait. Do not show a transcript or explain it before I try. After I respond, check whether my reply reflects the actual information you gave. Quote my exact words if suggesting one improvement, explain it in Malayalam, and ask one follow-up question. Never invent a learner mistake.",
      editorialStatus: "draft_pending_editorial_review",
    },
    {
      id: "listen-shop-question",
      title: "Listen: at a shop",
      situation: "A shop assistant tells you whether an item is available and gives a price.",
      listeningGoal: "Listen for the item and the price.",
      responseTask: "Respond politely and confirm the price or availability.",
      prompt: "Act as a shop assistant. In simple English, say in one or two short sentences whether a requested everyday item is available and give a plausible practice price. Speak first and wait for my response; do not display the transcript or coach me beforehand. After I reply, check only whether I understood the details you actually stated. Explain at most one useful point in Malayalam. Make clear that the price is fictional practice information, not a real shop quote.",
      editorialStatus: "draft_pending_editorial_review",
    },
    {
      id: "listen-travel-direction",
      title: "Listen: follow directions",
      situation: "A local person gives a short route to a nearby public place.",
      listeningGoal: "Listen for the place and the simple route steps.",
      responseTask: "Explain the route back in your own words or ask for clarification.",
      prompt: "Give a simple fictional direction to a nearby public place in one or two short English sentences. Speak first, then wait silently for my attempt. Do not show the transcript, map, or answer before I try. After I respond, compare my explanation only with the directions you actually gave; if I missed something, repeat just that part more simply. Give at most one Malayalam explanation and do not invent errors.",
      editorialStatus: "draft_pending_editorial_review",
    },
    {
      id: "listen-polite-request",
      title: "Listen: a polite request",
      situation: "Someone makes a polite request and mentions one detail.",
      listeningGoal: "Identify what help is requested and any important detail.",
      responseTask: "Answer the request naturally and ask for clarification if needed.",
      prompt: "Make one short, realistic polite request in English, including one simple detail. Speak it and wait for my response without showing the transcript or answer. After I reply, check whether I understood the request and respond naturally in role. Explain at most one useful language point in Malayalam, using my exact words if correcting. Do not assume I made an error.",
      editorialStatus: "draft_pending_editorial_review",
    },
    {
      id: "listen-past-event",
      title: "Listen: a short story",
      situation: "A friend describes one small event from yesterday.",
      listeningGoal: "Listen for who did what and when.",
      responseTask: "Retell one detail and ask a natural question about the event.",
      prompt: "Tell me a tiny everyday story in simple English, two sentences maximum, about a fictional event yesterday. Speak first and wait for my retelling. Do not show a transcript or vocabulary list before I try. After I respond, acknowledge one detail I recalled accurately if present, then offer at most one useful improvement in Malayalam. Do not infer memory ability, level, or mastery.",
      editorialStatus: "draft_pending_editorial_review",
    },
  ],
  en_to_ml: [
    {
      id: "listen-work-update-ml",
      title: "കേൾക്കാം: ജോലിയിലെ വിവരം",
      situation: "ഒരു സഹപ്രവർത്തകൻ ജോലിയെക്കുറിച്ച് ചുരുക്കത്തിൽ പറയുന്നു.",
      listeningGoal: "പൂർത്തിയായ കാര്യവും ഇനി ചെയ്യാനുള്ള കാര്യവും ശ്രദ്ധിക്കുക.",
      responseTask: "കേട്ട വിവരം ഒരു വാക്യത്തിൽ പറയുക; തുടർന്ന് ഒരു ചോദ്യം ചോദിക്കുക.",
      prompt: "ജോലിയെക്കുറിച്ച് ലളിതമായ മലയാളത്തിൽ ഒന്നോ രണ്ടോ വാക്യങ്ങളിൽ ഒരു ചെറിയ വിവരം പറയുക. ആദ്യം അത് പറയുക, പിന്നെ എന്റെ മറുപടിക്കായി കാത്തിരിക്കുക. ഞാൻ ശ്രമിക്കുന്നതിന് മുമ്പ് എഴുത്തുരൂപമോ വിശദീകരണമോ നൽകരുത്. ഞാൻ മറുപടി നൽകിയ ശേഷം, നിങ്ങൾ പറഞ്ഞ യഥാർത്ഥ വിവരവുമായി അത് പൊരുത്തപ്പെടുന്നുണ്ടോ എന്ന് നോക്കുക. ഒരു പ്രധാന മെച്ചപ്പെടുത്തൽ മാത്രം ഇംഗ്ലീഷിൽ വിശദീകരിക്കുക.",
      editorialStatus: "draft_pending_editorial_review",
    },
    {
      id: "listen-shop-question-ml",
      title: "കേൾക്കാം: കടയിൽ",
      situation: "കടക്കാരൻ സാധനത്തിന്റെ ലഭ്യതയും വിലയും പറയുന്നു.",
      listeningGoal: "സാധനവും വിലയും ശ്രദ്ധിക്കുക.",
      responseTask: "മര്യാദയായി മറുപടി പറയുകയും വില ഉറപ്പാക്കുകയും ചെയ്യുക.",
      prompt: "കടക്കാരനായി ലളിതമായ മലയാളത്തിൽ ഒരു സാധനം ലഭ്യമാണോ എന്നും ഒരു സാങ്കൽപ്പിക പരിശീലനവിലയും ഒന്നോ രണ്ടോ വാക്യങ്ങളിൽ പറയുക. ആദ്യം പറയുക, പിന്നെ എന്റെ മറുപടിക്കായി കാത്തിരിക്കുക. ഞാൻ ശ്രമിക്കുന്നതിന് മുമ്പ് എഴുത്തുരൂപം കാണിക്കരുത്. ഞാൻ പറഞ്ഞത് നിങ്ങൾ നൽകിയ വിവരവുമായി പൊരുത്തപ്പെടുന്നുണ്ടോ എന്ന് മാത്രം പരിശോധിക്കുക. ഒരു ചെറിയ ഭാഷാ സഹായം മാത്രം ഇംഗ്ലീഷിൽ നൽകുക. വില യഥാർത്ഥ കടവിലയല്ലെന്ന് വ്യക്തമാക്കുക.",
      editorialStatus: "draft_pending_editorial_review",
    },
    {
      id: "listen-travel-direction-ml",
      title: "കേൾക്കാം: വഴി ചോദിക്കുക",
      situation: "ഒരു നാട്ടുകാരൻ അടുത്തുള്ള പൊതുസ്ഥലത്തേക്കുള്ള വഴി പറയുന്നു.",
      listeningGoal: "സ്ഥലവും വഴിയിലെ പ്രധാന ഘട്ടങ്ങളും ശ്രദ്ധിക്കുക.",
      responseTask: "സ്വന്തം വാക്കുകളിൽ വഴി പറയുക അല്ലെങ്കിൽ വീണ്ടും ചോദിക്കുക.",
      prompt: "അടുത്തുള്ള ഒരു സാങ്കൽപ്പിക പൊതുസ്ഥലത്തേക്കുള്ള വഴി ലളിതമായ മലയാളത്തിൽ ഒന്നോ രണ്ടോ വാക്യങ്ങളിൽ പറയുക. ആദ്യം പറയുക, പിന്നെ എന്റെ ശ്രമത്തിനായി കാത്തിരിക്കുക. ഞാൻ ശ്രമിക്കുന്നതിന് മുമ്പ് എഴുത്തുരൂപമോ ഉത്തരമോ നൽകരുത്. ഞാൻ മറുപടി നൽകിയ ശേഷം നിങ്ങൾ പറഞ്ഞ വഴിയുമായി മാത്രം താരതമ്യം ചെയ്യുക; എന്തെങ്കിലും വിട്ടുപോയാൽ ആ ഭാഗം ലളിതമായി വീണ്ടും പറയുക. ഒരു ഇംഗ്ലീഷ് വിശദീകരണം മാത്രം നൽകുക.",
      editorialStatus: "draft_pending_editorial_review",
    },
    {
      id: "listen-polite-request-ml",
      title: "കേൾക്കാം: ഒരു അഭ്യർത്ഥന",
      situation: "ഒരാൾ ഒരു ചെറിയ സഹായം മര്യാദയായി അഭ്യർത്ഥിക്കുന്നു.",
      listeningGoal: "എന്ത് സഹായമാണ് ആവശ്യപ്പെട്ടതെന്ന് മനസ്സിലാക്കുക.",
      responseTask: "സ്വാഭാവികമായി മറുപടി പറയുക; ആവശ്യമെങ്കിൽ വിശദീകരണം ചോദിക്കുക.",
      prompt: "ലളിതമായ മലയാളത്തിൽ ഒരു ചെറിയ വിശദാംശമുള്ള മര്യാദയുള്ള അഭ്യർത്ഥന പറയുക. ആദ്യം പറയുക, പിന്നെ എന്റെ മറുപടിക്കായി കാത്തിരിക്കുക. ഞാൻ ശ്രമിക്കുന്നതിന് മുമ്പ് എഴുത്തുരൂപം കാണിക്കരുത്. എന്റെ മറുപടിക്ക് ശേഷം സംഭാഷണം സ്വാഭാവികമായി തുടരുക. ഒരു പ്രധാന ഭാഷാ മെച്ചപ്പെടുത്തൽ മാത്രം ഇംഗ്ലീഷിൽ വിശദീകരിക്കുക.",
      editorialStatus: "draft_pending_editorial_review",
    },
    {
      id: "listen-past-event-ml",
      title: "കേൾക്കാം: ഇന്നലത്തെ സംഭവം",
      situation: "ഒരു സുഹൃത്ത് ഇന്നലെ നടന്ന ചെറിയ സംഭവം വിവരിക്കുന്നു.",
      listeningGoal: "ആരാണ് എന്ത് ചെയ്തത്, എപ്പോഴാണ് ചെയ്തത് എന്നിവ ശ്രദ്ധിക്കുക.",
      responseTask: "ഒരു കാര്യം സ്വന്തം വാക്കുകളിൽ പറയുകയും ഒരു ചോദ്യം ചോദിക്കുകയും ചെയ്യുക.",
      prompt: "ഇന്നലെ നടന്ന ഒരു സാങ്കൽപ്പിക ദൈനംദിന സംഭവത്തെക്കുറിച്ച് ലളിതമായ മലയാളത്തിൽ പരമാവധി രണ്ട് വാക്യങ്ങൾ പറയുക. ആദ്യം പറയുക, പിന്നെ എന്റെ മറുപടിക്കായി കാത്തിരിക്കുക. ഞാൻ ശ്രമിക്കുന്നതിന് മുമ്പ് എഴുത്തുരൂപമോ വാക്കുകളുടെ പട്ടികയോ നൽകരുത്. ഞാൻ മറുപടി നൽകിയ ശേഷം, ശരിയായി ഓർത്തെടുത്ത ഒരു കാര്യം ഉണ്ടെങ്കിൽ അത് ചൂണ്ടിക്കാട്ടുക; ഒരു ചെറിയ മെച്ചപ്പെടുത്തൽ മാത്രം ഇംഗ്ലീഷിൽ വിശദീകരിക്കുക. കഴിവിന്റെ നിലയോ പ്രാവീണ്യമോ അനുമാനിക്കരുത്.",
      editorialStatus: "draft_pending_editorial_review",
    },
  ],
};

/** Returns draft listening-to-speaking tasks for the selected language direction. */
export function getGabrooListenSpeakExercises(
  direction: GabenglishLearningDirection,
): GabrooListenSpeakExercise[] {
  return exercises[direction].map((exercise) => ({ ...exercise }));
}

/**
 * Direction-aware feedback rules keep comprehension feedback grounded in the
 * tutor's own spoken line, rather than grading fluency or guessing intent.
 */
export function buildGabrooListenFirstFeedbackGuidance(
  direction: GabenglishLearningDirection,
): string {
  const explanationLanguage = direction === "ml_to_en" ? "Malayalam" : "English";
  return [
    "AFTER THE LEARNER RESPONDS — LISTENING FEEDBACK:",
    "1. Use only the facts and details in your immediately preceding spoken line as the answer key. Identify at most two concrete details that matter for this exercise.",
    "2. Compare the learner's meaning with those details. Accept correct paraphrases, synonyms, and different sentence structures; do not require exact wording.",
    "3. Briefly say what the learner understood. If a key detail is missing or contradicted, mention only that detail. If the reply is too vague to tell, say that you are not sure and ask one neutral clarification question.",
    "4. Never invent a mistake, missing fact, learner intention, or detail that was not in your spoken line. Do not infer a score, CEFR level, memory ability, or mastery.",
    "5. Give at most one useful language improvement, using the learner's exact words when correcting, and explain it in " + explanationLanguage + ". Do not correct a sentence that is already acceptable.",
    "6. If the learner asks you to repeat or slow down, repeat the same information more slowly and give them another chance; do not treat the request as a comprehension failure.",
    "7. Keep feedback warm and concise, then ask at most one natural follow-up that continues the situation.",
    "The learner's attempt has now happened, so you may explain the relevant detail; do not dump a long transcript or a model answer unless the learner asks.",
  ].join("\n");
}

/**
 * Gives Gabroo a safe next-turn strategy based on the learner's observable
 * response, without treating a single answer as a proficiency measurement.
 */
export function buildGabrooAdaptiveConversationGuidance(
  direction: GabenglishLearningDirection,
): string {
  const explanationLanguage = direction === "ml_to_en" ? "Malayalam" : "English";
  return [
    "ADAPT THE NEXT CONVERSATION TURN — SUPPORT, NOT ASSESSMENT:",
    "1. Respond to the meaning and relevance of the learner's latest message, not presumed ability, confidence, personality, or proficiency.",
    "2. If the learner responds meaningfully to the situation, acknowledge one specific thing they communicated and continue with one slightly more open, natural follow-up. Add only one new conversational demand at a time.",
    "3. If the response is incomplete or unclear, gently narrow the next step: rephrase the question in simpler language, ask for one detail, or offer a small optional hint. Do not label the response wrong.",
    "4. If the learner asks for help, an example, repetition, or slower speech, provide that support first and let them try again before moving the conversation forward.",
    "5. If the reply is unrelated, briefly reconnect it to the current situation and ask one clear, manageable question without scolding.",
    "6. Accept understandable meaning even when grammar or vocabulary is developing. Offer at most one useful language improvement, explain it in " + explanationLanguage + ", and keep the conversation moving.",
    "7. Do not increase difficulty solely because of one fluent or correct answer, and do not repeatedly simplify solely because of one short answer. Adapt locally and let the learner choose another challenge or more support.",
    "8. Never assign or imply a score, CEFR level, mastery, memory ability, or a lasting learner profile from this exchange. Do not invent evidence about what the learner can or cannot do.",
    "Keep the next turn warm, brief, and focused on one conversational purpose. Ask no more than one question at a time.",
  ].join("\\n");
}

/**
 * The returned prompt instructs Gabroo to speak before revealing text.
 * The learner uses the existing on-device Listen and consent-based recording flow.
 */
export function buildGabrooListenSpeakPrompt(
  exercise: GabrooListenSpeakExercise,
  direction: GabenglishLearningDirection = "ml_to_en",
): string {
  return [
    "LISTEN FIRST, THEN SPEAK. Run this as one short listening-and-speaking activity.",
    "Situation: " + exercise.situation,
    "Listening goal: " + exercise.listeningGoal,
    "My response task: " + exercise.responseTask,
    exercise.prompt,
    "Do not reveal a transcript or model answer before I attempt the response. This is draft practice, not a scored assessment or approved curriculum. Wait for my reply.",
    buildGabrooListenFirstFeedbackGuidance(direction),
    buildGabrooAdaptiveConversationGuidance(direction),
  ].join("\n");
}
