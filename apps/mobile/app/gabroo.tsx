import {useCallback,useEffect,useRef,useState} from "react";
import * as Speech from "expo-speech";
import {clearPendingGabrooMessage,isPendingGabrooVoiceMessage,readPendingGabrooMessage,shouldShowPendingGabrooVoiceRecovery,savePendingGabrooMessage,type PendingGabrooMessage} from "../src/gabroo-pending-message";
import {Audio} from "expo-av";
import * as FileSystem from "expo-file-system";
import {confirmGabrooTranscript,GABROO_LOCAL_CAPTURE_MAX_MS,playGabrooSpeechSegments,splitGabrooSpeechText,transitionGabrooVoiceSession,type GabrooVoiceSessionState,type GabrooTranscript} from "@gabenglish/contracts";
import {Link,useFocusEffect,useLocalSearchParams} from "expo-router";
import {ActivityIndicator,AppState,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {colors} from "../src/theme";
import {formatGabrooRecordingDuration,measureGabrooSpeechText} from "../src/gabroo-speech-usage";
import {addGabrooPlaybackSegment,emptyGabrooPlaybackUsage,type GabrooPlaybackSegmentOutcome,type GabrooPlaybackUsage} from "../src/gabroo-playback-usage";
import {addGabrooLearnerSpeechTurn,emptyGabrooLearnerSpeechUsage,estimateGabrooConversationSpeech,type GabrooLearnerSpeechUsage} from "../src/gabroo-session-usage";
import {adjustGabrooSpeechRate,getGabrooCompanionCopy,getGabrooConversationStarterCopy,getGabrooAdaptiveSentencePrompt,getGabrooCorrectionPrompts,getGabrooSpeakingHistoryCopy,getGabrooVoiceUnavailableCopy,resolveLearningDirection,type GabenglishLearningDirection} from "../src/learner-settings";
import {getDailySpeakingPrompt} from "../src/daily-speaking-prompt";
import {getStageOneSentenceBuildingExercises} from "../src/stage-one-sentence-exercises";
import {getSentenceBuildingSupportPrompt,type SentenceBuildingSupportChoice} from "../src/sentence-building-support";
import {getEvidenceBasedSentenceReviewPrompt} from "../src/evidence-based-sentence-review";
import {buildGabrooReviewExamplePrompt,getGabrooEnglishReviewExamples} from "../src/gabroo-english-review-examples";
import {buildGabrooContextualConversationPrompt,getGabrooContextualConversations} from "../src/gabroo-contextual-conversations";
import {buildGabrooConversationNextStepPrompt,getGabrooConversationNextStepOptions} from "../src/gabroo-conversation-progression";
import {buildGabrooConversationStagePrompt,getGabrooConversationStageGuides} from "../src/gabroo-conversation-stages";
import {buildGabrooListenSpeakPrompt,getGabrooListenSpeakExercises} from "../src/gabroo-listen-speak-loop";
import {getGabrooDeviceVoiceDiagnostic,selectGabrooDeviceVoice} from "../src/gabroo-device-voice";
import {isGabrooSpeakingHistoryRequestCurrent,mergeGabrooSpeakingHistoryPageForRequest,mergeGabrooSpeakingHistoryPages} from "../src/gabroo-speaking-history";
import {BrandMark} from "../src/ui";
import {getExerciseCoachPrompts} from "../src/exercise-coach-prompts";
import {createVocabularyPracticePrompt} from "../src/vocabulary-practice-prompt";
import {getLessonTransferScenarios} from "../src/lesson-transfer-scenarios";
import {canOpenGabrooConversationForLessonTransfer,getGabrooInitialMode,getGabrooLessonPromptToApply,shouldResetGabrooConversationForLessonChange,isGabrooConversationActionCurrent,isGabrooMessagePersistenceOwnerCurrent,isGabrooTranscriptionCleanupCurrent,isGabrooTranscriptionAudioRefCurrent,isGabrooTranscriptionRequestCurrent,isGabrooTranscriptionOperationOwnerCurrent,shouldReconcileGabrooTranscriptionRecordingState,isGabrooMessageRecoveryUpdateCurrent,isGabrooMessageResponseCurrent,isGabrooConversationContextCurrent,isGabrooLessonTransferSession,isGabrooModeAllowed,isGabrooVoicePermissionRequestCurrent} from "../src/gabroo-initial-mode";
import {buildVocabularyChallengeInsight} from "../src/vocabulary-challenge-insights";
import {AuthApiError,createGabrooConversation,deleteGabrooConversation,getGabrooConversation,getGabrooRecognitionStatus,recognizeGabrooAudio,getLearnerMe,getLearnerVocabularyStats,getLearnerVocabularyChallengeReport,getLearnerVocabularyChallengeHistory,registerLearnerVocabularyChallenge,getLearningProgressOverview,getSubscriptionStatus,listGabrooConversations,sendGabrooMessage,type GabrooConversation,type GabrooConversationMessage,type GabrooSpeakingActivity,type GabrooConversationMode,type GabrooRecognitionStatus,type SubscriptionStatus,updateGabrooConversation,updateLearnerPreferences} from "../src/auth-api";

function createGabrooMessageRequestId(){return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==="x"?r:(r&3|8)).toString(16);});}
const conversationModes:{value:GabrooConversationMode;label:string}[]=[{value:"free_flow",label:"Free flow"},{value:"gentle_correction",label:"Gentle correction"},{value:"detailed_correction",label:"Detailed correction"},{value:"topic_practice",label:"Topic practice"},{value:"role_play",label:"Role-play"},{value:"vocabulary_building",label:"Vocabulary"},{value:"confidence_practice",label:"Confidence"}];


export default function GabrooScreen(){
 const {lessonId,exerciseId,practiceMode,lessonPrompt,vocabularyTerm,vocabularyMeaning,vocabularyExample,vocabularyDirection,vocabularyRating,vocabularySignal,vocabularyFocus,vocabularyChallengePrompt,vocabularyChallengeItemIds}=useLocalSearchParams<{lessonId?:string;exerciseId?:string;practiceMode?:string;lessonPrompt?:string;vocabularyTerm?:string;vocabularyMeaning?:string;vocabularyExample?:string;vocabularyDirection?:string;vocabularyRating?:string;vocabularySignal?:string;vocabularyFocus?:string;vocabularyChallengePrompt?:string;vocabularyChallengeItemIds?:string}>();
 const isRevisionSession=practiceMode==="revision";
 const currentLessonId=typeof lessonId==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(lessonId)?lessonId:undefined;
 // Update during render so async completions cannot reattach an old lesson
 // conversation in the render-to-effect window after route parameters change.
 const currentLessonIdRef=useRef<string|undefined>(currentLessonId);
 currentLessonIdRef.current=currentLessonId;
 const isLessonTransfer=isGabrooLessonTransferSession({practiceMode,hasLessonContext:!!currentLessonId});
 const currentExerciseId=currentLessonId&&typeof exerciseId==="string"&&/^[a-z0-9_-]{1,64}$/i.test(exerciseId)?exerciseId:undefined;
 const vocabularyPracticePrompt=createVocabularyPracticePrompt({direction:vocabularyDirection==="en_to_ml"?"en_to_ml":"ml_to_en",term:typeof vocabularyTerm==="string"?vocabularyTerm:undefined,meaning:typeof vocabularyMeaning==="string"?vocabularyMeaning:undefined,example:typeof vocabularyExample==="string"?vocabularyExample:undefined,latestRating:vocabularyRating==="again"||vocabularyRating==="hard"||vocabularyRating==="good"||vocabularyRating==="easy"?vocabularyRating:null,recallSignal:vocabularySignal==="insufficient_history"||vocabularySignal==="needs_revisit"||vocabularySignal==="early_practice"||vocabularySignal==="effortful_recall"||vocabularySignal==="recalled_after_interval"?vocabularySignal:undefined,recurringFocus:typeof vocabularyFocus==="string"?vocabularyFocus.split(","):[]});
 const initialVocabularyChallenge=typeof vocabularyChallengePrompt==="string"?vocabularyChallengePrompt.slice(0,6000):"";
 const initialLessonPrompt=typeof lessonPrompt==="string"?lessonPrompt.trim().slice(0,1200):"";
 const challengeItemIds=typeof vocabularyChallengeItemIds==="string"?[...new Set(vocabularyChallengeItemIds.split(",").filter(id=>/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)))].slice(0,3):[];
 const [subscription,setSubscription]=useState<SubscriptionStatus|null>(null);
 const [recognitionStatus,setRecognitionStatus]=useState<GabrooRecognitionStatus|null>(null);
 const [conversations,setConversations]=useState<GabrooConversation[]>([]);
 const [active,setActive]=useState<GabrooConversation|null>(null);
 const [messages,setMessages]=useState<GabrooConversationMessage[]>([]);
 const [speakingActivity,setSpeakingActivity]=useState<GabrooSpeakingActivity|null>(null);
 const [speakingHistoryLoading,setSpeakingHistoryLoading]=useState(false);
 const [challengeProgress,setChallengeProgress]=useState<Awaited<ReturnType<typeof getLearnerVocabularyChallengeReport>>|null>(null);
 const [challengeHistory,setChallengeHistory]=useState<Awaited<ReturnType<typeof getLearnerVocabularyChallengeHistory>>["sessions"]>([]);
 const [challengeHistoryError,setChallengeHistoryError]=useState("");
 const [challengeProgressError,setChallengeProgressError]=useState("");
 const challengeProgressConversationIdRef=useRef<string|null>(null);
 const [selectedLessonTransferScenarioId,setSelectedLessonTransferScenarioId]=useState<"lesson_focus"|"home"|"work_study"|"shopping"|"travel"|"restaurant">("lesson_focus");
 const [draft,setDraft]=useState(initialVocabularyChallenge||initialLessonPrompt||vocabularyPracticePrompt||(isLessonTransfer?getLessonTransferScenarios("ml_to_en")[0]?.prompt??"":""));
 const [mode,setMode]=useState<GabrooConversationMode>(getGabrooInitialMode({isLessonTransfer,hasLessonContext:!!currentLessonId,hasVocabularyPrompt:!!(initialVocabularyChallenge||vocabularyPracticePrompt)}));
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [speechRate,setSpeechRate]=useState(1);
 const [learningDirection,setLearningDirection]=useState<GabenglishLearningDirection>("ml_to_en");
 useEffect(()=>{if(isLessonTransfer&&!active&&!initialLessonPrompt){const selected=getLessonTransferScenarios(learningDirection).find(item=>item.id===selectedLessonTransferScenarioId);if(selected)setDraft(selected.prompt);}},[learningDirection,isLessonTransfer,active,selectedLessonTransferScenarioId,initialLessonPrompt]);
  useEffect(()=>{const prompt=getGabrooLessonPromptToApply({isLessonTransfer,hasActiveConversation:!!active,isLoading:loading,lessonPrompt:initialLessonPrompt});if(prompt!==null)setDraft(prompt);},[isLessonTransfer,active,loading,initialLessonPrompt]);
 const [learnerTimeZone,setLearnerTimeZone]=useState("");
 const [dueVocabularyCount,setDueVocabularyCount]=useState(0);
 const [inProgressLessonCount,setInProgressLessonCount]=useState(0);
 const [speakingMessageId,setSpeakingMessageId]=useState<string|null>(null);
 const [playbackUsage,setPlaybackUsage]=useState<GabrooPlaybackUsage>(emptyGabrooPlaybackUsage);
 const [learnerSpeechUsage,setLearnerSpeechUsage]=useState<GabrooLearnerSpeechUsage>(emptyGabrooLearnerSpeechUsage);
 const [speechNotice,setSpeechNotice]=useState("");
 const [speechSaving,setSpeechSaving]=useState(false);
 const [voiceConsent,setVoiceConsent]=useState(false);
 const [voicePermissionStatus,setVoicePermissionStatus]=useState<"not_requested"|"granted"|"denied">("not_requested");
 const [voicePermissionBusy,setVoicePermissionBusy]=useState(false);
 const [voiceSessionState,setVoiceSessionState]=useState<GabrooVoiceSessionState>("idle");
 const [voiceCaptureConsent,setVoiceCaptureConsent]=useState(false);
 const [recordingActive,setRecordingActive]=useState(false);
 const [recordingBusy,setRecordingBusy]=useState(false);
 const [transcriptionConsent,setTranscriptionConsent]=useState(false);
 const [transcriptionRecording,setTranscriptionRecording]=useState(false);
 const [transcriptionBusy,setTranscriptionBusy]=useState(false);
 const [transcript,setTranscript]=useState<GabrooTranscript|null>(null);
 const [reviewedTranscript,setReviewedTranscript]=useState("");
 const [transcriptionDurationMs,setTranscriptionDurationMs]=useState(0);
 const [voiceReceiptId,setVoiceReceiptId]=useState<string|null>(null);
 useEffect(()=>{const nextConversationId=active?.id??null;if(playbackConversationIdRef.current!==nextConversationId){playbackConversationIdRef.current=nextConversationId;speechRunRef.current+=1;void Speech.stop().catch(()=>undefined);setSpeakingMessageId(null);}if(transcriptionConversationIdRef.current!==nextConversationId){if(transcriptionConversationIdRef.current){transcriptionRequestId.current+=1;transcriptionUploadControllerRef.current?.abort();if(!transcriptionOperationRef.current)void discardTranscriptionAudio();setTranscriptionBusy(false);setSpeechNotice("Voice recording was discarded because you switched conversations. Record again in this conversation.");}transcriptionConversationIdRef.current=null;setTranscript(null);setReviewedTranscript("");setVoiceReceiptId(null);setTranscriptionDurationMs(0);}setPlaybackUsage(emptyGabrooPlaybackUsage());setLearnerSpeechUsage(emptyGabrooLearnerSpeechUsage());},[active?.id]);
 const transcriptionRecordingRef=useRef<Audio.Recording|null>(null);
 const transcriptionUriRef=useRef<string|null>(null);
 const transcriptionConversationIdRef=useRef<string|null>(null);
 const transcriptionOperationRef=useRef(false);
 const transcriptionOperationIdRef=useRef(0);
 const recordingRef=useRef<Audio.Recording|null>(null);
 const recordingOperationRef=useRef(false);
 const appIsActiveRef=useRef(true);
 const screenFocusedRef=useRef(false);
 const speechRunRef=useRef(0);
 const playbackConversationIdRef=useRef<string|null>(null);
 const loadRequestId=useRef(0);
 const screenFocusGeneration=useRef(0);
 const speechRateRequestId=useRef(0);
 const conversationActionRequestId=useRef(0);
 const activeConversationIdRef=useRef<string|null>(null);
 activeConversationIdRef.current=active?.id??null;
 const activeConversationLessonIdRef=useRef<string|null>(active?.current_lesson_id??null);
 activeConversationLessonIdRef.current=active?.current_lesson_id??null;
 const conversationWriteInFlightRef=useRef(false);
 const transcriptionRequestId=useRef(0);
 const transcriptionUploadControllerRef=useRef<AbortController|null>(null);
 const voicePermissionRequestId=useRef(0);
 const pendingMessageRequestRef=useRef<PendingGabrooMessage|null>(null);
 const pendingMessageStorageKeyRef=useRef<string|null>(null);
 const messagePersistenceRef=useRef(false);
 const messagePersistenceOwnerRef=useRef(0);
 const voiceMessageDispatchedRef=useRef(false);
 const load=useCallback(async()=>{
  const requestId=++loadRequestId.current;
  if(shouldResetGabrooConversationForLessonChange({selectedLessonId:currentLessonId,activeConversationLessonId:activeConversationLessonIdRef.current})){
   // Invalidate requests started under the previous lesson before clearing its UI.
   // Their finally blocks are generation-guarded and must not leave the new lesson busy.
   conversationActionRequestId.current+=1;
   conversationWriteInFlightRef.current=false;
   messagePersistenceOwnerRef.current+=1;
   messagePersistenceRef.current=false;
   setBusy(false);
   setActive(null);setMessages([]);setSpeakingActivity(null);setSpeakingHistoryLoading(false);challengeProgressConversationIdRef.current=null;setChallengeProgress(null);setChallengeProgressError("");
  }
  setLoading(true);setError("");
  try{
   const status=await getSubscriptionStatus();
   if(requestId!==loadRequestId.current)return;
   setSubscription(status);
   const learner=await getLearnerMe();
   if(requestId!==loadRequestId.current)return;
   setSpeechRate(learner.preferences?.gabroo_speech_rate??1);
   setLearnerTimeZone(learner.user.timezone);
   setLearningDirection(resolveLearningDirection(learner.preferences?.learning_direction));
   if(status.active){
    const result=await listGabrooConversations();
    if(requestId!==loadRequestId.current)return;
    setConversations(result.conversations);
    const [vocabularyResult,progressResult,challengeHistoryResult]=await Promise.allSettled([getLearnerVocabularyStats(),getLearningProgressOverview(),getLearnerVocabularyChallengeHistory()]);
    if(requestId!==loadRequestId.current)return;
    setDueVocabularyCount(vocabularyResult.status==="fulfilled"?Math.max(0,vocabularyResult.value.stats.due_items):0);
    setInProgressLessonCount(progressResult.status==="fulfilled"?Math.max(0,progressResult.value.summary.started_lessons-progressResult.value.summary.completed_lessons):0);
    setChallengeHistory(challengeHistoryResult.status==="fulfilled"?challengeHistoryResult.value.sessions:[]);
    setChallengeHistoryError(challengeHistoryResult.status==="rejected"?(challengeHistoryResult.reason instanceof Error?challengeHistoryResult.reason.message:"Could not load previous challenges."):"");
    const pendingKey="gabroo_pending_message_v1_"+learner.user.id;
    if(pendingMessageStorageKeyRef.current&&pendingMessageStorageKeyRef.current!==pendingKey&&!messagePersistenceRef.current){
     pendingMessageRequestRef.current=null;
    }
    pendingMessageStorageKeyRef.current=pendingKey;
    const saved=await readPendingGabrooMessage(pendingKey);
    if(requestId!==loadRequestId.current)return;
    if(saved){
     pendingMessageRequestRef.current=saved;
     try{
      const restored=await getGabrooConversation(saved.conversationId);
      if(requestId!==loadRequestId.current)return;
      if(messagePersistenceRef.current)return;
      if(!canOpenGabrooConversationForLessonTransfer({isLessonTransfer,selectedLessonId:currentLessonId,conversationLessonId:restored.conversation.current_lesson_id})){
       // Keep the pending request intact, but never attach a different lesson's
       // conversation to the lesson-transfer route currently on screen.
       setError("A pending message belongs to a different lesson conversation. It remains safely stored; return to that lesson or open Gabroo without a lesson to recover it.");
      }else{
       setActive(restored.conversation);setMode(restored.conversation.mode);setMessages(restored.messages);
       if(isPendingGabrooVoiceMessage(saved)&&saved.voiceReceiptId){
        transcriptionConversationIdRef.current=saved.conversationId;
        setTranscript({text:saved.text,languageDetected:"unknown"});
        setReviewedTranscript(saved.text);setVoiceReceiptId(saved.voiceReceiptId);setTranscriptionDurationMs(0);
        setTranscriptionConsent(false);setVoiceConsent(false);
        setSpeechNotice("A previously reviewed voice transcript is waiting for your renewed consent. Review the saved words and explicitly confirm again before sharing them with Gabroo.");
        setError("A reviewed voice message was recovered. It is not sent automatically; re-enable voice and transcription consent, review the words, and confirm to retry safely.");
       }else{
        setDraft(saved.text);
        setError("A pending Gabroo message was restored. Review it and tap Send to safely retry; the same request ID prevents duplicate turns.");
       }
      }
     }catch{
      if(requestId!==loadRequestId.current)return;
      setError("A saved Gabroo message is waiting for recovery, but its conversation could not be reopened. The message remains securely stored. Check your connection and reload Gabroo; do not start another conversation until it is recovered.");
     }
    }else if(!messagePersistenceRef.current){
     pendingMessageRequestRef.current=null;
    }
    try{
     const recognition=await getGabrooRecognitionStatus();
     if(requestId===loadRequestId.current)setRecognitionStatus(recognition);
    }catch{if(requestId===loadRequestId.current)setRecognitionStatus(null);}
   }else{
    setRecognitionStatus(null);
    // Invalidate any in-flight speaking-history page before clearing the
    // conversation when the subscription is no longer available.
    conversationActionRequestId.current+=1;
    conversationWriteInFlightRef.current=false;
    setConversations([]);setActive(null);setMessages([]);setSpeakingActivity(null);setSpeakingHistoryLoading(false);setDueVocabularyCount(0);setInProgressLessonCount(0);
   }
  }catch(reason){if(requestId===loadRequestId.current)setError(reason instanceof Error?reason.message:"Could not load Gabroo.");}
  finally{if(requestId===loadRequestId.current)setLoading(false);}
 },[currentLessonId,isLessonTransfer]);
 useFocusEffect(useCallback(()=>{
  screenFocusedRef.current=true;
  setSpeakingMessageId(null);
  setVoicePermissionBusy(false);
  setTranscriptionBusy(false);
  screenFocusGeneration.current+=1;
  void load();
  return ()=>{
   screenFocusedRef.current=false;
   setVoiceSessionState(current=>["requesting_permission","ready","listening","transcribing","generating","speaking"].includes(current)?transitionGabrooVoiceSession(current,{type:"interrupt"}):current);
   screenFocusGeneration.current+=1;
   loadRequestId.current+=1;
   conversationActionRequestId.current+=1;
   conversationWriteInFlightRef.current=false;
   messagePersistenceOwnerRef.current+=1;
   messagePersistenceRef.current=false;
   transcriptionRequestId.current+=1;
   const transcriptionUploadActive=transcriptionUploadControllerRef.current!==null;
   transcriptionUploadControllerRef.current?.abort();
   speechRateRequestId.current+=1;
   setSpeechSaving(false);
   if(!transcriptionUploadActive)setTranscriptionBusy(false);
   setTranscriptionRecording(false);
   setRecordingBusy(false);
   setRecordingActive(false);
   speechRunRef.current+=1;
   void Speech.stop().catch(()=>undefined);
   const transcriptionRecording=transcriptionRecordingRef.current;
   const transcriptionUri=transcriptionUploadActive?null:transcriptionUriRef.current;
   if(!transcriptionUploadActive&&!transcriptionOperationRef.current){
    if(transcriptionRecording){
     const operationId=++transcriptionOperationIdRef.current;
     transcriptionOperationRef.current=true;
     transcriptionRecordingRef.current=null;
     transcriptionRecording.setOnRecordingStatusUpdate(null);
     const uri=transcriptionRecording.getURI()??transcriptionUri;
     void transcriptionRecording.stopAndUnloadAsync().catch(()=>undefined).then(async()=>{
      if(uri)await FileSystem.deleteAsync(uri,{idempotent:true}).catch(()=>undefined);
     }).finally(async()=>{
      await Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true}).catch(()=>undefined);
      if(isGabrooTranscriptionOperationOwnerCurrent({ownerId:operationId,activeOwnerId:transcriptionOperationIdRef.current}))transcriptionOperationRef.current=false;
     });
    }else if(transcriptionUri){
     const operationId=++transcriptionOperationIdRef.current;
     transcriptionOperationRef.current=true;
     void FileSystem.deleteAsync(transcriptionUri,{idempotent:true}).catch(()=>undefined).finally(()=>{if(isGabrooTranscriptionOperationOwnerCurrent({ownerId:operationId,activeOwnerId:transcriptionOperationIdRef.current}))transcriptionOperationRef.current=false;});
    }
    transcriptionUriRef.current=null;
   }
   transcriptionConversationIdRef.current=null;
   const recording=recordingRef.current;
   if(recording&&!recordingOperationRef.current){
    recordingRef.current=null;
    recording.setOnRecordingStatusUpdate(null);
    let uri=recording.getURI();
    void recording.stopAndUnloadAsync().catch(()=>undefined).then(async()=>{
     uri=recording.getURI()??uri;
     if(uri)await FileSystem.deleteAsync(uri,{idempotent:true}).catch(()=>undefined);
    }).finally(()=>Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true}).catch(()=>undefined));
   }
  };
 },[load]));
 const dailyPrompt=getDailySpeakingPrompt(learningDirection,new Date(),{dueVocabularyCount,inProgressLessonCount},learnerTimeZone);
 const companionCopy=getGabrooCompanionCopy(learningDirection);
 const speakingHistoryCopy=getGabrooSpeakingHistoryCopy(learningDirection);
 const conversationStarterCopy=getGabrooConversationStarterCopy(learningDirection);
 const updateConversationAfterReply=(conversationId:string)=>{
  const updatedAt=new Date().toISOString();
  setConversations(current=>current.map(item=>item.id===conversationId?{...item,updated_at:updatedAt}:item).sort((a,b)=>b.updated_at.localeCompare(a.updated_at)));
  setActive(current=>current?.id===conversationId?{...current,updated_at:updatedAt}:current);
 };
 const openConversation=async(item:GabrooConversation)=>{
  if(conversationWriteInFlightRef.current||messagePersistenceRef.current||pendingMessageRequestRef.current)return;
  if(!canOpenGabrooConversationForLessonTransfer({isLessonTransfer,selectedLessonId:currentLessonId,conversationLessonId:item.current_lesson_id})){
   setError("This lesson-transfer session can only reopen a Gabroo conversation started from the same lesson. Start a new scene from this lesson instead.");
   return;
  }
  conversationWriteInFlightRef.current=true;
  const requestId=++conversationActionRequestId.current;
  setBusy(true);setError("");
  try{
   const result=await getGabrooConversation(item.id);if(requestId!==conversationActionRequestId.current)return;
   if(!isGabrooConversationContextCurrent({selectedLessonId:currentLessonIdRef.current,conversationLessonId:result.conversation.current_lesson_id})){setError("The selected lesson changed while this conversation was loading. Open it from its original lesson.");return;}
   let conversation=result.conversation;
   if(isLessonTransfer&&currentLessonId&&conversation.current_lesson_id===currentLessonId&&conversation.mode!=="role_play"){
    const corrected=await updateGabrooConversation(conversation.id,{mode:"role_play"});
    if(requestId!==conversationActionRequestId.current)return;
    conversation=corrected.conversation;
   }
   setActive(conversation);setMode(conversation.mode);setMessages(result.messages);setSpeakingActivity(result.speaking_activity);setSpeakingHistoryLoading(false);setConversations(current=>current.map(existing=>existing.id===conversation.id?conversation:existing));challengeProgressConversationIdRef.current=conversation.id;setChallengeProgress(null);setChallengeProgressError("");await refreshChallengeProgress(conversation.id);
  }
  catch(reason){if(requestId===conversationActionRequestId.current)setError(reason instanceof Error?reason.message:"Could not open this conversation.");}
  finally{if(isGabrooConversationActionCurrent({requestId,activeRequestId:conversationActionRequestId.current})){conversationWriteInFlightRef.current=false;setBusy(false);}}
 };
 const loadOlderSpeakingHistory=async()=>{
  const conversationId=active?.id;
  const cursor=speakingActivity?.next_before;
  const actionGeneration=conversationActionRequestId.current;
  if(!conversationId||!speakingActivity?.has_more||cursor===null||cursor===undefined||speakingHistoryLoading||busy)return;
  const isRequestCurrent=()=>isGabrooSpeakingHistoryRequestCurrent({activeConversationId:activeConversationIdRef.current,requestedConversationId:conversationId,actionGeneration,currentActionGeneration:conversationActionRequestId.current});
  setSpeakingHistoryLoading(true);
  try{
   const result=await getGabrooConversation(conversationId,cursor);
   const olderActivity=result.speaking_activity;
   if(!isRequestCurrent()||!olderActivity)return;
   setSpeakingActivity(current=>mergeGabrooSpeakingHistoryPageForRequest(current,olderActivity,isRequestCurrent));
  }catch{
   if(isRequestCurrent())setError(speakingHistoryCopy.loadOlderError);
  }finally{
   if(isRequestCurrent())setSpeakingHistoryLoading(false);
  }
 };
 const refreshChallengeProgress=async(conversationId:string)=>{
  try{
   const report=await getLearnerVocabularyChallengeReport(conversationId);
   if(report.conversation_id===conversationId&&challengeProgressConversationIdRef.current===conversationId){setChallengeProgress(report.selected_word_count>0?report:null);setChallengeProgressError("");}
  }catch(reason){
   if(challengeProgressConversationIdRef.current===conversationId)setChallengeProgressError(reason instanceof Error?reason.message:"Could not refresh this challenge's word usage.");
  }
 };
 const refreshChallengeHistory=async()=>{try{const result=await getLearnerVocabularyChallengeHistory();setChallengeHistory(result.sessions);setChallengeHistoryError("");}catch(reason){setChallengeHistoryError(reason instanceof Error?reason.message:"Could not refresh previous challenges.");}};
 const start=async(nextMode:GabrooConversationMode=mode)=>{
  if(conversationWriteInFlightRef.current||messagePersistenceRef.current||pendingMessageRequestRef.current)return;
  if(!isGabrooModeAllowed(nextMode,isLessonTransfer)){setError("Lesson-transfer practice stays in Role-play so each scene can progress one learner response at a time.");return;}
  conversationWriteInFlightRef.current=true;
  const requestId=++conversationActionRequestId.current;
  setBusy(true);setError("");
  try{
   const result=await createGabrooConversation({mode:nextMode,support_language:learningDirection==="ml_to_en"?"ml":"en",...(currentLessonId?{current_lesson_id:currentLessonId}:{}),...(currentExerciseId?{current_exercise_id:currentExerciseId}:{})});
   if(requestId!==conversationActionRequestId.current)return;
   if(!isGabrooConversationContextCurrent({selectedLessonId:currentLessonIdRef.current,conversationLessonId:result.conversation.current_lesson_id})){setError("The selected lesson changed while Gabroo was starting. Open the conversation from its original lesson.");return;}
   setActive(result.conversation);setMode(result.conversation.mode);setMessages([]);setSpeakingActivity(null);setSpeakingHistoryLoading(false);challengeProgressConversationIdRef.current=result.conversation.id;setChallengeProgress(null);setChallengeProgressError("");setConversations(current=>[result.conversation,...current]);if(challengeItemIds.length>=2){try{await registerLearnerVocabularyChallenge(result.conversation.id,challengeItemIds);await refreshChallengeProgress(result.conversation.id);await refreshChallengeHistory();}catch(reason){if(challengeProgressConversationIdRef.current===result.conversation.id)setChallengeProgressError(reason instanceof Error?reason.message:"Could not register this vocabulary challenge.");}}
  }catch(reason){if(requestId===conversationActionRequestId.current)setError(reason instanceof AuthApiError&&reason.status===503? "Gabroo's conversation service is not connected yet. Your subscription and account are unchanged.":reason instanceof Error?reason.message:"Could not start a conversation.");}
  finally{if(isGabrooConversationActionCurrent({requestId,activeRequestId:conversationActionRequestId.current})){conversationWriteInFlightRef.current=false;setBusy(false);}}
 };
 const changeMode=async(next:GabrooConversationMode)=>{
  if(!active||conversationWriteInFlightRef.current||messagePersistenceRef.current||pendingMessageRequestRef.current)return;
  if(!isGabrooConversationContextCurrent({selectedLessonId:currentLessonId,conversationLessonId:active.current_lesson_id})){setError("This conversation belongs to a different lesson context. Return to its original lesson before changing its settings.");return;}
  if(!isGabrooModeAllowed(next,isLessonTransfer)){setError("Lesson-transfer practice stays in Role-play so each scene can progress one learner response at a time.");return;}
  conversationWriteInFlightRef.current=true;
  setMode(next);
  const conversationId=active.id;
  const previousMode=active.mode;
  const requestId=++conversationActionRequestId.current;
  setBusy(true);setError("");
  try{const result=await updateGabrooConversation(conversationId,{mode:next});if(requestId!==conversationActionRequestId.current)return;setActive(current=>current?.id===conversationId?result.conversation:current);}
  catch(reason){if(requestId===conversationActionRequestId.current){setMode(previousMode);setError(reason instanceof Error?reason.message:"Could not update the conversation mode.");}}
  finally{if(isGabrooConversationActionCurrent({requestId,activeRequestId:conversationActionRequestId.current})){conversationWriteInFlightRef.current=false;setBusy(false);}}
 };
 const refreshConversationAfterConflict=async(conversationId:string,requestId:number)=>{
  const result=await getGabrooConversation(conversationId);
  if(requestId!==conversationActionRequestId.current)return;
  if(!isGabrooConversationContextCurrent({selectedLessonId:currentLessonIdRef.current,conversationLessonId:result.conversation.current_lesson_id})){
   setError("The selected lesson changed while Gabroo was replying. Return to the conversation’s original lesson to recover its latest history.");
   return;
  }
  setActive(result.conversation);setMode(result.conversation.mode);setMessages(result.messages);setSpeakingActivity(result.speaking_activity);setSpeakingHistoryLoading(false);
  setConversations(current=>current.map(item=>item.id===conversationId?result.conversation:item).sort((a,b)=>b.updated_at.localeCompare(a.updated_at)));
  setError("This conversation changed while Gabroo was replying. The latest history is loaded. Your unsent message is still here; review it and send again.");
 };
 const send=async()=>{
  const text=draft.trim();if(!text||!active||busy||messagePersistenceRef.current||conversationWriteInFlightRef.current)return;
  if(!isGabrooConversationContextCurrent({selectedLessonId:currentLessonId,conversationLessonId:active.current_lesson_id})){setError("This conversation belongs to a different lesson context. Return to its original lesson before sending another message.");return;}
  messagePersistenceRef.current=true;
  const messageOwnerId=++messagePersistenceOwnerRef.current;
  const releaseMessagePersistence=()=>{if(isGabrooMessagePersistenceOwnerCurrent({ownerId:messageOwnerId,activeOwnerId:messagePersistenceOwnerRef.current}))messagePersistenceRef.current=false;};
  const focusGeneration=screenFocusGeneration.current;
  const actionGeneration=conversationActionRequestId.current;
  const conversationId=active.id;
  const pending=pendingMessageRequestRef.current;
  if(isPendingGabrooVoiceMessage(pending)){releaseMessagePersistence();setError("This saved message came from a voice transcript. It can only be retried from the transcript review flow, not the text composer. Re-record and review again after enabling voice consent.");return;}
  if(pending&&(pending.conversationId!==conversationId||pending.text!==text)){releaseMessagePersistence();setError("A previous message is still awaiting confirmation. Return to its conversation and retry it before sending another message.");return;}
  const messageRequest=pending??{conversationId,text,requestId:createGabrooMessageRequestId()};
  const storageKey=pendingMessageStorageKeyRef.current;
  if(!storageKey){releaseMessagePersistence();setError("Secure message recovery is not ready. Reload Gabroo before sending.");return;}
  try{await savePendingGabrooMessage(storageKey,messageRequest);}catch{releaseMessagePersistence();setError("Could not securely save this pending message. It has not been sent; please try again.");return;}
  pendingMessageRequestRef.current=messageRequest;
  if(!screenFocusedRef.current||focusGeneration!==screenFocusGeneration.current||actionGeneration!==conversationActionRequestId.current){releaseMessagePersistence();return;}
  const requestId=++conversationActionRequestId.current;
  setBusy(true);setError("");
  try{const result=await sendGabrooMessage(conversationId,text,messageRequest.requestId);if(requestId!==conversationActionRequestId.current)return;if(!isGabrooMessageResponseCurrent({selectedLessonId:currentLessonIdRef.current,conversationLessonId:activeConversationLessonIdRef.current,activeConversationId:activeConversationIdRef.current,responseConversationId:conversationId})){setError("Gabroo replied to the previous lesson conversation. Your message remains safely saved for recovery; return to that lesson to restore its history.");return;}setMessages(current=>[...current,...result.messages]);updateConversationAfterReply(conversationId);if(challengeItemIds.length>=2){await refreshChallengeProgress(conversationId);await refreshChallengeHistory();}if(requestId!==conversationActionRequestId.current||!isGabrooMessageResponseCurrent({selectedLessonId:currentLessonIdRef.current,conversationLessonId:activeConversationLessonIdRef.current,activeConversationId:activeConversationIdRef.current,responseConversationId:conversationId}))return;setDraft("");if(pendingMessageRequestRef.current?.requestId===messageRequest.requestId){pendingMessageRequestRef.current=null;await clearPendingGabrooMessage(storageKey,messageRequest.requestId).catch(()=>undefined);}}
  catch(reason){if(requestId===conversationActionRequestId.current){
   if(reason instanceof AuthApiError&&reason.status===409){try{await refreshConversationAfterConflict(conversationId,requestId);}catch{if(requestId===conversationActionRequestId.current)setError("This conversation changed while Gabroo was replying. Reload the conversation before retrying.");}}
   else setError(reason instanceof AuthApiError&&reason.status===503?"Gabroo could not reply just now. Your message is saved securely on this device for a safe retry. Please try again.":reason instanceof Error?reason.message:"Could not send your message.");
  }}
  finally{releaseMessagePersistence();if(requestId===conversationActionRequestId.current)setBusy(false);}
 };
 const stopSpeech=async()=>{
  const run=++speechRunRef.current;
  try{
   await Speech.stop();
   if(run===speechRunRef.current)setSpeakingMessageId(null);
  }catch{
   if(run===speechRunRef.current){
    setSpeakingMessageId(null);
    setSpeechNotice("Your device could not stop speech playback. The current segment may finish.");
   }
  }
 };
 const speakSegment=(text:string,options:{rate:number;language:string;voice?:string})=>new Promise<{outcome:GabrooPlaybackSegmentOutcome;elapsedMs:number;errorMessage?:string}>(resolve=>{
  let startedAt=Date.now();
  let settled=false;
  const finish=(outcome:GabrooPlaybackSegmentOutcome,errorMessage?:string)=>{
   if(settled)return;
   settled=true;
   resolve({outcome,elapsedMs:Math.max(0,Date.now()-startedAt),...(errorMessage?{errorMessage}:{})});
  };
  Speech.speak(text,{
   ...options,
   onStart:()=>{startedAt=Date.now();},
   onDone:()=>finish("completed"),
   onStopped:()=>finish("interrupted"),
   onError:error=>finish("failed",error.message??"Speech playback failed.")
  });
 });
 const speakMessage=async(message:GabrooConversationMessage)=>{
  if(speakingMessageId===message.id){await stopSpeech();return;}
  const playbackConversationId=active?.id??null;
  const run=++speechRunRef.current;
  try{
   await Speech.stop();
   if(run!==speechRunRef.current)return;
   setSpeakingMessageId(null);setSpeechNotice("");
   const segments=splitGabrooSpeechText(message.content);
   if(segments.length===0)return;
   const voices=await Speech.getAvailableVoicesAsync();
   if(run!==speechRunRef.current)return;
   const malayalamVoice=selectGabrooDeviceVoice(voices,"ml");
   const englishVoice=selectGabrooDeviceVoice(voices,"en");
   if(segments.some(segment=>segment.language==="ml")&&!malayalamVoice){
    setSpeechNotice(getGabrooVoiceUnavailableCopy(learningDirection,["ml"]));
    return;
   }
   if(segments.some(segment=>segment.language==="en")&&!englishVoice){
    setSpeechNotice(getGabrooVoiceUnavailableCopy(learningDirection,["en"]));
    return;
   }
   const voiceDiagnostic=getGabrooDeviceVoiceDiagnostic({
    ...(segments.some(segment=>segment.language==="ml")&&malayalamVoice?{ml:malayalamVoice}:{}),
    ...(segments.some(segment=>segment.language==="en")&&englishVoice?{en:englishVoice}:{})
   },learningDirection);
   setSpeechNotice(voiceDiagnostic);
   setSpeakingMessageId(message.id);
   await playGabrooSpeechSegments(segments,{
    speak:async(segment,rate)=>{
     const voice=segment.language==="ml"?malayalamVoice:englishVoice;
     const result=await speakSegment(segment.text,{
      rate,
      language:voice?.language??(segment.language==="ml"?"ml-IN":"en-IN"),
      ...(voice?{voice:voice.identifier}:{})
     });
     if(playbackConversationId&&playbackConversationIdRef.current===playbackConversationId)setPlaybackUsage(current=>addGabrooPlaybackSegment(current,segment.text,result.elapsedMs,result.outcome));
     if(result.outcome==="failed")throw new Error(result.errorMessage??"Speech playback failed.");
    }
   },speechRate,()=>run!==speechRunRef.current);
   if(run===speechRunRef.current)setSpeakingMessageId(null);
  }catch{
   if(run===speechRunRef.current){
    setSpeakingMessageId(null);
    setSpeechNotice("Your device could not play this reply. Check its text-to-speech voice settings.");
   }
  }
 };
 const discardTranscriptionAudio=async()=>{
  const focusGeneration=screenFocusGeneration.current;
  const requestConversationId=transcriptionConversationIdRef.current;
  const recording=transcriptionRecordingRef.current;
  const uri=transcriptionUriRef.current??recording?.getURI()??null;
  const operationId=!transcriptionOperationRef.current&&(recording!==null||uri!==null)?++transcriptionOperationIdRef.current:null;
  if(operationId!==null)transcriptionOperationRef.current=true;
  transcriptionRecordingRef.current=null;
  transcriptionUriRef.current=null;
  transcriptionConversationIdRef.current=null;
  try{
   if(recording){
    recording.setOnRecordingStatusUpdate(null);
    await recording.stopAndUnloadAsync().catch(()=>undefined);
   }
   if(uri)await FileSystem.deleteAsync(uri,{idempotent:true}).catch(()=>undefined);
   if(isGabrooTranscriptionCleanupCurrent({
    requestConversationId,activeConversationId:activeConversationIdRef.current,
    focusGeneration,activeFocusGeneration:screenFocusGeneration.current,
    screenFocused:screenFocusedRef.current,appActive:appIsActiveRef.current,
   })){
    setTranscriptionRecording(false);
    setTranscript(null);setReviewedTranscript("");setVoiceReceiptId(null);
   }
  }finally{
   if(operationId!==null&&isGabrooTranscriptionOperationOwnerCurrent({ownerId:operationId,activeOwnerId:transcriptionOperationIdRef.current}))transcriptionOperationRef.current=false;
   // Resume can happen before native cleanup finishes; reconcile again when
   // the last cleanup owner releases, but only on the active focused screen.
   if(shouldReconcileGabrooTranscriptionRecordingState({
    appActive:appIsActiveRef.current,screenFocused:screenFocusedRef.current,hasRecording:transcriptionRecordingRef.current!==null,
    hasAudioUri:transcriptionUriRef.current!==null,
    operationActive:transcriptionOperationRef.current,
    uploadActive:transcriptionUploadControllerRef.current!==null
   })){
    setTranscriptionRecording(false);
    setTranscriptionBusy(false);
   }
  }
 };
 const startTranscriptionCapture=async()=>{
  const focusGeneration=screenFocusGeneration.current;
  if(!active?.id||!transcriptionConsent||!recognitionStatus?.available||voicePermissionStatus!=="granted"||transcriptionOperationRef.current||transcriptionRecordingRef.current||recordingRef.current)return;
  const captureConversationId=active.id;
  transcriptionConversationIdRef.current=captureConversationId;
  const operationId=++transcriptionOperationIdRef.current;
  transcriptionOperationRef.current=true;setTranscriptionBusy(true);setSpeechNotice("");setTranscriptionDurationMs(0);
  try{
   await Audio.setAudioModeAsync({allowsRecordingIOS:true,playsInSilentModeIOS:true,shouldDuckAndroid:true});
   if(transcriptionConversationIdRef.current!==captureConversationId||focusGeneration!==screenFocusGeneration.current||!screenFocusedRef.current||!appIsActiveRef.current){
    if(transcriptionConversationIdRef.current===captureConversationId)transcriptionConversationIdRef.current=null;
    await Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true}).catch(()=>undefined);
    return;
   }
   const created=await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
   transcriptionRecordingRef.current=created.recording;
   if(transcriptionConversationIdRef.current!==captureConversationId||focusGeneration!==screenFocusGeneration.current||!screenFocusedRef.current||!appIsActiveRef.current){
    transcriptionRecordingRef.current=null;
    await created.recording.stopAndUnloadAsync().catch(()=>undefined);
    const abandonedUri=created.recording.getURI();
    if(abandonedUri)await FileSystem.deleteAsync(abandonedUri,{idempotent:true}).catch(()=>undefined);
    return;
   }
   created.recording.setProgressUpdateInterval(250);
   created.recording.setOnRecordingStatusUpdate(status=>{
    if(status.isRecording&&status.durationMillis>=GABROO_LOCAL_CAPTURE_MAX_MS){
     created.recording.setOnRecordingStatusUpdate(null);
     void stopTranscriptionCapture();
    }
   });
   if(focusGeneration===screenFocusGeneration.current&&screenFocusedRef.current)setTranscriptionRecording(true);
  }catch(reason){
   await discardTranscriptionAudio();
   if(focusGeneration===screenFocusGeneration.current&&screenFocusedRef.current)setSpeechNotice(reason instanceof Error?reason.message:"Could not start voice recording.");
  }finally{if(isGabrooTranscriptionOperationOwnerCurrent({ownerId:operationId,activeOwnerId:transcriptionOperationIdRef.current}))transcriptionOperationRef.current=false;if(focusGeneration===screenFocusGeneration.current)setTranscriptionBusy(false);if((!appIsActiveRef.current||!screenFocusedRef.current)&&transcriptionRecordingRef.current)void discardTranscriptionAudio();}
 };
 const stopTranscriptionCapture=async()=>{
  const focusGeneration=screenFocusGeneration.current;
  const recording=transcriptionRecordingRef.current;
  const captureConversationId=transcriptionConversationIdRef.current;
  if(!recording||!captureConversationId||captureConversationId!==active?.id||transcriptionOperationRef.current)return;
  const operationId=++transcriptionOperationIdRef.current;
  transcriptionOperationRef.current=true;setTranscriptionBusy(true);
  const uri=recording.getURI();
  recording.setOnRecordingStatusUpdate(null);
  try{
   const finalStatus=await recording.getStatusAsync();
   await recording.stopAndUnloadAsync();
   transcriptionRecordingRef.current=null;
   const savedUri=recording.getURI()??uri;
   if(!savedUri)throw new Error("The recording file was not created.");
   if(captureConversationId!==transcriptionConversationIdRef.current||captureConversationId!==active?.id||focusGeneration!==screenFocusGeneration.current||!screenFocusedRef.current||!appIsActiveRef.current){
    await FileSystem.deleteAsync(savedUri,{idempotent:true}).catch(()=>undefined);
    if(captureConversationId===transcriptionConversationIdRef.current)transcriptionConversationIdRef.current=null;
    if(focusGeneration===screenFocusGeneration.current&&screenFocusedRef.current){
     setTranscriptionRecording(false);
     setSpeechNotice(captureConversationId!==active?.id?"Voice recording was discarded because you switched conversations. Record again in this conversation.":"Voice recording was interrupted when the app went into the background. The temporary audio was discarded; please record again when you return.");
    }
    return;
   }
   setTranscriptionDurationMs(Math.max(0,finalStatus.durationMillis??0));
   transcriptionUriRef.current=savedUri;
   setTranscriptionRecording(false);
   setSpeechNotice("Recording ready. It has not been uploaded. Choose Review & transcribe when you are ready.");
  }catch(reason){
   await discardTranscriptionAudio();
   if(focusGeneration===screenFocusGeneration.current&&screenFocusedRef.current)setSpeechNotice(reason instanceof Error?reason.message:"Could not finish the recording.");
  }finally{
   await Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true}).catch(()=>undefined);
   if(isGabrooTranscriptionOperationOwnerCurrent({ownerId:operationId,activeOwnerId:transcriptionOperationIdRef.current}))transcriptionOperationRef.current=false;if(focusGeneration===screenFocusGeneration.current)setTranscriptionBusy(false);
  }
 };
 const reviewAndTranscribe=async()=>{
  const uri=transcriptionUriRef.current;
  if(!uri||!active||transcriptionConversationIdRef.current!==active.id||!transcriptionConsent||!recognitionStatus?.available||transcriptionBusy||transcriptionUploadControllerRef.current)return;
  if(!isGabrooConversationContextCurrent({selectedLessonId:currentLessonId,conversationLessonId:active.current_lesson_id})){setSpeechNotice("This recording belongs to a different lesson context. Return to its original lesson before transcribing it.");return;}
  const requestId=++transcriptionRequestId.current;
  const controller=new AbortController();
  const requestConversationId=active.id;
  const requestLessonId=currentLessonId;
  const requestConversationLessonId=active.current_lesson_id;
  const requestFocusGeneration=screenFocusGeneration.current;
  const isCurrentTranscription=()=>isGabrooTranscriptionRequestCurrent({
   requestId,activeRequestId:transcriptionRequestId.current,
   requestConversationId,activeConversationId:activeConversationIdRef.current,
   requestLessonId,selectedLessonId:currentLessonIdRef.current,
   conversationLessonId:activeConversationLessonIdRef.current??requestConversationLessonId,
   focusGeneration:requestFocusGeneration,activeFocusGeneration:screenFocusGeneration.current,
   screenFocused:screenFocusedRef.current,appActive:appIsActiveRef.current,
  });
  // This request may clean up only the audio file it uploaded. Never use the
  // shared discard helper here: a newer lesson may already own that ref.
  const discardRequestAudio=async()=>{
   if(isGabrooTranscriptionAudioRefCurrent({requestUri:uri,currentUri:transcriptionUriRef.current}))transcriptionUriRef.current=null;
   await FileSystem.deleteAsync(uri,{idempotent:true}).catch(()=>undefined);
  };
  transcriptionUploadControllerRef.current=controller;
  setTranscriptionBusy(true);setSpeechNotice("");
  try{
   const result=await recognizeGabrooAudio({uri,mimeType:"audio/mp4",language:"ml-en",consentGranted:true,conversationId:requestConversationId,signal:controller.signal});
   if(!isCurrentTranscription()){await discardRequestAudio();return;}
   if(!result.receipt_id)throw new Error("Gabroo could not verify this voice session. Please try recording again.");
   await discardRequestAudio();
   if(!isCurrentTranscription())return;
   setTranscript(result.transcript);setReviewedTranscript(result.transcript.text);setVoiceReceiptId(result.receipt_id);
   setSpeechNotice("Transcript ready. Review or edit it below. Nothing has been sent to Gabroo yet.");
  }catch(reason){
   await discardRequestAudio();
   if(isCurrentTranscription())setSpeechNotice(reason instanceof Error?reason.message:"Could not transcribe this recording. Your audio will be discarded.");
  }finally{
   if(transcriptionUploadControllerRef.current===controller){
    transcriptionUploadControllerRef.current=null;
    if(!isCurrentTranscription())await discardRequestAudio();
    if(screenFocusedRef.current)setTranscriptionBusy(false);
   }
  }
 };
 const sendReviewedTranscript=async()=>{
  if(!voiceConsent||!transcriptionConsent||!active||transcriptionConversationIdRef.current!==active.id||!transcript||!voiceReceiptId||!reviewedTranscript.trim()||busy||messagePersistenceRef.current)return;
  if(!isGabrooConversationContextCurrent({selectedLessonId:currentLessonId,conversationLessonId:active.current_lesson_id})){setError("This voice transcript belongs to a different lesson context. Return to its original lesson before sending it.");return;}
  messagePersistenceRef.current=true;
  const voiceMessageOwnerId=++messagePersistenceOwnerRef.current;
  const releaseMessagePersistence=()=>{if(isGabrooMessagePersistenceOwnerCurrent({ownerId:voiceMessageOwnerId,activeOwnerId:messagePersistenceOwnerRef.current}))messagePersistenceRef.current=false;};
  const focusGeneration=screenFocusGeneration.current;
  const actionGeneration=conversationActionRequestId.current;
  const conversationId=active.id;
  const consentGeneration=transcriptionRequestId.current;
  const confirmed=confirmGabrooTranscript({providerTranscript:transcript,reviewedText:reviewedTranscript,confirmed:true});
  const pending=pendingMessageRequestRef.current;
  if(pending&&(pending.conversationId!==conversationId||pending.text!==confirmed.text||pending.voiceReceiptId!==(voiceReceiptId??undefined))){releaseMessagePersistence();setError("A previous message is still awaiting confirmation. Return to its conversation and retry it before sending another message.");return;}
  const messageRequest=pending??{conversationId,text:confirmed.text,requestId:createGabrooMessageRequestId(),...(voiceReceiptId?{voiceReceiptId}:{})};
  const storageKey=pendingMessageStorageKeyRef.current;
  if(!storageKey){releaseMessagePersistence();setError("Secure message recovery is not ready. Reload Gabroo before sending.");return;}
  try{await savePendingGabrooMessage(storageKey,messageRequest);}catch{releaseMessagePersistence();setError("Could not securely save this pending message. It has not been sent; please try again.");return;}
  if(consentGeneration!==transcriptionRequestId.current){
   let recoveryCopyCleared=true;
   try{await clearPendingGabrooMessage(storageKey,messageRequest.requestId);}catch{
    recoveryCopyCleared=false;
    pendingMessageRequestRef.current=messageRequest;
   }
   if(recoveryCopyCleared&&pendingMessageRequestRef.current?.requestId===messageRequest.requestId)pendingMessageRequestRef.current=null;
   setTranscript(null);setReviewedTranscript("");setVoiceReceiptId(null);setTranscriptionConsent(false);setTranscriptionDurationMs(0);transcriptionConversationIdRef.current=null;
   releaseMessagePersistence();
   setSpeechNotice(recoveryCopyCleared?"Voice consent was withdrawn before this transcript was sent. The reviewed message was not submitted; record and review again only if you choose to give consent.":"Voice consent was withdrawn before this transcript was sent. It was not submitted, but its secure recovery copy could not be cleared. It is blocked from text-message retry; please retry only through a fresh, consented transcript review.");
   return;
  }
  pendingMessageRequestRef.current=messageRequest;
  if(!screenFocusedRef.current||focusGeneration!==screenFocusGeneration.current||actionGeneration!==conversationActionRequestId.current){releaseMessagePersistence();return;}
  const requestId=++conversationActionRequestId.current;
  const isCurrentVoiceMessageAction=()=>isGabrooMessageRecoveryUpdateCurrent({
   requestId,activeRequestId:conversationActionRequestId.current,
   selectedLessonId:currentLessonIdRef.current,
   conversationLessonId:activeConversationLessonIdRef.current,
   activeConversationId:activeConversationIdRef.current,
   responseConversationId:conversationId,
  });
  setBusy(true);setError("");
  voiceMessageDispatchedRef.current=true;
  try{
   const result=await sendGabrooMessage(conversationId,confirmed.text,messageRequest.requestId,messageRequest.voiceReceiptId);
   if(requestId!==conversationActionRequestId.current)return;
   if(!isGabrooMessageResponseCurrent({selectedLessonId:currentLessonIdRef.current,conversationLessonId:activeConversationLessonIdRef.current,activeConversationId:activeConversationIdRef.current,responseConversationId:conversationId})){
    setError("Gabroo replied to the previous lesson conversation. Your reviewed voice message remains safely saved for recovery; return to that lesson to restore its history.");
    return;
   }
   // Refresh the learner-owned speaking history before attaching the reply
   // to screen state. The selected conversation may change during this await.
   let refreshedSpeakingActivity:GabrooSpeakingActivity|null=null;
   let speakingActivityRefreshCompleted=false;
   if(messageRequest.voiceReceiptId&&active?.learning_session_id){
    try{
     const detail=await getGabrooConversation(conversationId);
     refreshedSpeakingActivity=detail.speaking_activity;
     speakingActivityRefreshCompleted=true;
    }catch{
     // The confirmed message remains saved; history can be refreshed on reopen.
    }
   }
   if(requestId!==conversationActionRequestId.current||!isGabrooMessageResponseCurrent({selectedLessonId:currentLessonIdRef.current,conversationLessonId:activeConversationLessonIdRef.current,activeConversationId:activeConversationIdRef.current,responseConversationId:conversationId})){
    setError("Gabroo confirmed the voice message, but the selected lesson or conversation changed before history could refresh. Its secure recovery copy has been retained; reopen the original lesson to restore the conversation.");
    return;
   }
   setMessages(current=>[...current,...result.messages]);
   if(speakingActivityRefreshCompleted)setSpeakingActivity(refreshedSpeakingActivity);
   updateConversationAfterReply(conversationId);
   if(pendingMessageRequestRef.current?.requestId===messageRequest.requestId){
    try{
     await clearPendingGabrooMessage(storageKey,messageRequest.requestId);
     if(pendingMessageRequestRef.current?.requestId===messageRequest.requestId)pendingMessageRequestRef.current=null;
    }catch{
     if(isCurrentVoiceMessageAction())setError("Gabroo replied, but the secure recovery copy could not be cleared. Keep this conversation open and retry the same message only if it is still shown as pending.");
    }
   }
   if(!isCurrentVoiceMessageAction())return;
   setLearnerSpeechUsage(current=>addGabrooLearnerSpeechTurn(current,transcriptionDurationMs,confirmed.text));
   setTranscript(null);setReviewedTranscript("");setVoiceReceiptId(null);setTranscriptionConsent(false);setTranscriptionDurationMs(0);transcriptionConversationIdRef.current=null;
  }catch(reason){if(requestId===conversationActionRequestId.current){
   if(reason instanceof AuthApiError&&reason.status===410){
    try{
     await clearPendingGabrooMessage(storageKey,messageRequest.requestId);
     if(pendingMessageRequestRef.current?.requestId===messageRequest.requestId)pendingMessageRequestRef.current=null;
     if(!isCurrentVoiceMessageAction())return;
     voiceMessageDispatchedRef.current=false;
     setDraft(confirmed.text);
     setTranscript(null);setReviewedTranscript("");setVoiceReceiptId(null);setTranscriptionConsent(false);setTranscriptionDurationMs(0);transcriptionConversationIdRef.current=null;
     setSpeechNotice("Your voice confirmation expired before Gabroo received it. Your reviewed words have been placed in the text composer, but have not been sent. Review or edit them and send as a text message, or record a fresh voice message with consent.");
     setError("");
    }catch{
     if(isCurrentVoiceMessageAction())setError("Your voice confirmation expired. The reviewed words remain in secure recovery, but could not be cleared. Reload Gabroo and recover this message before starting another one.");
    }
   }else if(reason instanceof AuthApiError&&reason.status===409){try{await refreshConversationAfterConflict(conversationId,requestId);}catch{if(requestId===conversationActionRequestId.current)setError("This conversation changed while Gabroo was replying. Reload the conversation before retrying.");}}
   else setError(reason instanceof Error?reason.message:"Could not send the reviewed transcript.");
  }}
  finally{if(pendingMessageRequestRef.current?.requestId!==messageRequest.requestId)voiceMessageDispatchedRef.current=false;releaseMessagePersistence();if(requestId===conversationActionRequestId.current)setBusy(false);}
 };
 const requestVoicePermission=async()=>{
  if(!voiceConsent||voicePermissionBusy)return;
  const requestId=++voicePermissionRequestId.current;
  const focusGeneration=screenFocusGeneration.current;
  setVoicePermissionBusy(true);setSpeechNotice("");
  try{
   const requesting=voiceSessionState==="interrupted"
    ?transitionGabrooVoiceSession(voiceSessionState,{type:"resume"})
    :transitionGabrooVoiceSession(voiceSessionState==="error"||voiceSessionState==="ready"
     ?transitionGabrooVoiceSession(voiceSessionState,{type:"reset"})
     :voiceSessionState,{type:"start",consentGranted:true});
   setVoiceSessionState(requesting);
   const permission=await Audio.requestPermissionsAsync();
   if(!isGabrooVoicePermissionRequestCurrent({requestId,activeRequestId:voicePermissionRequestId.current,focusGeneration,activeFocusGeneration:screenFocusGeneration.current,screenFocused:screenFocusedRef.current,appActive:appIsActiveRef.current}))return;
   if(permission.granted){
    setVoiceSessionState(transitionGabrooVoiceSession(requesting,{type:"permission_granted"}));
    setVoicePermissionStatus("granted");
   }else{
    setVoiceSessionState(transitionGabrooVoiceSession(requesting,{type:"permission_denied"}));
    setVoicePermissionStatus("denied");
   }
  }catch(reason){
   if(isGabrooVoicePermissionRequestCurrent({requestId,activeRequestId:voicePermissionRequestId.current,focusGeneration,activeFocusGeneration:screenFocusGeneration.current,screenFocused:screenFocusedRef.current,appActive:appIsActiveRef.current})){
    setVoiceSessionState("error");
    setSpeechNotice(reason instanceof Error?reason.message:"Could not request microphone permission.");
   }
  }finally{if(isGabrooVoicePermissionRequestCurrent({requestId,activeRequestId:voicePermissionRequestId.current,focusGeneration,activeFocusGeneration:screenFocusGeneration.current,screenFocused:screenFocusedRef.current,appActive:appIsActiveRef.current}))setVoicePermissionBusy(false);}
 };
 const startLocalCapture=async()=>{
  const focusGeneration=screenFocusGeneration.current;
  if(!voiceCaptureConsent||voiceSessionState!=="ready"||recordingOperationRef.current||recordingRef.current||transcriptionRecordingRef.current||transcriptionUriRef.current)return;
  recordingOperationRef.current=true;
  setRecordingBusy(true);setSpeechNotice("");
  try{
   await Audio.setAudioModeAsync({allowsRecordingIOS:true,playsInSilentModeIOS:true,shouldDuckAndroid:true});
   if(focusGeneration!==screenFocusGeneration.current||!screenFocusedRef.current||!appIsActiveRef.current){
    await Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true}).catch(()=>undefined);
    return;
   }
   const created=await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
   if(focusGeneration!==screenFocusGeneration.current||!screenFocusedRef.current||!appIsActiveRef.current){
    await created.recording.stopAndUnloadAsync().catch(()=>undefined);
    const abandonedUri=created.recording.getURI();
    if(abandonedUri)await FileSystem.deleteAsync(abandonedUri,{idempotent:true}).catch(()=>undefined);
    await Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true}).catch(()=>undefined);
    return;
   }
   recordingRef.current=created.recording;
   created.recording.setProgressUpdateInterval(250);
   created.recording.setOnRecordingStatusUpdate(status=>{
    if(status.isRecording&&status.durationMillis>=GABROO_LOCAL_CAPTURE_MAX_MS){
     created.recording.setOnRecordingStatusUpdate(null);
     void stopAndDiscardLocalCapture();
    }
   });
   if(focusGeneration===screenFocusGeneration.current&&screenFocusedRef.current&&appIsActiveRef.current){
    setVoiceSessionState(current=>transitionGabrooVoiceSession(current,{type:"begin_capture"}));
    setRecordingActive(true);
   }
  }catch(reason){
   const recording=recordingRef.current;recordingRef.current=null;
   if(recording){
    try{await recording.stopAndUnloadAsync();const uri=recording.getURI();if(uri)await FileSystem.deleteAsync(uri,{idempotent:true});}catch{}
   }
   if(focusGeneration===screenFocusGeneration.current&&screenFocusedRef.current&&appIsActiveRef.current){
    setVoiceSessionState("error");
    setSpeechNotice(reason instanceof Error?reason.message:"Could not start the microphone test.");
   }
   await Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true}).catch(()=>undefined);
  }finally{
   recordingOperationRef.current=false;
   if(focusGeneration===screenFocusGeneration.current)setRecordingBusy(false);
   if((!appIsActiveRef.current||!screenFocusedRef.current)&&recordingRef.current)void stopAndDiscardLocalCapture();
  }
 };
 const stopAndDiscardLocalCapture=async()=>{
  const focusGeneration=screenFocusGeneration.current;
  const recording=recordingRef.current;
  if(!recording||recordingOperationRef.current)return;
  recordingOperationRef.current=true;
  setRecordingBusy(true);setSpeechNotice("");
  let uri=recording.getURI();
  recording.setOnRecordingStatusUpdate(null);
  let deleted=false;
  try{
   await recording.stopAndUnloadAsync();
   uri=recording.getURI()??uri;
   recordingRef.current=null;
   if(focusGeneration===screenFocusGeneration.current&&screenFocusedRef.current&&appIsActiveRef.current)setVoiceSessionState(current=>current==="listening"?transitionGabrooVoiceSession(current,{type:"capture_stopped"}):current);
   if(uri){await FileSystem.deleteAsync(uri,{idempotent:true});deleted=true;}
   if(focusGeneration===screenFocusGeneration.current&&screenFocusedRef.current&&appIsActiveRef.current){
    setVoiceSessionState(current=>current==="transcribing"?transitionGabrooVoiceSession(current,{type:"capture_discarded"}):current);
    setRecordingActive(false);
    setSpeechNotice("Microphone test completed. The temporary recording was deleted from this device. No audio was uploaded or transcribed.");
   }
  }catch(reason){
   recordingRef.current=null;
   if(focusGeneration===screenFocusGeneration.current&&screenFocusedRef.current&&appIsActiveRef.current){
    setRecordingActive(false);
    setVoiceSessionState("error");
    setSpeechNotice(reason instanceof Error?reason.message:"Could not safely finish and discard the recording. Please check device storage.");
   }
  }finally{
   if(uri&&!deleted)await FileSystem.deleteAsync(uri,{idempotent:true}).catch(()=>undefined);
   await Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true}).catch(()=>undefined);
   recordingOperationRef.current=false;
   if(focusGeneration===screenFocusGeneration.current)setRecordingBusy(false);
  }
 };
 // A mounted screen can receive a new lesson route without losing focus.
 // Detach the previous lesson's conversation immediately rather than leaving
 // it visible or writable under the newly selected lesson.
 useEffect(()=>{
  if(!active||isGabrooConversationContextCurrent({selectedLessonId:currentLessonId,conversationLessonId:active.current_lesson_id}))return;
  // Invalidate any microphone setup that is still awaiting a native permission
  // or recording operation; the in-flight starter will discard its result.
  screenFocusGeneration.current+=1;
  voicePermissionRequestId.current+=1;
  setVoicePermissionBusy(false);
  setRecordingBusy(false);
  setTranscriptionBusy(false);
  conversationActionRequestId.current+=1;
  speechRunRef.current+=1;
  void Speech.stop().catch(()=>undefined);
  setSpeakingMessageId(null);
  transcriptionRequestId.current+=1;
  transcriptionUploadControllerRef.current?.abort();
  if(recordingRef.current&&!recordingOperationRef.current)void stopAndDiscardLocalCapture();
  if(!transcriptionOperationRef.current&&(transcriptionRecordingRef.current||transcriptionUriRef.current))void discardTranscriptionAudio();
  setActive(null);
  setMessages([]);
  setSpeakingActivity(null);
  setSpeakingHistoryLoading(false);
  challengeProgressConversationIdRef.current=null;
  setChallengeProgress(null);
  setChallengeProgressError("");
  setError("The selected lesson changed. The previous lesson conversation was closed here; open its original lesson to continue it.");
 },[active?.id,active?.current_lesson_id,currentLessonId]);
 useEffect(()=>{
  const subscription=AppState.addEventListener("change",state=>{
   appIsActiveRef.current=state==="active";
   if(state==="active"){
    // Background cleanup intentionally avoids screen updates. Reconcile the
    // recording indicator only after all native/upload owners have released it.
    if(shouldReconcileGabrooTranscriptionRecordingState({appActive:appIsActiveRef.current,screenFocused:screenFocusedRef.current,hasRecording:transcriptionRecordingRef.current!==null,hasAudioUri:transcriptionUriRef.current!==null,operationActive:transcriptionOperationRef.current,uploadActive:transcriptionUploadControllerRef.current!==null})){
     setTranscriptionRecording(false);
     setTranscriptionBusy(false);
    }
   }else{
    // A native permission prompt may resolve after the app is backgrounded.
    // Invalidate it now so its late result cannot change the voice session.
    voicePermissionRequestId.current+=1;
    setVoicePermissionBusy(false);
    setVoiceSessionState(current=>["requesting_permission","ready","listening","transcribing","generating","speaking"].includes(current)?transitionGabrooVoiceSession(current,{type:"interrupt"}):current);
    setRecordingActive(false);
    speechRunRef.current+=1;
    void Speech.stop().catch(()=>undefined);
    setSpeakingMessageId(null);
    transcriptionRequestId.current+=1;
    const transcriptionUploadActive=transcriptionUploadControllerRef.current!==null;
    transcriptionUploadControllerRef.current?.abort();
    if(!transcriptionUploadActive)setTranscriptionBusy(false);
    if(recordingRef.current&&!recordingOperationRef.current)void stopAndDiscardLocalCapture();
    if(!transcriptionUploadActive&&!transcriptionOperationRef.current&&(transcriptionRecordingRef.current||transcriptionUriRef.current))void discardTranscriptionAudio();
    else if(!transcriptionUploadActive&&transcriptionUriRef.current){
     const uri=transcriptionUriRef.current;transcriptionUriRef.current=null;
     void FileSystem.deleteAsync(uri,{idempotent:true}).catch(()=>undefined);
     setSpeechNotice("Voice transcription was interrupted. Please record again when you return.");
    }
   }
  });
  return ()=>subscription.remove();
 },[]);
 const resetVoiceConsent=()=>{
  // Clearing consent invalidates pending OS permission and provider requests.
  voicePermissionRequestId.current+=1;
  setVoicePermissionBusy(false);
  transcriptionRequestId.current+=1;
  transcriptionUploadControllerRef.current?.abort();
  void discardTranscriptionAudio();
  const recoverableVoiceMessage=isPendingGabrooVoiceMessage(pendingMessageRequestRef.current);
  if(!recoverableVoiceMessage){
   setTranscript(null);setReviewedTranscript("");setVoiceReceiptId(null);setTranscriptionDurationMs(0);transcriptionConversationIdRef.current=null;
  }
  setTranscriptionConsent(false);
  setVoiceConsent(false);
  setVoiceCaptureConsent(false);
  setVoicePermissionStatus("not_requested");
  setVoiceSessionState(current=>current==="ready"||current==="error"||current==="interrupted"
   ?transitionGabrooVoiceSession(current,{type:"reset"})
   :"idle");
  setSpeechNotice(recoverableVoiceMessage
   ?voiceMessageDispatchedRef.current
    ?"In-app consent cleared. The send was already attempted and may have reached Gabroo; withdrawal cannot recall it. Wait for the reply before retrying. Any retry will use the same saved request."
    :"In-app consent cleared. Your already-reviewed message remains saved but unsent. Re-enable consent and confirm again to retry; no new audio will be uploaded."
   :"In-app consent cleared. If microphone access was already granted by your device, revoke it in Gabenglish's device permission settings.");
 };
 const toggleVoiceConsent=()=>{
  if(voiceConsent){resetVoiceConsent();return;}
  setVoiceConsent(true);
  setSpeechNotice("");
 };
 const changeSpeechRate=async(delta:number)=>{
  const next=adjustGabrooSpeechRate(speechRate,delta);
  if(next===speechRate)return;
  const requestId=++speechRateRequestId.current;
  const previousRate=speechRate;
  setSpeechRate(next);setSpeechNotice("");setSpeechSaving(true);
  try{await updateLearnerPreferences({gabroo_speech_rate:next});}
  catch(reason){if(requestId===speechRateRequestId.current){setSpeechRate(previousRate);setSpeechNotice(reason instanceof Error?reason.message:"Could not save your speaking speed.");}}
  finally{if(requestId===speechRateRequestId.current)setSpeechSaving(false);}
 };
 const remove=async()=>{
  if(!active||conversationWriteInFlightRef.current||messagePersistenceRef.current||pendingMessageRequestRef.current)return;
  if(!isGabrooConversationContextCurrent({selectedLessonId:currentLessonId,conversationLessonId:active.current_lesson_id})){setError("This conversation belongs to a different lesson context. Return to its original lesson before deleting it.");return;}
  conversationWriteInFlightRef.current=true;
  const conversationId=active.id;
  const requestId=++conversationActionRequestId.current;
  setBusy(true);setError("");
  try{await deleteGabrooConversation(conversationId);if(requestId!==conversationActionRequestId.current)return;setConversations(current=>current.filter(item=>item.id!==conversationId));setActive(current=>current?.id===conversationId?null:current);setSpeakingActivity(null);setSpeakingHistoryLoading(false);if(challengeProgressConversationIdRef.current===conversationId){challengeProgressConversationIdRef.current=null;setChallengeProgress(null);setChallengeProgressError("");}setMessages(current=>active?.id===conversationId?[]:current);}
  catch(reason){if(requestId===conversationActionRequestId.current)setError(reason instanceof Error?reason.message:"Could not delete this conversation.");}
  finally{if(isGabrooConversationActionCurrent({requestId,activeRequestId:conversationActionRequestId.current})){conversationWriteInFlightRef.current=false;setBusy(false);}}
 };
 const challengeInsight=buildVocabularyChallengeInsight(challengeHistory);
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
  <View style={s.top}><Link href="/home" style={s.back}>‹ Learning home</Link><BrandMark size={46}/><Text style={s.brand}>Gabroo</Text><Text style={s.subtitle}>{companionCopy.subtitle}</Text></View>
  {loading?<ActivityIndicator size="large" color={colors.primary} style={{marginTop:40}}/>:!subscription?.active?<View style={s.panel}><Text style={s.title}>{companionCopy.unavailableTitle}</Text><Text style={s.copy}>Open conversations with Gabroo are included with an active Gabenglish subscription. Your free English analysis remains available in your account.</Text><Link href="/account" style={s.action}>Go to your account</Link></View>:<>
   {!active?<><View style={s.panel}><Text style={s.title}>Talk about anything suitable for practice.</Text><Text style={s.copy}>{initialVocabularyChallenge?"Your selected words are ready as an editable multi-word role-play. Start the conversation, review the prompt, then send it when you are ready. Gabroo will invite you to use the words naturally across the conversation.":vocabularyPracticePrompt?"Your selected vocabulary word is ready as an editable message. Start a conversation, review the prompt, then send it when you are ready. Gabroo will ask you to use the word in your own everyday sentence.":isLessonTransfer?"Let's use what you're learning in a fresh everyday situation. Gabroo will ask one question at a time, let you answer first, and offer gentle feedback. You can edit the prompt before sending.":currentExerciseId?"This is a focused revision session for the exercise you selected. Ask Gabroo for a hint, explain what you found difficult, and practise a fresh retry. Your revision attempts remain separate from the original lesson record.":currentLessonId?"This conversation will include the published lesson you came from, so Gabroo can explain its examples, vocabulary and exercises.":"Work, travel, daily life, hobbies or a topic you are curious about. Choose how much correction you want as we build out the conversation experience."}</Text>{!currentLessonId&&!initialVocabularyChallenge&&!vocabularyPracticePrompt?<View style={s.dailyPromptCard}>
    <Text style={s.dailyPromptEyebrow}>TODAY’S SPEAKING PRACTICE</Text>
    <Text style={s.dailyPromptTitle}>{dailyPrompt.title}</Text>
    <Text style={s.copy}>{dailyPrompt.prompt}</Text>
    <Text style={s.dailyPromptHint}>{dailyPrompt.practiceHint}</Text>
    <Pressable disabled={busy} accessibilityRole="button" accessibilityLabel="Start today's speaking practice" onPress={()=>{setMode("topic_practice");setDraft(dailyPrompt.prompt);void start("topic_practice");}} style={[s.dailyPromptButton,busy&&s.disabled]}><Text style={s.buttonText}>Practise with Gabroo</Text></Pressable>
   </View>:currentLessonId?<View style={s.dailyPromptCard}>
    <Text style={s.dailyPromptEyebrow}>{currentExerciseId?(isRevisionSession?"REVISION PRACTICE":"EXERCISE PRACTICE"):"LESSON SUPPORT"}</Text>
    <Text style={s.dailyPromptTitle}>{currentExerciseId?(isRevisionSession?"Build confidence with a fresh retry":"Work through the exercise together"):"Explore this lesson with Gabroo"}</Text>
    <Text style={s.copy}>{currentExerciseId?(isRevisionSession?"Tell Gabroo which part felt difficult. Ask for a small hint, explain your thinking, then try the idea in a fresh sentence before returning to focused practice.":"Ask for an explanation or a hint. Gabroo can help you reason through the task, but you should write and submit your own final answer in the lesson."):"Ask Gabroo to explain a concept, clarify an example, or practise the lesson vocabulary in your own words."}</Text>
    <Text style={s.dailyPromptHint}>The lesson is attached as context. Your exercise answer is not sent automatically.</Text>{isLessonTransfer?<View style={s.exerciseCoachOptions}>{getLessonTransferScenarios(learningDirection).map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityState={{selected:selectedLessonTransferScenarioId===item.id,disabled:busy}} disabled={busy} onPress={()=>{setSelectedLessonTransferScenarioId(item.id);setDraft(item.prompt);}} style={[s.exerciseCoachChip,selectedLessonTransferScenarioId===item.id&&s.modeSelected,busy&&s.disabled]}><Text style={[s.exerciseCoachChipText,selectedLessonTransferScenarioId===item.id&&s.modeTextSelected]}>{item.label}</Text></Pressable>)}</View>:null}
   </View>:null}<Text style={s.modeLabel}>Choose your conversation style</Text><View style={s.modeGrid}>{conversationModes.filter(item=>isGabrooModeAllowed(item.value,isLessonTransfer)).map(item=><Pressable key={item.value} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{selected:mode===item.value}} disabled={busy} onPress={()=>setMode(item.value)} style={[s.modeChip,mode===item.value&&s.modeSelected]}><Text style={[s.modeText,mode===item.value&&s.modeTextSelected]}>{item.label}</Text></Pressable>)}</View><Pressable accessibilityRole="button" accessibilityLabel={initialVocabularyChallenge?"Start multi-word vocabulary challenge with Gabroo":vocabularyPracticePrompt?"Start vocabulary practice with Gabroo":isLessonTransfer?"Practise this lesson in a new situation with Gabroo":currentExerciseId?"Practise this exercise with Gabroo":currentLessonId?"Ask Gabroo about this lesson":"Start a conversation with Gabroo"} disabled={busy||!!pendingMessageRequestRef.current} onPress={()=>void start()} style={[s.button,(busy||!!pendingMessageRequestRef.current)&&s.disabled]}>{busy?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>{initialVocabularyChallenge?"Start multi-word challenge with Gabroo":vocabularyPracticePrompt?"Start vocabulary practice with Gabroo":isLessonTransfer?"Practise this lesson in a new situation":currentExerciseId?"Practise this exercise with Gabroo":currentLessonId?"Ask Gabroo about this lesson":"Start a conversation"}</Text>}</Pressable></View><Text style={s.section}>Your conversations</Text>{conversations.length===0?<Text style={s.empty}>Your saved conversations will appear here.</Text>:conversations.map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title??"Conversation"} accessibilityHint="Opens this saved conversation." disabled={busy} onPress={()=>openConversation(item)} style={[s.listItem,busy&&s.disabled]}><Text style={s.listTitle}>{item.title??"Conversation"}</Text><Text style={s.listMeta}>{item.turn_count} exchanges · {new Date(item.updated_at).toLocaleDateString()}</Text></Pressable>)}</>:<>
    <View style={s.conversationHeader}><Pressable accessibilityRole="button" accessibilityLabel="Back to all conversations" disabled={busy||pendingMessageRequestRef.current?.conversationId===active.id} onPress={()=>{conversationActionRequestId.current+=1;setBusy(false);setActive(null);setMessages([]);setSpeakingActivity(null);setSpeakingHistoryLoading(false);challengeProgressConversationIdRef.current=null;setChallengeProgress(null);setChallengeProgressError("");}}><Text style={s.back}>‹ All conversations</Text></Pressable>{currentLessonId?<Link href={`/lesson/${currentLessonId}`} accessibilityRole="link" style={s.back}>‹ Return to lesson</Link>:null}<Pressable accessibilityRole="button" accessibilityLabel="Delete this conversation" accessibilityHint="Deletes this saved conversation." onPress={remove} disabled={busy||pendingMessageRequestRef.current?.conversationId===active.id}><Text style={s.delete}>Delete</Text></Pressable></View>
    {active.current_lesson_id?<Link href={{pathname:"/lesson/[id]",params:{id:active.current_lesson_id,...(active.current_exercise_id?{exerciseId:active.current_exercise_id}:{})}}} style={s.action}>{active.current_exercise_id?"← Return to this exercise for an independent retry":"← Return to this lesson"}</Link>:null}
    <View style={s.voiceControls}><Text style={s.voiceTitle}>Playback speed · {speechRate.toFixed(2).replace(/0$/,"")}×</Text><View style={s.voiceSpeedRow}><Pressable accessibilityRole="button" accessibilityLabel="Slow Gabroo speech" disabled={speechRate<=0.75||busy||speechSaving} onPress={()=>void changeSpeechRate(-0.05)} style={s.voiceSpeedButton}><Text style={s.voiceSpeedButtonText}>−</Text></Pressable><Text style={s.voiceSpeedHint}>Applies to the next listen or replay</Text><Pressable accessibilityRole="button" accessibilityLabel="Speed up Gabroo speech" disabled={speechRate>=1.5||busy||speechSaving} onPress={()=>void changeSpeechRate(0.05)} style={s.voiceSpeedButton}><Text style={s.voiceSpeedButtonText}>+</Text></Pressable></View></View><View style={s.voicePermissionPanel}>
     <Text style={s.voiceTitle}>Prepare voice conversations</Text>
     <Text style={s.voicePermissionCopy}>Microphone access is requested only after you agree below. Recording and transcription are separate permissions. Your speech is never uploaded without a separate action.</Text>
     <View style={s.recognitionStatusPanel}><Text style={s.captureConsentTitle}>Voice recognition availability</Text><Text accessibilityRole="text" accessibilityLiveRegion="polite" style={s.captureConsentCopy}>{recognitionStatus===null?"Could not verify voice recognition availability. The local microphone test remains available; uploads stay disabled.":recognitionStatus.available?"Speech recognition is available. The learner review step is required before any transcript can be sent to Gabroo.":"Speech recognition provider is not connected yet. Your recordings will remain on this device and cannot be uploaded for transcription."}</Text></View>
     <Pressable accessibilityRole="checkbox" accessibilityLabel="Consent to microphone permission for Gabroo voice conversations" accessibilityState={{checked:voiceConsent}} onPress={toggleVoiceConsent} style={s.consentRow}>
      <View style={[s.consentBox,voiceConsent&&s.consentBoxChecked]}>{voiceConsent?<Text style={s.consentCheck}>✓</Text>:null}</View>
      <Text style={s.consentText}>I agree to let Gabenglish request microphone permission for a future voice conversation with Gabroo.</Text>
     </Pressable>
     {voicePermissionStatus==="granted"?<Text accessibilityRole="text" accessibilityLiveRegion="polite" style={s.permissionGranted}>Microphone permission granted. No recording has started.</Text>:voicePermissionStatus==="denied"?<Text accessibilityRole="text" accessibilityLiveRegion="polite" style={s.permissionDenied}>Microphone permission was not granted. You can review it in your device settings.</Text>:null}
     {voicePermissionStatus==="granted"&&recognitionStatus?.available?<View style={s.captureConsentPanel}>
      <Text style={s.captureConsentTitle}>Speak to Gabroo · voice input</Text>
      <Text style={s.captureConsentCopy}>This is separate from the local microphone test. If you agree, a recording of up to 15 seconds is temporarily kept on this device. It is uploaded to the configured speech-recognition provider only when you press Review & transcribe. The returned text is shown for your review and is never sent to Gabroo until you confirm. Provider-side retention is subject to that provider's policy.</Text>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={isPendingGabrooVoiceMessage(pendingMessageRequestRef.current)?"Consent to share the saved reviewed voice transcript":"Consent to send this recording to speech recognition for transcription"} accessibilityState={{checked:transcriptionConsent}} disabled={transcriptionRecording||transcriptionBusy||!!transcript&&!isPendingGabrooVoiceMessage(pendingMessageRequestRef.current)} onPress={()=>setTranscriptionConsent(value=>!value)} style={s.consentRow}>
       <View style={[s.consentBox,transcriptionConsent&&s.consentBoxChecked]}>{transcriptionConsent?<Text style={s.consentCheck}>✓</Text>:null}</View>
       <Text style={s.consentText}>{isPendingGabrooVoiceMessage(pendingMessageRequestRef.current)?"I consent to share this saved, reviewed voice transcript with Gabroo after I explicitly confirm it again. No new audio will be uploaded.":"I consent to send this recording to the speech-recognition provider for transcription, with the transcript shown to me before it is shared with Gabroo."}</Text>
      </Pressable>
      {transcriptionRecording?<Text accessibilityRole="text" accessibilityLiveRegion="polite" style={s.permissionGranted}>Recording… it will stop automatically after 15 seconds.</Text>:null}
      {transcriptionRecording?<Pressable accessibilityRole="button" accessibilityLabel="Stop voice recording" disabled={transcriptionBusy} onPress={()=>void stopTranscriptionCapture()} style={s.captureButton}><Text style={s.buttonText}>Stop recording</Text></Pressable>:null}
      {!transcriptionRecording&&!transcriptionUriRef.current&&!transcript?<Pressable accessibilityRole="button" accessibilityLabel="Start voice recording" disabled={!transcriptionConsent||transcriptionBusy} onPress={()=>void startTranscriptionCapture()} style={[s.permissionButton,(!transcriptionConsent||transcriptionBusy)&&s.disabled]}><Text style={s.buttonText}>Start voice recording</Text></Pressable>:null}
      {transcriptionUriRef.current?<><Pressable accessibilityRole="button" accessibilityLabel="Review and transcribe recording" disabled={transcriptionBusy} onPress={()=>void reviewAndTranscribe()} style={[s.permissionButton,transcriptionBusy&&s.disabled]}><Text style={s.buttonText}>Review & transcribe</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Discard voice recording" disabled={transcriptionBusy} onPress={()=>void discardTranscriptionAudio()} style={s.permissionReset}><Text style={s.permissionResetText}>Discard recording</Text></Pressable></>:null}
      {transcript?<View style={s.captureConsentPanel}>
       <Text style={s.captureConsentTitle}>Review your words</Text>
       <Text style={s.captureConsentCopy}>Edit anything that was not recognised correctly. Gabroo will receive only the text you confirm below.</Text>
       <TextInput accessibilityLabel="Review and edit your recognized transcript" value={reviewedTranscript} onChangeText={setReviewedTranscript} multiline editable={!busy&&!pendingMessageRequestRef.current} style={s.input} placeholder="Your recognised words…"/>
       <Text style={s.captureConsentCopy}>Session estimate: {formatGabrooRecordingDuration(transcriptionDurationMs)} audio · {measureGabrooSpeechText(reviewedTranscript).wordCount} reviewed words · {measureGabrooSpeechText(reviewedTranscript).utf8ByteCount} UTF-8 bytes. Word counts are approximate and are not provider billing units.</Text>
       <Pressable accessibilityRole="button" accessibilityLabel="Confirm and send reviewed transcript to Gabroo" disabled={!reviewedTranscript.trim()||busy} onPress={()=>void sendReviewedTranscript()} style={[s.permissionButton,(!reviewedTranscript.trim()||busy)&&s.disabled]}><Text style={s.buttonText}>Confirm & send to Gabroo</Text></Pressable>
       <Pressable accessibilityRole="button" accessibilityLabel="Discard reviewed transcript" disabled={busy} onPress={()=>{setTranscript(null);setReviewedTranscript("");setVoiceReceiptId(null);setTranscriptionConsent(false);setTranscriptionDurationMs(0);}} style={s.permissionReset}><Text style={s.permissionResetText}>Discard transcript</Text></Pressable>
      </View>:null}
     </View>:null}
     {voicePermissionStatus==="granted"?<View style={s.captureConsentPanel}>
      <Text style={s.captureConsentTitle}>Optional local microphone test</Text>
      <Text style={s.captureConsentCopy}>This is a separate recording consent. A short temporary recording stays on this device only and is deleted when you stop. It is not uploaded, saved to your account or sent for transcription. This test is not a voice conversation.</Text>
      <Pressable accessibilityRole="checkbox" accessibilityLabel="Consent to make a temporary local microphone test recording that will be deleted" accessibilityState={{checked:voiceCaptureConsent}} disabled={recordingActive||recordingBusy} onPress={()=>setVoiceCaptureConsent(value=>!value)} style={s.consentRow}>
       <View style={[s.consentBox,voiceCaptureConsent&&s.consentBoxChecked]}>{voiceCaptureConsent?<Text style={s.consentCheck}>✓</Text>:null}</View>
       <Text style={s.consentText}>I agree to make a temporary local microphone test recording and have it deleted when I stop.</Text>
      </Pressable>
      {recordingActive?<Text accessibilityRole="text" accessibilityLiveRegion="polite" style={s.permissionGranted}>Microphone is recording. Select Stop & delete recording when finished.</Text>:null}
      <Pressable accessibilityRole="button" accessibilityLabel={recordingActive?"Stop and delete local microphone recording":"Start local microphone test"} disabled={recordingBusy||(!recordingActive&&(!voiceCaptureConsent||voiceSessionState!=="ready"))} onPress={()=>void(recordingActive?stopAndDiscardLocalCapture():startLocalCapture())} style={[s.captureButton,recordingBusy&&s.disabled,recordingActive&&s.captureStopButton]}>
       {recordingBusy?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>{recordingActive?"Stop & delete recording":"Start local microphone test"}</Text>}
      </Pressable>
     </View>:null}
     <View style={s.permissionActions}>
      <Pressable accessibilityRole="button" accessibilityLabel={voiceSessionState==="interrupted"?"Resume voice session":voicePermissionStatus==="denied"?"Try microphone permission again":"Continue to microphone permission"} disabled={!voiceConsent||voicePermissionBusy||(voicePermissionStatus==="granted"&&voiceSessionState!=="interrupted")} onPress={()=>void requestVoicePermission()} style={[s.permissionButton,(!voiceConsent||voicePermissionBusy||(voicePermissionStatus==="granted"&&voiceSessionState!=="interrupted"))&&s.disabled]}>
       {voicePermissionBusy?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>{voiceSessionState==="interrupted"?"Resume voice session":voicePermissionStatus==="denied"?"Try permission again":"Continue to microphone permission"}</Text>}
      </Pressable>
      {voicePermissionStatus!=="not_requested"?<Pressable accessibilityRole="button" accessibilityLabel="Clear in-app microphone consent" disabled={recordingActive||recordingBusy} onPress={resetVoiceConsent} style={s.permissionReset}><Text style={s.permissionResetText}>Clear in-app consent</Text></Pressable>:null}
     </View>
    </View>
    {transcript&&shouldShowPendingGabrooVoiceRecovery(pendingMessageRequestRef.current,voicePermissionStatus==="granted",recognitionStatus?.available)?<View style={s.captureConsentPanel}>
     <Text style={s.captureConsentTitle}>Recover reviewed voice message</Text>
     <Text style={s.captureConsentCopy}>This message was already transcribed and reviewed, but it was not sent. No new audio will be uploaded. Re-enable voice consent above, then give fresh consent to share these saved words with Gabroo.</Text>
     <Pressable accessibilityRole="checkbox" accessibilityLabel={isPendingGabrooVoiceMessage(pendingMessageRequestRef.current)?"Consent to share the saved reviewed voice transcript":"Consent to send this recording to speech recognition for transcription"} accessibilityState={{checked:transcriptionConsent}} onPress={()=>setTranscriptionConsent(value=>!value)} style={s.consentRow}>
      <View style={[s.consentBox,transcriptionConsent&&s.consentBoxChecked]}>{transcriptionConsent?<Text style={s.consentCheck}>✓</Text>:null}</View>
      <Text style={s.consentText}>I consent to share this saved, reviewed transcript with Gabroo.</Text>
     </Pressable>
     <TextInput accessibilityLabel="Review and edit your saved voice transcript" value={reviewedTranscript} onChangeText={setReviewedTranscript} multiline editable={!busy} style={s.input} placeholder="Review your saved words…"/>
     <Pressable accessibilityRole="button" accessibilityLabel="Confirm and retry saved voice message" disabled={!voiceConsent||!transcriptionConsent||!reviewedTranscript.trim()||busy} onPress={()=>void sendReviewedTranscript()} style={[s.permissionButton,(!voiceConsent||!transcriptionConsent||!reviewedTranscript.trim()||busy)&&s.disabled]}><Text style={s.buttonText}>Confirm & retry saved message</Text></Pressable>
    </View>:null}
    <Text style={s.modeLabel}>Conversation style</Text><View style={s.modeGrid}>{conversationModes.filter(item=>isGabrooModeAllowed(item.value,isLessonTransfer)).map(item=><Pressable key={item.value} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{selected:mode===item.value}} disabled={busy} onPress={()=>void changeMode(item.value)} style={[s.modeChip,mode===item.value&&s.modeSelected]}><Text style={[s.modeText,mode===item.value&&s.modeTextSelected]}>{item.label}</Text></Pressable>)}</View>{messages.length===0?<View style={s.emptyPanel}><Text style={s.title}>Hi! I'm Gabroo.</Text><Text style={s.copy}>{conversationStarterCopy.message}</Text></View>:messages.map(message=><View key={message.id} style={[s.bubble,message.role==="user"?s.userBubble:s.gabrooBubble]}><Text style={s.speaker}>{message.role==="user"?"YOU":"GABROO"}</Text><Text style={s.message}>{message.content}</Text>{message.role==="assistant"?<Pressable accessibilityRole="button" accessibilityLabel={speakingMessageId===message.id?"Stop speaking Gabroo’s reply":"Listen to Gabroo’s reply"} onPress={()=>void speakMessage(message)} style={s.listenButton}><Text style={s.listenButtonText}>{speakingMessageId===message.id?"Stop speaking":"Listen · device voice"}</Text></Pressable>:null}</View>)}
    {active?.learning_session_id?<View style={s.challengeProgressPanel}>
     <Text style={s.challengeProgressTitle}>{speakingHistoryCopy.title}</Text>
     {speakingActivity?<>
      <Text style={s.challengeProgressCopy}>{speakingHistoryCopy.turnCount(speakingActivity.total_turns)} · {speakingHistoryCopy.started} {new Date(speakingActivity.started_at).toLocaleDateString(learningDirection==="ml_to_en"?"ml-IN":"en-US")} · {speakingActivity.status==="active"?speakingHistoryCopy.active:speakingActivity.status==="completed"?speakingHistoryCopy.completed:speakingHistoryCopy.abandoned}</Text>
      {speakingActivity.total_turns>speakingActivity.turns.length?<Text accessibilityLiveRegion="polite" style={s.challengeProgressCopy}>{speakingHistoryCopy.showingLatest(speakingActivity.turns.length,speakingActivity.total_turns)}</Text>:null}
      {speakingActivity.turns.length===0?<Text style={s.challengeProgressCopy}>{speakingHistoryCopy.empty}</Text>:speakingActivity.turns.map(turn=><View key={turn.id} style={s.challengeWordRow}>
       <Text style={s.challengeProgressCopy}>{speakingHistoryCopy.turnLabel} {turn.sequence_number} · {new Date(turn.created_at).toLocaleString(learningDirection==="ml_to_en"?"ml-IN":"en-US")}</Text>
       {turn.input_text?<Text style={s.challengeProgressCopy}>{speakingHistoryCopy.learnerLabel} · {turn.input_text}</Text>:null}
       {turn.output_text?<Text style={s.challengeProgressCopy}>{speakingHistoryCopy.tutorLabel} · {turn.output_text}</Text>:null}
      </View>)}
      {speakingActivity.has_more?<Pressable accessibilityRole="button" accessibilityHint={speakingHistoryCopy.loadOlderHint} accessibilityState={{disabled:speakingHistoryLoading||busy,busy:speakingHistoryLoading}} disabled={speakingHistoryLoading||busy} onPress={()=>void loadOlderSpeakingHistory()} style={s.listenButton}><Text accessibilityLiveRegion="polite" style={s.listenButtonText}>{speakingHistoryLoading?speakingHistoryCopy.loadingOlder:speakingHistoryCopy.loadOlder}</Text></Pressable>:null}
     </>:<Text style={s.challengeProgressCopy}>{speakingHistoryCopy.unavailable}</Text>}
     <Text style={s.challengeProgressDisclaimer}>{speakingHistoryCopy.disclaimer}</Text>
    </View>:null}
    {active&&playbackUsage.elapsedPlaybackMs>0?<View style={s.challengeProgressPanel}>
     <Text style={s.challengeProgressTitle}>GABROO DEVICE PLAYBACK · THIS CONVERSATION</Text>
     <Text style={s.challengeProgressCopy}>{formatGabrooRecordingDuration(playbackUsage.elapsedPlaybackMs)} playback elapsed · {playbackUsage.completedText.wordCount} completed words · {playbackUsage.completedSegmentCount} completed segments</Text>
     {playbackUsage.interruptedSegmentCount>0?<Text style={s.challengeProgressCopy}>{playbackUsage.interruptedSegmentCount} interrupted segment(s) · interrupted text is excluded from the spoken-word estimate</Text>:null}
     {playbackUsage.failedSegmentCount>0?<Text style={s.challengeProgressCopy}>{playbackUsage.failedSegmentCount} failed segment(s) excluded</Text>:null}
     <Text style={s.challengeProgressDisclaimer}>Device playback elapsed is measured from speech callbacks. Completed words are estimates, not provider billing units; interrupted segments are not counted as fully spoken.</Text>
    </View>:null}
    {active&&(learnerSpeechUsage.submittedTurnCount>0||playbackUsage.elapsedPlaybackMs>0)?(()=>{const estimate=estimateGabrooConversationSpeech(learnerSpeechUsage,playbackUsage);return <View style={s.challengeProgressPanel}>
     <Text style={s.challengeProgressTitle}>VOICE USAGE · THIS CONVERSATION</Text>
     <Text style={s.challengeProgressCopy}>{learnerSpeechUsage.submittedTurnCount} learner voice turn(s) · {formatGabrooRecordingDuration(estimate.learnerRecordingMs)} learner audio · {estimate.learnerWordCount} reviewed learner words</Text>
     <Text style={s.challengeProgressCopy}>{formatGabrooRecordingDuration(estimate.gabrooPlaybackMs)} Gabroo device playback · {estimate.gabrooWordCount} completed Gabroo words</Text>
     <Text style={s.challengeProgressCopy}>{estimate.combinedWordCount} combined words across {formatGabrooRecordingDuration(estimate.measuredAudioPlaybackMs)} recorded audio + completed playback</Text>
     <Text style={s.challengeProgressCopy}>{estimate.estimatedWordsPerHour===null?"Hourly estimate appears after at least one minute of recorded learner audio + completed Gabroo playback.":"Recorded-audio pace projects to approximately "+estimate.estimatedWordsPerHour.toLocaleString()+" combined words per hour of recorded audio + completed playback."}</Text>
     <Text style={s.challengeProgressCopy}>{estimate.estimatedLearnerWordsPerHour===null?"Learner pace estimate appears after one minute of recorded learner audio.":"Learner pace: approximately "+estimate.estimatedLearnerWordsPerHour.toLocaleString()+" words per hour of recorded audio."}</Text>
     <Text style={s.challengeProgressCopy}>{estimate.estimatedGabrooWordsPerHour===null?"Gabroo pace estimate appears after one minute of completed device playback.":"Gabroo pace: approximately "+estimate.estimatedGabrooWordsPerHour.toLocaleString()+" words per hour of completed playback."}</Text>
     <Text style={s.challengeProgressDisclaimer}>This combines reviewed learner text with recorded learner-audio duration and completed device playback duration. Recording time may include pauses, so the hourly figure is an approximate audio-time rate, not actual speaking time, conversation wall time, transcription-provider billing, or paid TTS usage. Interrupted and failed Gabroo segments are excluded from completed word totals.</Text>
    </View>;})():null}
    {active&&(challengeProgress!==null||challengeProgressError!=="")?<View style={s.challengeProgressPanel}>
     <Text style={s.challengeProgressTitle}>YOUR WORDS IN THIS CONVERSATION</Text>
     {challengeProgress?<>
      <Text style={s.challengeProgressCopy}>{challengeProgress.used_word_count} of {challengeProgress.selected_word_count} selected words detected so far</Text>
      {challengeProgress.words.map(word=><View key={word.vocabulary_item_id} style={s.challengeWordRow}>
       <View style={s.challengeWordHeader}><Text style={s.challengeWordTerm}>{word.source_term}</Text><Text style={s.challengeWordStatus}>{word.status==="used_in_conversation"?"Detected":"Not yet detected"}</Text></View>
       <Text style={s.challengeProgressCopy}>{word.detected_use_count} occurrence(s) · {word.sentence_attempt_count} sentence-context attempt(s) · {word.feedback_count} feedback note(s)</Text>
       {word.latest_dimensions.meaning_fit||word.latest_dimensions.grammar||word.latest_dimensions.context_naturalness?<Text style={s.challengeProgressCopy}>Latest Gabroo note — meaning: {word.latest_dimensions.meaning_fit??"—"} · grammar: {word.latest_dimensions.grammar??"—"} · context: {word.latest_dimensions.context_naturalness??"—"}</Text>:null}
       {word.latest_feedback?<Text style={s.challengeProgressFeedback}>{word.latest_feedback}</Text>:null}
      </View>)}
     </>:<Text style={s.challengeProgressCopy}>{challengeProgressError?"Challenge progress is temporarily unavailable.":"Tracking selected words…"}</Text>}
     {challengeProgressError?<Text style={s.challengeProgressError}>{challengeProgressError}</Text>:null}
     <Text style={s.challengeProgressDisclaimer}>Detected use shows that a word appeared in your message. It does not prove correct use or mastery. Gabroo's notes are AI-generated and not independently verified.</Text>
    </View>:null}
    {challengeInsight?<View style={s.challengeInsightPanel}>
     <Text style={s.challengeProgressTitle}>YOUR NEXT SPEAKING OPPORTUNITY</Text>
     <Text style={s.challengeInsightHeadline}>{challengeInsight.recurring_focus.length?"A useful area to revisit":"Keep building confidence through fresh situations"}</Text>
     <Text style={s.challengeProgressCopy}>{challengeInsight.recurring_focus.length?"Recent sentence attempts and Gabroo notes point to practising "+challengeInsight.recurring_focus.map(item=>item==="meaning_fit"?"meaning":item==="grammar"?"sentence building":"natural context").join(" and ")+".":"Try using saved words in a new everyday situation. Words not detected in more than one challenge can be revisited gently."}</Text>
     {challengeInsight.words_to_revisit.length>0?<Text style={s.challengeProgressCopy}>Words to try again: {challengeInsight.words_to_revisit.map(word=>word.target_term).join(", ")}</Text>:null}
     <Text style={s.challengeProgressDisclaimer}>{challengeInsight.explanation}</Text>
     <Pressable accessibilityRole="button" accessibilityLabel="Practise this vocabulary insight with Gabroo" onPress={()=>{setDraft(challengeInsight.prompt);setMode("vocabulary_building");}} style={s.challengeInsightButton}><Text style={s.challengeInsightButtonText}>Try this with Gabroo</Text></Pressable>
     <Text style={s.challengeProgressDisclaimer}>This fills an editable message draft; review it before sending.</Text>
    </View>:null}
    {challengeHistory.length>0||challengeHistoryError?<View style={s.challengeHistoryPanel}>
     <Text style={s.challengeProgressTitle}>PREVIOUS WORD CHALLENGES</Text>
     <Text style={s.challengeProgressCopy}>Your recent role-plays, with selected words and detected attempts</Text>
     {challengeHistory.slice(0,5).map(session=><View key={session.conversation_id} style={s.challengeHistorySession}>
      <View style={s.challengeWordHeader}><Text style={s.challengeHistoryDate}>{new Date(session.updated_at).toLocaleDateString()}</Text><Text style={s.challengeWordStatus}>{session.used_word_count}/{session.selected_word_count} detected</Text></View>
      {session.words.map(word=><View key={word.vocabulary_item_id} style={s.challengeHistoryWord}>
       <Text style={s.challengeHistoryTerm}>{word.source_term} · {word.target_term}</Text>
       <Text style={s.challengeProgressCopy}>{word.status==="used_in_conversation"?"Detected":"Not yet detected"} · {word.detected_use_count} occurrence(s) · {word.sentence_attempt_count} sentence-context attempt(s)</Text>
       {word.latest_dimensions.meaning_fit||word.latest_dimensions.grammar||word.latest_dimensions.context_naturalness?<Text style={s.challengeProgressCopy}>Gabroo — meaning: {word.latest_dimensions.meaning_fit??"—"} · grammar: {word.latest_dimensions.grammar??"—"} · context: {word.latest_dimensions.context_naturalness??"—"}</Text>:null}
       {word.latest_feedback?<Text style={s.challengeProgressFeedback}>{word.latest_feedback}</Text>:null}
      </View>)}
     </View>)}
     {challengeHistoryError?<Text style={s.challengeProgressError}>{challengeHistoryError}</Text>:null}
     <Text style={s.challengeProgressDisclaimer}>A detected word is not proof of correct use or mastery. Gabroo's feedback is AI-generated and not independently verified.</Text>
    </View>:null}
    {active.current_exercise_id?<View style={s.exerciseCoachPanel}>
     <Text style={s.exerciseCoachTitle}>{isRevisionSession?"REVISION COACHING":"HOW WOULD YOU LIKE GABROO TO HELP?"}</Text>
     <Text style={s.exerciseCoachCopy}>{isRevisionSession?"Use a hint, explain your reasoning, or ask for a fresh example. These prompts are editable drafts; your revision answer is not automatically submitted or added to the original lesson history.":"Work through four small stages at your pace. Each prompt is an editable draft; Gabroo should guide you without answering the exercise for you."}</Text>
     <View style={s.exerciseCoachOptions}>{getExerciseCoachPrompts(learningDirection).map(item=><Pressable key={item.label} accessibilityRole="button" disabled={busy||!!pendingMessageRequestRef.current} onPress={()=>setDraft(item.message)} style={[s.exerciseCoachChip,(busy||!!pendingMessageRequestRef.current)&&s.disabled]}><Text style={s.exerciseCoachChipText}>{item.label}</Text></Pressable>)}</View>
    </View>:null}
    {!active.current_exercise_id?<View style={s.exerciseCoachPanel}>
     <Text style={s.exerciseCoachTitle}>{learningDirection==="ml_to_en"?"വാക്യ പരിശീലനം":"SENTENCE PRACTICE"}</Text>
     <Text style={s.exerciseCoachCopy}>{learningDirection==="ml_to_en"?"ഒരു സഹായം തിരഞ്ഞെടുക്കൂ. സന്ദേശം അയയ്ക്കുന്നതിന് മുമ്പ് നിങ്ങൾക്ക് തിരുത്താം.":"Choose a little help with your sentence. You can edit the message before sending."}</Text>
     <View style={s.exerciseCoachOptions}>{getGabrooCorrectionPrompts(learningDirection).map(item=><Pressable key={item.label} accessibilityRole="button" disabled={busy||!!pendingMessageRequestRef.current} onPress={()=>setDraft(item.message)} style={[s.exerciseCoachChip,(busy||!!pendingMessageRequestRef.current)&&s.disabled]}><Text style={s.exerciseCoachChipText}>{item.label}</Text></Pressable>)}</View>
     <View style={s.exerciseCoachOptions}><Pressable accessibilityRole="button" disabled={busy||!!pendingMessageRequestRef.current} onPress={()=>setDraft(getEvidenceBasedSentenceReviewPrompt(learningDirection).message)} style={[s.exerciseCoachChip,(busy||!!pendingMessageRequestRef.current)&&s.disabled]}><Text style={s.exerciseCoachChipText}>{getEvidenceBasedSentenceReviewPrompt(learningDirection).label}</Text></Pressable></View>
     {learningDirection==="ml_to_en"?<><Text style={s.exerciseCoachTitle}>COMMON ENGLISH USAGE EXAMPLES</Text><Text style={s.exerciseCoachCopy}>ഇവ പഠനത്തിനുള്ള ഉദാഹരണങ്ങളാണ്; നിങ്ങൾ ചെയ്ത പിശകുകളല്ല. ചിലത് യഥാർത്ഥ പിശകുകളും ചിലത് പ്രയോഗശൈലി വ്യത്യാസങ്ങളുമാണ്.</Text><View style={s.exerciseCoachOptions}>{getGabrooEnglishReviewExamples(learningDirection).map(example=><Pressable key={example.id} accessibilityRole="button" disabled={busy||!!pendingMessageRequestRef.current} onPress={()=>setDraft(buildGabrooReviewExamplePrompt(example))} style={[s.exerciseCoachChip,(busy||!!pendingMessageRequestRef.current)&&s.disabled]}><Text style={s.exerciseCoachChipText}>{example.classification==="genuine_error"?"Grammar: ":"Usage: "}{example.learnerVersion}</Text></Pressable>)}</View></>:null}
     <Text style={s.exerciseCoachTitle}>{learningDirection==="ml_to_en"?"REAL-LIFE ENGLISH CONVERSATIONS":"REAL-LIFE MALAYALAM CONVERSATIONS"}</Text>
     <Text style={s.exerciseCoachCopy}>{learningDirection==="ml_to_en"?"ജോലി, കട, യാത്ര, കുടുംബം, ദൈനംദിന ജീവിതം എന്നിവയിൽ സംഭാഷണം പരിശീലിക്കാം. ഒരു സാഹചര്യം തിരഞ്ഞെടുക്കൂ; അയയ്ക്കുന്നതിന് മുമ്പ് സന്ദേശം തിരുത്താം.":"Practise realistic conversations at work, in shops, while travelling, with family and in everyday situations. Choose a scenario and edit the prompt before sending."}</Text>
     <View style={s.exerciseCoachOptions}>{getGabrooContextualConversations(learningDirection).map(scenario=><Pressable key={scenario.id} accessibilityRole="button" disabled={busy||!!pendingMessageRequestRef.current} onPress={()=>setDraft(buildGabrooContextualConversationPrompt(scenario))} style={[s.exerciseCoachChip,(busy||!!pendingMessageRequestRef.current)&&s.disabled]}><Text style={s.exerciseCoachChipText}>{scenario.title}</Text></Pressable>)}</View>
     <Text style={s.exerciseCoachTitle}>{learningDirection==="ml_to_en"?"CHOOSE YOUR NEXT STEP":"CHOOSE YOUR NEXT STEP"}</Text>
     <Text style={s.exerciseCoachCopy}>{learningDirection==="ml_to_en"?"നിങ്ങളുടെ മറുപടിക്ക് അനുസരിച്ച് അടുത്ത പരിശീലനം തിരഞ്ഞെടുക്കാം.":"Choose how Gabroo should guide the next turn. You can change this at any time."}</Text>
     <View style={s.exerciseCoachOptions}>{getGabrooConversationNextStepOptions(learningDirection).map(option=><Pressable key={option.id} accessibilityRole="button" disabled={busy||!!pendingMessageRequestRef.current} onPress={()=>setDraft(buildGabrooConversationNextStepPrompt(option))} style={[s.exerciseCoachChip,(busy||!!pendingMessageRequestRef.current)&&s.disabled]}><Text style={s.exerciseCoachChipText}>{option.label}</Text></Pressable>)}</View>
     <Text style={s.exerciseCoachTitle}>{learningDirection==="ml_to_en"?"CONVERSATION PATHWAY":"CONVERSATION PATHWAY"}</Text>
     <Text style={s.exerciseCoachCopy}>{learningDirection==="ml_to_en"?"സംഭാഷണം അഞ്ച് ചെറിയ ഘട്ടങ്ങളായി പരിശീലിക്കാം. ഓരോ ഘട്ടവും തിരഞ്ഞെടുക്കാം; ഇത് ലെവൽ പരിശോധനയല്ല.":"Practise a conversation in five small stages. Choose a stage whenever you are ready; this is not a level test."}</Text>
     <View style={s.exerciseCoachOptions}>{getGabrooConversationStageGuides(learningDirection).map(stage=><Pressable key={stage.id} accessibilityRole="button" disabled={busy||!!pendingMessageRequestRef.current} onPress={()=>setDraft(buildGabrooConversationStagePrompt(stage))} style={[s.exerciseCoachChip,(busy||!!pendingMessageRequestRef.current)&&s.disabled]}><Text style={s.exerciseCoachChipText}>{stage.label}</Text></Pressable>)}</View>
     <Text style={s.exerciseCoachTitle}>{learningDirection==="ml_to_en"?"LISTEN FIRST, THEN SPEAK":"ആദ്യം കേൾക്കൂ, ശേഷം സംസാരിക്കൂ"}</Text>
     <Text style={s.exerciseCoachCopy}>{learningDirection==="ml_to_en"?"Gabroo ആദ്യം ചെറിയൊരു വാചകം സംസാരിക്കും. Listen ഉപയോഗിച്ച് കേൾക്കൂ; തുടർന്ന് നിങ്ങളുടെ മറുപടി voice recording വഴി നൽകാം. Transcript നിങ്ങൾ പരിശോധിച്ച് സമ്മതിച്ചാൽ മാത്രമേ അയയ്ക്കൂ.":"Gabroo will say a short line first. Listen to it, then respond using the consent-based voice recording. Review the transcript and confirm before sharing it."}</Text>
     <View style={s.exerciseCoachOptions}>{getGabrooListenSpeakExercises(learningDirection).map(exercise=><Pressable key={exercise.id} accessibilityRole="button" disabled={busy||!!pendingMessageRequestRef.current} onPress={()=>setDraft(buildGabrooListenSpeakPrompt(exercise))} style={[s.exerciseCoachChip,(busy||!!pendingMessageRequestRef.current)&&s.disabled]}><Text style={s.exerciseCoachChipText}>{exercise.title}</Text></Pressable>)}</View>
     <Text style={s.challengeProgressDisclaimer}>Practice scenarios are drafts pending editorial review. Audio playback uses the device's installed voice; voice capture and transcription require your separate consent.</Text>
     <View style={s.exerciseCoachOptions}><Pressable accessibilityRole="button" disabled={busy||!!pendingMessageRequestRef.current} onPress={()=>setDraft(getGabrooAdaptiveSentencePrompt(learningDirection).message)} style={[s.exerciseCoachChip,(busy||!!pendingMessageRequestRef.current)&&s.disabled]}><Text style={s.exerciseCoachChipText}>{getGabrooAdaptiveSentencePrompt(learningDirection).label}</Text></Pressable></View>
     <Text style={s.exerciseCoachTitle}>{learningDirection==="ml_to_en"?"വാക്യ നിർമ്മാണ പരിശീലനം":"SENTENCE-BUILDING STARTERS"}</Text>
     <Text style={s.exerciseCoachCopy}>{learningDirection==="ml_to_en"?"ഒരു വിഷയം തിരഞ്ഞെടുക്കൂ. ആദ്യം നിങ്ങളുടെ സ്വന്തം വാക്യം ശ്രമിക്കൂ.":"Choose a topic. Try your own sentence before using the optional frame."}</Text>
     <View style={s.exerciseCoachOptions}>{getStageOneSentenceBuildingExercises(learningDirection).map(exercise=><Pressable key={exercise.id} accessibilityRole="button" disabled={busy||!!pendingMessageRequestRef.current} onPress={()=>setDraft(exercise.coachMessage+" Learner prompt: "+exercise.learnerPrompt+" Optional sentence frame if I need support: "+exercise.sentenceFrame+" This is a draft practice starter, not a scored assessment.")} style={[s.exerciseCoachChip,(busy||!!pendingMessageRequestRef.current)&&s.disabled]}><Text style={s.exerciseCoachChipText}>{exercise.title}</Text></Pressable>)}</View>
     <Text style={s.exerciseCoachCopy}>{learningDirection==="ml_to_en"?"നിങ്ങൾക്ക് വേണ്ട സഹായം തിരഞ്ഞെടുക്കാം:":"Choose the kind of support you want next:"}</Text>
     <View style={s.exerciseCoachOptions}>{(["hint","simpler_retry","next_challenge"] as SentenceBuildingSupportChoice[]).map(choice=>{const prompt=getSentenceBuildingSupportPrompt(learningDirection,choice);return <Pressable key={choice} accessibilityRole="button" disabled={busy||!!pendingMessageRequestRef.current} onPress={()=>setDraft(prompt.message)} style={[s.exerciseCoachChip,(busy||!!pendingMessageRequestRef.current)&&s.disabled]}><Text style={s.exerciseCoachChipText}>{prompt.label}</Text></Pressable>;})}</View>
    </View>:null}
    <TextInput accessibilityLabel="Message to Gabroo" value={draft} onChangeText={setDraft} placeholder={conversationStarterCopy.placeholder} multiline style={s.input} editable={!busy&&!pendingMessageRequestRef.current}/>
    <Pressable accessibilityRole="button" accessibilityLabel="Send message to Gabroo" disabled={!draft.trim()||busy} onPress={send} style={[s.button,(!draft.trim()||busy)&&s.disabled]}>{busy?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>Send message</Text>}</Pressable>
    <Text style={s.hint}>You can ask for gentle corrections, detailed explanations or just a natural chat. Listen uses the voice installed on your device; Gabroo’s final character voice and live voice conversations are still being developed.</Text>{speechNotice?<Text accessibilityRole="text" accessibilityLiveRegion="polite" style={s.speechNotice}>{speechNotice}</Text>:null}
   </>}
  </>}
  {!!error&&<View style={s.error} accessibilityLiveRegion="polite"><Text accessibilityLiveRegion="polite" style={s.errorText}>{error}</Text>{!active?<Pressable accessibilityRole="button" accessibilityLabel="Reload Gabroo conversation" disabled={loading} onPress={()=>void load()} style={s.retryButton}>{loading?<ActivityIndicator color={colors.primary}/>:<Text style={s.retryButtonText}>Reload Gabroo</Text>}</Pressable>:null}</View>}
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({challengeInsightPanel:{padding:14,borderRadius:16,backgroundColor:colors.surfaceSoft,borderWidth:1,borderColor:colors.border,gap:8,marginTop:12},challengeInsightHeadline:{fontSize:14,fontWeight:"900",color:colors.text},challengeInsightButton:{alignSelf:"flex-start",backgroundColor:colors.primary,borderRadius:20,paddingHorizontal:14,paddingVertical:10},challengeInsightButtonText:{fontSize:11,fontWeight:"900",color:"#fff"},challengeHistoryPanel:{padding:14,borderRadius:16,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,gap:8,marginTop:12},challengeHistorySession:{paddingTop:8,borderTopWidth:1,borderTopColor:colors.border,gap:6},challengeHistoryDate:{fontSize:11,fontWeight:"900",color:colors.text},challengeHistoryWord:{paddingLeft:8,borderLeftWidth:2,borderLeftColor:colors.border,gap:3},challengeHistoryTerm:{fontSize:12,fontWeight:"800",color:colors.text},challengeProgressPanel:{padding:14,borderRadius:16,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,gap:8},challengeProgressTitle:{fontSize:10,fontWeight:"900",letterSpacing:1,color:colors.primary},challengeProgressCopy:{fontSize:11,lineHeight:16,color:colors.textMuted},challengeWordRow:{paddingTop:8,borderTopWidth:1,borderTopColor:colors.border,gap:4},challengeWordHeader:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:8},challengeWordTerm:{fontSize:13,fontWeight:"900",color:colors.text},challengeWordStatus:{fontSize:10,fontWeight:"800",color:colors.primaryStrong},challengeProgressFeedback:{fontSize:11,lineHeight:16,color:colors.text},challengeProgressDisclaimer:{fontSize:9,lineHeight:14,color:colors.textMuted,fontStyle:"italic"},challengeProgressError:{fontSize:10,color:colors.danger},exerciseCoachPanel:{backgroundColor:colors.surfaceSoft,borderWidth:1,borderColor:colors.border,borderRadius:16,padding:14,marginTop:12,gap:8},exerciseCoachTitle:{fontSize:9,fontWeight:"900",letterSpacing:1,color:colors.primaryStrong},exerciseCoachCopy:{fontSize:11,lineHeight:17,color:"#625574"},exerciseCoachOptions:{gap:8},exerciseCoachChip:{alignSelf:"flex-start",borderWidth:1,borderColor:colors.primary,borderRadius:20,paddingHorizontal:12,paddingVertical:9,backgroundColor:colors.surface},exerciseCoachChipText:{fontSize:11,fontWeight:"800",color:colors.primaryStrong},
 safe:{flex:1,backgroundColor:colors.background},page:{flexGrow:1,padding:20,paddingBottom:36},dailyPromptCard:{backgroundColor:"#F1EAFE",borderWidth:1,borderColor:"#DCCCF1",borderRadius:16,padding:15,marginTop:16},dailyPromptEyebrow:{fontSize:9,fontWeight:"900",letterSpacing:1,color:colors.primaryStrong},dailyPromptTitle:{fontSize:17,fontWeight:"900",color:colors.primaryStrong,marginTop:7},dailyPromptHint:{fontSize:11,lineHeight:17,color:"#625574",marginTop:8},dailyPromptButton:{backgroundColor:colors.primary,borderRadius:12,padding:12,alignItems:"center",marginTop:12},top:{alignItems:"center",marginBottom:26},back:{color:colors.primary,fontWeight:"800",fontSize:14,alignSelf:"flex-start"},brand:{fontSize:30,fontWeight:"900",color:colors.text,marginTop:12},subtitle:{color:"#777084",fontSize:13,marginTop:4},panel:{backgroundColor:colors.surfaceSoft,borderRadius:22,padding:22},title:{fontSize:21,fontWeight:"900",color:colors.primaryStrong},copy:{fontSize:14,lineHeight:22,color:"#51476A",marginTop:10},action:{color:colors.primaryStrong,fontWeight:"900",marginTop:20},button:{backgroundColor:colors.primary,borderRadius:14,padding:16,alignItems:"center",marginTop:18},buttonText:{color:"#fff",fontWeight:"900",fontSize:15},disabled:{opacity:.5},section:{fontSize:17,fontWeight:"900",color:"#30254A",marginTop:28,marginBottom:12},modeLabel:{fontSize:12,fontWeight:"900",color:"#51476A",marginTop:18,marginBottom:8},modeGrid:{flexDirection:"row",flexWrap:"wrap",gap:8,marginBottom:4},modeChip:{paddingVertical:9,paddingHorizontal:11,borderRadius:18,borderWidth:1,borderColor:"#D9CBEA",backgroundColor:"#fff"},modeSelected:{backgroundColor:colors.primary,borderColor:colors.primary},modeText:{fontSize:11,fontWeight:"700",color:"#51476A"},modeTextSelected:{color:"#fff"},empty:{color:"#777084",fontSize:13,paddingVertical:16},listItem:{backgroundColor:"#fff",borderColor:"#E8DFEF",borderWidth:1,borderRadius:14,padding:15,marginBottom:9},listTitle:{color:"#30254A",fontWeight:"800"},listMeta:{color:"#82798E",fontSize:12,marginTop:5},conversationHeader:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginBottom:18},voiceControls:{backgroundColor:"#F7F2FF",borderRadius:14,padding:12,marginBottom:14},voicePermissionPanel:{backgroundColor:"#F1F8F5",borderWidth:1,borderColor:"#D7E9DE",borderRadius:16,padding:14,marginBottom:16},voicePermissionCopy:{fontSize:12,lineHeight:18,color:"#52665A",marginTop:7},consentRow:{flexDirection:"row",alignItems:"flex-start",gap:10,marginTop:12},consentBox:{width:22,height:22,borderWidth:1.5,borderColor:"#81988A",borderRadius:6,alignItems:"center",justifyContent:"center",backgroundColor:"#fff"},consentBoxChecked:{backgroundColor:"#28734A",borderColor:"#28734A"},consentCheck:{color:"#fff",fontWeight:"900"},consentText:{flex:1,fontSize:12,lineHeight:18,color:"#334B3B"},permissionActions:{marginTop:12},permissionButton:{backgroundColor:"#28734A",borderRadius:11,padding:12,alignItems:"center"},permissionGranted:{color:"#246B43",fontSize:12,fontWeight:"800",marginTop:10},permissionDenied:{color:"#9A4B1B",fontSize:12,fontWeight:"800",marginTop:10},permissionReset:{alignSelf:"flex-start",paddingVertical:10},permissionResetText:{color:"#5D6D63",fontWeight:"800",fontSize:12},recognitionStatusPanel:{backgroundColor:"#FFF",borderRadius:12,padding:12,marginTop:12,borderWidth:1,borderColor:"#D7E9DE"},captureConsentPanel:{backgroundColor:"#FFF",borderRadius:12,padding:12,marginTop:14,borderWidth:1,borderColor:"#D7E9DE"},captureConsentTitle:{fontSize:12,fontWeight:"900",color:"#246B43"},captureConsentCopy:{fontSize:11,lineHeight:17,color:"#52665A",marginTop:6},captureButton:{backgroundColor:"#28734A",borderRadius:11,padding:12,alignItems:"center",marginTop:12},captureStopButton:{backgroundColor:"#B42318"},voiceTitle:{fontSize:12,fontWeight:"900",color:colors.primaryStrong},voiceSpeedRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:8},voiceSpeedButton:{width:34,height:34,borderRadius:10,backgroundColor:colors.primary,alignItems:"center",justifyContent:"center"},voiceSpeedButtonText:{fontSize:22,color:"#fff",fontWeight:"800"},voiceSpeedHint:{fontSize:10,color:"#70677B",flex:1,textAlign:"center"},listenButton:{alignSelf:"flex-start",marginTop:10,backgroundColor:"#F0E8FA",paddingVertical:7,paddingHorizontal:10,borderRadius:10},listenButtonText:{fontSize:11,fontWeight:"800",color:colors.primaryStrong},speechNotice:{fontSize:11,color:"#8A3B12",marginTop:10,lineHeight:17},delete:{color:"#B42318",fontWeight:"800"},bubble:{padding:15,borderRadius:17,marginBottom:12,maxWidth:"92%"},userBubble:{backgroundColor:"#E7DDF8",alignSelf:"flex-end"},gabrooBubble:{backgroundColor:"#fff",alignSelf:"flex-start",borderWidth:1,borderColor:"#EEE7F4"},speaker:{fontSize:9,fontWeight:"900",letterSpacing:1,color:"#7C55A6",marginBottom:6},message:{fontSize:15,lineHeight:22,color:"#30254A"},input:{backgroundColor:"#fff",borderWidth:1,borderColor:colors.border,borderRadius:14,padding:14,fontSize:15,color:colors.text,minHeight:88,textAlignVertical:"top",marginTop:16},hint:{fontSize:11,lineHeight:17,color:"#777084",marginTop:12},emptyPanel:{backgroundColor:colors.surfaceSoft,padding:22,borderRadius:18},error:{backgroundColor:"#FCE8E6",padding:13,borderRadius:12,marginTop:18},errorText:{color:"#9F2D24",fontSize:13,lineHeight:19},retryButton:{alignSelf:"flex-start",marginTop:12,paddingVertical:8,paddingHorizontal:12,borderRadius:10,backgroundColor:colors.surface},retryButtonText:{color:colors.primaryStrong,fontWeight:"900"}
});
