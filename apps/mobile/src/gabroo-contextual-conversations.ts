import type { GabenglishLearningDirection } from "./learner-settings";

export type GabrooContextualConversation = {
  id: string;
  setting: "workplace" | "shopping" | "travel" | "family" | "everyday";
  title: string;
  situation: string;
  learnerRole: string;
  gabrooRole: string;
  goal: string;
  optionalPhrase: string;
  coachPrompt: string;
  editorialStatus: "draft_pending_editorial_review";
};

const draftStatus = "draft_pending_editorial_review" as const;

const conversations: Record<GabenglishLearningDirection, GabrooContextualConversation[]> = {
  ml_to_en: [
    {
      id: "en-workplace-update",
      setting: "workplace",
      title: "At work: give an update",
      situation: "A teammate asks how your assigned task is progressing.",
      learnerRole: "A team member giving a short, honest progress update.",
      gabrooRole: "A friendly teammate asking one question at a time.",
      goal: "Explain what is complete, what remains, and whether you need help.",
      optionalPhrase: "I have completed ___. I am working on ___. I need help with ___.",
      coachPrompt: "Start the role-play as a friendly teammate: ask how my task is going. Wait for my reply before asking a natural follow-up. Help me communicate progress honestly; do not invent work, deadlines, or achievements. Keep each turn short and explain at most one useful English improvement in Malayalam after my attempt.",
      editorialStatus: draftStatus,
    },
    {
      id: "en-shopping-order",
      setting: "shopping",
      title: "At a shop: ask for an item",
      situation: "You are looking for an item in a local shop and need to ask about its price or availability.",
      learnerRole: "A customer asking for an item and checking a detail.",
      gabrooRole: "A helpful shop assistant.",
      goal: "Ask whether the item is available, ask its price, and respond politely.",
      optionalPhrase: "Do you have ___? How much is it?",
      coachPrompt: "Act as a helpful shop assistant. Begin by greeting me and asking what I am looking for. Let me ask about availability or price in my own words. Do not give my full response before I try. Keep the exchange realistic and explain at most one useful English improvement in Malayalam.",
      editorialStatus: draftStatus,
    },
    {
      id: "en-travel-directions",
      setting: "travel",
      title: "While travelling: ask directions",
      situation: "You are in an unfamiliar town and need help finding a place.",
      learnerRole: "A traveller asking for directions and checking the route.",
      gabrooRole: "A local person giving simple directions.",
      goal: "Ask where a place is, understand a short direction, and ask one follow-up if needed.",
      optionalPhrase: "How can I get to ___? Is it far from here?",
      coachPrompt: "Play a friendly local person. Ask where I want to go only after greeting me. Give directions in one or two simple steps, then let me ask a follow-up. Do not assume I know compass directions. Support me in Malayalam and correct at most one important English point after I try.",
      editorialStatus: draftStatus,
    },
    {
      id: "en-family-plans",
      setting: "family",
      title: "With family: make a plan",
      situation: "A family member is discussing a plan for the weekend.",
      learnerRole: "A family member suggesting an activity and sharing a preference.",
      gabrooRole: "A warm family member discussing options.",
      goal: "Suggest one plan, say what you prefer, and respond to another suggestion.",
      optionalPhrase: "Shall we ___ this weekend? I would prefer ___ because ___.",
      coachPrompt: "Start a warm family conversation about the weekend. Ask what I would like to do, then respond naturally to my actual suggestion. Invite me to give one reason or react to one alternative. Accept different natural phrasings; explain at most one useful English improvement in Malayalam.",
      editorialStatus: draftStatus,
    },
    {
      id: "en-everyday-help",
      setting: "everyday",
      title: "Everyday: ask for help",
      situation: "You need a small favour or clarification from someone.",
      learnerRole: "A person making a polite request and checking that it is understood.",
      gabrooRole: "A helpful neighbour or acquaintance.",
      goal: "Make a polite request, clarify one detail, and thank the other person.",
      optionalPhrase: "Could you please help me with ___?",
      coachPrompt: "Act as a friendly neighbour. Begin with a natural greeting and let me explain what help I need. Respond to my actual request, ask one relevant clarification if needed, and let me close politely. Do not assume the favour or its outcome. Explain at most one useful English improvement in Malayalam.",
      editorialStatus: draftStatus,
    },
  ],
  en_to_ml: [
    {
      id: "ml-workplace-update",
      setting: "workplace",
      title: "At work: give an update",
      situation: "A teammate asks how your assigned task is progressing.",
      learnerRole: "A team member giving a short, honest progress update.",
      gabrooRole: "A friendly teammate asking one question at a time.",
      goal: "Explain what is complete, what remains, and whether you need help.",
      optionalPhrase: "എന്റെ ___ പൂർത്തിയായി. ഞാൻ ഇപ്പോൾ ___ ചെയ്യുകയാണ്. എനിക്ക് ___ സഹായം വേണം.",
      coachPrompt: "Start the role-play in Malayalam as a friendly teammate: ask how my task is going. Wait for my reply before asking a natural follow-up. Help me communicate progress honestly; do not invent work, deadlines, or achievements. Keep each turn short and explain at most one useful Malayalam improvement in English after my attempt.",
      editorialStatus: draftStatus,
    },
    {
      id: "ml-shopping-order",
      setting: "shopping",
      title: "At a shop: ask for an item",
      situation: "You are looking for an item in a local shop and need to ask about its price or availability.",
      learnerRole: "A customer asking for an item and checking a detail.",
      gabrooRole: "A helpful shop assistant.",
      goal: "Ask whether the item is available, ask its price, and respond politely.",
      optionalPhrase: "___ ഉണ്ടോ? ഇതിന് എത്ര രൂപയാണ്?",
      coachPrompt: "Act as a helpful shop assistant and speak Malayalam. Begin by greeting me and asking what I am looking for. Let me ask about availability or price in my own words. Do not give my full response before I try. Keep the exchange realistic and explain at most one useful Malayalam improvement in English.",
      editorialStatus: draftStatus,
    },
    {
      id: "ml-travel-directions",
      setting: "travel",
      title: "While travelling: ask directions",
      situation: "You are in an unfamiliar town and need help finding a place.",
      learnerRole: "A traveller asking for directions and checking the route.",
      gabrooRole: "A local person giving simple directions.",
      goal: "Ask where a place is, understand a short direction, and ask one follow-up if needed.",
      optionalPhrase: "___ എവിടെയാണ്? ഇവിടെ നിന്ന് അങ്ങോട്ട് എങ്ങനെ പോകാം?",
      coachPrompt: "Play a friendly local person and speak Malayalam. Ask where I want to go only after greeting me. Give directions in one or two simple steps, then let me ask a follow-up. Do not assume I know compass directions. Support me in English and correct at most one important Malayalam point after I try.",
      editorialStatus: draftStatus,
    },
    {
      id: "ml-family-plans",
      setting: "family",
      title: "With family: make a plan",
      situation: "A family member is discussing a plan for the weekend.",
      learnerRole: "A family member suggesting an activity and sharing a preference.",
      gabrooRole: "A warm family member discussing options.",
      goal: "Suggest one plan, say what you prefer, and respond to another suggestion.",
      optionalPhrase: "ഈ വാരാന്ത്യത്തിൽ നമുക്ക് ___ ചെയ്താലോ? എനിക്ക് ___ ആണ് കൂടുതൽ ഇഷ്ടം, കാരണം ___.",
      coachPrompt: "Start a warm family conversation in Malayalam about the weekend. Ask what I would like to do, then respond naturally to my actual suggestion. Invite me to give one reason or react to one alternative. Accept different natural phrasings; explain at most one useful Malayalam improvement in English.",
      editorialStatus: draftStatus,
    },
    {
      id: "ml-everyday-help",
      setting: "everyday",
      title: "Everyday: ask for help",
      situation: "You need a small favour or clarification from someone.",
      learnerRole: "A person making a polite request and checking that it is understood.",
      gabrooRole: "A helpful neighbour or acquaintance.",
      goal: "Make a polite request, clarify one detail, and thank the other person.",
      optionalPhrase: "ദയവായി ___ ചെയ്യാൻ സഹായിക്കാമോ?",
      coachPrompt: "Act as a friendly neighbour and speak Malayalam. Begin with a natural greeting and let me explain what help I need. Respond to my actual request, ask one relevant clarification if needed, and let me close politely. Do not assume the favour or its outcome. Explain at most one useful Malayalam improvement in English.",
      editorialStatus: draftStatus,
    },
  ],
};

/** Returns draft role-plays for the selected learning direction. */
export function getGabrooContextualConversations(
  direction: GabenglishLearningDirection,
): GabrooContextualConversation[] {
  return conversations[direction].map((conversation) => ({ ...conversation }));
}

/** Creates a learner-editable prompt; selecting a scenario never starts a conversation automatically. */
export function buildGabrooContextualConversationPrompt(
  conversation: GabrooContextualConversation,
): string {
  const direction = conversation.id.startsWith("ml-") ? "en_to_ml" : "ml_to_en";
  const targetLanguage = direction === "ml_to_en" ? "English" : "Malayalam";
  const supportLanguage = direction === "ml_to_en" ? "Malayalam" : "English";
  return [
    conversation.coachPrompt,
    "ADAPT EACH NEXT TURN TO THE LEARNER'S ACTUAL RESPONSE:",
    "1. If the learner communicates the intended meaning, acknowledge one specific detail and continue naturally with one slightly more open follow-up. Add only one new demand at a time.",
    "2. If the response is incomplete or unclear, narrow the task: rephrase it in simpler " + targetLanguage + ", ask for one detail, or offer a small optional " + supportLanguage + " hint. Do not label the learner wrong.",
    "3. If the learner asks for help, an example, repetition, or slower speech, provide that support first and allow another attempt before moving on.",
    "4. If the reply is unrelated, gently reconnect it to the current situation and ask one manageable question.",
    "5. Accept understandable meaning and natural alternative wording. Offer at most one useful language improvement in " + supportLanguage + " after the learner tries.",
    "6. Adapt locally; do not increase difficulty from one correct answer or repeatedly simplify from one short answer. Never infer a score, CEFR level, mastery, memory ability, or a lasting learner profile.",
    "7. Keep turns warm and brief. Ask no more than one question at a time, and do not invent facts about the learner or situation.",
    "Situation: " + conversation.situation,
    "My role: " + conversation.learnerRole,
    "Your role: " + conversation.gabrooRole,
    "Goal: " + conversation.goal,
    "Optional phrase if I need a hint (do not show it before I try): " + conversation.optionalPhrase,
    "This is a draft practice scenario, not an assessment or approved curriculum. Start with one short opening line and wait for my reply.",
  ].join("\n");
}
