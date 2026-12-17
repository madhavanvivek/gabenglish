export type ExerciseCoachStage="hint"|"reasoning"|"correction"|"independent_retry";
export type ExerciseCoachFocusCategory="grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other";

export function normalizeExerciseCoachFocusCategory(value:unknown):ExerciseCoachFocusCategory|undefined{
 return value==="grammar"||value==="vocabulary"||value==="spelling"||value==="meaning"||value==="word_order"||value==="other"?value:undefined;
}
export type ExerciseCoachPrompt={stage:ExerciseCoachStage;label:string;message:string;};
const basePrompts:ExerciseCoachPrompt[]=[
 {stage:"hint",label:"1 · Get a hint",message:"Give me one small hint for this exercise. Do not reveal the answer or complete it for me. Ask one guiding question that helps me think."},
 {stage:"reasoning",label:"2 · Explain my thinking",message:"I will explain how I am approaching this exercise. Listen to my reasoning first. Ask one question at a time and do not reveal the answer."},
 {stage:"correction",label:"3 · Understand a correction",message:"Help me understand the mistake in my reasoning or English. Explain the principle briefly, show a different simple example if useful, and let me work out this exercise myself. Do not give me its answer."},
 {stage:"independent_retry",label:"4 · Try independently",message:"I am ready to try the original exercise independently. Please do not provide an answer, choices, or a model response. Remind me to return to the lesson and submit my own attempt."}
];
export function getExerciseCoachPrompts(learningDirection:"ml_to_en"|"en_to_ml",focusCategory?:ExerciseCoachFocusCategory):ExerciseCoachPrompt[]{
 const languageGuidance=learningDirection==="ml_to_en"
  ?" Explain hints and corrections briefly in Malayalam when helpful, while keeping practice examples and the learner's final attempt in English."
  :" Explain hints and corrections briefly in English, show Malayalam in its native script (optionally with readable romanisation), and keep the learner's final attempt in Malayalam.";
 const focusGuidance:Record<ExerciseCoachFocusCategory,{ml:string;en:string}>={
  grammar:{ml:"ഈ ആവർത്തന പരിശീലനത്തിൽ വ്യാകരണത്തിൽ മാത്രം ശ്രദ്ധിക്കൂ. എന്റെ സ്വന്തം ശ്രമം ആദ്യം ചോദിക്കൂ; ഞാൻ ചെയ്ത തെറ്റ് എന്താണെന്ന് ഊഹിക്കരുത്.",en:"For this revision, focus on grammar only. Ask me to share my own attempt first; do not assume what I got wrong."},
  vocabulary:{ml:"ഈ ആവർത്തന പരിശീലനത്തിൽ ശരിയായ പദം തിരഞ്ഞെടുക്കുന്നതിൽ മാത്രം ശ്രദ്ധിക്കൂ. എന്റെ സ്വന്തം ശ്രമം ആദ്യം ചോദിക്കൂ; ഉത്തരം മുൻകൂട്ടി പറയരുത്.",en:"For this revision, focus on vocabulary choice only. Ask me to share my own attempt first; do not supply the answer in advance."},
  spelling:{ml:"ഈ ആവർത്തന പരിശീലനത്തിൽ അക്ഷരവിന്യാസത്തിൽ മാത്രം ശ്രദ്ധിക്കൂ. എന്റെ സ്വന്തം ശ്രമം ആദ്യം ചോദിക്കൂ; ശരിയായ വാക്ക് മുൻകൂട്ടി എഴുതിക്കൊടുക്കരുത്.",en:"For this revision, focus on spelling only. Ask me to share my own attempt first; do not write the correct word for me in advance."},
  meaning:{ml:"ഈ ആവർത്തന പരിശീലനത്തിൽ അർത്ഥത്തിന്റെ വ്യക്തതയിൽ മാത്രം ശ്രദ്ധിക്കൂ. എന്റെ സ്വന്തം ശ്രമം ആദ്യം ചോദിക്കൂ; ഉത്തരം മുൻകൂട്ടി പറയരുത്.",en:"For this revision, focus on meaning and clarity only. Ask me to share my own attempt first; do not provide the answer in advance."},
  word_order:{ml:"ഈ ആവർത്തന പരിശീലനത്തിൽ വാക്കുകളുടെ സ്വാഭാവിക ക്രമത്തിൽ മാത്രം ശ്രദ്ധിക്കൂ. എന്റെ സ്വന്തം ശ്രമം ആദ്യം ചോദിക്കൂ; വാക്യം പുനരഴുതി തരരുത്.",en:"For this revision, focus on natural word order only. Ask me to share my own attempt first; do not rewrite the sentence for me."},
  other:{ml:"ഈ ആവർത്തന പരിശീലനത്തിൽ പ്രധാനപ്പെട്ട ഒരു കാര്യം മാത്രം ശ്രദ്ധിക്കൂ. എന്റെ സ്വന്തം ശ്രമം ആദ്യം ചോദിക്കൂ; തെറ്റുകൾ ഊഹിക്കരുത്.",en:"For this revision, focus on one useful improvement at a time. Ask me to share my own attempt first; do not guess at errors."}
 };
 const categoryGuidance=focusCategory?(learningDirection==="ml_to_en"?focusGuidance[focusCategory].ml:focusGuidance[focusCategory].en):"";
 const codeSwitchGuidance=" I may naturally mix Malayalam and English in one sentence. Understand the intended meaning and do not treat ordinary code-switching as an error. Correct only mistakes relevant to the language I am practising, preserve natural expressions in the other language, and never force every sentence into a single language.";
 const attemptFeedback=" Only after I share my own attempt, acknowledge one specific thing I did well, then choose at most one important correction. Explain it in one short sentence and show a natural improved version without changing my meaning. Ask exactly one simple, open follow-up question that encourages me to say more. Keep the reply concise and supportive. Do not invent errors or correct every small detail. If my attempt is already clear and correct, say so and ask the follow-up question without forcing a correction.";
 const stageGuidance:Record<ExerciseCoachStage,string>={
  hint:" Before I attempt the exercise, give only one small clue and one guiding question. Do not provide a sample answer, rewrite, or correction yet.",
  reasoning:" Before I finish explaining my thinking, listen and ask only one clarifying question at a time. Do not judge or correct an unfinished explanation.",
  correction:" Use the feedback approach only on work I have actually shared. Teach the principle with a different example, not the original exercise's answer.",
  independent_retry:" Let me submit my independent attempt first. Then use concise feedback, but never reveal the original exercise's answer or provide a model response for it."
 };
 return basePrompts.map(prompt=>({...prompt,message:prompt.message+languageGuidance+codeSwitchGuidance+stageGuidance[prompt.stage]+attemptFeedback+(categoryGuidance?" "+categoryGuidance:"")}));
}


export function getExerciseCoachUiCopy(direction:"ml_to_en"|"en_to_ml"){
 if(direction==="ml_to_en")return {
  title:"ഗബ്രൂ എങ്ങനെ സഹായിക്കണം?",revisionTitle:"ആവർത്തന പരിശീലനം",
  description:"നിങ്ങളുടെ വേഗത്തിൽ നാല് ഘട്ടങ്ങളിലൂടെ പരിശീലിക്കാം. ഓരോ നിർദ്ദേശവും തിരുത്താവുന്നതാണ്. വ്യായാമത്തിന്റെ ഉത്തരം ഗബ്രൂ നേരിട്ട് നൽകില്ല.",
  revisionDescription:"ഒരു സൂചന ചോദിക്കാം, നിങ്ങളുടെ ചിന്ത വിശദീകരിക്കാം, അല്ലെങ്കിൽ പുതിയ ഉദാഹരണം ആവശ്യപ്പെടാം. ഇവ തിരുത്താവുന്ന നിർദ്ദേശങ്ങളാണ്; നിങ്ങളുടെ ഉത്തരം സ്വയം സമർപ്പിക്കുകയോ പഴയ പാഠചരിത്രത്തിൽ ചേർക്കുകയോ ചെയ്യില്ല.",
  stages:["1 · ഒരു സൂചന നേടുക","2 · എന്റെ ചിന്ത വിശദീകരിക്കുക","3 · തിരുത്തൽ മനസ്സിലാക്കുക","4 · സ്വയം വീണ്ടും ശ്രമിക്കുക"]
 };
 return {
  title:"HOW WOULD YOU LIKE GABROO TO HELP?",revisionTitle:"REVISION COACHING",
  description:"Work through four small stages at your pace. Each prompt is editable; Gabroo guides you without answering the exercise for you.",
  revisionDescription:"Ask for a hint, explain your reasoning, or request a fresh example. These prompts are editable; your revision answer is not automatically submitted or added to the original lesson history.",
  stages:["1 · Get a hint","2 · Explain my thinking","3 · Understand a correction","4 · Try independently"]
 };
}

export function getGabrooConversationUiCopy(direction:"ml_to_en"|"en_to_ml"){
 if(direction==="ml_to_en")return {
  conversationStyle:"സംഭാഷണ രീതി",sendMessage:"സന്ദേശം അയയ്ക്കുക",greeting:"ഹായ്! ഞാൻ ഗബ്രൂ.",listen:"കേൾക്കുക · ഉപകരണ ശബ്ദം",stopSpeaking:"സംസാരം നിർത്തുക",
  modeLabels:{free_flow:"സ്വതന്ത്ര സംഭാഷണം",gentle_correction:"സൗമ്യമായ തിരുത്തൽ",detailed_correction:"വിശദമായ തിരുത്തൽ",topic_practice:"വിഷയ പരിശീലനം",role_play:"അഭിനയ സംഭാഷണം",vocabulary_building:"പദസമ്പത്ത്",confidence_practice:"ആത്മവിശ്വാസ പരിശീലനം"},
  conversationHint:"സൗമ്യമായ തിരുത്തലുകളോ വിശദമായ വിശദീകരണങ്ങളോ സ്വാഭാവിക സംഭാഷണമോ ചോദിക്കാം. കേൾക്കുക എന്നത് നിങ്ങളുടെ ഉപകരണത്തിൽ ഇൻസ്റ്റാൾ ചെയ്ത ശബ്ദമാണ് ഉപയോഗിക്കുന്നത്; ഗബ്രൂവിന്റെ അന്തിമ കഥാപാത്ര ശബ്ദവും തത്സമയ ശബ്ദ സംഭാഷണങ്ങളും ഇപ്പോഴും വികസനത്തിലാണ്."
 };
 return {
  conversationStyle:"Conversation style",sendMessage:"Send message",greeting:"Hi! Gabroo here.",listen:"Listen · device voice",stopSpeaking:"Stop speaking",
  modeLabels:{free_flow:"Free flow",gentle_correction:"Gentle correction",detailed_correction:"Detailed correction",topic_practice:"Topic practice",role_play:"Role-play",vocabulary_building:"Vocabulary",confidence_practice:"Confidence"},
  conversationHint:"Ask for gentle corrections, detailed explanations or a natural chat. Listen uses the voice installed on your device; Gabroo’s final character voice and live voice conversations are still being developed."
 };
}


export function getGabrooVoiceControlsUiCopy(direction:"ml_to_en"|"en_to_ml"){
 if(direction==="ml_to_en")return {
  playbackSpeed:"സംസാര വേഗം",
  slowSpeech:"ഗബ്രൂവിന്റെ സംസാരം പതുക്കെയാക്കുക",
  speedUpSpeech:"ഗബ്രൂവിന്റെ സംസാരം വേഗത്തിലാക്കുക",
  nextListen:"അടുത്ത തവണ കേൾക്കുമ്പോഴോ വീണ്ടും പ്ലേ ചെയ്യുമ്പോഴോ പ്രാബല്യത്തിൽ വരും",
  recordingStatus:"റെക്കോർഡിംഗ് നടക്കുന്നു… 15 സെക്കൻഡിന് ശേഷം സ്വയം നിർത്തും.",
  stopRecording:"റെക്കോർഡിംഗ് നിർത്തുക",
  startRecording:"ശബ്ദ റെക്കോർഡിംഗ് തുടങ്ങുക",
  reviewTranscribe:"പരിശോധിച്ച് എഴുത്താക്കുക",
  clearConsent:"ആപ്പിലെ സമ്മതം പിൻവലിക്കുക",
  reviewedTranscriptConsent:"സംരക്ഷിച്ചും പരിശോധിച്ചും ഉറപ്പാക്കിയ ഈ ട്രാൻസ്ക്രിപ്റ്റ് ഗബ്രൂവിനൊപ്പം പങ്കിടാൻ ഞാൻ സമ്മതിക്കുന്നു.",
  discardRecording:"റെക്കോർഡിംഗ് ഉപേക്ഷിക്കുക",
  microphoneRecordingStatus:"മൈക്രോഫോണിൽ റെക്കോർഡിംഗ് നടക്കുന്നു. പൂർത്തിയായാൽ റെക്കോർഡിംഗ് നിർത്തി മായ്ക്കുക.",
  stopAndDeleteRecording:"നിർത്തി റെക്കോർഡിംഗ് മായ്ക്കുക",
  startLocalMicrophoneTest:"പ്രാദേശിക മൈക്രോഫോൺ പരിശോധന തുടങ്ങുക",
  resumeVoiceSession:"ശബ്ദ സെഷൻ പുനരാരംഭിക്കുക",
  retryPermission:"അനുമതി വീണ്ടും ശ്രമിക്കുക",
  continueMicrophonePermission:"മൈക്രോഫോൺ അനുമതിയിലേക്ക് തുടരുക",
  reviewedTranscriptRenewConsent:"മുമ്പ് പരിശോധിച്ച ശബ്ദ ട്രാൻസ്ക്രിപ്റ്റ് വീണ്ടും സമ്മതം കാത്തിരിക്കുന്നു. സംരക്ഷിച്ച വാക്കുകൾ പരിശോധിച്ച് ഗബ്രൂവിനൊപ്പം പങ്കിടാൻ വീണ്ടും വ്യക്തമായി സ്ഥിരീകരിക്കുക.",
  playbackStopFailed:"ഉപകരണത്തിന് ശബ്ദ പ്ലേബാക്ക് നിർത്താനായില്ല. നിലവിലെ ഭാഗം പൂർത്തിയാകാം.",
  malayalamVoiceMissing:"ഉപകരണത്തിൽ മലയാളം ശബ്ദം ഇൻസ്റ്റാൾ ചെയ്തിട്ടില്ല. ഈ മറുപടി കേൾക്കാൻ ഉപകരണ ക്രമീകരണങ്ങളിൽ മലയാളം ടെക്സ്റ്റ്-ടു-സ്പീച്ച് ശബ്ദം ഇൻസ്റ്റാൾ ചെയ്യുക."
 };
 return {
  playbackSpeed:"Speech speed",
  slowSpeech:"Slow Gabroo speech",
  speedUpSpeech:"Speed up Gabroo speech",
  nextListen:"Applies to the next listen or replay",
  recordingStatus:"Recording… it will stop automatically after 15 seconds.",
  stopRecording:"Stop recording",
  startRecording:"Start voice recording",
  reviewTranscribe:"Review & transcribe",
  clearConsent:"Clear in-app consent",
  reviewedTranscriptConsent:"I consent to share this saved, reviewed transcript with Gabroo.",
  discardRecording:"Discard recording",
  microphoneRecordingStatus:"Microphone is recording. Select Stop & delete recording when finished.",
  stopAndDeleteRecording:"Stop & delete recording",
  startLocalMicrophoneTest:"Start local microphone test",
  resumeVoiceSession:"Resume voice session",
  retryPermission:"Try permission again",
  continueMicrophonePermission:"Continue to microphone permission",
  reviewedTranscriptRenewConsent:"A previously reviewed voice transcript is waiting for your renewed consent. Review the saved words and explicitly confirm again before sharing them with Gabroo.",
  playbackStopFailed:"Your device could not stop speech playback. The current segment may finish.",
  malayalamVoiceMissing:"A Malayalam device voice is not installed. Install a Malayalam text-to-speech voice in your device settings to listen to this reply."
 };
}

export function getGabrooEntryUiCopy(direction:"ml_to_en"|"en_to_ml"){
 if(direction==="ml_to_en")return {
  intro:"പരിശീലിക്കാൻ അനുയോജ്യമായ ഏത് വിഷയത്തെക്കുറിച്ചും സംസാരിക്കാം.",
  challengeDescription:"നിങ്ങൾ തിരഞ്ഞെടുത്ത വാക്കുകൾ തിരുത്താവുന്ന ഒരു കൂട്ടം അഭിനയ സംഭാഷണത്തിനായി തയ്യാറാണ്. സംഭാഷണം തുടങ്ങി നിർദ്ദേശം പരിശോധിച്ച് അയയ്ക്കുന്നതിന് മുമ്പ് തിരുത്താം. സംഭാഷണത്തിലുടനീളം വാക്കുകൾ സ്വാഭാവികമായി ഉപയോഗിക്കാൻ ഗബ്രൂ നിങ്ങളെ പ്രോത്സാഹിപ്പിക്കും.",
  vocabularyDescription:"നിങ്ങൾ തിരഞ്ഞെടുത്ത വാക്ക് തിരുത്താവുന്ന സന്ദേശമായി തയ്യാറാണ്. സംഭാഷണം തുടങ്ങി നിർദ്ദേശം പരിശോധിച്ച് അയയ്ക്കുന്നതിന് മുമ്പ് തിരുത്താം. ദൈനംദിന ജീവിതത്തിലെ സ്വന്തം വാക്യത്തിൽ ആ വാക്ക് ഉപയോഗിക്കാൻ ഗബ്രൂ ചോദിക്കും.",
  transferDescription:"പാഠം പൂർത്തിയായി. ഇനി അതിലെ ആശയങ്ങൾ പുതിയൊരു ദൈനംദിന സാഹചര്യത്തിൽ ഉപയോഗിക്കാം. ഗബ്രൂ ഒരേസമയം ഒരു ചോദ്യം ചോദിക്കും, ആദ്യം നിങ്ങളുടെ മറുപടി കാത്തിരിക്കും, സൗമ്യമായി സഹായിക്കുകയും ചെയ്യും. അയയ്ക്കുന്നതിന് മുമ്പ് നിർദ്ദേശം തിരുത്താം.",
  exerciseDescription:"തിരഞ്ഞെടുത്ത വ്യായാമത്തിനുള്ള ആവർത്തന പരിശീലനമാണിത്. ഒരു സൂചന ചോദിക്കാം, ബുദ്ധിമുട്ടിയത് വിശദീകരിക്കാം, പുതിയൊരു ശ്രമം നടത്താം. ഈ ശ്രമങ്ങൾ യഥാർത്ഥ പാഠത്തിലെ ഉത്തരരേഖയിൽ നിന്ന് വേറിട്ടതായിരിക്കും.",
  revisionEyebrow:"ആവർത്തന പരിശീലനം",
  exerciseEyebrow:"വ്യായാമ പരിശീലനം",
  exerciseTitle:"വ്യായാമം ഘട്ടംഘട്ടമായി പരിശീലിക്കാം",
  exerciseEntryDescription:"ഒരു സൂചനയോ വിശദീകരണമോ ഗബ്രൂവിനോട് ചോദിക്കാം. ഉത്തരം സ്വയം ചിന്തിച്ച് പാഠത്തിലെ വ്യായാമത്തിൽ സമർപ്പിക്കുക.",
  lessonEyebrow:"പാഠ സഹായം",
  lessonTitle:"ഈ പാഠം ഗബ്രൂവിനൊപ്പം പഠിക്കാം",
  lessonSupportContextNotice:"ഈ പ്രസിദ്ധീകരിച്ച പാഠത്തിലെ ഉദാഹരണങ്ങളും വാക്കുകളും വ്യായാമങ്ങളും സംഭാഷണത്തിന് പശ്ചാത്തലമാകും.",
  revisionTitle:"ഗബ്രൂവിനൊപ്പം വീണ്ടും പരിശീലിക്കാം",
  revisionDescription:"ബുദ്ധിമുട്ടിയത് ഗബ്രൂവിനോട് പറയൂ. ഒരു ചെറിയ സൂചന ചോദിക്കാം, നിങ്ങളുടെ ചിന്ത വിശദീകരിക്കാം, പുതിയൊരു വാക്യത്തിൽ ആശയം പരിശീലിക്കാം. ശേഷം സ്വന്തം ഉത്തരം സമർപ്പിക്കാൻ പരിശീലനത്തിലേക്ക് മടങ്ങൂ.",
  lessonContextNotice:"ഈ പാഠം സംഭാഷണത്തിന്റെ പശ്ചാത്തലമായി ചേർത്തിട്ടുണ്ട്. നിങ്ങളുടെ വ്യായാമ ഉത്തരം സ്വയം അയയ്ക്കുന്നതല്ല.",
  lessonDescription:"നിങ്ങൾ എത്തിയ പ്രസിദ്ധീകരിച്ച പാഠം ഈ സംഭാഷണത്തിൽ ഉൾപ്പെടും. അതിലെ ഉദാഹരണങ്ങളും വാക്കുകളും വ്യായാമങ്ങളും ഗബ്രൂ വിശദീകരിക്കും.",
  defaultDescription:"ജോലി, യാത്ര, ദൈനംദിന ജീവിതം, വിനോദങ്ങൾ, അല്ലെങ്കിൽ നിങ്ങൾക്ക് കൗതുകമുള്ള വിഷയം തിരഞ്ഞെടുക്കൂ. എത്രത്തോളം തിരുത്തൽ വേണമെന്ന് തീരുമാനിച്ച് സംഭാഷണം തുടങ്ങാം.",
  startChallenge:"ഗബ്രൂവിനൊപ്പം വാക്കുകളുടെ പരിശീലനം തുടങ്ങാം",
  startVocabulary:"ഗബ്രൂവിനൊപ്പം പദസമ്പത്ത് പരിശീലിക്കാം",
  startTransfer:"പുതിയ സാഹചര്യത്തിൽ ഈ പാഠം പരിശീലിക്കാം",
  startExercise:"ഗബ്രൂവിനൊപ്പം ഈ വ്യായാമം പരിശീലിക്കാം",
  startLesson:"ഈ പാഠത്തെക്കുറിച്ച് ഗബ്രൂവിനോട് ചോദിക്കാം",
  startConversation:"സംഭാഷണം തുടങ്ങാം",
  savedConversations:"നിങ്ങളുടെ സംഭാഷണങ്ങൾ",
  savedConversationExchanges:"മറുപടികൾ",dateLocale:"ml-IN",
  emptyConversations:"സംരക്ഷിച്ച സംഭാഷണങ്ങൾ ഇവിടെ കാണാം.",
  allConversations:"എല്ലാ സംഭാഷണങ്ങളും",
  returnToLesson:"പാഠത്തിലേക്ക് മടങ്ങുക",
  returnToExercise:"സ്വതന്ത്രമായി വീണ്ടും ശ്രമിക്കാൻ ഈ വ്യായാമത്തിലേക്ക് മടങ്ങുക",
  delete:"ഇല്ലാതാക്കുക",
  lessonTransferWrongConversation:"ഈ പാഠത്തിൽ നിന്ന് ആരംഭിച്ച ഗബ്രൂ സംഭാഷണം മാത്രമേ ഇവിടെ വീണ്ടും തുറക്കാനാകൂ. ഈ പാഠത്തിൽ നിന്ന് പുതിയൊരു രംഗം തുടങ്ങുക.",
  lessonChangedWhileLoading:"ഈ സംഭാഷണം ലോഡ് ചെയ്യുമ്പോൾ തിരഞ്ഞെടുത്ത പാഠം മാറി. യഥാർത്ഥ പാഠത്തിൽ നിന്ന് വീണ്ടും തുറക്കുക.",
  lessonTransferRolePlayOnly:"പാഠ കൈമാറ്റ പരിശീലനത്തിൽ ഓരോ രംഗവും പഠിതാവിന്റെ മറുപടിയോടെ മുന്നോട്ട് പോകാൻ റോൾ-പ്ലേ മോഡ് തുടരും.",
  lessonChangedWhileStarting:"ഗബ്രൂ സംഭാഷണം തുടങ്ങുന്നതിനിടെ തിരഞ്ഞെടുത്ത പാഠം മാറി. യഥാർത്ഥ പാഠത്തിൽ നിന്ന് സംഭാഷണം തുറക്കുക.",
  lessonContextChanged:"ഈ സംഭാഷണം മറ്റൊരു പാഠവുമായി ബന്ധപ്പെട്ടതാണ്. ക്രമീകരണങ്ങൾ മാറ്റുന്നതിന് മുമ്പ് യഥാർത്ഥ പാഠത്തിലേക്ക് മടങ്ങുക.",
  lessonContextBeforeSending:"ഈ സംഭാഷണം മറ്റൊരു പാഠവുമായി ബന്ധപ്പെട്ടതാണ്. മറ്റൊരു സന്ദേശം അയയ്ക്കുന്നതിന് മുമ്പ് യഥാർത്ഥ പാഠത്തിലേക്ക് മടങ്ങുക.",
  lessonContextBeforeDeleting:"ഈ സംഭാഷണം മറ്റൊരു പാഠവുമായി ബന്ധപ്പെട്ടതാണ്. ഇല്ലാതാക്കുന്നതിന് മുമ്പ് യഥാർത്ഥ പാഠത്തിലേക്ക് മടങ്ങുക.",
  pendingMessageWrongLesson:"കാത്തിരിക്കുന്ന സന്ദേശം മറ്റൊരു പാഠത്തിലെ സംഭാഷണത്തിനുള്ളതാണ്. അത് സുരക്ഷിതമായി സൂക്ഷിച്ചിട്ടുണ്ട്; വീണ്ടെടുക്കാൻ യഥാർത്ഥ പാഠത്തിലേക്ക് മടങ്ങുക, അല്ലെങ്കിൽ പാഠമില്ലാതെ ഗബ്രൂ തുറക്കുക.",
  recoveredVoiceNeedsConsent:"പരിശോധിച്ച ശബ്ദ സന്ദേശം വീണ്ടെടുത്തു. അത് സ്വയം അയയ്ക്കില്ല. ശബ്ദവും ട്രാൻസ്ക്രിപ്ഷൻ സമ്മതവും വീണ്ടും നൽകുക, വാക്കുകൾ പരിശോധിച്ച് അയയ്ക്കുന്നത് സ്ഥിരീകരിക്കുക.",
  pendingMessageNeedsReview:"ഗബ്രൂവിനുള്ള ഒരു സന്ദേശം വീണ്ടെടുത്തു. വീണ്ടും അയയ്ക്കുന്നതിന് മുമ്പ് പരിശോധിച്ച് അയയ്ക്കുക അമർത്തുക; ആവർത്തിച്ച സന്ദേശം ഒഴിവാക്കാൻ അതേ അഭ്യർത്ഥന ഐഡി ഉപയോഗിക്കും.",
  pendingRecoveryFailed:"സംരക്ഷിച്ച ഗബ്രൂ സന്ദേശം വീണ്ടെടുക്കേണ്ടതുണ്ട്, പക്ഷേ സംഭാഷണം തുറക്കാനായില്ല. സന്ദേശം സുരക്ഷിതമായി സൂക്ഷിച്ചിട്ടുണ്ട്. കണക്ഷൻ പരിശോധിച്ച് വീണ്ടും ലോഡ് ചെയ്യുക.",
  secureRecoveryUnavailable:"സുരക്ഷിത സന്ദേശ വീണ്ടെടുക്കൽ തയ്യാറായിട്ടില്ല. അയയ്ക്കുന്നതിന് മുമ്പ് ഗബ്രൂ വീണ്ടും ലോഡ് ചെയ്യുക.",
  lessonChangedWhileReplying:"ഗബ്രൂ മറുപടി നൽകുന്നതിനിടെ തിരഞ്ഞെടുത്ത പാഠം മാറി. ഏറ്റവും പുതിയ സംഭാഷണം വീണ്ടെടുക്കാൻ യഥാർത്ഥ പാഠത്തിലേക്ക് മടങ്ങുക.",
  conversationChangedWhileReplying:"ഗബ്രൂ മറുപടി നൽകുന്നതിനിടെ സംഭാഷണം മാറി. ഏറ്റവും പുതിയ ചരിത്രം ലോഡ് ചെയ്തിട്ടുണ്ട്. അയയ്ക്കാത്ത സന്ദേശം ഇവിടെ തന്നെയുണ്ട്; പരിശോധിച്ച് വീണ്ടും അയയ്ക്കുക.",
  voiceTranscriptRetryOnly:"ഈ സംരക്ഷിച്ച സന്ദേശം ശബ്ദ ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്നുള്ളതാണ്. ടെക്സ്റ്റ് ബോക്സിൽ നിന്ന് വീണ്ടും അയയ്ക്കാനാവില്ല. ശബ്ദ സമ്മതം നൽകി വീണ്ടും റെക്കോർഡ് ചെയ്ത് പരിശോധിക്കുക.",
  previousMessageAwaitingConfirmation:"മുമ്പത്തെ ഒരു സന്ദേശം ഇപ്പോഴും സ്ഥിരീകരണം കാത്തിരിക്കുന്നു. മറ്റൊരു സന്ദേശം അയയ്ക്കുന്നതിന് മുമ്പ് അതിന്റെ സംഭാഷണത്തിലേക്ക് മടങ്ങി വീണ്ടും ശ്രമിക്കുക.",
  pendingMessageSaveFailed:"കാത്തിരിക്കുന്ന സന്ദേശം സുരക്ഷിതമായി സൂക്ഷിക്കാനായില്ല. അത് അയച്ചിട്ടില്ല; ദയവായി വീണ്ടും ശ്രമിക്കുക.",
  transcriptWrongLesson:"ഈ ശബ്ദ ട്രാൻസ്ക്രിപ്റ്റ് മറ്റൊരു പാഠവുമായി ബന്ധപ്പെട്ടതാണ്. അയയ്ക്കുന്നതിന് മുമ്പ് യഥാർത്ഥ പാഠത്തിലേക്ക് മടങ്ങുക.",
  recoveryCopyClearFailed:"ഗബ്രൂ മറുപടി നൽകി, പക്ഷേ സുരക്ഷിത വീണ്ടെടുക്കൽ പകർപ്പ് നീക്കാനായില്ല. ഈ സംഭാഷണം തുറന്നുവെക്കുക; സന്ദേശം ഇപ്പോഴും കാത്തിരിപ്പിലാണെന്ന് കാണിച്ചാൽ മാത്രം അതേ സന്ദേശം വീണ്ടും ശ്രമിക്കുക.",
  conversationServiceUnavailable:"ഗബ്രൂവിന്റെ സംഭാഷണ സേവനം ഇപ്പോൾ ബന്ധിപ്പിച്ചിട്ടില്ല. നിങ്ങളുടെ സബ്‌സ്‌ക്രിപ്ഷനിലും അക്കൗണ്ടിലും മാറ്റമില്ല.",
  conversationLoadFailed:"ഗബ്രൂ സംഭാഷണം ലോഡ് ചെയ്യാനായില്ല. കണക്ഷൻ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.",
  conversationOpenFailed:"ഈ സംഭാഷണം തുറക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.",
  conversationModeUpdateFailed:"സംഭാഷണ രീതി മാറ്റാനായില്ല. വീണ്ടും ശ്രമിക്കുക.",
  conversationConflictReloadFailed:"ഗബ്രൂ മറുപടി നൽകുന്നതിനിടെ സംഭാഷണം മാറി. വീണ്ടും ശ്രമിക്കുന്നതിന് മുമ്പ് സംഭാഷണം വീണ്ടും ലോഡ് ചെയ്യുക.",
  gabrooReplyUnavailable:"ഗബ്രൂക്ക് ഇപ്പോൾ മറുപടി നൽകാനായില്ല. നിങ്ങളുടെ സന്ദേശം സുരക്ഷിതമായി ഈ ഉപകരണത്തിൽ വീണ്ടും ശ്രമിക്കാനായി സൂക്ഷിച്ചിട്ടുണ്ട്. ദയവായി വീണ്ടും ശ്രമിക്കുക.",
  messageSendFailed:"നിങ്ങളുടെ സന്ദേശം അയയ്ക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക."
 };
 return {
  intro:"Talk about any topic that helps you practise.",
  challengeDescription:"Your selected words are ready as an editable multi-word role-play. Start the conversation, review the prompt, then send it when you are ready. Gabroo will invite you to use the words naturally across the conversation.",
  vocabularyDescription:"Your selected vocabulary word is ready as an editable message. Start a conversation, review the prompt, then send it when you are ready. Gabroo will ask you to use the word in your own everyday sentence.",
  transferDescription:"Your lesson is complete. Now use its ideas in a fresh everyday situation. Gabroo will ask one question at a time, let you answer first, and offer gentle feedback. You can edit the prompt before sending.",
  exerciseDescription:"This is a focused revision session for the exercise you selected. Ask Gabroo for a hint, explain what you found difficult, and practise a fresh retry. Your revision attempts remain separate from the original lesson record.",
  revisionEyebrow:"REVISION PRACTICE",
  exerciseEyebrow:"EXERCISE PRACTICE",
  exerciseTitle:"Work through the exercise together",
  exerciseEntryDescription:"Ask Gabroo for an explanation or a hint. Think through the answer yourself and submit it in the lesson exercise.",
  lessonEyebrow:"LESSON SUPPORT",
  lessonTitle:"Explore this lesson with Gabroo",
  lessonSupportContextNotice:"The published lesson examples, vocabulary and exercises are included as conversation context.",
  revisionTitle:"Build confidence with a fresh retry",
  revisionDescription:"Tell Gabroo which part felt difficult. Ask for a small hint, explain your thinking, then try the idea in a fresh sentence before returning to focused practice.",
  lessonContextNotice:"The lesson is attached as context. Your exercise answer is not sent automatically.",
  lessonDescription:"This conversation will include the published lesson you came from, so Gabroo can explain its examples, vocabulary and exercises.",
  defaultDescription:"Work, travel, daily life, hobbies or a topic you are curious about. Choose how much correction you want as we build out the conversation experience.",
  startChallenge:"Start multi-word challenge with Gabroo",
  startVocabulary:"Start vocabulary practice with Gabroo",
  startTransfer:"Practise this lesson in a new situation",
  startExercise:"Practise this exercise with Gabroo",
  startLesson:"Ask Gabroo about this lesson",
  startConversation:"Start a conversation",
  savedConversations:"Your conversations",
  savedConversationExchanges:"exchanges",dateLocale:"en-IN",
  emptyConversations:"Your saved conversations will appear here.",
  allConversations:"All conversations",
  returnToLesson:"Return to lesson",
  returnToExercise:"Return to this exercise for an independent retry",
  delete:"Delete",
  lessonTransferWrongConversation:"A lesson-transfer session can only reopen a Gabroo conversation started from the same lesson. Start a new scene from this lesson instead.",
  lessonChangedWhileLoading:"The selected lesson changed while this conversation was loading. Open it from its original lesson.",
  lessonChangedWhileStarting:"The selected lesson changed while Gabroo was starting. Open the conversation from its original lesson.",
  lessonContextChanged:"This conversation belongs to a different lesson context. Return to its original lesson before changing its settings.",
  lessonContextBeforeSending:"This conversation belongs to a different lesson context. Return to its original lesson before sending another message.",
  lessonContextBeforeDeleting:"This conversation belongs to a different lesson context. Return to its original lesson before deleting it.",
  pendingMessageWrongLesson:"A pending message belongs to a different lesson conversation. It remains safely stored; return to that lesson or open Gabroo without a lesson to recover it.",
  recoveredVoiceNeedsConsent:"A reviewed voice message was recovered. It is not sent automatically; re-enable voice and transcription consent, review the words, and confirm to retry safely.",
  pendingMessageNeedsReview:"A pending Gabroo message was restored. Review it and tap Send to safely retry; the same request ID prevents duplicate turns.",
  pendingRecoveryFailed:"A saved Gabroo message is waiting for recovery, but its conversation could not be reopened. The message remains securely stored. Check your connection and reload Gabroo.",
  secureRecoveryUnavailable:"Secure message recovery is not ready. Reload Gabroo before sending.",
  lessonTransferRolePlayOnly:"Lesson-transfer practice stays in Role-play so each scene can progress one learner response at a time.",
  lessonChangedWhileReplying:"The selected lesson changed while Gabroo was replying. Return to the conversation’s original lesson to recover its latest history.",
  conversationChangedWhileReplying:"This conversation changed while Gabroo was replying. The latest history is loaded. Your unsent message is still here; review it and send again.",
  voiceTranscriptRetryOnly:"This saved message came from a voice transcript. It can only be retried from the transcript review flow, not the text composer. Re-record and review again after enabling voice consent.",
  previousMessageAwaitingConfirmation:"A previous message is still awaiting confirmation. Return to its conversation and retry it before sending another message.",
  pendingMessageSaveFailed:"Could not securely save this pending message. It has not been sent; please try again.",
  transcriptWrongLesson:"This voice transcript belongs to a different lesson context. Return to its original lesson before sending it.",
  recoveryCopyClearFailed:"Gabroo replied, but the secure recovery copy could not be cleared. Keep this conversation open and retry the same message only if it is still shown as pending.",
  conversationServiceUnavailable:"Gabroo’s conversation service is not connected yet. Your subscription and account are unchanged.",
  conversationLoadFailed:"Could not load Gabroo. Check your connection and try again.",
  conversationOpenFailed:"Could not open this conversation. Please try again.",
  conversationModeUpdateFailed:"Could not update the conversation mode. Please try again.",
  conversationConflictReloadFailed:"This conversation changed while Gabroo was replying. Reload the conversation before retrying.",
  gabrooReplyUnavailable:"Gabroo could not reply just now. Your message is saved securely on this device for a safe retry. Please try again.",
  messageSendFailed:"Could not send your message. Please try again."
 };
}


export function getGabrooProgressUiCopy(direction:"ml_to_en"|"en_to_ml"){
 if(direction==="ml_to_en")return {
  devicePlaybackTitle:"ഈ സംഭാഷണത്തിലെ ഗബ്രൂവിന്റെ ശബ്ദ പ്ലേബാക്ക്",
  voiceUsageTitle:"ഈ സംഭാഷണത്തിലെ ശബ്ദ ഉപയോഗം",
  learnerWordsTitle:"ഈ സംഭാഷണത്തിലെ നിങ്ങളുടെ വാക്കുകൾ",
  nextSpeakingTitle:"അടുത്ത സംസാര പരിശീലനം",
  previousChallengesTitle:"മുമ്പത്തെ പദ വെല്ലുവിളികൾ",
  previousChallengesDescription:"തിരഞ്ഞെടുത്ത വാക്കുകളും കണ്ടെത്തിയ ഉപയോഗശ്രമങ്ങളും ഉൾപ്പെട്ട സമീപകാല റോൾ പ്ലേകൾ",
  tryWithGabroo:"ഗബ്രൂവിനൊപ്പം ഇത് പരിശീലിക്കുക",
  editableDraftNotice:"ഇത് തിരുത്താവുന്ന സന്ദേശമായി ചേർക്കും. അയയ്ക്കുന്നതിന് മുമ്പ് പരിശോധിക്കുക.",
  detectedUseDisclaimer:"ഒരു വാക്ക് സന്ദേശത്തിൽ പ്രത്യക്ഷപ്പെട്ടുവെന്നത് മാത്രമാണ് കണ്ടെത്തിയ ഉപയോഗം സൂചിപ്പിക്കുന്നത്. അത് ശരിയായ ഉപയോഗമോ പൂർണ്ണമായ പഠനമോ തെളിയിക്കുന്നില്ല.",
  aiFeedbackDisclaimer:"ഗബ്രൂവിന്റെ കുറിപ്പുകളും പ്രതികരണങ്ങളും AI സൃഷ്ടിച്ചതാണ്; സ്വതന്ത്രമായി സ്ഥിരീകരിച്ചിട്ടില്ല.",
  detected:"കണ്ടെത്തി",notYetDetected:"ഇതുവരെ കണ്ടെത്തിയിട്ടില്ല",trackingSelectedWords:"തിരഞ്ഞെടുത്ത വാക്കുകൾ പരിശോധിക്കുന്നു…",progressUnavailable:"പുരോഗതി ഇപ്പോൾ ലഭ്യമല്ല.",
  usefulAreaToRevisit:"വീണ്ടും പരിശീലിക്കാവുന്ന ഒരു ഭാഗം",buildConfidence:"പുതിയ സാഹചര്യങ്ങളിലൂടെ ആത്മവിശ്വാസം വളർത്താം",
  tryAgain:"വീണ്ടും ശ്രമിക്കേണ്ട വാക്കുകൾ",latestGabrooNote:"ഗബ്രൂവിന്റെ പുതിയ കുറിപ്പ്",
  playbackDisclaimer:"ശബ്ദ പ്ലേബാക്ക് സമയം ഉപകരണത്തിലെ ശബ്ദ സൂചനകളിൽ നിന്നാണ് കണക്കാക്കുന്നത്. പൂർത്തിയായ വാക്കുകളുടെ എണ്ണം ഏകദേശമാണ്; ഇത് സേവനദാതാവിന്റെ ബില്ലിംഗ് അളവല്ല.",
  voiceUsageDisclaimer:"ഇതിൽ പരിശോധിച്ച പഠിതൃ എഴുത്തും റെക്കോർഡ് ചെയ്ത ശബ്ദ സമയവും പൂർത്തിയായ ഉപകരണ പ്ലേബാക്കും ഉൾപ്പെടുന്നു. റെക്കോർഡിംഗിൽ ഇടവേളകൾ ഉണ്ടായേക്കാം; അതിനാൽ മണിക്കൂർ നിരക്ക് ഏകദേശമാണ്, യഥാർത്ഥ സംസാരസമയമോ സേവന ബില്ലിംഗോ അല്ല.",
  selectedWordsDetected:"തിരഞ്ഞെടുത്ത വാക്കുകളിൽ കണ്ടെത്തിയത്",occurrences:"തവണ",sentenceAttempts:"വാക്യ ശ്രമങ്ങൾ",feedbackNotes:"പ്രതികരണ കുറിപ്പുകൾ",
  interruptedSegments:"തടസ്സപ്പെട്ട ഭാഗങ്ങൾ",interruptedExcluded:"തടസ്സപ്പെട്ട എഴുത്ത് സംസാരിച്ച വാക്കുകളുടെ കണക്കിൽ ഉൾപ്പെടുത്തിയിട്ടില്ല",failedSegmentsExcluded:"പരാജയപ്പെട്ട ഭാഗങ്ങൾ ഒഴിവാക്കി",
  learnerVoiceTurns:"പഠിതാവിന്റെ ശബ്ദ മറുപടികൾ",learnerAudio:"പഠിതാവിന്റെ ശബ്ദം",reviewedLearnerWords:"പരിശോധിച്ച പഠിതൃ വാക്കുകൾ",
  gabrooPlayback:"ഗബ്രൂവിന്റെ ഉപകരണ പ്ലേബാക്ക്",completedGabrooWords:"പൂർത്തിയായ ഗബ്രൂ വാക്കുകൾ",combinedWords:"ആകെ വാക്കുകൾ",recordedAudioAndPlayback:"റെക്കോർഡ് ചെയ്ത ശബ്ദവും പൂർത്തിയായ പ്ലേബാക്കും",
  hourlyEstimateWait:"റെക്കോർഡ് ചെയ്ത പഠിതൃ ശബ്ദവും ഗബ്രൂ പ്ലേബാക്കും കുറഞ്ഞത് ഒരു മിനിറ്റെങ്കിലും ഉണ്ടായാൽ മണിക്കൂർ കണക്ക് കാണിക്കും.",
  learnerPaceWait:"പഠിതാവിന്റെ ശബ്ദം ഒരു മിനിറ്റെങ്കിലും റെക്കോർഡ് ചെയ്താൽ പഠിതാവിന്റെ വേഗം കാണിക്കും.",
  gabrooPaceWait:"ഗബ്രൂവിന്റെ പ്ലേബാക്ക് ഒരു മിനിറ്റെങ്കിലും പൂർത്തിയായാൽ ഗബ്രൂവിന്റെ വേഗം കാണിക്കും.",
  recordedAudioPace:"റെക്കോർഡ് ചെയ്ത ശബ്ദത്തിന്റെ അടിസ്ഥാനത്തിൽ മണിക്കൂറിൽ ഏകദേശം",combinedWordsPerHour:"ആകെ വാക്കുകൾ",learnerPace:"പഠിതാവിന്റെ വേഗം",gabrooPace:"ഗബ്രൂവിന്റെ വേഗം",
  dateLocale:"ml-IN",insightRecentPrefix:"സമീപകാല വാക്യ ശ്രമങ്ങളും ഗബ്രൂവിന്റെ കുറിപ്പുകളും വീണ്ടും പരിശീലിക്കാൻ നിർദ്ദേശിക്കുന്നത്",insightTrySavedWords:"സംരക്ഷിച്ച വാക്കുകൾ പുതിയൊരു ദൈനംദിന സാഹചര്യത്തിൽ ഉപയോഗിച്ച് നോക്കൂ.",insightUndetectedRevisit:"ഒന്നിലധികം വെല്ലുവിളികളിൽ കണ്ടെത്താത്ത വാക്കുകൾ സൗമ്യമായി വീണ്ടും പരിശീലിക്കാം.",insightSentenceBuilding:"വാക്യ നിർമ്മാണം",insightNaturalContext:"സ്വാഭാവിക സന്ദർഭം",playbackElapsed:"പ്ലേബാക്ക് സമയം",completedWords:"പൂർത്തിയായ വാക്കുകൾ",completedSegments:"പൂർത്തിയായ ഭാഗങ്ങൾ",meaning:"അർത്ഥം",grammar:"വ്യാകരണം",context:"സന്ദർഭം",latestNote:"ഏറ്റവും പുതിയ കുറിപ്പ്",detectedInHistory:"കണ്ടെത്തി"

 };
 return {
  devicePlaybackTitle:"GABROO DEVICE PLAYBACK · THIS CONVERSATION",
  voiceUsageTitle:"VOICE USAGE · THIS CONVERSATION",
  learnerWordsTitle:"YOUR WORDS IN THIS CONVERSATION",
  nextSpeakingTitle:"YOUR NEXT SPEAKING OPPORTUNITY",
  previousChallengesTitle:"PREVIOUS WORD CHALLENGES",
  previousChallengesDescription:"Your recent role-plays, with selected words and detected attempts",
  tryWithGabroo:"Try this with Gabroo",
  editableDraftNotice:"This fills an editable message draft; review it before sending.",
  detectedUseDisclaimer:"Detected use shows that a word appeared in your message. It does not prove correct use or mastery.",
  aiFeedbackDisclaimer:"Gabroo's notes and feedback are AI-generated and not independently verified.",
  detected:"Detected",notYetDetected:"Not yet detected",trackingSelectedWords:"Tracking selected words…",progressUnavailable:"Progress is temporarily unavailable.",
  usefulAreaToRevisit:"A useful area to revisit",buildConfidence:"Keep building confidence through fresh situations",
  tryAgain:"Words to try again",latestGabrooNote:"Latest Gabroo note",
  playbackDisclaimer:"Device playback time is measured from speech callbacks. Completed word totals are estimates, not provider billing units; interrupted segments are not counted as fully spoken.",
  voiceUsageDisclaimer:"This combines reviewed learner text with recorded learner-audio duration and completed device playback. Recording time may include pauses, so hourly rates are approximate and are not actual speaking time or provider billing.",
  selectedWordsDetected:"selected words detected so far",occurrences:"occurrence(s)",sentenceAttempts:"sentence-context attempt(s)",feedbackNotes:"feedback note(s)",
  interruptedSegments:"interrupted segment(s)",interruptedExcluded:"interrupted text is excluded from the spoken-word estimate",failedSegmentsExcluded:"failed segment(s) excluded",
  learnerVoiceTurns:"learner voice turn(s)",learnerAudio:"learner audio",reviewedLearnerWords:"reviewed learner words",
  gabrooPlayback:"Gabroo device playback",completedGabrooWords:"completed Gabroo words",combinedWords:"combined words",recordedAudioAndPlayback:"recorded audio + completed playback",
  hourlyEstimateWait:"Hourly estimate appears after at least one minute of recorded learner audio + completed Gabroo playback.",
  learnerPaceWait:"Learner pace estimate appears after one minute of recorded learner audio.",
  gabrooPaceWait:"Gabroo pace estimate appears after one minute of completed device playback.",
  recordedAudioPace:"Recorded-audio pace projects to approximately",combinedWordsPerHour:"combined words per hour of recorded audio + completed playback",learnerPace:"Learner pace",gabrooPace:"Gabroo pace",
  dateLocale:"en-IN",insightRecentPrefix:"Recent sentence attempts and Gabroo notes point to practising",insightTrySavedWords:"Try using saved words in a new everyday situation.",insightUndetectedRevisit:"Words not detected in more than one challenge can be revisited gently.",insightSentenceBuilding:"sentence building",insightNaturalContext:"natural context",playbackElapsed:"playback elapsed",completedWords:"completed words",completedSegments:"completed segments",meaning:"meaning",grammar:"grammar",context:"context",latestNote:"Latest note",detectedInHistory:"detected"

 };
}

export function getGabrooHeaderUiCopy(direction:"ml_to_en"|"en_to_ml"){
 if(direction==="ml_to_en")return {
  subtitle:"നിങ്ങളുടെ ദൈനംദിന ഇംഗ്ലീഷ് കൂട്ടുകാരൻ",
  unavailableTitle:"നിങ്ങളുടെ ഇംഗ്ലീഷ് കൂട്ടുകാരൻ കാത്തിരിക്കുന്നു",
  subscriptionDescription:"ഗബ്രൂവിനൊപ്പം സംഭാഷണങ്ങൾ നടത്താൻ സജീവമായ Gabenglish സബ്‌സ്‌ക്രിപ്ഷൻ ആവശ്യമാണ്. സൗജന്യ ഇംഗ്ലീഷ് വിശകലനം നിങ്ങളുടെ അക്കൗണ്ടിൽ തുടർന്നും ലഭ്യമാണ്.",
  accountLink:"അക്കൗണ്ടിലേക്ക് പോകുക",
  topNavigation:"പഠന ഹോം",
  userSpeaker:"നിങ്ങൾ",
  gabrooSpeaker:"ഗബ്രൂ"
 };
 return {
  subtitle:"Your everyday Malayalam companion",
  unavailableTitle:"Your Malayalam companion awaits",
  subscriptionDescription:"Open conversations with Gabroo are included with an active Gabenglish subscription. Your free English analysis remains available in your account.",
  accountLink:"Go to your account",
  topNavigation:"Learning home",
  userSpeaker:"YOU",
  gabrooSpeaker:"GABROO"
 };
}

export function getGabrooVoiceConsentUiCopy(direction:"ml_to_en"|"en_to_ml"){
 if(direction==="ml_to_en")return {
 sectionTitle:"ശബ്ദ സംഭാഷണത്തിന് തയ്യാറെടുക്കാം",
 permissionIntro:"താഴെ സമ്മതം നൽകിയതിന് ശേഷമേ മൈക്രോഫോൺ അനുമതി ചോദിക്കൂ. റെക്കോർഡിംഗിനും ട്രാൻസ്ക്രിപ്ഷനും വേറിട്ട സമ്മതങ്ങളാണ്. പ്രത്യേക നടപടി ഇല്ലാതെ നിങ്ങളുടെ ശബ്ദം അപ്‌ലോഡ് ചെയ്യില്ല.",
 recognitionTitle:"ശബ്ദ തിരിച്ചറിയൽ ലഭ്യത",
 recognitionUnknown:"ശബ്ദ തിരിച്ചറിയൽ ലഭ്യമാണോ എന്ന് പരിശോധിക്കാനായില്ല. പ്രാദേശിക മൈക്രോഫോൺ പരിശോധന ലഭ്യമാണ്; അപ്‌ലോഡ് പ്രവർത്തനരഹിതമാണ്.",
 recognitionAvailable:"ശബ്ദ തിരിച്ചറിയൽ ലഭ്യമാണ്. ട്രാൻസ്ക്രിപ്റ്റ് ഗബ്രൂവിന് അയയ്ക്കുന്നതിന് മുമ്പ് നിങ്ങൾ അത് പരിശോധിക്കണം.",
 recognitionUnavailable:"ശബ്ദ തിരിച്ചറിയൽ സേവനം ബന്ധിപ്പിച്ചിട്ടില്ല. റെക്കോർഡിംഗുകൾ ഈ ഉപകരണത്തിൽ തുടരും; ട്രാൻസ്ക്രിപ്ഷനായി അപ്‌ലോഡ് ചെയ്യാനാവില്ല.",
 permissionConsent:"ഗബ്രൂവുമായുള്ള ശബ്ദ സംഭാഷണത്തിനായി Gabenglish മൈക്രോഫോൺ അനുമതി ചോദിക്കാൻ ഞാൻ സമ്മതിക്കുന്നു.",
 permissionGranted:"മൈക്രോഫോൺ അനുമതി ലഭിച്ചു. റെക്കോർഡിംഗ് ആരംഭിച്ചിട്ടില്ല.",
 permissionDenied:"മൈക്രോഫോൺ അനുമതി ലഭിച്ചില്ല. ഉപകരണ ക്രമീകരണങ്ങളിൽ പരിശോധിക്കാം.",
 transcriptionTitle:"ഗബ്രൂവിനോട് സംസാരിക്കുക · ശബ്ദ ഇൻപുട്ട്",
 transcriptionDescription:"ഇത് പ്രാദേശിക മൈക്രോഫോൺ പരിശോധനയിൽ നിന്ന് വേറിട്ടതാണ്. സമ്മതിച്ചാൽ പരമാവധി 15 സെക്കൻഡ് റെക്കോർഡിംഗ് താൽക്കാലികമായി ഈ ഉപകരണത്തിൽ സൂക്ഷിക്കും. Review & transcribe അമർത്തുമ്പോൾ മാത്രമേ ശബ്ദ തിരിച്ചറിയൽ സേവനത്തിലേക്ക് അപ്‌ലോഡ് ചെയ്യൂ. ലഭിക്കുന്ന വാചകം പരിശോധിക്കാൻ കാണിക്കും; നിങ്ങൾ സ്ഥിരീകരിക്കുന്നതുവരെ ഗബ്രൂവിന് അയയ്ക്കില്ല. സേവനദാതാവിന്റെ നിലനിർത്തൽ നയം ബാധകമാണ്.",
 transcriptionConsent:"ഗബ്രൂവിന് അയയ്ക്കുന്നതിന് മുമ്പ് ട്രാൻസ്ക്രിപ്റ്റ് എനിക്ക് കാണിക്കണമെന്ന വ്യവസ്ഥയിൽ, റെക്കോർഡിംഗ് ട്രാൻസ്ക്രിപ്ഷനായി സേവനദാതാവിന് അയയ്ക്കാൻ ഞാൻ സമ്മതിക്കുന്നു.",
 savedTranscriptConsent:"വീണ്ടും വ്യക്തമായി സ്ഥിരീകരിച്ചതിന് ശേഷം, സംരക്ഷിച്ച ഈ ട്രാൻസ്ക്രിപ്റ്റ് ഗബ്രൂവിന് പങ്കിടാൻ ഞാൻ സമ്മതിക്കുന്നു. പുതിയ ഓഡിയോ അപ്‌ലോഡ് ചെയ്യില്ല.",
 localTestTitle:"ഐച്ഛിക പ്രാദേശിക മൈക്രോഫോൺ പരിശോധന",
 localTestDescription:"ഇതിന് വേറിട്ട സമ്മതം ആവശ്യമാണ്. ചെറിയ താൽക്കാലിക റെക്കോർഡിംഗ് ഈ ഉപകരണത്തിൽ മാത്രം തുടരും; നിർത്തുമ്പോൾ മായ്ക്കും. ഇത് അപ്‌ലോഡ് ചെയ്യുകയോ അക്കൗണ്ടിൽ സൂക്ഷിക്കുകയോ ട്രാൻസ്ക്രൈബ് ചെയ്യുകയോ ഇല്ല. ഇത് ശബ്ദ സംഭാഷണമല്ല.",
 localTestConsent:"താൽക്കാലിക പ്രാദേശിക മൈക്രോഫോൺ പരിശോധന റെക്കോർഡ് ചെയ്യാനും നിർത്തുമ്പോൾ മായ്ക്കാനും ഞാൻ സമ്മതിക്കുന്നു."
 };
 return {
 sectionTitle:"Prepare voice conversations",
 permissionIntro:"Microphone access is requested only after you agree below. Recording and transcription are separate permissions. Your speech is never uploaded without a separate action.",
 recognitionTitle:"Voice recognition availability",
 recognitionUnknown:"Could not verify voice recognition availability. The local microphone test remains available; uploads stay disabled.",
 recognitionAvailable:"Speech recognition is available. The learner review step is required before any transcript can be sent to Gabroo.",
 recognitionUnavailable:"Speech recognition provider is not connected yet. Your recordings will remain on this device and cannot be uploaded for transcription.",
 permissionConsent:"I agree to let Gabenglish request microphone permission for a future voice conversation with Gabroo.",
 permissionGranted:"Microphone permission granted. No recording has started.",
 permissionDenied:"Microphone permission was not granted. You can review it in your device settings.",
 transcriptionTitle:"Speak to Gabroo · voice input",
 transcriptionDescription:"This is separate from the local microphone test. If you agree, a recording of up to 15 seconds is temporarily kept on this device. It is uploaded to the configured speech-recognition provider only when you press Review & transcribe. The returned text is shown for your review and is never sent to Gabroo until you confirm. Provider-side retention is subject to that provider's policy.",
 transcriptionConsent:"I consent to send this recording to the speech-recognition provider for transcription, with the transcript shown to me before it is shared with Gabroo.",
 savedTranscriptConsent:"I consent to share this saved, reviewed voice transcript with Gabroo after I explicitly confirm it again. No new audio will be uploaded.",
 localTestTitle:"Optional local microphone test",
 localTestDescription:"This is a separate recording consent. A short temporary recording stays on this device only and is deleted when you stop. It is not uploaded, saved to your account or sent for transcription. This test is not a voice conversation.",
 localTestConsent:"I agree to make a temporary local microphone test recording and have it deleted when I stop."
 };
}

export function getGabrooTranscriptReviewUiCopy(direction:"ml_to_en"|"en_to_ml"){
 if(direction==="ml_to_en")return {
  reviewTitle:"നിങ്ങളുടെ വാക്കുകൾ പരിശോധിക്കുക",
  editHint:"ശരിയായി തിരിച്ചറിയാത്ത വാക്കുകൾ തിരുത്തുക. താഴെ നിങ്ങൾ സ്ഥിരീകരിക്കുന്ന വാചകം മാത്രമേ ഗബ്രൂവിന് ലഭിക്കൂ.",
  transcriptPlaceholder:"തിരിച്ചറിഞ്ഞ വാക്കുകൾ…",
  estimateLabel:"സെഷൻ കണക്ക്",
  estimateAudio:"ഓഡിയോ",
  estimateWords:"പരിശോധിച്ച വാക്കുകൾ",
  estimateBytes:"UTF-8 ബൈറ്റുകൾ",
  estimateDisclaimer:"വാക്കുകളുടെ എണ്ണം ഏകദേശമാണ്; സേവനദാതാവിന്റെ ബില്ലിംഗ് യൂണിറ്റുകളല്ല.",
  confirmSend:"സ്ഥിരീകരിച്ച് ഗബ്രൂവിന് അയയ്ക്കുക",
  discardTranscript:"ട്രാൻസ്ക്രിപ്റ്റ് ഉപേക്ഷിക്കുക",
  recoveryTitle:"പരിശോധിച്ച ശബ്ദ സന്ദേശം വീണ്ടെടുക്കുക",
  recoveryDescription:"ഈ സന്ദേശം ഇതിനകം ട്രാൻസ്ക്രൈബ് ചെയ്ത് പരിശോധിച്ചതാണ്, പക്ഷേ അയച്ചിട്ടില്ല. പുതിയ ഓഡിയോ അപ്‌ലോഡ് ചെയ്യില്ല. മുകളിൽ ശബ്ദ സമ്മതം വീണ്ടും പ്രവർത്തനക്ഷമമാക്കി, സംരക്ഷിച്ച വാക്കുകൾ ഗബ്രൂവിന് പങ്കിടാൻ പുതിയ സമ്മതം നൽകുക.",
  retrySaved:"സ്ഥിരീകരിച്ച് സംരക്ഷിച്ച സന്ദേശം വീണ്ടും അയയ്ക്കുക",
  switchedConversation:"നിങ്ങൾ സംഭാഷണം മാറ്റിയതിനാൽ ശബ്ദ റെക്കോർഡിംഗ് ഉപേക്ഷിച്ചു. ഈ സംഭാഷണത്തിൽ വീണ്ടും റെക്കോർഡ് ചെയ്യുക.",
  backgroundInterrupted:"ആപ്പ് പശ്ചാത്തലത്തിലായപ്പോൾ റെക്കോർഡിംഗ് തടസ്സപ്പെട്ടു. താൽക്കാലിക ഓഡിയോ മായ്ച്ചു; തിരികെ വന്ന ശേഷം വീണ്ടും റെക്കോർഡ് ചെയ്യുക.",
  playbackUnavailable:"ഈ മറുപടി ഉപകരണത്തിൽ പ്ലേ ചെയ്യാനായില്ല. ടെക്സ്റ്റ്-ടു-സ്പീച്ച് ശബ്ദ ക്രമീകരണങ്ങൾ പരിശോധിക്കുക.",
  localTestComplete:"മൈക്രോഫോൺ പരിശോധന പൂർത്തിയായി. താൽക്കാലിക റെക്കോർഡിംഗ് ഉപകരണത്തിൽ നിന്ന് മായ്ച്ചു. ഓഡിയോ അപ്‌ലോഡ് ചെയ്യുകയോ ട്രാൻസ്ക്രൈബ് ചെയ്യുകയോ ചെയ്തിട്ടില്ല.",
  recordingReady:"റെക്കോർഡിംഗ് തയ്യാറാണ്. ഇത് അപ്‌ലോഡ് ചെയ്തിട്ടില്ല. തയ്യാറാകുമ്പോൾ പരിശോധിച്ച് എഴുത്താക്കുക തിരഞ്ഞെടുക്കുക.",
  recordingLessonMismatch:"ഈ റെക്കോർഡിംഗ് മറ്റൊരു പാഠവുമായി ബന്ധപ്പെട്ടതാണ്. ട്രാൻസ്ക്രൈബ് ചെയ്യുന്നതിന് മുമ്പ് അതിന്റെ യഥാർത്ഥ പാഠത്തിലേക്ക് മടങ്ങുക.",
  transcriptReady:"ട്രാൻസ്ക്രിപ്റ്റ് തയ്യാറാണ്. താഴെ പരിശോധിക്കുകയോ തിരുത്തുകയോ ചെയ്യാം. ഇതുവരെ ഗബ്രൂവിന് ഒന്നും അയച്ചിട്ടില്ല.",
  recordingInterrupted:"ശബ്ദ ട്രാൻസ്ക്രിപ്ഷൻ തടസ്സപ്പെട്ടു. ദയവായി വീണ്ടും റെക്കോർഡ് ചെയ്യുക."
 };
 return {
  reviewTitle:"Review your words",
  editHint:"Edit anything that was not recognised correctly. Gabroo will receive only the text you confirm below.",
  transcriptPlaceholder:"Your recognised words…",
  estimateLabel:"Session estimate",
  estimateAudio:"audio",
  estimateWords:"reviewed words",
  estimateBytes:"UTF-8 bytes",
  estimateDisclaimer:"Word counts are approximate and are not provider billing units.",
  confirmSend:"Confirm & send to Gabroo",
  discardTranscript:"Discard transcript",
  recoveryTitle:"Recover reviewed voice message",
  recoveryDescription:"This message was already transcribed and reviewed, but it was not sent. No new audio will be uploaded. Re-enable voice consent above, then give fresh consent to share these saved words with Gabroo.",
  retrySaved:"Confirm & retry saved message",
  switchedConversation:"Voice recording was discarded because you switched conversations. Record again in this conversation.",
  backgroundInterrupted:"Voice recording was interrupted when the app went into the background. The temporary audio was discarded; please record again when you return.",
  playbackUnavailable:"Your device could not play this reply. Check its text-to-speech voice settings.",
  localTestComplete:"Microphone test completed. The temporary recording was deleted from this device. No audio was uploaded or transcribed.",
  recordingReady:"Recording ready. It has not been uploaded. Choose Review & transcribe when you are ready.",
  recordingLessonMismatch:"This recording belongs to a different lesson context. Return to its original lesson before transcribing it.",
  transcriptReady:"Transcript ready. Review or edit it below. Nothing has been sent to Gabroo yet.",
  recordingInterrupted:"Voice transcription was interrupted. Please record again when you return."
 };
}
