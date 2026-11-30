import {useCallback,useEffect,useRef,useState} from "react";
import * as Speech from "expo-speech";
import {Audio} from "expo-av";
import * as FileSystem from "expo-file-system";
import {canStartGabrooRecognitionUpload,canSubmitGabrooReviewedTranscript,confirmGabrooTranscript,GABROO_LOCAL_CAPTURE_MAX_MS,isGabrooCaptureUiCurrent,isGabrooPermissionRequestCurrent,isGabrooRecognitionRequestCurrent,playGabrooSpeechSegments,splitGabrooSpeechText,transitionGabrooVoiceSession,type GabrooVoiceSessionState,type GabrooTranscript} from "@gabenglish/contracts";
import {Link,useFocusEffect,useLocalSearchParams} from "expo-router";
import {ActivityIndicator,AppState,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {colors} from "../src/theme";
import {adjustGabrooSpeechRate} from "../src/learner-settings";
import {BrandMark} from "../src/ui";
import {AuthApiError,completeDailyChallenge,createGabrooMemory,createGabrooConversation,deleteGabrooConversation,getDailyChallengeCompletion,getGabrooConversation,getGabrooRecognitionStatus,getGabrooTtsStatus,downloadGabrooSpeech,deleteTemporaryGabrooSpeech,getLearningStage,recognizeGabrooAudio,getLearnerMe,getSubscriptionStatus,listGabrooConversations,sendGabrooMessageStream,type GabrooConversation,type GabrooConversationMessage,type GabrooConversationMode,type GabrooRecognitionStatus,type LearningStageStatus,type SubscriptionStatus,updateGabrooConversation,updateLearnerPreferences} from "../src/auth-api";

const conversationModes:{value:GabrooConversationMode;label:string}[]=[{value:"free_flow",label:"Free flow"},{value:"gentle_correction",label:"Gentle correction"},{value:"detailed_correction",label:"Detailed correction"},{value:"topic_practice",label:"Topic practice"},{value:"role_play",label:"Role-play"},{value:"vocabulary_building",label:"Vocabulary"},{value:"confidence_practice",label:"Confidence"}];
const openingCopy:Record<GabrooConversationMode,string>={
 free_flow:"No pressure and no worksheet. Tell me what is on your mind, and we will keep the conversation natural.",
 gentle_correction:"We will focus on one useful improvement at a time, while keeping your ideas and confidence at the centre.",
 detailed_correction:"Share a sentence or idea and we will look carefully at grammar and word choice without overwhelming the conversation.",
 topic_practice:"Choose a topic you enjoy. I will ask one focused follow-up at a time and help you use useful expressions.",
 role_play:"We will build a realistic situation together. I will stay in character and help you practise the conversation.",
 vocabulary_building:"We will explore a few useful words in context and I will invite you to use them naturally.",
 confidence_practice:"Take your time. We will use manageable questions and focus on what you communicate successfully."
};
const conversationFollowUps:Record<GabrooConversationMode,string[]>={
 free_flow:["Can you ask me a follow-up question?","Help me explain that in more detail.","Let's talk about a different everyday topic."],
 gentle_correction:["Can you show me one natural way to say that?","Why is that phrase better?","Can I try saying it again?"],
 detailed_correction:["Explain the grammar behind that correction.","Give me another example with this structure.","Can you break the sentence into parts?"],
 topic_practice:["Ask me a harder question about this topic.","Teach me three useful phrases for this topic.","Can we practise a short dialogue?"],
 role_play:["Continue the role-play with the next question.","Make the situation a little more challenging.","Show me a natural response I could use."],
 vocabulary_building:["Give me another example with that word.","Ask me to use the new word in a sentence.","What is a common phrase with that word?"],
 confidence_practice:["Ask me one simple question at a time.","Give me a little more time to answer.","Help me make my answer slightly longer."]
};
const correctionPracticeActions=[
 "Explain your last correction in simple words.",
 "Show me another natural example.",
 "Give me a short question so I can practise that correction.",
 "Build a three-step mini practice from that correction. Start easy and gradually make each question harder. Ask one question at a time, wait for my answer, and give feedback before moving on. Do not reveal the answer until I try."
];
const conversationStarters=[
 "Help me introduce myself in English.",
 "Let's practise ordering food at a restaurant.",
 "Ask me about my day, one question at a time.",
 "Let's role-play a friendly job interview."
] as const;

export default function GabrooScreen(){
 const {challenge,challengeTitle,challengeDate,challengeSkillKey}=useLocalSearchParams<{challenge?:string;challengeTitle?:string;challengeDate?:string;challengeSkillKey?:string}>();
 const [subscription,setSubscription]=useState<SubscriptionStatus|null>(null);
 const [learningStage,setLearningStage]=useState<LearningStageStatus|null>(null);
 const [recognitionStatus,setRecognitionStatus]=useState<GabrooRecognitionStatus|null>(null);
 const [conversations,setConversations]=useState<GabrooConversation[]>([]);
 const [active,setActive]=useState<GabrooConversation|null>(null);
 const [messages,setMessages]=useState<GabrooConversationMessage[]>([]);
 const [streamingReply,setStreamingReply]=useState("");
 const [draft,setDraft]=useState("");
 const [mode,setMode]=useState<GabrooConversationMode>("gentle_correction");
 const [includeVocabularySupport,setIncludeVocabularySupport]=useState(false);
 const [challengeCompleted,setChallengeCompleted]=useState(false);
 const [challengeCompletionBusy,setChallengeCompletionBusy]=useState(false);
 useEffect(()=>{
  if(typeof challenge==="string"&&challenge.trim()){
   setDraft(challenge.trim());
   setMode("topic_practice");
  }
 },[challenge]);
 useEffect(()=>{
  let current=true;
  if(typeof challengeDate==="string"&&challengeDate){
   void getDailyChallengeCompletion(challengeDate).then(result=>{
    if(current)setChallengeCompleted(!!result.completion);
   }).catch(()=>{if(current)setChallengeCompleted(false);});
  }else setChallengeCompleted(false);
  return ()=>{current=false;};
 },[challengeDate]);
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [savingReplyId,setSavingReplyId]=useState<string|null>(null);
 const [savedReplyIds,setSavedReplyIds]=useState<string[]>([]);
 const [speechRate,setSpeechRate]=useState(1);
 const [speakingMessageId,setSpeakingMessageId]=useState<string|null>(null);
 const [speechNotice,setSpeechNotice]=useState("");
 const [gabrooTtsAvailable,setGabrooTtsAvailable]=useState(false);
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
 const requestControllerRef=useRef<AbortController|null>(null);
 const reviewedTranscriptSendRef=useRef(false);
 const transcriptionRecordingRef=useRef<Audio.Recording|null>(null);
 const transcriptionUriRef=useRef<string|null>(null);
 const transcriptionOperationRef=useRef(false);
 const recordingRef=useRef<Audio.Recording|null>(null);
 const recordingOperationRef=useRef(false);
 const appIsActiveRef=useRef(true);
 const screenFocusedRef=useRef(false);
 const activeConversationRef=useRef(false);
 const canUpdateVoiceCaptureUI=()=>isGabrooCaptureUiCurrent({appActive:appIsActiveRef.current,screenFocused:screenFocusedRef.current,conversationActive:activeConversationRef.current});
 const transcriptionRequestRunRef=useRef(0);
 const transcriptionUploadControllerRef=useRef<AbortController|null>(null);
 const voicePermissionRequestRunRef=useRef(0);
 const speechRunRef=useRef(0);
 const gabrooTtsSoundRef=useRef<Audio.Sound|null>(null);
 const gabrooTtsRequestControllerRef=useRef<AbortController|null>(null);
 const gabrooTtsFileRef=useRef<string|null>(null);
 const screenLoadRunRef=useRef(0);
 const conversationActionRunRef=useRef(0);
 const journalActionRunRef=useRef(0);
 const challengeActionRunRef=useRef(0);
 const load=useCallback(async()=>{
  const run=++screenLoadRunRef.current;
  const isCurrent=()=>run===screenLoadRunRef.current&&screenFocusedRef.current;
  setLoading(true);setError("");
  try{
   const status=await getSubscriptionStatus();
   if(!isCurrent())return;
   setSubscription(status);
   const learner=await getLearnerMe();
   if(!isCurrent())return;
   setSpeechRate(learner.preferences?.gabroo_speech_rate??1);
   if(status.active){
    try{
     const stage=await getLearningStage();
     if(!isCurrent())return;
     setLearningStage(stage);
    }catch{
     if(!isCurrent())return;
     setLearningStage(null);
    }
    const result=await listGabrooConversations();
    if(!isCurrent())return;
    setConversations(result.conversations);
    try{
     const recognition=await getGabrooRecognitionStatus();
     if(!isCurrent())return;
     setRecognitionStatus(recognition);
    }catch{
     if(!isCurrent())return;
     setRecognitionStatus(null);
    }
    try{
     const tts=await getGabrooTtsStatus();
     if(!isCurrent())return;
     setGabrooTtsAvailable(tts.available);
    }catch{
     if(!isCurrent())return;
     setGabrooTtsAvailable(false);
    }
   }else{
    setLearningStage(null);
    setRecognitionStatus(null);setGabrooTtsAvailable(false);
    setConversations([]);setActive(null);setMessages([]);
   }
  }catch(reason){
   if(isCurrent())setError(reason instanceof Error?reason.message:"Could not load Gabroo.");
  }finally{
   if(isCurrent())setLoading(false);
  }
 },[screenLoadRunRef]);
 useFocusEffect(useCallback(()=>{
  screenFocusedRef.current=true;
  void load();
  return ()=>{
   screenFocusedRef.current=false;
   screenLoadRunRef.current+=1;
   conversationActionRunRef.current+=1;
   journalActionRunRef.current+=1;
   challengeActionRunRef.current+=1;
   setSavingReplyId(null);setChallengeCompletionBusy(false);
   voicePermissionRequestRunRef.current+=1;
   setVoicePermissionBusy(false);
   activeConversationRef.current=false;
   setVoiceCaptureConsent(false);
   setTranscriptionConsent(false);
   transcriptionRequestRunRef.current+=1;
   transcriptionUploadControllerRef.current?.abort();
   transcriptionUploadControllerRef.current=null;
   setTranscriptionBusy(false);
   requestControllerRef.current?.abort();
   requestControllerRef.current=null;
   speechRunRef.current+=1;
   void Speech.stop();
   if(!transcriptionOperationRef.current)void discardTranscriptionAudio();
   const recording=recordingRef.current;
   recordingRef.current=null;
   if(recording){
    recording.setOnRecordingStatusUpdate(null);
    const uri=recording.getURI();
    void recording.stopAndUnloadAsync().catch(()=>undefined).then(async()=>{
     if(uri)await FileSystem.deleteAsync(uri,{idempotent:true}).catch(()=>undefined);
    }).finally(()=>Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true}).catch(()=>undefined));
   }
  };
 },[load]));
 const openConversation=async(item:GabrooConversation)=>{
  const run=++conversationActionRunRef.current;
  setBusy(true);setError("");
  try{
   const result=await getGabrooConversation(item.id);
   if(run!==conversationActionRunRef.current||!screenFocusedRef.current)return;
   activeConversationRef.current=true;setActive(result.conversation);setMode(result.conversation.mode);setIncludeVocabularySupport(result.conversation.include_vocabulary_support);setMessages(result.messages);
  }catch(reason){
   if(run===conversationActionRunRef.current&&screenFocusedRef.current)setError(reason instanceof Error?reason.message:"Could not open this conversation.");
  }finally{
   if(run===conversationActionRunRef.current)setBusy(false);
  }
 };
 const start=async()=>{
  const run=++conversationActionRunRef.current;
  setBusy(true);setError("");
  try{
   const initialPrompt=typeof challenge==="string"?challenge.trim():"";
   const title=typeof challengeTitle==="string"?challengeTitle.trim().slice(0,120):"";
   const result=await createGabrooConversation({title:title||undefined,mode:initialPrompt?"topic_practice":mode,support_language:"ml",include_vocabulary_support:includeVocabularySupport});
   if(run!==conversationActionRunRef.current||!screenFocusedRef.current)return;
   activeConversationRef.current=true;
   setActive(result.conversation);setMode(result.conversation.mode);setIncludeVocabularySupport(result.conversation.include_vocabulary_support);setMessages([]);setConversations(current=>[result.conversation,...current]);
   if(initialPrompt){
    const controller=new AbortController();requestControllerRef.current=controller;setStreamingReply("");
    const firstReply=await sendGabrooMessageStream(result.conversation.id,initialPrompt,controller.signal,fragment=>{if(run===conversationActionRunRef.current&&screenFocusedRef.current)setStreamingReply(current=>current+fragment);});
    if(run!==conversationActionRunRef.current||!screenFocusedRef.current)return;
    setMessages(firstReply.messages);setStreamingReply("");setDraft("");
   }
  }catch(reason){
   if(run===conversationActionRunRef.current&&screenFocusedRef.current)setError(reason instanceof AuthApiError&&reason.status===503? "Gabroo's conversation service is not connected yet. Your subscription and account are unchanged.":reason instanceof Error?reason.message:"Could not start a conversation.");
  }finally{
   if(run===conversationActionRunRef.current){requestControllerRef.current=null;setStreamingReply("");setBusy(false);}
  }
 };
 const leaveConversation=()=>{
  conversationActionRunRef.current+=1;
  journalActionRunRef.current+=1;
  challengeActionRunRef.current+=1;
  setSavingReplyId(null);setChallengeCompletionBusy(false);
  activeConversationRef.current=false;
  setBusy(false);
  transcriptionRequestRunRef.current+=1;
  transcriptionUploadControllerRef.current?.abort();
  transcriptionUploadControllerRef.current=null;
  setTranscriptionBusy(false);
  requestControllerRef.current?.abort();
  requestControllerRef.current=null;
  setStreamingReply("");
  speechRunRef.current+=1;
  void Speech.stop();
  void stopCloudSpeech();
  setSpeakingMessageId(null);
  // Recording/transcription consent is per capture, not a blanket future grant.
  // Require a fresh affirmative action in the next conversation.
  setVoiceCaptureConsent(false);
  setTranscriptionConsent(false);
  if(!transcriptionOperationRef.current)void discardTranscriptionAudio();
  if(recordingRef.current&&!recordingOperationRef.current)void stopAndDiscardLocalCapture();
  setActive(null);setMessages([]);setIncludeVocabularySupport(false);
 };
 const changeMode=async(next:GabrooConversationMode)=>{
  setMode(next);
  if(!active)return;
  const run=conversationActionRunRef.current;
  const conversationId=active.id;
  setBusy(true);setError("");
  try{
   const result=await updateGabrooConversation(conversationId,{mode:next});
   if(run!==conversationActionRunRef.current||!screenFocusedRef.current||!activeConversationRef.current)return;
   setActive(result.conversation);
  }catch(reason){
   if(run===conversationActionRunRef.current&&screenFocusedRef.current&&activeConversationRef.current){setMode(active.mode);setError(reason instanceof Error?reason.message:"Could not update the conversation mode.");}
  }finally{
   if(run===conversationActionRunRef.current)setBusy(false);
  }
 };
 const changeVocabularySupport=async(next:boolean)=>{
  if(!active||busy||active.include_vocabulary_support===next)return;
  const run=conversationActionRunRef.current;
  const conversationId=active.id;
  setBusy(true);setError("");
  try{
   const result=await updateGabrooConversation(conversationId,{include_vocabulary_support:next});
   if(run!==conversationActionRunRef.current||!screenFocusedRef.current||!activeConversationRef.current)return;
   setActive(result.conversation);setIncludeVocabularySupport(result.conversation.include_vocabulary_support);
  }catch(reason){
   if(run===conversationActionRunRef.current&&screenFocusedRef.current&&activeConversationRef.current)setError(reason instanceof Error?reason.message:"Could not update vocabulary support.");
  }finally{
   if(run===conversationActionRunRef.current)setBusy(false);
  }
 };
 const send=async()=>{
  const text=draft.trim();if(!text||!active||busy)return;
  const run=conversationActionRunRef.current;
  const conversationId=active.id;
  const controller=new AbortController();requestControllerRef.current=controller;
  setBusy(true);setError("");
  setStreamingReply("");
  try{
   const result=await sendGabrooMessageStream(conversationId,text,controller.signal,fragment=>{if(run===conversationActionRunRef.current&&screenFocusedRef.current&&activeConversationRef.current)setStreamingReply(current=>current+fragment);});
   if(run!==conversationActionRunRef.current||!screenFocusedRef.current||!activeConversationRef.current)return;
   setMessages(current=>[...current,...result.messages]);setStreamingReply("");setDraft("");
  }catch(reason){
   if(run===conversationActionRunRef.current&&screenFocusedRef.current){setStreamingReply("");if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:"Could not send your message.");}
  }finally{
   if(requestControllerRef.current===controller)requestControllerRef.current=null;
   if(run===conversationActionRunRef.current)setBusy(false);
  }
 };
 const saveReplyToJournal=async(message:GabrooConversationMessage)=>{
  if(message.role!=="assistant"||savingReplyId||savedReplyIds.includes(message.id)||!activeConversationRef.current||!screenFocusedRef.current)return;
  const phrase=message.content.trim();
  if(!phrase)return;
  const run=++journalActionRunRef.current;
  const conversationRun=conversationActionRunRef.current;
  setSavingReplyId(message.id);setError("");
  try{
   await createGabrooMemory({category:"saved_phrase",memory_key:phrase.slice(0,80),content:["Learner phrase: "+phrase,"Practice version: not added yet","Learner note: Saved from a Gabroo conversation."].join("\n")});
   if(run===journalActionRunRef.current&&conversationRun===conversationActionRunRef.current&&screenFocusedRef.current&&activeConversationRef.current)setSavedReplyIds(current=>[...current,message.id]);
  }catch(reason){
   if(run===journalActionRunRef.current&&conversationRun===conversationActionRunRef.current&&screenFocusedRef.current&&activeConversationRef.current)setError(reason instanceof Error?reason.message:"Could not save this reply to your Speaking Journal.");
  }finally{
   if(run===journalActionRunRef.current)setSavingReplyId(null);
  }
 };
 const markChallengeComplete=async()=>{
  if(typeof challengeDate!=="string"||!active||challengeCompletionBusy||challengeCompleted||!messages.some(message=>message.role==="assistant")||!screenFocusedRef.current||!activeConversationRef.current)return;
  const run=++challengeActionRunRef.current;
  const conversationRun=conversationActionRunRef.current;
  const conversationId=active.id;
  setChallengeCompletionBusy(true);setError("");
  try{
   await completeDailyChallenge(challengeDate,{
    title:typeof challengeTitle==="string"&&challengeTitle.trim()?challengeTitle.trim():"Daily speaking challenge",
    skill_key:typeof challengeSkillKey==="string"&&challengeSkillKey?challengeSkillKey:null,
    conversation_id:conversationId
   });
   if(run===challengeActionRunRef.current&&conversationRun===conversationActionRunRef.current&&screenFocusedRef.current&&activeConversationRef.current)setChallengeCompleted(true);
  }catch(reason){
   if(run===challengeActionRunRef.current&&conversationRun===conversationActionRunRef.current&&screenFocusedRef.current&&activeConversationRef.current)setError(reason instanceof Error?reason.message:"Could not save your challenge completion. Please try again.");
  }finally{
   if(run===challengeActionRunRef.current)setChallengeCompletionBusy(false);
  }
 };
 const stopCloudSpeech=async()=>{
  const requestController=gabrooTtsRequestControllerRef.current;gabrooTtsRequestControllerRef.current=null;
  requestController?.abort();
  const sound=gabrooTtsSoundRef.current;gabrooTtsSoundRef.current=null;
  if(sound){await sound.stopAsync().catch(()=>undefined);await sound.unloadAsync().catch(()=>undefined);}
  const uri=gabrooTtsFileRef.current;gabrooTtsFileRef.current=null;
  if(uri)await deleteTemporaryGabrooSpeech(uri);
 };
 const stopSpeech=async()=>{
  speechRunRef.current+=1;
  await Promise.all([Speech.stop(),stopCloudSpeech()]);
  setSpeakingMessageId(null);
 };
 const playCloudSpeechSegment=async(text:string,language:"ml-IN"|"en-IN",run:number)=>{
  const controller=new AbortController();
  gabrooTtsRequestControllerRef.current=controller;
  let uri:string|null=null;
  try{
   uri=await downloadGabrooSpeech({text,language,speakingRate:speechRate,signal:controller.signal});
   if(run!==speechRunRef.current||!screenFocusedRef.current||!appIsActiveRef.current||controller.signal.aborted){
    await deleteTemporaryGabrooSpeech(uri);return false;
   }
   gabrooTtsFileRef.current=uri;
   const {sound}=await Audio.Sound.createAsync({uri},{shouldPlay:false,rate:speechRate});
   gabrooTtsSoundRef.current=sound;
   await new Promise<void>((resolve,reject)=>{
    let started=false;
    sound.setOnPlaybackStatusUpdate(status=>{
     if(!status.isLoaded)return;
     if(status.isPlaying)started=true;
     if(status.didJustFinish||(started&&!status.isPlaying))resolve();
    });
    void sound.playAsync().catch(reject);
   });
   await stopCloudSpeech();
   return run===speechRunRef.current&&screenFocusedRef.current&&appIsActiveRef.current&&!controller.signal.aborted;
  }catch(error){
   if(uri&&gabrooTtsFileRef.current!==uri)await deleteTemporaryGabrooSpeech(uri);
   throw error;
  }finally{
   if(gabrooTtsRequestControllerRef.current===controller)gabrooTtsRequestControllerRef.current=null;
  }
 };
 const speakSegment=(text:string,options:{rate:number;language:string;voice?:string})=>new Promise<void>((resolve,reject)=>{
  Speech.speak(text,{
   ...options,
   onDone:resolve,
   onStopped:resolve,
   onError:error=>reject(new Error(error.message??"Speech playback failed."))
  });
 });
 const speakMessage=async(message:GabrooConversationMessage)=>{
  if(speakingMessageId===message.id){await stopSpeech();return;}
  if(!screenFocusedRef.current||!activeConversationRef.current)return;
  const run=++speechRunRef.current;
  const isCurrent=()=>run===speechRunRef.current&&screenFocusedRef.current&&appIsActiveRef.current&&activeConversationRef.current;
  await Promise.all([Speech.stop(),stopCloudSpeech()]);
  if(!isCurrent())return;
  setSpeakingMessageId(null);setSpeechNotice("");
  const segments=splitGabrooSpeechText(message.content);
  if(segments.length===0)return;
  if(gabrooTtsAvailable){
   try{
    setSpeakingMessageId(message.id);
    for(const segment of segments){
     if(!isCurrent())return;
     const language=segment.language==="ml"?"ml-IN":"en-IN";
     const completed=await playCloudSpeechSegment(segment.text,language,run);
     if(!completed)return;
    }
    if(isCurrent())setSpeakingMessageId(null);
    return;
   }catch{
    if(!isCurrent())return;
    await stopCloudSpeech();
    setGabrooTtsAvailable(false);
    setSpeechNotice("Gabroo's cloud voice is temporarily unavailable. Switching to your device voice.");
   }
  }
  try{
   const voices=await Speech.getAvailableVoicesAsync();
   if(!isCurrent())return;
   const malayalamVoice=voices.find(voice=>voice.language.toLowerCase().startsWith("ml-in"));
   const englishVoice=voices.find(voice=>voice.language.toLowerCase().startsWith("en-in"));
   if(segments.some(segment=>segment.language==="ml")&&!malayalamVoice){
    setSpeechNotice("A Malayalam device voice is not installed. Install a Malayalam text-to-speech voice in your device settings to listen to this reply.");
    setSpeakingMessageId(null);return;
   }
   setSpeakingMessageId(message.id);
   await playGabrooSpeechSegments(segments,{
    speak:async(segment,rate)=>{
     const voice=segment.language==="ml"?malayalamVoice:englishVoice;
     await speakSegment(segment.text,{
      rate,
      language:voice?.language??(segment.language==="ml"?"ml-IN":"en-IN"),
      ...(voice?{voice:voice.identifier}:{})
     });
    }
   },speechRate,()=>!isCurrent());
   if(isCurrent())setSpeakingMessageId(null);
  }catch{
   if(run===speechRunRef.current){
    setSpeakingMessageId(null);
    setSpeechNotice("Your device could not play this reply. Check its text-to-speech voice settings.");
   }
  }
 };
 const discardTranscriptionAudio=async()=>{
  const recording=transcriptionRecordingRef.current;
  transcriptionRecordingRef.current=null;
  const uri=transcriptionUriRef.current??recording?.getURI()??null;
  transcriptionUriRef.current=null;
  if(recording){
   recording.setOnRecordingStatusUpdate(null);
   await recording.stopAndUnloadAsync().catch(()=>undefined);
  }
  if(uri)await FileSystem.deleteAsync(uri,{idempotent:true}).catch(()=>undefined);
  setTranscriptionRecording(false);
  setTranscriptionConsent(false);
  setTranscript(null);setReviewedTranscript("");
  await Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true}).catch(()=>undefined);
 };
 const startTranscriptionCapture=async()=>{
  if(!activeConversationRef.current||!transcriptionConsent||!recognitionStatus?.available||voicePermissionStatus!=="granted"||transcriptionOperationRef.current||transcriptionRecordingRef.current||recordingRef.current)return;
  transcriptionOperationRef.current=true;setTranscriptionBusy(true);setSpeechNotice("");
  try{
   await Audio.setAudioModeAsync({allowsRecordingIOS:true,playsInSilentModeIOS:true,shouldDuckAndroid:true});
   const created=await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
   transcriptionRecordingRef.current=created.recording;
   if(!appIsActiveRef.current||!screenFocusedRef.current||!activeConversationRef.current){
    await discardTranscriptionAudio();
    return;
   }
   created.recording.setProgressUpdateInterval(250);
   created.recording.setOnRecordingStatusUpdate(status=>{
    if(status.isRecording&&status.durationMillis>=GABROO_LOCAL_CAPTURE_MAX_MS){
     created.recording.setOnRecordingStatusUpdate(null);
     void stopTranscriptionCapture();
    }
   });
   setTranscriptionRecording(true);
  }catch(reason){
   await discardTranscriptionAudio();
   if(canUpdateVoiceCaptureUI())setSpeechNotice(reason instanceof Error?reason.message:"Could not start voice recording.");
  }finally{transcriptionOperationRef.current=false;if(canUpdateVoiceCaptureUI())setTranscriptionBusy(false);}
 };
 const stopTranscriptionCapture=async()=>{
  const recording=transcriptionRecordingRef.current;
  if(!recording||transcriptionOperationRef.current)return;
  transcriptionOperationRef.current=true;setTranscriptionBusy(true);
  const uri=recording.getURI();
  recording.setOnRecordingStatusUpdate(null);
  try{
   await recording.stopAndUnloadAsync();
   transcriptionRecordingRef.current=null;
   const savedUri=recording.getURI()??uri;
   if(!savedUri)throw new Error("The recording file was not created.");
   if(!appIsActiveRef.current||!screenFocusedRef.current||!activeConversationRef.current){
    await FileSystem.deleteAsync(savedUri,{idempotent:true}).catch(()=>undefined);
    transcriptionUriRef.current=null;
    setTranscriptionRecording(false);
    setSpeechNotice("Recording discarded because Gabenglish moved to the background.");
   }else{
    transcriptionUriRef.current=savedUri;
    setTranscriptionRecording(false);
    setSpeechNotice("Recording ready. It has not been uploaded. Choose Review & transcribe when you are ready.");
   }
  }catch(reason){
   await discardTranscriptionAudio();
   if(canUpdateVoiceCaptureUI())setSpeechNotice(reason instanceof Error?reason.message:"Could not finish the recording.");
  }finally{
   await Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true}).catch(()=>undefined);
   transcriptionOperationRef.current=false;if(canUpdateVoiceCaptureUI())setTranscriptionBusy(false);
  }
 };
 const reviewAndTranscribe=async()=>{
  const uri=transcriptionUriRef.current;
  if(!uri||!canStartGabrooRecognitionUpload({
   hasLocalRecording:true,
   consentGranted:transcriptionConsent,
   providerAvailable:!!recognitionStatus?.available,
   uploadInProgress:transcriptionBusy
  }))return;
  const run=++transcriptionRequestRunRef.current;
  const uploadController=new AbortController();
  transcriptionUploadControllerRef.current=uploadController;
  const isCurrent=()=>isGabrooRecognitionRequestCurrent({
   requestRun:run,
   currentRun:transcriptionRequestRunRef.current,
   appActive:appIsActiveRef.current,
   screenFocused:screenFocusedRef.current,
   conversationActive:activeConversationRef.current
  });
  setTranscriptionBusy(true);setSpeechNotice("");
  try{
   const result=await recognizeGabrooAudio({uri,mimeType:"audio/mp4",language:"ml-en",consentGranted:true,signal:uploadController.signal});
   if(!isCurrent())return;
   setTranscript(result.transcript);setReviewedTranscript(result.transcript.text);
   const uploadedUri=transcriptionUriRef.current;transcriptionUriRef.current=null;
   if(uploadedUri)await FileSystem.deleteAsync(uploadedUri,{idempotent:true}).catch(()=>undefined);
   setTranscriptionConsent(false);
   setSpeechNotice("Transcript ready. Review or edit it below. Nothing has been sent to Gabroo yet.");
  }catch(reason){
   if(!isCurrent())return;
   // Keep the local file after an upload/provider failure so a learner can
   // explicitly retry. A fresh consent action is required before re-upload.
   setTranscriptionConsent(false);
   setSpeechNotice((reason instanceof Error?reason.message:"Could not transcribe this recording.")
    +" Your recording remains on this device. Reconfirm transcription consent to retry, or discard the recording.");
  }finally{
   if(transcriptionUploadControllerRef.current===uploadController)transcriptionUploadControllerRef.current=null;
   if(isCurrent())setTranscriptionBusy(false);
  }
 };
 const cancelTranscriptionUpload=()=>{
  const controller=transcriptionUploadControllerRef.current;
  if(!controller)return;
  transcriptionRequestRunRef.current+=1;
  transcriptionUploadControllerRef.current=null;
  controller.abort();
  setTranscriptionBusy(false);
  setSpeechNotice("Transcription cancelled. Your recording remains on this device; you can try again or discard it.");
 };
 const sendReviewedTranscript=async()=>{
  const activeConversation=active;
  const providerTranscript=transcript;
  if(!activeConversation||!providerTranscript)return;
  if(!canSubmitGabrooReviewedTranscript({hasTranscript:true,reviewedText:reviewedTranscript,conversationActive:activeConversationRef.current,screenFocused:screenFocusedRef.current,sendInProgress:busy||reviewedTranscriptSendRef.current}))return;
  reviewedTranscriptSendRef.current=true;
  const run=conversationActionRunRef.current;
  const conversationId=activeConversation.id;
  const controller=new AbortController();requestControllerRef.current=controller;
  setBusy(true);setError("");
  const isCurrent=()=>run===conversationActionRunRef.current&&screenFocusedRef.current&&activeConversationRef.current&&active?.id===conversationId;
  try{
   const confirmed=confirmGabrooTranscript({providerTranscript,reviewedText:reviewedTranscript,confirmed:true});
   setStreamingReply("");
   const result=await sendGabrooMessageStream(conversationId,confirmed.text,controller.signal,fragment=>{if(isCurrent())setStreamingReply(current=>current+fragment);});
   if(!isCurrent())return;
   setMessages(current=>[...current,...result.messages]);setStreamingReply("");
   setTranscript(null);setReviewedTranscript("");setTranscriptionConsent(false);
  }catch(reason){
   if(isCurrent()){setStreamingReply("");if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:"Could not send the reviewed transcript.");}
  }finally{
   if(requestControllerRef.current===controller)requestControllerRef.current=null;
   reviewedTranscriptSendRef.current=false;
   if(run===conversationActionRunRef.current)setBusy(false);
  }
 };
 const requestVoicePermission=async()=>{
  if(!voiceConsent||voicePermissionBusy||!appIsActiveRef.current||!screenFocusedRef.current)return;
  const run=++voicePermissionRequestRunRef.current;
  setVoicePermissionBusy(true);setSpeechNotice("");
  try{
   const baseState=voiceSessionState==="error"||voiceSessionState==="ready"
    ?transitionGabrooVoiceSession(voiceSessionState,{type:"reset"})
    :voiceSessionState;
   const requesting=transitionGabrooVoiceSession(baseState,{type:"start",consentGranted:true});
   setVoiceSessionState(requesting);
   const permission=await Audio.requestPermissionsAsync();
   if(!isGabrooPermissionRequestCurrent({requestRun:run,currentRun:voicePermissionRequestRunRef.current,appActive:appIsActiveRef.current,screenFocused:screenFocusedRef.current,consentGranted:voiceConsent}))return;
   if(permission.granted){
    setVoiceSessionState(transitionGabrooVoiceSession(requesting,{type:"permission_granted"}));
    setVoicePermissionStatus("granted");
   }else{
    setVoiceSessionState(transitionGabrooVoiceSession(requesting,{type:"permission_denied"}));
    setVoicePermissionStatus("denied");
   }
  }catch(reason){
   if(isGabrooPermissionRequestCurrent({requestRun:run,currentRun:voicePermissionRequestRunRef.current,appActive:appIsActiveRef.current,screenFocused:screenFocusedRef.current,consentGranted:voiceConsent})){
    setVoiceSessionState("error");
    setSpeechNotice(reason instanceof Error?reason.message:"Could not request microphone permission.");
   }
  }finally{
   if(run===voicePermissionRequestRunRef.current)setVoicePermissionBusy(false);
  }
 };
 const startLocalCapture=async()=>{
  if(!activeConversationRef.current||!voiceCaptureConsent||voiceSessionState!=="ready"||recordingOperationRef.current||recordingRef.current||transcriptionRecordingRef.current||transcriptionUriRef.current)return;
  recordingOperationRef.current=true;
  setRecordingBusy(true);setSpeechNotice("");
  try{
   await Audio.setAudioModeAsync({allowsRecordingIOS:true,playsInSilentModeIOS:true,shouldDuckAndroid:true});
   const created=await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
   recordingRef.current=created.recording;
   if(!appIsActiveRef.current||!screenFocusedRef.current||!activeConversationRef.current)return;
   created.recording.setProgressUpdateInterval(250);
   created.recording.setOnRecordingStatusUpdate(status=>{
    if(status.isRecording&&status.durationMillis>=GABROO_LOCAL_CAPTURE_MAX_MS){
     created.recording.setOnRecordingStatusUpdate(null);
     void stopAndDiscardLocalCapture();
    }
   });
   setVoiceSessionState(current=>transitionGabrooVoiceSession(current,{type:"begin_capture"}));
   setRecordingActive(true);
  }catch(reason){
   const recording=recordingRef.current;recordingRef.current=null;
   if(recording){
    try{await recording.stopAndUnloadAsync();const uri=recording.getURI();if(uri)await FileSystem.deleteAsync(uri,{idempotent:true});}catch{}
   }
   if(canUpdateVoiceCaptureUI()){
    setVoiceSessionState("error");
    setSpeechNotice(reason instanceof Error?reason.message:"Could not start the microphone test.");
   }
   await Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true}).catch(()=>undefined);
  }finally{
   recordingOperationRef.current=false;
   if(canUpdateVoiceCaptureUI())setRecordingBusy(false);
   if((!appIsActiveRef.current||!activeConversationRef.current)&&recordingRef.current)void stopAndDiscardLocalCapture();
  }
 };
 const stopAndDiscardLocalCapture=async()=>{
  const recording=recordingRef.current;
  if(!recording||recordingOperationRef.current)return;
  recordingOperationRef.current=true;
  setRecordingBusy(true);setSpeechNotice("");
  const uri=recording.getURI();
  recording.setOnRecordingStatusUpdate(null);
  let deleted=false;
  try{
   await recording.stopAndUnloadAsync();
   recordingRef.current=null;
   setVoiceSessionState(current=>transitionGabrooVoiceSession(current,{type:"capture_stopped"}));
   if(uri){await FileSystem.deleteAsync(uri,{idempotent:true});deleted=true;}
   setVoiceSessionState(current=>transitionGabrooVoiceSession(current,{type:"capture_discarded"}));
   setRecordingActive(false);
   setSpeechNotice("Microphone test completed. The temporary recording was deleted from this device. No audio was uploaded or transcribed.");
  }catch(reason){
   recordingRef.current=null;
   setRecordingActive(false);
   if(canUpdateVoiceCaptureUI()){
    setVoiceSessionState("error");
    setSpeechNotice(reason instanceof Error?reason.message:"Could not safely finish and discard the recording. Please check device storage.");
   }
  }finally{
   if(uri&&!deleted)await FileSystem.deleteAsync(uri,{idempotent:true}).catch(()=>undefined);
   await Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true}).catch(()=>undefined);
   recordingOperationRef.current=false;
   if(canUpdateVoiceCaptureUI())setRecordingBusy(false);
  }
 };
 useEffect(()=>{
  const subscription=AppState.addEventListener("change",state=>{
   appIsActiveRef.current=state==="active";
   if(state!=="active"){
    voicePermissionRequestRunRef.current+=1;
    setVoicePermissionBusy(false);
    // Backgrounding discards any pending capture; its capture-specific consent expires too.
    setVoiceCaptureConsent(false);
    setTranscriptionConsent(false);
    transcriptionRequestRunRef.current+=1;
    transcriptionUploadControllerRef.current?.abort();
    transcriptionUploadControllerRef.current=null;
    setTranscriptionBusy(false);
    speechRunRef.current+=1;
    void Speech.stop();
    void stopCloudSpeech();
    setSpeakingMessageId(null);
    if(recordingRef.current&&!recordingOperationRef.current){
     void stopAndDiscardLocalCapture();
    }
    if((transcriptionRecordingRef.current||transcriptionUriRef.current)&&!transcriptionOperationRef.current){
     void discardTranscriptionAudio();
    }
   }
  });
  return ()=>subscription.remove();
 },[]);
 const resetVoiceConsent=()=>{
  voicePermissionRequestRunRef.current+=1;
  setVoicePermissionBusy(false);
  void discardTranscriptionAudio();
  setTranscriptionConsent(false);
  setVoiceConsent(false);
  setVoiceCaptureConsent(false);
  setVoicePermissionStatus("not_requested");
  setVoiceSessionState(current=>current==="ready"||current==="error"||current==="interrupted"
   ?transitionGabrooVoiceSession(current,{type:"reset"})
   :"idle");
  setSpeechNotice("In-app consent cleared. If microphone access was already granted by your device, revoke it in Gabenglish's device permission settings.");
 };
 const toggleVoiceConsent=()=>{
  if(voiceConsent){resetVoiceConsent();return;}
  setVoiceConsent(true);
  setSpeechNotice("");
 };
 const changeSpeechRate=async(delta:number)=>{
  const next=adjustGabrooSpeechRate(speechRate,delta);
  if(next===speechRate)return;
  setSpeechRate(next);setSpeechNotice("");setSpeechSaving(true);
  try{await updateLearnerPreferences({gabroo_speech_rate:next});}
  catch(reason){setSpeechRate(speechRate);setSpeechNotice(reason instanceof Error?reason.message:"Could not save your speaking speed.");}
  finally{setSpeechSaving(false);}
 };
 const remove=async()=>{
  if(!active||busy)return;
  setBusy(true);setError("");
  try{await deleteGabrooConversation(active.id);setConversations(current=>current.filter(item=>item.id!==active.id));leaveConversation();}
  catch(reason){setError(reason instanceof Error?reason.message:"Could not delete this conversation.");}
  finally{setBusy(false);}
 };
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
  <View style={s.top}><Link href="/home" style={s.back}>‹ Learning home</Link><BrandMark size={46}/><Text style={s.brand}>Gabroo</Text><Text style={s.subtitle}>Your everyday English companion</Text></View>
  {loading?<ActivityIndicator size="large" color={colors.primary} style={{marginTop:40}}/>:!subscription?.active?<View style={s.panel}><Text style={s.title}>Your English companion awaits</Text><Text style={s.copy}>Open conversations with Gabroo are included with an active Gabenglish subscription. Your free English analysis remains available in your account.</Text><Link href="/account" style={s.action}>Go to your account</Link></View>:<>
   {!active?<><View style={s.panel}><Text style={s.title}>Talk about anything suitable for practice.</Text><Text style={s.copy}>Work, travel, daily life, hobbies or a topic you are curious about. Choose how much correction you want as we build out the conversation experience.</Text><Text style={s.modeLabel}>Choose your conversation style</Text><View style={s.modeGrid}>{conversationModes.map(item=><Pressable key={item.value} disabled={busy} onPress={()=>setMode(item.value)} style={[s.modeChip,mode===item.value&&s.modeSelected]}><Text style={[s.modeText,mode===item.value&&s.modeTextSelected]}>{item.label}</Text></Pressable>)}</View><Pressable accessibilityRole="checkbox" accessibilityState={{checked:includeVocabularySupport}} disabled={busy} onPress={()=>setIncludeVocabularySupport(value=>!value)} style={s.vocabularyOptIn}><View style={[s.vocabularyCheck,includeVocabularySupport&&s.vocabularyCheckSelected]}>{includeVocabularySupport?<Text style={s.vocabularyCheckMark}>✓</Text>:null}</View><View style={s.vocabularyOptInCopy}><Text style={s.vocabularyOptInTitle}>Use my vocabulary review history</Text><Text style={s.vocabularyOptInHint}>Let Gabroo gently revisit difficult or due words when they fit our conversation. Optional, and off by default.</Text></View></Pressable><Pressable disabled={busy} onPress={start} style={[s.button,busy&&s.disabled]}>{busy?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>Start a conversation</Text>}</Pressable></View><Text style={s.section}>Your conversations</Text>{conversations.length===0?<Text style={s.empty}>Your saved conversations will appear here.</Text>:conversations.map(item=><Pressable key={item.id} onPress={()=>openConversation(item)} style={s.listItem}><Text style={s.listTitle}>{item.title??"Conversation"}</Text><Text style={s.listMeta}>{item.turn_count} exchanges · {new Date(item.updated_at).toLocaleDateString()}</Text></Pressable>)}</>:<>
    <View style={s.conversationHeader}><Pressable onPress={leaveConversation}><Text style={s.back}>‹ All conversations</Text></Pressable><Pressable onPress={remove} disabled={busy}><Text style={s.delete}>Delete</Text></Pressable></View>
    {typeof challengeDate==="string"&&challengeDate?<View style={s.challengePanel}><Text style={s.challengeEyebrow}>DAILY SPEAKING CHALLENGE</Text><Text style={s.challengeTitle}>{typeof challengeTitle==="string"&&challengeTitle?challengeTitle:"Today's practice"}</Text>{challengeCompleted?<Text style={s.challengeDone}>✓ Challenge completed and saved to your learning history</Text>:<><Text style={s.challengeCopy}>When you have finished practising with Gabroo, mark this challenge complete.</Text><Pressable disabled={challengeCompletionBusy||busy||!messages.some(message=>message.role==="assistant")} onPress={()=>void markChallengeComplete()} style={[s.challengeCompleteButton,(challengeCompletionBusy||busy||!messages.some(message=>message.role==="assistant"))&&s.disabled]}>{challengeCompletionBusy?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>Mark challenge complete</Text>}</Pressable></>}</View>:null}
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked:active.include_vocabulary_support}} disabled={busy} onPress={()=>void changeVocabularySupport(!active.include_vocabulary_support)} style={s.activeVocabularyOptIn}><View style={[s.vocabularyCheck,active.include_vocabulary_support&&s.vocabularyCheckSelected]}>{active.include_vocabulary_support?<Text style={s.vocabularyCheckMark}>✓</Text>:null}</View><View style={s.vocabularyOptInCopy}><Text style={s.vocabularyOptInTitle}>Vocabulary review support · {active.include_vocabulary_support?"On":"Off"}</Text><Text style={s.vocabularyOptInHint}>Change whether Gabroo can use your difficult or due words in this conversation.</Text></View></Pressable>
    <View style={s.voiceControls}><Text style={s.voiceTitle}>Playback speed · {speechRate.toFixed(2).replace(/0$/,"")}×</Text><View style={s.voiceSpeedRow}><Pressable accessibilityRole="button" accessibilityLabel="Slow Gabroo speech" disabled={speechRate<=0.75||busy||speechSaving} onPress={()=>void changeSpeechRate(-0.05)} style={s.voiceSpeedButton}><Text style={s.voiceSpeedButtonText}>−</Text></Pressable><Text style={s.voiceSpeedHint}>Applies to the next listen or replay</Text><Pressable accessibilityRole="button" accessibilityLabel="Speed up Gabroo speech" disabled={speechRate>=1.5||busy||speechSaving} onPress={()=>void changeSpeechRate(0.05)} style={s.voiceSpeedButton}><Text style={s.voiceSpeedButtonText}>+</Text></Pressable></View></View><View style={s.voicePermissionPanel}>
     <Text style={s.voiceTitle}>Prepare voice conversations</Text>
     <Text style={s.voicePermissionCopy}>Microphone access is requested only after you agree below. Recording and transcription are separate permissions. Your speech is never uploaded without a separate action.</Text>
     <View style={s.recognitionStatusPanel}><Text style={s.captureConsentTitle}>Voice recognition availability</Text><Text style={s.captureConsentCopy}>{recognitionStatus===null?"Could not verify voice recognition availability. The local microphone test remains available; uploads stay disabled.":recognitionStatus.available?"Speech recognition is available. The learner review step is required before any transcript can be sent to Gabroo.":"Speech recognition provider is not connected yet. Your recordings will remain on this device and cannot be uploaded for transcription."}</Text></View>
     <Pressable accessibilityRole="checkbox" accessibilityState={{checked:voiceConsent}} onPress={toggleVoiceConsent} style={s.consentRow}>
      <View style={[s.consentBox,voiceConsent&&s.consentBoxChecked]}>{voiceConsent?<Text style={s.consentCheck}>✓</Text>:null}</View>
      <Text style={s.consentText}>I agree to let Gabenglish request microphone permission for a future voice conversation with Gabroo.</Text>
     </Pressable>
     {voicePermissionStatus==="granted"?<Text style={s.permissionGranted}>Microphone permission granted. No recording has started.</Text>:voicePermissionStatus==="denied"?<Text style={s.permissionDenied}>Microphone permission was not granted. You can review it in your device settings.</Text>:null}
     {voicePermissionStatus==="granted"&&recognitionStatus?.available?<View style={s.captureConsentPanel}>
      <Text style={s.captureConsentTitle}>Speak to Gabroo · voice input</Text>
      <Text style={s.captureConsentCopy}>This is separate from the local microphone test. If you agree, a recording of up to 15 seconds is temporarily kept on this device. It is uploaded to the configured speech-recognition provider only when you press Review & transcribe. The returned text is shown for your review and is never sent to Gabroo until you confirm. Provider-side retention is subject to that provider's policy.</Text>
      <Pressable accessibilityRole="checkbox" accessibilityState={{checked:transcriptionConsent}} disabled={transcriptionRecording||transcriptionBusy||!!transcript} onPress={()=>setTranscriptionConsent(value=>!value)} style={s.consentRow}>
       <View style={[s.consentBox,transcriptionConsent&&s.consentBoxChecked]}>{transcriptionConsent?<Text style={s.consentCheck}>✓</Text>:null}</View>
       <Text style={s.consentText}>I consent to send this recording to the speech-recognition provider for transcription, with the transcript shown to me before it is shared with Gabroo.</Text>
      </Pressable>
      {transcriptionRecording?<Text style={s.permissionGranted}>Recording… it will stop automatically after 15 seconds.</Text>:null}
      {transcriptionRecording?<Pressable disabled={transcriptionBusy} onPress={()=>void stopTranscriptionCapture()} style={s.captureButton}><Text style={s.buttonText}>Stop recording</Text></Pressable>:null}
      {!transcriptionRecording&&!transcriptionUriRef.current&&!transcript?<Pressable disabled={!transcriptionConsent||transcriptionBusy} onPress={()=>void startTranscriptionCapture()} style={[s.permissionButton,(!transcriptionConsent||transcriptionBusy)&&s.disabled]}><Text style={s.buttonText}>Start voice recording</Text></Pressable>:null}
      {transcriptionUriRef.current?<><Pressable disabled={!canStartGabrooRecognitionUpload({hasLocalRecording:!!transcriptionUriRef.current,consentGranted:transcriptionConsent,providerAvailable:!!recognitionStatus?.available,uploadInProgress:transcriptionBusy})} onPress={()=>void reviewAndTranscribe()} style={[s.permissionButton,!canStartGabrooRecognitionUpload({hasLocalRecording:!!transcriptionUriRef.current,consentGranted:transcriptionConsent,providerAvailable:!!recognitionStatus?.available,uploadInProgress:transcriptionBusy})&&s.disabled]}><Text style={s.buttonText}>{transcriptionConsent?"Review & transcribe":"Reconfirm consent to retry"}</Text></Pressable><Pressable disabled={transcriptionBusy} onPress={()=>void discardTranscriptionAudio()} style={s.permissionReset}><Text style={s.permissionResetText}>Discard recording</Text></Pressable></>:null}
      {transcriptionBusy&&transcriptionUploadControllerRef.current?<Pressable accessibilityRole="button" accessibilityLabel="Cancel transcription upload" onPress={cancelTranscriptionUpload} style={s.permissionReset}><Text style={s.permissionResetText}>Cancel transcription upload</Text></Pressable>:null}

      {transcript?<View style={s.captureConsentPanel}>
       <Text style={s.captureConsentTitle}>Review your words</Text>
       <Text style={s.captureConsentCopy}>Edit anything that was not recognised correctly. Gabroo will receive only the text you confirm below.</Text>
       <View style={s.transcriptMeta}>
        <Text style={s.transcriptMetaText}>Detected language: {transcript.languageDetected==="ml"?"Malayalam":transcript.languageDetected==="en"?"English":transcript.languageDetected==="mixed"?"Malayalam + English":"Not identified"}</Text>
        {transcript.confidence!==undefined?<Text style={s.transcriptMetaText}>Recognition confidence: {Math.round(transcript.confidence*100)}% · This estimates transcription certainty, not pronunciation quality.</Text>:<Text style={s.transcriptMetaText}>Recognition confidence was not supplied by the provider. Please check the transcript carefully.</Text>}
       </View>
       <TextInput value={reviewedTranscript} onChangeText={setReviewedTranscript} multiline editable={!busy} style={s.input} placeholder="Your recognised words…"/>
       <Pressable disabled={!canSubmitGabrooReviewedTranscript({hasTranscript:!!transcript,reviewedText:reviewedTranscript,conversationActive:!!active&&activeConversationRef.current,screenFocused:screenFocusedRef.current,sendInProgress:busy||reviewedTranscriptSendRef.current})} onPress={()=>void sendReviewedTranscript()} style={[s.permissionButton,!canSubmitGabrooReviewedTranscript({hasTranscript:!!transcript,reviewedText:reviewedTranscript,conversationActive:!!active&&activeConversationRef.current,screenFocused:screenFocusedRef.current,sendInProgress:busy||reviewedTranscriptSendRef.current})&&s.disabled]}><Text style={s.buttonText}>Confirm & send to Gabroo</Text></Pressable>
       <Pressable disabled={busy} onPress={()=>{setTranscript(null);setReviewedTranscript("");setTranscriptionConsent(false);}} style={s.permissionReset}><Text style={s.permissionResetText}>Discard transcript</Text></Pressable>
      </View>:null}
     </View>:null}
     {voicePermissionStatus==="granted"?<View style={s.captureConsentPanel}>
      <Text style={s.captureConsentTitle}>Optional local microphone test</Text>
      <Text style={s.captureConsentCopy}>This is a separate recording consent. A short temporary recording stays on this device only and is deleted when you stop. It is not uploaded, saved to your account or sent for transcription. This test is not a voice conversation.</Text>
      <Pressable accessibilityRole="checkbox" accessibilityState={{checked:voiceCaptureConsent}} disabled={recordingActive||recordingBusy} onPress={()=>setVoiceCaptureConsent(value=>!value)} style={s.consentRow}>
       <View style={[s.consentBox,voiceCaptureConsent&&s.consentBoxChecked]}>{voiceCaptureConsent?<Text style={s.consentCheck}>✓</Text>:null}</View>
       <Text style={s.consentText}>I agree to make a temporary local microphone test recording and have it deleted when I stop.</Text>
      </Pressable>
      {recordingActive?<Text style={s.permissionGranted}>Microphone is recording. Select Stop & delete recording when finished.</Text>:null}
      <Pressable disabled={recordingBusy||(!recordingActive&&(!voiceCaptureConsent||voiceSessionState!=="ready"))} onPress={()=>void(recordingActive?stopAndDiscardLocalCapture():startLocalCapture())} style={[s.captureButton,recordingBusy&&s.disabled,recordingActive&&s.captureStopButton]}>
       {recordingBusy?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>{recordingActive?"Stop & delete recording":"Start local microphone test"}</Text>}
      </Pressable>
     </View>:null}
     <View style={s.permissionActions}>
      <Pressable disabled={!voiceConsent||voicePermissionBusy||voicePermissionStatus==="granted"} onPress={()=>void requestVoicePermission()} style={[s.permissionButton,(!voiceConsent||voicePermissionBusy||voicePermissionStatus==="granted")&&s.disabled]}>
       {voicePermissionBusy?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>{voicePermissionStatus==="denied"?"Try permission again":"Continue to microphone permission"}</Text>}
      </Pressable>
      {voicePermissionStatus!=="not_requested"?<Pressable disabled={recordingActive||recordingBusy} onPress={resetVoiceConsent} style={s.permissionReset}><Text style={s.permissionResetText}>Clear in-app consent</Text></Pressable>:null}
     </View>
    </View>
    <Link href="/speaking-journal" style={{color:colors.primary,fontWeight:"900",marginTop:16,marginBottom:4}}>Open Speaking Journal →</Link>
    <Link href="/sentence-coach" style={{color:colors.primary,fontWeight:"900",marginTop:10,marginBottom:4}}>Try Sentence Coach →</Link>
    <Text style={s.modeLabel}>Conversation style</Text><View style={s.modeGrid}>{conversationModes.map(item=><Pressable key={item.value} disabled={busy} onPress={()=>void changeMode(item.value)} style={[s.modeChip,mode===item.value&&s.modeSelected]}><Text style={[s.modeText,mode===item.value&&s.modeTextSelected]}>{item.label}</Text></Pressable>)}</View>{messages.length===0?<View style={s.emptyPanel}><Text style={s.title}>Hi! I'm Gabroo.</Text><Text style={s.copy}>{openingCopy[mode]}</Text>{learningStage?.stage?<View style={s.stageContext}><Text style={s.stageContextTitle}>YOUR {learningStage.learning_direction==="ml_to_en"?"ENGLISH":"MALAYALAM"} PRACTICE STAGE · {learningStage.stage}</Text><Text style={s.stageContextCopy}>{learningStage.stage_source==="learner_selected"?"You selected this stage.":"This stage was adjusted using recent exercise evidence."} I will use it to keep examples and explanations at a helpful level. Exercise results are practice signals, not a speaking or overall proficiency score.</Text><Link href="/learn" style={s.stageContextLink}>Review learning stage →</Link></View>:<View style={s.stageContext}><Text style={s.stageContextTitle}>MAKE PRACTICE FIT YOUR LEVEL</Text><Text style={s.stageContextCopy}>Choose a learning stage to help Gabroo adjust examples and explanations. You can still chat without choosing one.</Text><Link href="/learn" style={s.stageContextLink}>Choose learning stage →</Link></View>}<Text style={s.starterLabel}>TRY STARTING WITH</Text><View style={s.starterGrid}>{conversationStarters.map(prompt=><Pressable key={prompt} accessibilityRole="button" accessibilityLabel={prompt} accessibilityHint="Adds this prompt to your message box. It will not be sent until you press Send message." disabled={busy} onPress={()=>setDraft(prompt)} style={s.starterChip}><Text style={s.starterText}>{prompt}</Text></Pressable>)}</View></View>:messages.map(message=><View key={message.id} style={[s.bubble,message.role==="user"?s.userBubble:s.gabrooBubble]}><Text style={s.speaker}>{message.role==="user"?"YOU":"GABROO"}</Text><Text style={s.message}>{message.content}</Text>{message.role==="assistant"?<><Pressable accessibilityRole="button" onPress={()=>void speakMessage(message)} style={s.listenButton}><Text style={s.listenButtonText}>{speakingMessageId===message.id?"Stop speaking":gabrooTtsAvailable?"Listen · Gabroo voice":"Listen · device voice"}</Text></Pressable><Pressable accessibilityRole="button" disabled={savingReplyId===message.id||savedReplyIds.includes(message.id)} onPress={()=>void saveReplyToJournal(message)} accessibilityLabel={savedReplyIds.includes(message.id)?"Reply saved to Speaking Journal":"Save this reply to your private Speaking Journal"} accessibilityHint="Saves this reply as a phrase in your private Speaking Journal."><Text style={s.messagePracticeText}>{savingReplyId===message.id?"Saving…":savedReplyIds.includes(message.id)?"Saved to Speaking Journal":"Save to Speaking Journal"}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Practise a phrase from this reply" accessibilityHint="Adds a practice request to your message box. It will not be sent until you press Send message." disabled={busy} onPress={()=>setDraft("Choose one useful phrase from your last reply. Explain it simply, then ask me to create my own sentence using it. Wait for my answer before giving feedback.")} style={s.messagePracticeButton}><Text style={s.messagePracticeText}>Practise a phrase from this reply</Text></Pressable></>:null}</View>)}{messages.length>0&&messages[messages.length-1]?.role==="assistant"&&!busy&&(mode==="gentle_correction"||mode==="detailed_correction")?<View style={s.correctionPracticePanel}><Text style={s.correctionPracticeLabel}>PRACTISE THE CORRECTION</Text><View style={s.followUpGrid}>{correctionPracticeActions.map(prompt=><Pressable key={prompt} accessibilityRole="button" accessibilityLabel={prompt} accessibilityHint="Adds a practice request to your message box. It will not be sent until you press Send message." onPress={()=>setDraft(prompt)} style={s.followUpChip}><Text style={s.followUpText}>{prompt}</Text></Pressable>)}</View></View>:null}{messages.length>0&&messages[messages.length-1]?.role==="assistant"&&!busy?<View style={s.followUpPanel}><Text style={s.followUpLabel}>KEEP THE CONVERSATION GOING</Text><View style={s.followUpGrid}>{conversationFollowUps[mode].map(prompt=><Pressable key={prompt} accessibilityRole="button" accessibilityLabel={prompt} accessibilityHint="Adds this follow-up to your message box. It will not be sent until you press Send message." onPress={()=>setDraft(prompt)} style={s.followUpChip}><Text style={s.followUpText}>{prompt}</Text></Pressable>)}</View></View>:null}{streamingReply?<View key="gabroo-streaming-draft" style={[s.bubble,s.gabrooBubble]}><Text style={s.speaker}>GABROO · REPLYING</Text><Text style={s.message}>{streamingReply}</Text></View>:null}
    <TextInput value={draft} onChangeText={setDraft} placeholder="Write your message…" multiline style={s.input} editable={!busy}/>{draft.length>0&&!busy?<Pressable accessibilityRole="button" accessibilityLabel="Clear message draft" accessibilityHint="Removes the text from the message box without sending it." onPress={()=>setDraft("")} style={s.clearDraft}><Text style={s.clearDraftText}>Clear draft</Text></Pressable>:null}
    <Pressable disabled={!draft.trim()||busy} onPress={send} style={[s.button,(!draft.trim()||busy)&&s.disabled]}>{busy?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>Send message</Text>}</Pressable>{busy&&requestControllerRef.current?<Pressable accessibilityRole="button" accessibilityLabel="Stop Gabroo reply" onPress={()=>requestControllerRef.current?.abort()} style={s.permissionReset}><Text style={s.permissionResetText}>Stop reply</Text></Pressable>:null}
    <Text style={s.hint}>You can ask for gentle corrections, detailed explanations or just a natural chat. Listen uses the voice installed on your device; Gabroo’s final character voice and live voice conversations are still being developed.</Text>{speechNotice?<Text style={s.speechNotice}>{speechNotice}</Text>:null}
   </>}
  </>}
  {!!error&&<View style={s.error}><Text style={s.errorText}>{error}</Text></View>}
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({
 challengePanel:{backgroundColor:"#F0EAF9",borderWidth:1,borderColor:"#DCCEF0",borderRadius:16,padding:14,marginBottom:14},challengeEyebrow:{fontSize:9,fontWeight:"900",letterSpacing:1,color:colors.primaryStrong},challengeTitle:{fontSize:16,fontWeight:"900",color:colors.text,marginTop:5},challengeCopy:{fontSize:12,lineHeight:18,color:"#51476A",marginTop:6},challengeCompleteButton:{backgroundColor:colors.primary,borderRadius:11,padding:12,alignItems:"center",marginTop:12},challengeDone:{fontSize:12,lineHeight:18,color:"#246B43",fontWeight:"900",marginTop:8},
 safe:{flex:1,backgroundColor:colors.background},page:{flexGrow:1,padding:20,paddingBottom:36},top:{alignItems:"center",marginBottom:26},back:{color:colors.primary,fontWeight:"800",fontSize:14,alignSelf:"flex-start"},brand:{fontSize:30,fontWeight:"900",color:colors.text,marginTop:12},subtitle:{color:"#777084",fontSize:13,marginTop:4},panel:{backgroundColor:colors.surfaceSoft,borderRadius:22,padding:22},title:{fontSize:21,fontWeight:"900",color:colors.primaryStrong},copy:{fontSize:14,lineHeight:22,color:"#51476A",marginTop:10},action:{color:colors.primaryStrong,fontWeight:"900",marginTop:20},button:{backgroundColor:colors.primary,borderRadius:14,padding:16,alignItems:"center",marginTop:18},buttonText:{color:"#fff",fontWeight:"900",fontSize:15},disabled:{opacity:.5},section:{fontSize:17,fontWeight:"900",color:"#30254A",marginTop:28,marginBottom:12},activeVocabularyOptIn:{flexDirection:"row",alignItems:"flex-start",gap:12,marginBottom:14,padding:13,borderRadius:14,backgroundColor:"#F7F2FF",borderWidth:1,borderColor:"#E4D8F2"},vocabularyOptIn:{flexDirection:"row",alignItems:"flex-start",gap:12,marginTop:18,marginBottom:4,padding:14,borderRadius:14,backgroundColor:"#F7F2FF"},vocabularyCheck:{width:22,height:22,borderRadius:6,borderWidth:1.5,borderColor:"#B9A9CE",alignItems:"center",justifyContent:"center"},vocabularyCheckSelected:{backgroundColor:colors.primary,borderColor:colors.primary},vocabularyCheckMark:{color:"#fff",fontWeight:"900",fontSize:14},vocabularyOptInCopy:{flex:1,gap:4},vocabularyOptInTitle:{fontSize:14,fontWeight:"800",color:colors.text},vocabularyOptInHint:{fontSize:12,lineHeight:17,color:"#51476A"},modeLabel:{fontSize:12,fontWeight:"900",color:"#51476A",marginTop:18,marginBottom:8},modeGrid:{flexDirection:"row",flexWrap:"wrap",gap:8,marginBottom:4},modeChip:{paddingVertical:9,paddingHorizontal:11,borderRadius:18,borderWidth:1,borderColor:"#D9CBEA",backgroundColor:"#fff"},modeSelected:{backgroundColor:colors.primary,borderColor:colors.primary},modeText:{fontSize:11,fontWeight:"700",color:"#51476A"},modeTextSelected:{color:"#fff"},empty:{color:"#777084",fontSize:13,paddingVertical:16},listItem:{backgroundColor:"#fff",borderColor:"#E8DFEF",borderWidth:1,borderRadius:14,padding:15,marginBottom:9},listTitle:{color:"#30254A",fontWeight:"800"},listMeta:{color:"#82798E",fontSize:12,marginTop:5},conversationHeader:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginBottom:18},voiceControls:{backgroundColor:"#F7F2FF",borderRadius:14,padding:12,marginBottom:14},voicePermissionPanel:{backgroundColor:"#F1F8F5",borderWidth:1,borderColor:"#D7E9DE",borderRadius:16,padding:14,marginBottom:16},voicePermissionCopy:{fontSize:12,lineHeight:18,color:"#52665A",marginTop:7},consentRow:{flexDirection:"row",alignItems:"flex-start",gap:10,marginTop:12},consentBox:{width:22,height:22,borderWidth:1.5,borderColor:"#81988A",borderRadius:6,alignItems:"center",justifyContent:"center",backgroundColor:"#fff"},consentBoxChecked:{backgroundColor:"#28734A",borderColor:"#28734A"},consentCheck:{color:"#fff",fontWeight:"900"},consentText:{flex:1,fontSize:12,lineHeight:18,color:"#334B3B"},permissionActions:{marginTop:12},permissionButton:{backgroundColor:"#28734A",borderRadius:11,padding:12,alignItems:"center"},permissionGranted:{color:"#246B43",fontSize:12,fontWeight:"800",marginTop:10},permissionDenied:{color:"#9A4B1B",fontSize:12,fontWeight:"800",marginTop:10},permissionReset:{alignSelf:"flex-start",paddingVertical:10},permissionResetText:{color:"#5D6D63",fontWeight:"800",fontSize:12},recognitionStatusPanel:{backgroundColor:"#FFF",borderRadius:12,padding:12,marginTop:12,borderWidth:1,borderColor:"#D7E9DE"},captureConsentPanel:{backgroundColor:"#FFF",borderRadius:12,padding:12,marginTop:14,borderWidth:1,borderColor:"#D7E9DE"},captureConsentTitle:{fontSize:12,fontWeight:"900",color:"#246B43"},captureConsentCopy:{fontSize:11,lineHeight:17,color:"#52665A",marginTop:6},transcriptMeta:{backgroundColor:"#F5F1FA",borderRadius:10,padding:10,marginTop:10,gap:5},transcriptMetaText:{fontSize:11,lineHeight:16,color:"#51476A"},captureButton:{backgroundColor:"#28734A",borderRadius:11,padding:12,alignItems:"center",marginTop:12},captureStopButton:{backgroundColor:"#B42318"},voiceTitle:{fontSize:12,fontWeight:"900",color:colors.primaryStrong},voiceSpeedRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:8},voiceSpeedButton:{width:34,height:34,borderRadius:10,backgroundColor:colors.primary,alignItems:"center",justifyContent:"center"},voiceSpeedButtonText:{fontSize:22,color:"#fff",fontWeight:"800"},voiceSpeedHint:{fontSize:10,color:"#70677B",flex:1,textAlign:"center"},messagePracticeButton:{alignSelf:"flex-start",paddingVertical:7,paddingHorizontal:2,marginTop:3},messagePracticeText:{fontSize:11,fontWeight:"800",color:colors.primaryStrong,textDecorationLine:"underline"},listenButton:{alignSelf:"flex-start",marginTop:10,backgroundColor:"#F0E8FA",paddingVertical:7,paddingHorizontal:10,borderRadius:10},listenButtonText:{fontSize:11,fontWeight:"800",color:colors.primaryStrong},speechNotice:{fontSize:11,color:"#8A3B12",marginTop:10,lineHeight:17},delete:{color:"#B42318",fontWeight:"800"},bubble:{padding:15,borderRadius:17,marginBottom:12,maxWidth:"92%"},userBubble:{backgroundColor:"#E7DDF8",alignSelf:"flex-end"},gabrooBubble:{backgroundColor:"#fff",alignSelf:"flex-start",borderWidth:1,borderColor:"#EEE7F4"},speaker:{fontSize:9,fontWeight:"900",letterSpacing:1,color:"#7C55A6",marginBottom:6},message:{fontSize:15,lineHeight:22,color:"#30254A"},clearDraft:{alignSelf:"flex-end",paddingHorizontal:10,paddingVertical:8,marginTop:4},clearDraftText:{fontSize:11,fontWeight:"800",color:colors.primaryStrong},input:{backgroundColor:"#fff",borderWidth:1,borderColor:colors.border,borderRadius:14,padding:14,fontSize:15,color:colors.text,minHeight:88,textAlignVertical:"top",marginTop:16},hint:{fontSize:11,lineHeight:17,color:"#777084",marginTop:12},emptyPanel:{backgroundColor:colors.surfaceSoft,padding:22,borderRadius:18},starterLabel:{fontSize:9,fontWeight:"900",letterSpacing:1,color:colors.primaryStrong,marginTop:18,marginBottom:9},stageContext:{backgroundColor:"#F7F2FF",borderWidth:1,borderColor:"#E4D8F2",borderRadius:12,padding:12,marginTop:14},stageContextTitle:{fontSize:9,fontWeight:"900",letterSpacing:.8,color:colors.primaryStrong},stageContextCopy:{fontSize:11,lineHeight:17,color:"#51476A",marginTop:6},stageContextLink:{color:colors.primaryStrong,fontSize:11,fontWeight:"900",marginTop:8},correctionPracticePanel:{backgroundColor:"#EEF6FF",borderRadius:14,padding:12,marginTop:2,marginBottom:8},correctionPracticeLabel:{fontSize:9,fontWeight:"900",letterSpacing:.8,color:"#245B91",marginBottom:8},followUpPanel:{backgroundColor:"#F7F2FF",borderRadius:14,padding:12,marginTop:2,marginBottom:8},followUpLabel:{fontSize:9,fontWeight:"900",letterSpacing:.8,color:colors.primaryStrong,marginBottom:8},followUpGrid:{gap:7},followUpChip:{backgroundColor:"#fff",borderWidth:1,borderColor:"#E4D8F2",borderRadius:10,padding:10},followUpText:{fontSize:11,lineHeight:16,fontWeight:"700",color:colors.primaryStrong},starterGrid:{gap:8,marginTop:2},starterChip:{backgroundColor:"#fff",borderWidth:1,borderColor:"#E4D8F2",borderRadius:12,padding:12},starterText:{fontSize:12,lineHeight:18,fontWeight:"700",color:colors.primaryStrong},error:{backgroundColor:"#FCE8E6",padding:13,borderRadius:12,marginTop:18},errorText:{color:"#9F2D24",fontSize:13,lineHeight:19}
});
