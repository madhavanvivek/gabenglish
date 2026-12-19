import {isGabrooMessagePersistenceOwnerCurrent,isGabrooTranscriptionCleanupCurrent,isGabrooTranscriptionAudioRefCurrent,isGabrooTranscriptionRequestCurrent,isGabrooMessageRecoveryUpdateCurrent,isGabrooConversationActionCurrent,isGabrooVoicePermissionRequestCurrent,isGabrooLessonTransferSession,isGabrooModeAllowed,getGabrooInitialMode,canOpenGabrooConversationForLessonTransfer,isGabrooConversationContextCurrent,getGabrooLessonPromptToApply,shouldResetGabrooConversationForLessonChange,isGabrooMessageResponseCurrent,isGabrooTranscriptionOperationOwnerCurrent,shouldResetGabrooTranscriptionRecordingState,shouldReconcileGabrooTranscriptionRecordingState} from "./gabroo-initial-mode.js";
import {describe,expect,it} from "vitest";


describe("getGabrooInitialMode",()=>{
 it("prioritises role-play for lesson transfer sessions",()=>{
  expect(getGabrooInitialMode({isLessonTransfer:true,hasLessonContext:true,hasVocabularyPrompt:false})).toBe("role_play");
 });
 it("keeps lesson transfer in role-play mode even when another prompt is also present",()=>{
  expect(getGabrooInitialMode({isLessonTransfer:true,hasLessonContext:true,hasVocabularyPrompt:true})).toBe("role_play");
 });
 it("uses topic practice for ordinary lesson support",()=>{
  expect(getGabrooInitialMode({isLessonTransfer:false,hasLessonContext:true,hasVocabularyPrompt:false})).toBe("topic_practice");
 });
 it("uses vocabulary building for a standalone vocabulary prompt",()=>{
  expect(getGabrooInitialMode({isLessonTransfer:false,hasLessonContext:false,hasVocabularyPrompt:true})).toBe("vocabulary_building");
 });
 it("defaults to gentle correction for a general conversation",()=>{
  expect(getGabrooInitialMode({isLessonTransfer:false,hasLessonContext:false,hasVocabularyPrompt:false})).toBe("gentle_correction");
 });
});
describe("isGabrooLessonTransferSession",()=>{
 it("requires a valid attached lesson before treating a route as lesson transfer",()=>{
  expect(isGabrooLessonTransferSession({practiceMode:"lesson_transfer",hasLessonContext:true})).toBe(true);
  expect(isGabrooLessonTransferSession({practiceMode:"lesson_transfer",hasLessonContext:false})).toBe(false);
  expect(isGabrooLessonTransferSession({practiceMode:"revision",hasLessonContext:true})).toBe(false);
  expect(isGabrooLessonTransferSession({practiceMode:undefined,hasLessonContext:true})).toBe(false);
 });
});

describe("isGabrooModeAllowed",()=>{
 it("allows only role-play for lesson-transfer sessions",()=>{
  expect(isGabrooModeAllowed("role_play",true)).toBe(true);
  expect(isGabrooModeAllowed("gentle_correction",true)).toBe(false);
  expect(isGabrooModeAllowed("free_flow",true)).toBe(false);
 });
 it("preserves all conversation modes outside lesson transfer",()=>{
  for(const mode of ["role_play","gentle_correction","free_flow","topic_practice","vocabulary_building","confidence_practice","detailed_correction"]){
   expect(isGabrooModeAllowed(mode,false)).toBe(true);
  }
 });
});

describe("canOpenGabrooConversationForLessonTransfer",()=>{
 it("allows a lesson-transfer session to reopen a conversation from the same lesson",()=>{
  expect(canOpenGabrooConversationForLessonTransfer({isLessonTransfer:true,selectedLessonId:"lesson-a",conversationLessonId:"lesson-a"})).toBe(true);
 });
 it("rejects conversations from another lesson or without lesson context",()=>{
  expect(canOpenGabrooConversationForLessonTransfer({isLessonTransfer:true,selectedLessonId:"lesson-a",conversationLessonId:"lesson-b"})).toBe(false);
  expect(canOpenGabrooConversationForLessonTransfer({isLessonTransfer:true,selectedLessonId:"lesson-a",conversationLessonId:null})).toBe(false);
  expect(canOpenGabrooConversationForLessonTransfer({isLessonTransfer:true,selectedLessonId:undefined,conversationLessonId:"lesson-a"})).toBe(false);
 });
 it("does not restrict ordinary conversation history",()=>{
  expect(canOpenGabrooConversationForLessonTransfer({isLessonTransfer:false,selectedLessonId:"lesson-a",conversationLessonId:"lesson-b"})).toBe(true);
  expect(canOpenGabrooConversationForLessonTransfer({isLessonTransfer:false,selectedLessonId:undefined,conversationLessonId:null})).toBe(true);
 });
});


describe("isGabrooConversationContextCurrent",()=>{
 it("keeps an active conversation on its exact selected lesson",()=>{
  expect(isGabrooConversationContextCurrent({selectedLessonId:"lesson-a",conversationLessonId:"lesson-a"})).toBe(true);
  expect(isGabrooConversationContextCurrent({selectedLessonId:"lesson-b",conversationLessonId:"lesson-a"})).toBe(false);
 });
 it("allows ordinary Gabroo history to continue lesson-linked conversations",()=>{
  expect(isGabrooConversationContextCurrent({selectedLessonId:undefined,conversationLessonId:"lesson-a"})).toBe(true);
  expect(isGabrooConversationContextCurrent({selectedLessonId:undefined,conversationLessonId:null})).toBe(true);
 });
 it("rejects stale lesson conversations when another lesson is selected",()=>{
  expect(isGabrooConversationContextCurrent({selectedLessonId:"lesson-b",conversationLessonId:"lesson-a"})).toBe(false);
  expect(isGabrooConversationContextCurrent({selectedLessonId:"lesson-a",conversationLessonId:null})).toBe(false);
 });
});

describe("getGabrooLessonPromptToApply",()=>{
 it("applies the current lesson prompt after loading when no conversation is open",()=>{
  expect(getGabrooLessonPromptToApply({isLessonTransfer:true,hasActiveConversation:false,isLoading:false,lessonPrompt:"  Practise introducing yourself.  "})).toBe("Practise introducing yourself.");
 });
 it("does not replace a draft while a conversation is active or loading",()=>{
  expect(getGabrooLessonPromptToApply({isLessonTransfer:true,hasActiveConversation:true,isLoading:false,lessonPrompt:"new lesson prompt"})).toBeNull();
  expect(getGabrooLessonPromptToApply({isLessonTransfer:true,hasActiveConversation:false,isLoading:true,lessonPrompt:"new lesson prompt"})).toBeNull();
 });
 it("ignores non-lesson routes and empty prompts",()=>{
  expect(getGabrooLessonPromptToApply({isLessonTransfer:false,hasActiveConversation:false,isLoading:false,lessonPrompt:"prompt"})).toBeNull();
  expect(getGabrooLessonPromptToApply({isLessonTransfer:true,hasActiveConversation:false,isLoading:false,lessonPrompt:"   "})).toBeNull();
 });
 it("caps route prompts at 1200 characters",()=>{
  expect(getGabrooLessonPromptToApply({isLessonTransfer:true,hasActiveConversation:false,isLoading:false,lessonPrompt:"x".repeat(1400)})).toHaveLength(1200);
 });
});

describe("shouldResetGabrooConversationForLessonChange",()=>{
 it("resets a conversation attached to a different lesson",()=>{
  expect(shouldResetGabrooConversationForLessonChange({selectedLessonId:"lesson-b",activeConversationLessonId:"lesson-a"})).toBe(true);
  expect(shouldResetGabrooConversationForLessonChange({selectedLessonId:"lesson-b",activeConversationLessonId:null})).toBe(true);
 });
 it("keeps a matching lesson conversation and unscoped history",()=>{
  expect(shouldResetGabrooConversationForLessonChange({selectedLessonId:"lesson-a",activeConversationLessonId:"lesson-a"})).toBe(false);
  expect(shouldResetGabrooConversationForLessonChange({selectedLessonId:undefined,activeConversationLessonId:"lesson-a"})).toBe(false);
  expect(shouldResetGabrooConversationForLessonChange({selectedLessonId:undefined,activeConversationLessonId:null})).toBe(false);
 });
});

describe("isGabrooMessageResponseCurrent",()=>{
 it("accepts a reply only for the active conversation in the selected lesson",()=>{
  expect(isGabrooMessageResponseCurrent({selectedLessonId:"lesson-a",conversationLessonId:"lesson-a",activeConversationId:"conversation-a",responseConversationId:"conversation-a"})).toBe(true);
 });
 it("rejects a reply after lesson navigation or conversation replacement",()=>{
  expect(isGabrooMessageResponseCurrent({selectedLessonId:"lesson-b",conversationLessonId:"lesson-a",activeConversationId:"conversation-a",responseConversationId:"conversation-a"})).toBe(false);
  expect(isGabrooMessageResponseCurrent({selectedLessonId:"lesson-a",conversationLessonId:"lesson-a",activeConversationId:"conversation-b",responseConversationId:"conversation-a"})).toBe(false);
 });
 it("keeps unscoped Gabroo replies valid for the active conversation",()=>{
  expect(isGabrooMessageResponseCurrent({selectedLessonId:undefined,conversationLessonId:"lesson-a",activeConversationId:"conversation-a",responseConversationId:"conversation-a"})).toBe(true);
 });
});

describe("isGabrooVoicePermissionRequestCurrent",()=>{
 const current={requestId:3,activeRequestId:3,focusGeneration:7,activeFocusGeneration:7,screenFocused:true,appActive:true};
 it("accepts a permission result only in its original focused and active screen generation",()=>{
  expect(isGabrooVoicePermissionRequestCurrent(current)).toBe(true);
 });
 it("rejects results invalidated by a newer request, navigation, blur, or app backgrounding",()=>{
  expect(isGabrooVoicePermissionRequestCurrent({...current,activeRequestId:4})).toBe(false);
  expect(isGabrooVoicePermissionRequestCurrent({...current,activeFocusGeneration:8})).toBe(false);
  expect(isGabrooVoicePermissionRequestCurrent({...current,screenFocused:false})).toBe(false);
  expect(isGabrooVoicePermissionRequestCurrent({...current,appActive:false})).toBe(false);
 });
});


describe("isGabrooConversationActionCurrent",()=>{
 it("allows only the latest action to release the conversation write lock",()=>{
  expect(isGabrooConversationActionCurrent({requestId:8,activeRequestId:8})).toBe(true);
  expect(isGabrooConversationActionCurrent({requestId:7,activeRequestId:8})).toBe(false);
 });
 it("keeps an invalidated lesson action from releasing a newer action lock",()=>{
  const oldAction={requestId:11,activeRequestId:12};
  const newAction={requestId:12,activeRequestId:12};
  expect(isGabrooConversationActionCurrent(oldAction)).toBe(false);
  expect(isGabrooConversationActionCurrent(newAction)).toBe(true);
 });
});
describe("isGabrooMessageRecoveryUpdateCurrent",()=>{
 const current={requestId:5,activeRequestId:5,selectedLessonId:"lesson-a",conversationLessonId:"lesson-a",activeConversationId:"conversation-a",responseConversationId:"conversation-a"};
 it("allows post-cleanup UI updates for the current voice message",()=>{
  expect(isGabrooMessageRecoveryUpdateCurrent(current)).toBe(true);
 });
 it("rejects cleanup continuations after a newer action, lesson switch, or conversation switch",()=>{
  expect(isGabrooMessageRecoveryUpdateCurrent({...current,activeRequestId:6})).toBe(false);
  expect(isGabrooMessageRecoveryUpdateCurrent({...current,selectedLessonId:"lesson-b"})).toBe(false);
  expect(isGabrooMessageRecoveryUpdateCurrent({...current,activeConversationId:"conversation-b"})).toBe(false);
 });
});
describe("isGabrooMessagePersistenceOwnerCurrent",()=>{
 it("allows only the owner of the current persistence lock to release it",()=>{
  expect(isGabrooMessagePersistenceOwnerCurrent({ownerId:4,activeOwnerId:4})).toBe(true);
  expect(isGabrooMessagePersistenceOwnerCurrent({ownerId:3,activeOwnerId:4})).toBe(false);
 });
});
describe("isGabrooTranscriptionRequestCurrent",()=>{
 const current={requestId:8,activeRequestId:8,requestConversationId:"conversation-a",activeConversationId:"conversation-a",requestLessonId:"lesson-a",selectedLessonId:"lesson-a",conversationLessonId:"lesson-a",focusGeneration:3,activeFocusGeneration:3,screenFocused:true,appActive:true};
 it("accepts a transcription only in its original active lesson and conversation",()=>{
  expect(isGabrooTranscriptionRequestCurrent(current)).toBe(true);
 });
 it("rejects a stale request after lesson, conversation, focus, or app changes",()=>{
  expect(isGabrooTranscriptionRequestCurrent({...current,selectedLessonId:"lesson-b"})).toBe(false);
  expect(isGabrooTranscriptionRequestCurrent({...current,activeConversationId:"conversation-b"})).toBe(false);
  expect(isGabrooTranscriptionRequestCurrent({...current,activeFocusGeneration:4})).toBe(false);
  expect(isGabrooTranscriptionRequestCurrent({...current,appActive:false})).toBe(false);
  expect(isGabrooTranscriptionRequestCurrent({...current,activeRequestId:9})).toBe(false);
 });
});
describe("isGabrooTranscriptionAudioRefCurrent",()=>{
 it("allows a request to clear only its own audio reference",()=>{
  expect(isGabrooTranscriptionAudioRefCurrent({requestUri:"file://old.m4a",currentUri:"file://old.m4a"})).toBe(true);
  expect(isGabrooTranscriptionAudioRefCurrent({requestUri:"file://old.m4a",currentUri:"file://new.m4a"})).toBe(false);
  expect(isGabrooTranscriptionAudioRefCurrent({requestUri:"file://old.m4a",currentUri:null})).toBe(false);
 });
});
describe("isGabrooTranscriptionCleanupCurrent",()=>{
 const current={requestConversationId:"conversation-a",activeConversationId:"conversation-a",focusGeneration:2,activeFocusGeneration:2,screenFocused:true,appActive:true};
 it("allows cleanup UI updates in the original focused conversation",()=>{
  expect(isGabrooTranscriptionCleanupCurrent(current)).toBe(true);
 });
 it("rejects cleanup UI updates after conversation or focus changes",()=>{
  expect(isGabrooTranscriptionCleanupCurrent({...current,activeConversationId:"conversation-b"})).toBe(false);
  expect(isGabrooTranscriptionCleanupCurrent({...current,activeFocusGeneration:3})).toBe(false);
  expect(isGabrooTranscriptionCleanupCurrent({...current,screenFocused:false})).toBe(false);
  expect(isGabrooTranscriptionCleanupCurrent({...current,appActive:false})).toBe(false);
 });
});


describe("shouldResetGabrooTranscriptionRecordingState",()=>{
 it("resets stale UI only when no native recording, file, operation, or upload remains",()=>{
  expect(shouldResetGabrooTranscriptionRecordingState({hasRecording:false,hasAudioUri:false,operationActive:false,uploadActive:false})).toBe(true);
 });
 it("preserves state while any recording owner or upload remains active",()=>{
  expect(shouldResetGabrooTranscriptionRecordingState({hasRecording:true,hasAudioUri:false,operationActive:false,uploadActive:false})).toBe(false);
  expect(shouldResetGabrooTranscriptionRecordingState({hasRecording:false,hasAudioUri:true,operationActive:false,uploadActive:false})).toBe(false);
  expect(shouldResetGabrooTranscriptionRecordingState({hasRecording:false,hasAudioUri:false,operationActive:true,uploadActive:false})).toBe(false);
  expect(shouldResetGabrooTranscriptionRecordingState({hasRecording:false,hasAudioUri:false,operationActive:false,uploadActive:true})).toBe(false);
 });
});

describe("isGabrooTranscriptionOperationOwnerCurrent",()=>{
 it("allows only the current native operation to release the lock",()=>{
  expect(isGabrooTranscriptionOperationOwnerCurrent({ownerId:7,activeOwnerId:7})).toBe(true);
  expect(isGabrooTranscriptionOperationOwnerCurrent({ownerId:6,activeOwnerId:7})).toBe(false);
 });
});


describe("shouldReconcileGabrooTranscriptionRecordingState",()=>{
 const clear={appActive:true,screenFocused:true,hasRecording:false,hasAudioUri:false,operationActive:false,uploadActive:false};
 it("reconciles only after cleanup on the active focused screen",()=>{
  expect(shouldReconcileGabrooTranscriptionRecordingState(clear)).toBe(true);
  expect(shouldReconcileGabrooTranscriptionRecordingState({...clear,appActive:false})).toBe(false);
  expect(shouldReconcileGabrooTranscriptionRecordingState({...clear,screenFocused:false})).toBe(false);
 });
 it("waits for every native and upload owner to release",()=>{
  expect(shouldReconcileGabrooTranscriptionRecordingState({...clear,hasRecording:true})).toBe(false);
  expect(shouldReconcileGabrooTranscriptionRecordingState({...clear,hasAudioUri:true})).toBe(false);
  expect(shouldReconcileGabrooTranscriptionRecordingState({...clear,operationActive:true})).toBe(false);
  expect(shouldReconcileGabrooTranscriptionRecordingState({...clear,uploadActive:true})).toBe(false);
 });
});
