import {describe,expect,it} from "vitest";
import {normalizeExerciseCoachFocusCategory,getExerciseCoachPrompts,getExerciseCoachUiCopy,getGabrooConversationUiCopy,getGabrooEntryUiCopy,getGabrooHeaderUiCopy,getGabrooVoiceConsentUiCopy,getGabrooTranscriptReviewUiCopy,getGabrooVoiceControlsUiCopy,getGabrooProgressUiCopy} from "./exercise-coach-prompts.js";

describe("exercise coach prompts",()=>{
 it("localizes Gabroo conversation controls and styles",()=>{
  const ml=getGabrooConversationUiCopy("ml_to_en");
  const en=getGabrooConversationUiCopy("en_to_ml");
  expect(ml.conversationStyle).toContain("സംഭാഷണ");
  expect(ml.sendMessage).toContain("അയയ്ക്കുക");
  expect(ml.modeLabels.gentle_correction).toContain("തിരുത്തൽ");
  expect(en.modeLabels.gentle_correction).toBe("Gentle correction");
  expect(Object.keys(ml.modeLabels).sort()).toEqual(Object.keys(en.modeLabels).sort());
  expect(ml.conversationHint).toContain("സ്വാഭാവിക സംഭാഷണമോ");
  expect(en.conversationHint).toContain("natural chat");
 });
 it("localizes learner-facing coach stage labels and guidance",()=>{
  const ml=getExerciseCoachUiCopy("ml_to_en");
  const en=getExerciseCoachUiCopy("en_to_ml");
  expect(ml.title).toContain("ഗബ്രൂ");
  expect(ml.stages[0]).toContain("സൂചന");
  expect(ml.description).toContain("നാല് ഘട്ടങ്ങളിലൂടെ");
  expect(en.title).toContain("GABROO");
  expect(en.stages[0]).toContain("Get a hint");
  expect(ml.stages).toHaveLength(4);
  expect(en.stages).toHaveLength(4);
 });
 it("offers the four guided stages in a deliberate learning order",()=>{
  expect(getExerciseCoachPrompts("ml_to_en").map(item=>item.stage)).toEqual(["hint","reasoning","correction","independent_retry"]);
 });
 it("keeps the learner responsible for the original exercise answer",()=>{
  for(const prompt of getExerciseCoachPrompts("ml_to_en"))expect(prompt.message.toLowerCase()).toMatch(/do not|don't/);
  expect(getExerciseCoachPrompts("ml_to_en")[3]!.message).toContain("submit my own attempt");
 });
 it("provides a distinct, non-empty editable prompt at every stage",()=>{
  const prompts=getExerciseCoachPrompts("ml_to_en");
  expect(new Set(prompts.map(item=>item.message)).size).toBe(4);
  for(const prompt of prompts){expect(prompt.label.length).toBeGreaterThan(0);expect(prompt.message.length).toBeGreaterThan(30);}
 });
 it("keeps Malayalam support and English practice distinct for Malayalam-speaking English learners",()=>{
  const prompts=getExerciseCoachPrompts("ml_to_en");
  expect(prompts.every(item=>item.message.includes("in Malayalam"))).toBe(true);
  expect(prompts.every(item=>item.message.includes("in English"))).toBe(true);
 });
 it("uses English support and Malayalam script for English-speaking Malayalam learners",()=>{
  const prompts=getExerciseCoachPrompts("en_to_ml");
  expect(prompts.every(item=>item.message.includes("in English"))).toBe(true);
  expect(prompts.every(item=>item.message.includes("Malayalam in its native script"))).toBe(true);
  expect(prompts.every(item=>item.message.includes("in Malayalam"))).toBe(true);
 });
 it("sets a concise feedback loop after the learner shares an attempt",()=>{
  for(const direction of ["ml_to_en","en_to_ml"] as const){
   for(const prompt of getExerciseCoachPrompts(direction)){
    expect(prompt.message).toContain("one specific thing I did well");
    expect(prompt.message).toContain("at most one important correction");
    expect(prompt.message).toContain("exactly one simple, open follow-up question");
    expect(prompt.message).toContain("Do not invent errors");
    expect(prompt.message).toMatch(/(?:do not reveal|do not give|never reveal|do not provide)[^.!?]*answer/i);
   }
  }
 });
 it("allows positive feedback without manufacturing a correction",()=>{
  const prompts=getExerciseCoachPrompts("ml_to_en");
  expect(prompts.every(item=>item.message.includes("If my attempt is already clear and correct"))).toBe(true);
 });

 it("does not let the hint stage correct or reveal an answer before an attempt",()=>{
  const hint=getExerciseCoachPrompts("ml_to_en").find(item=>item.stage==="hint")!;
  expect(hint.message).toContain("give only one small clue and one guiding question");
  expect(hint.message).toContain("Do not provide a sample answer, rewrite, or correction yet");
 });
 it("keeps reasoning unfinished until the learner has explained their thinking",()=>{
  const reasoning=getExerciseCoachPrompts("en_to_ml").find(item=>item.stage==="reasoning")!;
  expect(reasoning.message).toContain("listen and ask only one clarifying question at a time");
  expect(reasoning.message).toContain("Do not judge or correct an unfinished explanation");
 });
 it("uses a different example for teaching without disclosing the exercise answer",()=>{
  const correction=getExerciseCoachPrompts("ml_to_en").find(item=>item.stage==="correction")!;
  expect(correction.message).toContain("Teach the principle with a different example");
  expect(correction.message).toContain("not the original exercise's answer");
 });

 it("handles natural Malayalam-English code-switching without treating it as an error",()=>{
  for(const direction of ["ml_to_en","en_to_ml"] as const){
   for(const prompt of getExerciseCoachPrompts(direction)){
    expect(prompt.message).toContain("naturally mix Malayalam and English");
    expect(prompt.message).toContain("do not treat ordinary code-switching as an error");
    expect(prompt.message).toContain("Correct only mistakes relevant to the language I am practising");
    expect(prompt.message).toContain("preserve natural expressions in the other language");
   }
  }
 });


 it("localizes Gabroo entry screen descriptions and actions for Malayalam learners",()=>{
  const ml=getGabrooEntryUiCopy("ml_to_en");
  expect(ml.intro).toContain("പരിശീലിക്കാൻ");
  expect(ml.transferDescription).toContain("പുതിയൊരു");
  expect(ml.exerciseEyebrow).toContain("വ്യായാമ");
  expect(ml.exerciseTitle).toContain("വ്യായാമം");
  expect(ml.exerciseEntryDescription).toContain("ഉത്തരം സ്വയം");
  expect(ml.lessonEyebrow).toContain("പാഠ");
  expect(ml.lessonTitle).toContain("ഗബ്രൂവിനൊപ്പം");
  expect(ml.lessonSupportContextNotice).toContain("പശ്ചാത്തലമാകും");
  expect(ml.returnToExercise).toContain("വ്യായാമത്തിലേക്ക്");
  expect(ml.revisionEyebrow).toContain("ആവർത്തന");
  expect(ml.revisionTitle).toContain("ഗബ്രൂവിനൊപ്പം");
  expect(ml.revisionDescription).toContain("ഒരു ചെറിയ സൂചന");
  expect(ml.lessonContextNotice).toContain("സ്വയം അയയ്ക്കുന്നതല്ല");
  expect(ml.startConversation).toContain("സംഭാഷണം");
  expect(ml.savedConversations).toContain("സംഭാഷണങ്ങൾ");
  expect(ml.lessonTransferWrongConversation).toContain("ഈ പാഠത്തിൽ");
  expect(ml.lessonChangedWhileLoading).toContain("തിരഞ്ഞെടുത്ത പാഠം");
  expect(ml.lessonTransferRolePlayOnly).toContain("റോൾ-പ്ലേ");
  expect(ml.lessonContextBeforeSending).toContain("പാഠത്തിലേക്ക്");
  expect(ml.lessonContextBeforeDeleting).toContain("ഇല്ലാതാക്കുന്നതിന്");
  expect(ml.pendingMessageWrongLesson).toContain("സുരക്ഷിതമായി");
  expect(ml.recoveredVoiceNeedsConsent).toContain("ട്രാൻസ്ക്രിപ്ഷൻ");
  expect(ml.pendingMessageNeedsReview).toContain("അയയ്ക്കുക അമർത്തുക");
  expect(ml.pendingRecoveryFailed).toContain("സുരക്ഷിതമായി");
  expect(ml.secureRecoveryUnavailable).toContain("വീണ്ടും ലോഡ്");
  expect(ml.lessonChangedWhileReplying).toContain("യഥാർത്ഥ പാഠത്തിലേക്ക്");
  expect(ml.conversationChangedWhileReplying).toContain("അയയ്ക്കാത്ത സന്ദേശം");
  expect(ml.voiceTranscriptRetryOnly).toContain("ശബ്ദ ട്രാൻസ്ക്രിപ്റ്റ്");
  expect(ml.previousMessageAwaitingConfirmation).toContain("സ്ഥിരീകരണം");
  expect(ml.pendingMessageSaveFailed).toContain("അയച്ചിട്ടില്ല");
  expect(ml.transcriptWrongLesson).toContain("യഥാർത്ഥ പാഠത്തിലേക്ക്");
  expect(ml.recoveryCopyClearFailed).toContain("വീണ്ടെടുക്കൽ പകർപ്പ്");
  expect(ml.conversationServiceUnavailable).toContain("സബ്‌സ്‌ക്രിപ്ഷനിലും");
  expect(ml.conversationLoadFailed).toContain("വീണ്ടും ശ്രമിക്കുക");
  expect(ml.conversationOpenFailed).toContain("തുറക്കാനായില്ല");
  expect(ml.conversationModeUpdateFailed).toContain("സംഭാഷണ രീതി");
  expect(ml.conversationConflictReloadFailed).toContain("വീണ്ടും ലോഡ്");
  expect(ml.gabrooReplyUnavailable).toContain("സുരക്ഷിതമായി");
  expect(ml.messageSendFailed).toContain("അയയ്ക്കാനായില്ല");
  expect(ml.savedConversationExchanges).toBe("മറുപടികൾ");
  expect(ml.dateLocale).toBe("ml-IN");
 });
 it("keeps the English Gabroo entry screen copy for Malayalam learners studying Malayalam",()=>{
  const ml=getGabrooEntryUiCopy("ml_to_en");
  const en=getGabrooEntryUiCopy("en_to_ml");
  expect(en.intro).toContain("Talk about any topic");
  expect(en.startConversation).toBe("Start a conversation");
  expect(en.exerciseEyebrow).toBe("EXERCISE PRACTICE");
  expect(en.exerciseTitle).toBe("Work through the exercise together");
  expect(en.exerciseEntryDescription).toContain("submit it in the lesson exercise");
  expect(en.lessonEyebrow).toBe("LESSON SUPPORT");
  expect(en.lessonTitle).toBe("Explore this lesson with Gabroo");
  expect(en.lessonSupportContextNotice).toContain("conversation context");
  expect(en.returnToExercise).toContain("independent retry");
  expect(en.revisionEyebrow).toBe("REVISION PRACTICE");
  expect(en.revisionTitle).toBe("Build confidence with a fresh retry");
  expect(en.revisionDescription).toContain("Tell Gabroo which part felt difficult");
  expect(en.lessonContextNotice).toContain("not sent automatically");
  expect(en.emptyConversations).toContain("saved conversations");
  expect(en.lessonTransferWrongConversation).toContain("same lesson");
  expect(en.lessonChangedWhileLoading).toContain("original lesson");
  expect(en.lessonTransferRolePlayOnly).toContain("Role-play");
  expect(en.lessonContextBeforeSending).toContain("sending another message");
  expect(en.lessonContextBeforeDeleting).toContain("deleting it");
  expect(en.pendingMessageWrongLesson).toContain("safely stored");
  expect(en.recoveredVoiceNeedsConsent).toContain("not sent automatically");
  expect(en.pendingMessageNeedsReview).toContain("duplicate turns");
  expect(en.pendingRecoveryFailed).toContain("securely stored");
  expect(en.secureRecoveryUnavailable).toContain("Reload Gabroo");
  expect(en.lessonChangedWhileReplying).toContain("original lesson");
  expect(en.conversationChangedWhileReplying).toContain("unsent message");
  expect(en.voiceTranscriptRetryOnly).toContain("voice transcript");
  expect(en.previousMessageAwaitingConfirmation).toContain("awaiting confirmation");
  expect(en.pendingMessageSaveFailed).toContain("has not been sent");
  expect(en.transcriptWrongLesson).toContain("original lesson");
  expect(en.recoveryCopyClearFailed).toContain("secure recovery copy");
  expect(en.conversationServiceUnavailable).toContain("subscription and account");
  expect(en.conversationLoadFailed).toContain("Check your connection");
  expect(en.conversationOpenFailed).toContain("open this conversation");
  expect(en.conversationModeUpdateFailed).toContain("conversation mode");
  expect(en.conversationConflictReloadFailed).toContain("Reload the conversation");
  expect(en.gabrooReplyUnavailable).toContain("saved securely");
  expect(en.messageSendFailed).toContain("send your message");
  expect(Object.keys(ml).sort()).toEqual(Object.keys(en).sort());
  expect(en.savedConversationExchanges).toBe("exchanges");
  expect(en.dateLocale).toBe("en-IN");
 });


 it("localizes Gabroo header, subscription and speaker labels",()=>{
  const ml=getGabrooHeaderUiCopy("ml_to_en");
  expect(ml.subtitle).toContain("ഇംഗ്ലീഷ്");
  expect(ml.subscriptionDescription).toContain("സബ്‌സ്‌ക്രിപ്ഷൻ");
  expect(ml.userSpeaker).toBe("നിങ്ങൾ");
  expect(ml.gabrooSpeaker).toBe("ഗബ്രൂ");
 });
 it("keeps English header and subscription copy for the reverse direction",()=>{
  const en=getGabrooHeaderUiCopy("en_to_ml");
  expect(en.subtitle).toContain("Malayalam");
  expect(en.accountLink).toBe("Go to your account");
  expect(en.userSpeaker).toBe("YOU");
 });


 it("keeps microphone permission, transcription upload and local test consent distinct",()=>{
  const copy=getGabrooVoiceConsentUiCopy("ml_to_en");
  expect(copy.permissionIntro).toContain("വേറിട്ട");
  expect(copy.transcriptionDescription).toContain("15 സെക്കൻഡ്");
  expect(copy.transcriptionDescription).toContain("സ്ഥിരീകരിക്കുന്നതുവരെ");
  expect(copy.localTestDescription).toContain("അപ്‌ലോഡ്");
  expect(copy.permissionConsent).not.toBe(copy.localTestConsent);
 });
 it("preserves English voice consent copy for the reverse direction",()=>{
  const copy=getGabrooVoiceConsentUiCopy("en_to_ml");
  expect(copy.permissionConsent).toContain("microphone permission");
  expect(copy.transcriptionDescription).toContain("Review & transcribe");
  expect(copy.localTestDescription).toContain("not uploaded");
 });


 it("localizes Gabroo voice controls and consent actions in both directions",()=>{
  const ml=getGabrooVoiceControlsUiCopy("ml_to_en");
  const en=getGabrooVoiceControlsUiCopy("en_to_ml");
  expect(ml.playbackSpeed).toContain("വേഗം");
  expect(ml.reviewTranscribe).toContain("പരിശോധിച്ച്");
  expect(ml.reviewedTranscriptConsent).toContain("സമ്മതിക്കുന്നു");
  expect(ml.discardRecording).toContain("ഉപേക്ഷിക്കുക");
  expect(ml.stopAndDeleteRecording).toContain("മായ്ക്കുക");
  expect(ml.startLocalMicrophoneTest).toContain("മൈക്രോഫോൺ");
  expect(ml.continueMicrophonePermission).toContain("അനുമതിയിലേക്ക്");
  expect(ml.reviewedTranscriptRenewConsent).toContain("വീണ്ടും");
  expect(ml.playbackStopFailed).toContain("നിർത്താനായില്ല");
  expect(ml.malayalamVoiceMissing).toContain("മലയാളം");
  expect(en.playbackSpeed).toBe("Speech speed");
  expect(en.reviewTranscribe).toBe("Review & transcribe");
  expect(en.reviewedTranscriptConsent).toContain("I consent");
  expect(en.discardRecording).toBe("Discard recording");
  expect(en.stopAndDeleteRecording).toBe("Stop & delete recording");
  expect(en.startLocalMicrophoneTest).toBe("Start local microphone test");
  expect(en.continueMicrophonePermission).toBe("Continue to microphone permission");
  expect(en.reviewedTranscriptRenewConsent).toContain("renewed consent");
  expect(en.playbackStopFailed).toContain("could not stop");
  expect(en.malayalamVoiceMissing).toContain("Malayalam device voice");
  expect(Object.keys(ml).sort()).toEqual(Object.keys(en).sort());
 });

 it("localizes transcript review and recovery without weakening confirmation",()=>{
  const copy=getGabrooTranscriptReviewUiCopy("ml_to_en");
  expect(copy.editHint).toContain("നിങ്ങൾ സ്ഥിരീകരിക്കുന്ന");
  expect(copy.recoveryDescription).toContain("പുതിയ ഓഡിയോ അപ്‌ലോഡ് ചെയ്യില്ല");
  expect(copy.confirmSend).toContain("സ്ഥിരീകരിച്ച്");
  expect(copy.discardTranscript).toContain("ഉപേക്ഷിക്കുക");
  expect(copy.recordingReady).toContain("അപ്‌ലോഡ്");
  expect(copy.recordingLessonMismatch).toContain("പാഠത്തിലേക്ക്");
  expect(copy.transcriptReady).toContain("ഒന്നും അയച്ചിട്ടില്ല");
  expect(copy.recordingInterrupted).toContain("വീണ്ടും റെക്കോർഡ്");
  expect(Object.keys(copy).sort()).toEqual(Object.keys(getGabrooTranscriptReviewUiCopy("en_to_ml")).sort());
 });
 it("keeps English transcript review copy for English-to-Malayalam learners",()=>{
  const copy=getGabrooTranscriptReviewUiCopy("en_to_ml");
  expect(copy.editHint).toContain("only the text you confirm");
  expect(copy.recoveryDescription).toContain("No new audio");
  expect(copy.retrySaved).toBe("Confirm & retry saved message");
  expect(copy.recordingReady).toContain("not been uploaded");
  expect(copy.recordingLessonMismatch).toContain("original lesson");
  expect(copy.transcriptReady).toContain("Nothing has been sent");
  expect(copy.recordingInterrupted).toContain("record again");
 });
 it("keeps Gabroo revision coaching focused on the learner's latest feedback category",()=>{
  const ml=getExerciseCoachPrompts("ml_to_en","grammar");
  const en=getExerciseCoachPrompts("en_to_ml","word_order");
  expect(ml.every(item=>item.message.includes("വ്യാകരണത്തിൽ മാത്രം ശ്രദ്ധിക്കൂ"))).toBe(true);
  expect(en.every(item=>item.message.includes("focus on natural word order only"))).toBe(true);
  expect(ml.every(item=>item.message.includes("എന്റെ സ്വന്തം ശ്രമം ആദ്യം ചോദിക്കൂ"))).toBe(true);
  expect(en.every(item=>item.message.includes("Ask me to share my own attempt first"))).toBe(true);
 });
 it("rejects unknown revision focus values from route parameters",()=>{
  expect(normalizeExerciseCoachFocusCategory("vocabulary")).toBe("vocabulary");
  expect(normalizeExerciseCoachFocusCategory("unknown")).toBeUndefined();
  expect(normalizeExerciseCoachFocusCategory(undefined)).toBeUndefined();
 });
 it("localizes Gabroo progress panel headings and learner-safety notes",()=>{
  const ml=getGabrooProgressUiCopy("ml_to_en");
  const en=getGabrooProgressUiCopy("en_to_ml");
  expect(ml.devicePlaybackTitle).toContain("ശബ്ദ പ്ലേബാക്ക്");
  expect(ml.voiceUsageTitle).toContain("ശബ്ദ ഉപയോഗം");
  expect(ml.learnerWordsTitle).toContain("നിങ്ങളുടെ വാക്കുകൾ");
  expect(ml.tryWithGabroo).toContain("ഗബ്രൂവിനൊപ്പം");
  expect(ml.detectedUseDisclaimer).toContain("തെളിയിക്കുന്നില്ല");
  expect(ml.detected).toBe("കണ്ടെത്തി");
  expect(ml.notYetDetected).toContain("ഇതുവരെ");
  expect(ml.progressUnavailable).toContain("ലഭ്യമല്ല");
  expect(ml.playbackDisclaimer).toContain("ബില്ലിംഗ്");
  expect(en.detected).toBe("Detected");
  expect(en.voiceUsageDisclaimer).toContain("approximate");
  expect(en.devicePlaybackTitle).toContain("DEVICE PLAYBACK");
  expect(en.previousChallengesTitle).toBe("PREVIOUS WORD CHALLENGES");
  expect(en.editableDraftNotice).toContain("review it before sending");
  expect(ml.dateLocale).toBe("ml-IN");
  expect(en.dateLocale).toBe("en-IN");
  expect(ml.insightTrySavedWords).toContain("സംരക്ഷിച്ച വാക്കുകൾ");
  expect(en.insightTrySavedWords).toContain("saved words");
  expect(ml.insightSentenceBuilding).toContain("വാക്യ");
  expect(en.insightNaturalContext).toBe("natural context");
  expect(Object.keys(ml).sort()).toEqual(Object.keys(en).sort());
 });

});

