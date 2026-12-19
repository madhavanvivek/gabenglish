export type GabrooInitialMode="role_play"|"topic_practice"|"vocabulary_building"|"gentle_correction";

/** A lesson-transfer session is a role-play, even though it is attached to a lesson. */
export function getGabrooInitialMode(input:{
 isLessonTransfer:boolean;
 hasLessonContext:boolean;
 hasVocabularyPrompt:boolean;
}):GabrooInitialMode{
 if(input.isLessonTransfer)return "role_play";
 if(input.hasLessonContext)return "topic_practice";
 if(input.hasVocabularyPrompt)return "vocabulary_building";
 return "gentle_correction";
}

/** Ignore stale lesson-transfer route hints when no valid lesson is attached. */
export function isGabrooLessonTransferSession(input:{practiceMode:string|undefined;hasLessonContext:boolean}):boolean{
 return input.practiceMode==="lesson_transfer"&&input.hasLessonContext;
}

/** Keep lesson-transfer sessions in role-play so the learner gets the promised one-turn-at-a-time scene. */
export function isGabrooModeAllowed(mode:string,isLessonTransfer:boolean):boolean{
 return !isLessonTransfer||mode==="role_play";
}

/** A lesson-transfer route may only resume a conversation anchored to that exact lesson. */
export function canOpenGabrooConversationForLessonTransfer(input:{
 isLessonTransfer:boolean;
 selectedLessonId:string|undefined;
 conversationLessonId:string|null|undefined;
}):boolean{
 if(!input.isLessonTransfer)return true;
 return Boolean(input.selectedLessonId&&input.conversationLessonId===input.selectedLessonId);
}

/** Active screens must keep the exact lesson context they were opened with. */
export function isGabrooConversationContextCurrent(input:{selectedLessonId:string|undefined;conversationLessonId:string|null|undefined}):boolean{
 // The unscoped Gabroo history route may continue any conversation. Once a
 // lesson is selected, keep the conversation bound to that exact lesson.
 if(input.selectedLessonId===undefined)return true;
 return input.conversationLessonId===input.selectedLessonId;
}

/** Re-apply a lesson handoff prompt when route params change before a conversation is opened. */
export function getGabrooLessonPromptToApply(input:{isLessonTransfer:boolean;hasActiveConversation:boolean;isLoading:boolean;lessonPrompt:string}):string|null{
 if(!input.isLessonTransfer||input.hasActiveConversation||input.isLoading)return null;
 const prompt=input.lessonPrompt.trim();
 return prompt?prompt.slice(0,1200):null;
}

/** Clear a stale conversation when navigating directly from one lesson to another. */
export function shouldResetGabrooConversationForLessonChange(input:{selectedLessonId:string|undefined;activeConversationLessonId:string|null|undefined}):boolean{
 return input.selectedLessonId!==undefined&&input.activeConversationLessonId!==input.selectedLessonId;
}

/** A message reply may update the screen only while its original conversation and lesson remain active. */
export function isGabrooMessageResponseCurrent(input:{selectedLessonId:string|undefined;conversationLessonId:string|null|undefined;activeConversationId:string|null|undefined;responseConversationId:string}):boolean{
 return input.activeConversationId===input.responseConversationId&&isGabrooConversationContextCurrent({selectedLessonId:input.selectedLessonId,conversationLessonId:input.conversationLessonId});
}

/** A native microphone permission result is usable only in the same focused, active screen generation. */
export function isGabrooVoicePermissionRequestCurrent(input:{requestId:number;activeRequestId:number;focusGeneration:number;activeFocusGeneration:number;screenFocused:boolean;appActive:boolean}):boolean{
 return input.requestId===input.activeRequestId&&input.focusGeneration===input.activeFocusGeneration&&input.screenFocused&&input.appActive;
}
/** Only the newest conversation action may release the shared write lock. */
export function isGabrooConversationActionCurrent(input:{requestId:number;activeRequestId:number}):boolean{
 return input.requestId===input.activeRequestId;
}
/** A voice-message cleanup continuation may update the screen only while its original action and conversation remain active. */
export function isGabrooMessageRecoveryUpdateCurrent(input:{
 requestId:number;
 activeRequestId:number;
 selectedLessonId:string|undefined;
 conversationLessonId:string|null|undefined;
 activeConversationId:string|null|undefined;
 responseConversationId:string;
}):boolean{
 return input.requestId===input.activeRequestId&&isGabrooMessageResponseCurrent({
  selectedLessonId:input.selectedLessonId,
  conversationLessonId:input.conversationLessonId,
  activeConversationId:input.activeConversationId,
  responseConversationId:input.responseConversationId,
 });
}
/** A message persistence lock may be released only by the request that acquired it. */
export function isGabrooMessagePersistenceOwnerCurrent(input:{ownerId:number;activeOwnerId:number}):boolean{
 return input.ownerId===input.activeOwnerId;
}
/** A transcription receipt may be attached only to the lesson/conversation that requested it. */
export function isGabrooTranscriptionRequestCurrent(input:{
 requestId:number;
 activeRequestId:number;
 requestConversationId:string;
 activeConversationId:string|null|undefined;
 requestLessonId:string|undefined;
 selectedLessonId:string|undefined;
 conversationLessonId:string|null|undefined;
 focusGeneration:number;
 activeFocusGeneration:number;
 screenFocused:boolean;
 appActive:boolean;
}):boolean{
 return input.requestId===input.activeRequestId
  &&input.requestConversationId===input.activeConversationId
  &&input.requestLessonId===input.selectedLessonId
  &&input.focusGeneration===input.activeFocusGeneration
  &&input.screenFocused
  &&input.appActive
  &&isGabrooConversationContextCurrent({selectedLessonId:input.selectedLessonId,conversationLessonId:input.conversationLessonId});
}
/** A stale transcription request must not clear a newer recording's shared file reference. */
export function isGabrooTranscriptionAudioRefCurrent(input:{requestUri:string;currentUri:string|null}):boolean{
 return input.requestUri===input.currentUri;
}
/** Async cleanup may update voice UI only in the conversation and focus that initiated it. */
export function isGabrooTranscriptionCleanupCurrent(input:{
 requestConversationId:string|null;
 activeConversationId:string|null|undefined;
 focusGeneration:number;
 activeFocusGeneration:number;
 screenFocused:boolean;
 appActive:boolean;
}):boolean{
 return input.requestConversationId===input.activeConversationId
  &&input.focusGeneration===input.activeFocusGeneration
  &&input.screenFocused
  &&input.appActive;
}

/** Only the current native transcription operation may release its shared lock. */
export function isGabrooTranscriptionOperationOwnerCurrent(input:{ownerId:number;activeOwnerId:number}):boolean{
 return input.ownerId===input.activeOwnerId;
}


/** Resume may clear a stale recording indicator only after every native/upload owner is gone. */
export function shouldResetGabrooTranscriptionRecordingState(input:{
 hasRecording:boolean;
 hasAudioUri:boolean;
 operationActive:boolean;
 uploadActive:boolean;
}):boolean{
 return !input.hasRecording&&!input.hasAudioUri&&!input.operationActive&&!input.uploadActive;
}

/** UI reconciliation is safe only on the active, focused screen after all owners release. */
export function shouldReconcileGabrooTranscriptionRecordingState(input:{
 appActive:boolean;
 screenFocused:boolean;
 hasRecording:boolean;
 hasAudioUri:boolean;
 operationActive:boolean;
 uploadActive:boolean;
}):boolean{
 return input.appActive&&input.screenFocused&&shouldResetGabrooTranscriptionRecordingState(input);
}
