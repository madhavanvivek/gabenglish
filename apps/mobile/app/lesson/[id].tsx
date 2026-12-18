import {useEffect,useRef,useState} from "react";
import * as Speech from "expo-speech";
import {Audio} from "expo-av";
import {cancelLessonSpeech,getLessonSpeechLocales,playLessonSpeech} from "../../src/lesson-speech";
import {Link,useLocalSearchParams} from "expo-router";
import {AppState,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {AuthApiError,getLearnerMe,getLearningExerciseAttempts,getLearningLesson,getLearningProgressOverview,getNextLearningRecommendation,listLearnerVocabulary,saveLearnerVocabulary,saveLearningLessonProgress,submitLearningExerciseAttempt,submitLearningRevisionAttempt,getLearningRevisionAttempts,getLearningListeningTranscript,type LearningExerciseAttempt,type LearningRevisionAttempt,type LearningLessonDetail,type LearningProgressOverview,type NextLearningRecommendation} from "../../src/auth-api";
import {BrandMark,Eyebrow,PrimaryButton,SurfaceCard} from "../../src/ui";
import type {LearnerLessonContent} from "@gabenglish/contracts";
import {colors,radius,space} from "../../src/theme";
import {getLessonExerciseSequence,getSafeExerciseAttempts} from "../../src/lesson-exercise-flow";
import {buildGabrooIndependentPracticePrompt,buildGabrooSpacedReviewPrompt} from "../../src/gabroo-independent-practice";
import {canAttemptListeningComprehension,canRequestListeningTranscript} from "../../src/listening-practice-flow";
import {getListeningAttemptGuidance} from "../../src/listening-feedback-guidance";
import {getListeningReviewSummary} from "../../src/listening-review-summary";
import {isCurrentLessonRequest} from "../../src/lesson-request-guard";
import {isCurrentListeningPlayback,shouldBeginListeningPause,shouldDisableListeningControls,shouldPauseListeningAudio,shouldStartListeningAudio} from "../../src/listening-audio-lifecycle";

const milestones=[25,50,75,100];

function ListeningActivity({lessonId,activityId,title,instruction,audioUrl,transcriptUnlocked,linkedQuestionPrompt,onPlaybackComplete}:{lessonId:string;activityId:string;title:string;instruction:string;audioUrl:string;transcriptUnlocked:boolean;linkedQuestionPrompt:string|null;onPlaybackComplete:()=>void}){
 const soundRef=useRef<Audio.Sound|null>(null);
 const mountedRef=useRef(true);
 const interruptedRef=useRef(AppState.currentState!=="active");
 const pauseInFlightRef=useRef(false);
 const playbackRequestIdRef=useRef(0);
 const pausePromiseRef=useRef<Promise<unknown>|null>(null);
 const rateChangeInFlightRef=useRef(false);
 const rateChangePromiseRef=useRef<Promise<void>|null>(null);
 const transcriptRequestInFlightRef=useRef(false);
 const startInFlightRef=useRef(false);
 const startPromiseRef=useRef<Promise<void>|null>(null);
 const [playing,setPlaying]=useState(false);
 const [pausing,setPausing]=useState(false);
 const [changingSpeed,setChangingSpeed]=useState(false);
 const [starting,setStarting]=useState(false);
 const [finished,setFinished]=useState(false);
 const [speed,setSpeed]=useState<"natural"|"slow">("natural");
 const [loading,setLoading]=useState(false);
 const [playbackError,setPlaybackError]=useState("");
 const [transcript,setTranscript]=useState("");
 const [transcriptLoading,setTranscriptLoading]=useState(false);
 const [transcriptError,setTranscriptError]=useState("");
 async function revealTranscript(){
  if(!canRequestListeningTranscript(transcriptUnlocked,Boolean(transcript),transcriptRequestInFlightRef.current))return;
  transcriptRequestInFlightRef.current=true;
  setTranscriptLoading(true);setTranscriptError("");
  try{
   const result=await getLearningListeningTranscript(lessonId,activityId);
   if(mountedRef.current)setTranscript(result.transcript);
  }catch(error){
   if(mountedRef.current)setTranscriptError(error instanceof Error?error.message:"Transcript is not available yet.");
  }finally{
   transcriptRequestInFlightRef.current=false;
   if(mountedRef.current)setTranscriptLoading(false);
  }
 }
 useEffect(()=>{
  mountedRef.current=true;
  const subscription=AppState.addEventListener("change",nextState=>{
   if(!shouldPauseListeningAudio(nextState))return;
   interruptedRef.current=true;
   if(!shouldBeginListeningPause(nextState,pauseInFlightRef.current))return;
   const sound=soundRef.current;
   if(!sound)return;
   pauseInFlightRef.current=true;
   setPausing(true);
   const pauseOperation=(async()=>{
    const startingPlayback=startPromiseRef.current;
    if(startingPlayback)await startingPlayback.catch(()=>undefined);
    const rateChange=rateChangePromiseRef.current;
    if(rateChange)await rateChange.catch(()=>undefined);
    if(mountedRef.current&&soundRef.current===sound)await sound.pauseAsync();
    if(mountedRef.current&&soundRef.current===sound)setPlaying(false);
   })().catch(()=>{
    if(mountedRef.current&&soundRef.current===sound){
     playbackRequestIdRef.current+=1;
     soundRef.current=null;
     void sound.unloadAsync().catch(()=>undefined);
     setPlaying(false);
     setPlaybackError("Audio was interrupted and stopped safely. Press play to start it again.");
    }
   }).finally(()=>{
    pauseInFlightRef.current=false;
    if(mountedRef.current)setPausing(false);
    if(pausePromiseRef.current===pauseOperation)pausePromiseRef.current=null;
   });
   pausePromiseRef.current=pauseOperation;
   void pauseOperation;
  });
  return()=>{
   subscription.remove();
   mountedRef.current=false;
   playbackRequestIdRef.current+=1;
   const sound=soundRef.current;soundRef.current=null;
   if(sound)void sound.unloadAsync();
  };
 },[]);
 async function startSound(sound:Audio.Sound,rewind:boolean=false){
  if(startInFlightRef.current)return;
  startInFlightRef.current=true;
  interruptedRef.current=false;
  setStarting(true);
  const startOperation=(async()=>{
   if(rewind)await sound.setPositionAsync(0);
   if(!mountedRef.current||soundRef.current!==sound)return;
   if(!shouldStartListeningAudio(AppState.currentState,interruptedRef.current))return;
   await sound.playAsync();
   if(!mountedRef.current||soundRef.current!==sound)return;
   if(!shouldStartListeningAudio(AppState.currentState,interruptedRef.current)){
    if(!pauseInFlightRef.current){
     pauseInFlightRef.current=true;
     setPausing(true);
     try{await sound.pauseAsync();}finally{
      pauseInFlightRef.current=false;
      if(mountedRef.current)setPausing(false);
     }
    }
    setPlaying(false);
   }else setPlaying(true);
  })().finally(()=>{
   startInFlightRef.current=false;
   if(mountedRef.current)setStarting(false);
   if(startPromiseRef.current===startOperation)startPromiseRef.current=null;
  });
  startPromiseRef.current=startOperation;
  await startOperation;
 }
 async function selectSpeed(next:"natural"|"slow"){
  if(loading||pauseInFlightRef.current||rateChangeInFlightRef.current||startInFlightRef.current)return;
  const sound=soundRef.current;
  if(!sound){setSpeed(next);return;}
  rateChangeInFlightRef.current=true;
  setChangingSpeed(true);
  const rateOperation=sound.setRateAsync(next==="slow"?0.8:1,true).then(()=>{
   if(mountedRef.current&&soundRef.current===sound)setSpeed(next);
  }).finally(()=>{
   rateChangeInFlightRef.current=false;
   if(mountedRef.current)setChangingSpeed(false);
   if(rateChangePromiseRef.current===rateOperation)rateChangePromiseRef.current=null;
  });
  rateChangePromiseRef.current=rateOperation;
  try{await rateOperation;}catch{if(mountedRef.current)setPlaybackError("Playback speed could not be changed.");}
 }
 async function togglePlayback(){
  if(loading||pauseInFlightRef.current||rateChangeInFlightRef.current||startInFlightRef.current)return;
  if(AppState.currentState!=="active"){
   setPlaybackError("Playback is paused while the app is inactive. Return to the lesson to continue.");
   return;
  }
  setPlaybackError("");
  try{
   const current=soundRef.current;
   if(current){
    if(playing){
     // Serialize a learner-requested pause with AppState interruption pauses.
     pauseInFlightRef.current=true;
     setPausing(true);
     const pauseOperation=(async()=>{
      const rateChange=rateChangePromiseRef.current;
      if(rateChange)await rateChange.catch(()=>undefined);
      if(mountedRef.current&&soundRef.current===current)await current.pauseAsync();
     })().finally(()=>{
      pauseInFlightRef.current=false;
      if(mountedRef.current)setPausing(false);
      if(pausePromiseRef.current===pauseOperation)pausePromiseRef.current=null;
     });
     pausePromiseRef.current=pauseOperation;
     await pauseOperation;
     if(mountedRef.current&&soundRef.current===current)setPlaying(false);
    }
    else{
     await startSound(current,finished);
     if(mountedRef.current&&soundRef.current===current)setFinished(false);
    }
    return;
   }
   interruptedRef.current=false;
   setLoading(true);
   const playbackRequestId=++playbackRequestIdRef.current;
   // Create in a paused state so a slow native load cannot start audio after the app backgrounds.
   const created=await Audio.Sound.createAsync({uri:audioUrl},{shouldPlay:false,rate:speed==="slow"?0.8:1,shouldCorrectPitch:true},status=>{
    if(isCurrentListeningPlayback(playbackRequestId,playbackRequestIdRef.current,mountedRef.current)&&status.isLoaded&&status.didJustFinish){setPlaying(false);setFinished(true);onPlaybackComplete();}
   });
   if(!mountedRef.current){await created.sound.unloadAsync();return;}
   soundRef.current=created.sound;
   setFinished(false);
   if(!shouldStartListeningAudio(AppState.currentState,interruptedRef.current)){
    setPlaying(false);
   }else{
    await startSound(created.sound);
   }
  }catch{
   playbackRequestIdRef.current+=1;
   const failedSound=soundRef.current;
   soundRef.current=null;
   if(failedSound)void failedSound.unloadAsync().catch(()=>undefined);
   if(mountedRef.current){setPlaybackError("Audio could not be played. Check your connection and try again.");setPlaying(false);}
  }finally{if(mountedRef.current)setLoading(false);}
 }
 return <View style={s.contentBlock}>
  <Text style={s.blockHeading}>{title}</Text>
  <Text style={s.blockBody}>{instruction}</Text>
  {linkedQuestionPrompt?<View style={[s.feedback,{marginTop:4}]}><Text style={s.historyHeading}>AFTER LISTENING</Text><Text style={s.blockBody}>Then answer: {linkedQuestionPrompt}</Text></View>:null}
  <View style={s.exampleLine}>
   <Pressable accessibilityRole="button" accessibilityState={{selected:speed==="natural",disabled:shouldDisableListeningControls(loading,pausing,changingSpeed,starting)}} disabled={shouldDisableListeningControls(loading,pausing,changingSpeed,starting)} onPress={()=>void selectSpeed("natural")} style={[s.option,{flex:1,backgroundColor:speed==="natural"?colors.surfaceSoft:colors.surface,borderColor:speed==="natural"?colors.primary:colors.border}]}><Text style={s.saveWordText}>Natural pace</Text></Pressable>
   <Pressable accessibilityRole="button" accessibilityState={{selected:speed==="slow",disabled:shouldDisableListeningControls(loading,pausing,changingSpeed,starting)}} disabled={shouldDisableListeningControls(loading,pausing,changingSpeed,starting)} onPress={()=>void selectSpeed("slow")} style={[s.option,{flex:1,backgroundColor:speed==="slow"?colors.surfaceSoft:colors.surface,borderColor:speed==="slow"?colors.primary:colors.border}]}><Text style={s.saveWordText}>Slow practice</Text></Pressable>
  </View>
  <Pressable accessibilityRole="button" accessibilityLabel={starting?"Starting listening audio":changingSpeed?"Changing playback speed":pausing?"Pausing listening audio":playing?"Pause listening audio":"Play listening audio"} accessibilityState={{disabled:shouldDisableListeningControls(loading,pausing,changingSpeed,starting)}} disabled={shouldDisableListeningControls(loading,pausing,changingSpeed,starting)} onPress={()=>void togglePlayback()} style={[s.option,{backgroundColor:colors.surfaceSoft,borderColor:colors.primary}]}>
   <Text style={s.saveWordText}>{loading?"Loading audio…":starting?"Starting audio…":changingSpeed?"Changing speed…":pausing?"Pausing audio…":playing?"Ⅱ Pause audio":finished?"↻ Replay audio":"▶ Play audio"}</Text>
  </Pressable>
  <Text style={s.detail}>Listen first. The transcript stays hidden until you submit the linked comprehension question.</Text>
  {playbackError?<Text style={s.error}>{playbackError}</Text>:null}
  {transcriptUnlocked?(
   <View style={{gap:7,marginTop:6}}>
    <Pressable accessibilityRole="button" accessibilityState={{disabled:transcriptLoading}} disabled={transcriptLoading} onPress={()=>void revealTranscript()} style={[s.option,{backgroundColor:colors.surfaceSoft,borderColor:colors.primary}]}>
     <Text style={s.saveWordText}>{transcriptLoading?"Loading transcript…":transcript?"Transcript available":"Show listening transcript"}</Text>
    </Pressable>
    {transcript?<View style={[s.feedback,{marginTop:2}]}><Text style={s.historyHeading}>LISTENING TRANSCRIPT</Text><Text selectable style={s.blockBody}>{transcript}</Text></View>:null}
    {transcriptError?<Text style={s.error}>{transcriptError}</Text>:null}
   </View>
  ):<Text style={s.detail}>Submit the listening question below to unlock transcript review.</Text>}
 </View>;
}

function LessonBlocks({lessonId,content,answers,setAnswers,results,revisionSaved,revisionHistory,revisionHistoryError,onRetryHistory,history,onSubmit,busyExercise,onSaveVocabulary,savedVocabulary,savingVocabulary,activeExerciseId,completedExerciseIds,historyLoading,historyError,reviewingExerciseId,onReviewExercise,speechRate,speechLanguage,sourceSpeechLanguage}:{lessonId:string;content:LearnerLessonContent;answers:Record<string,string>;setAnswers:(id:string,value:string)=>void;results:Record<string,{correct:boolean;feedback:string;feedback_category?:"grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other"}>;revisionSaved:Record<string,boolean>;revisionHistory:Record<string,LearningRevisionAttempt[]>;revisionHistoryError:string;onRetryHistory:()=>void;history:Record<string,LearningExerciseAttempt[]>;onSubmit:(id:string)=>void;busyExercise:string|null;onSaveVocabulary:(term:string,meaning:string,example?:string)=>void;savedVocabulary:Record<string,boolean>;savingVocabulary:string|null;activeExerciseId:string|null;completedExerciseIds:string[];historyLoading:boolean;historyError:string;reviewingExerciseId:string|null;onReviewExercise:(id:string|null)=>void;speechRate:number;speechLanguage:string;sourceSpeechLanguage:string}){
 const [completedListeningIds,setCompletedListeningIds]=useState<string[]>([]);
 return <View style={{gap:12}}>
  {content.blocks.map((block,index)=>{
   const linkedListeningExercise=block.type==="listening"?content.blocks.find(candidate=>candidate.type==="exercise"&&candidate.listening_activity_id===block.id):undefined;
   const attempts=block.type==="exercise"?getSafeExerciseAttempts(history?.[block.id]):[];
   if(block.type==="exercise"&&completedExerciseIds.includes(block.id)&&reviewingExerciseId!==block.id){
    const latestAttempt=attempts[0];
    const feedback=results[block.id]?.feedback??latestAttempt?.feedback;
    return <View key={"block-"+index} style={s.contentBlock}>
     <Text style={s.completedExercise}>✓ {block.prompt} — Completed</Text>
     {latestAttempt?<Text style={s.detail}>Your latest answer: {latestAttempt.response}</Text>:null}
     {feedback?<Text style={s.detail}>{feedback}</Text>:null}
     
    {revisionHistory[block.id]?.length>0?<View style={s.attemptHistory}><Text style={s.attemptHeading}>REVISION HISTORY · {revisionHistory[block.id]!.length} saved</Text>{revisionHistory[block.id]!.slice(0,3).map((attempt,attemptIndex)=><View key={attempt.attempted_at+"-revision-"+attemptIndex} style={s.attemptRow}><Text style={[s.attemptResult,attempt.is_correct&&s.attemptCorrect]}>{attempt.is_correct?"✓ Revision correct":"↻ Keep revising"}</Text><Text style={s.attemptResponse}>{attempt.response}</Text>{attempt.feedback?<Text style={s.detail}>{attempt.feedback}</Text>:null}<Text style={s.attemptDate}>{new Date(attempt.attempted_at).toLocaleDateString()}</Text></View>)}</View>:null}
    {attempts.length>0?<View style={s.attemptHistory}>
      <Text style={s.attemptHeading}>RECENT ATTEMPTS · {attempts.length} saved</Text>
      {attempts.slice(0,3).map((attempt,attemptIndex)=><View key={attempt.attempted_at+"-"+attemptIndex} style={s.attemptRow}>
       <Text style={[s.attemptResult,attempt.is_correct&&s.attemptCorrect]}>{attempt.is_correct?"✓ Correct":"↻ Needs practice"}</Text>
       <Text style={s.attemptResponse}>{attempt.response}</Text>
       {attempt.feedback?<Text style={s.detail}>{attempt.feedback}</Text>:null}
       <Text style={s.attemptDate}>{new Date(attempt.attempted_at).toLocaleDateString()}</Text>
      </View>)}
     </View>:null}
     <Link href={{pathname:"/gabroo",params:{lessonId,exerciseId:block.id,practiceMode:"revision"}}} style={s.saveWordText}>Review this exercise with Gabroo →</Link>
     <Text style={s.detail}>Gabroo can use your latest checked attempt to help you reinforce what you learned.</Text><Pressable accessibilityRole="button" onPress={()=>onReviewExercise(block.id)} style={s.saveWord}><Text style={s.saveWordText}>Practise this exercise again →</Text></Pressable>
    </View>;
   }
   if(block.type==="exercise"&&block.listening_activity_id&&!canAttemptListeningComprehension({playbackCompleted:completedListeningIds.includes(block.listening_activity_id),priorAttempts:attempts.length}))return <View key={"listening-gate-"+block.id} style={s.contentBlock}><Text style={s.blockHeading}>Listen before you answer</Text><Text style={s.blockBody}>Play the listening activity above until it finishes once. Then this comprehension question will unlock. You can replay the audio as often as you need.</Text></View>;
   if(block.type==="exercise"&&block.id!==(reviewingExerciseId??activeExerciseId))return null;
   return <View key={"block-"+index} style={s.contentBlock}>
   {block.type==="text"?<>{block.heading?<Text style={s.blockHeading}>{block.heading}</Text>:null}<Text style={s.blockBody}>{block.body}</Text></>:null}
   {block.type==="independent_practice"?<><Text style={s.blockHeading}>{block.title}</Text><Text style={s.blockBody}>{block.prompt_ml}</Text><Text style={s.detail}>{block.learner_instruction_en}</Text>{block.constraints.map((constraint,constraintIndex)=><Text key={constraintIndex} style={s.detail}>• {constraint}</Text>)}<Link href={{pathname:"/gabroo",params:{lessonId,practiceMode:"lesson_transfer",lessonPrompt:buildGabrooIndependentPracticePrompt(block)}}} accessibilityRole="link" style={s.saveWordText}>Practise independently with Gabroo →</Link><Text style={s.detail}>This is guided practice, not a scored test.</Text></>:null}\n   {block.type==="spaced_review"?<><Text style={s.blockHeading}>{block.title}</Text><Text style={s.blockBody}>{block.prompt_ml}</Text><Text style={s.detail}>{block.context}</Text><Link href={{pathname:"/gabroo",params:{lessonId,practiceMode:"lesson_transfer",lessonPrompt:buildGabrooSpacedReviewPrompt(block)}}} accessibilityRole="link" style={s.saveWordText}>Revise this lesson with Gabroo →</Link><Text style={s.detail}>A short memory-based revision activity, not a scored test.</Text></>:null}
   {block.type==="speaking"?<><Text style={s.blockHeading}>{block.title}</Text><Text style={s.blockBody}>{block.instruction}</Text><Text style={s.example}>{block.prompt}</Text><Text style={s.detail}>{block.sentence_frame}</Text><Link href={{pathname:"/gabroo",params:{lessonId,practiceMode:"lesson_transfer",lessonPrompt:"Learner guidance: "+block.instruction+" Task: "+block.prompt+" Sentence frame: "+block.sentence_frame}}} accessibilityRole="link" style={s.saveWordText}>Practise speaking with Gabroo →</Link></>:null}
   {block.type==="vocabulary"?(
    <>
     {block.items.map((item,i)=>(
      <View key={i} style={s.vocabRow}>
       <View style={s.exampleLine}>
        <Text style={s.vocabTerm}>{item.term}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={"Listen to " + item.term} onPress={()=>{void playLessonSpeech(Speech,item.term,{language:speechLanguage,rate:speechRate});}}>
         <Text style={s.exampleListen}>▶ Listen</Text>
        </Pressable>
       </View>
       <Text style={s.blockBody}>{item.meaning}</Text>
       {item.pronunciation?<Text style={s.detail}>{item.pronunciation}</Text>:null}
       {item.example?(
        <View style={{gap:3}}>
         <View style={s.exampleLine}>
          <Text style={s.example}>{item.example}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={"Listen to " + item.example} onPress={()=>{void playLessonSpeech(Speech,item.example!,{language:speechLanguage,rate:speechRate});}}>
           <Text style={s.exampleListen}>▶ Listen</Text>
          </Pressable>
         </View>
         {item.example_translation?<View style={s.exampleLine}><Text style={[s.detail,{flex:1}]}>{item.example_translation}</Text><Pressable accessibilityRole="button" accessibilityLabel={"Listen to translation: "+item.example_translation} onPress={()=>{void playLessonSpeech(Speech,item.example_translation!,{language:sourceSpeechLanguage,rate:speechRate});}}><Text style={s.exampleListen}>▶ Listen</Text></Pressable></View>:null}
        </View>
       ):null}
       <Pressable accessibilityRole="button" disabled={savedVocabulary[item.term]||savingVocabulary===item.term} onPress={()=>onSaveVocabulary(item.term,item.meaning,item.example)} style={s.saveWord}>
        <Text style={s.saveWordText}>{savedVocabulary[item.term]?"Saved to review":savingVocabulary===item.term?"Saving…":"＋ Save word"}</Text>
       </Pressable>
      </View>
     ))}
    </>
   ):null}
   {block.type==="examples"?<>{block.items.map((item,i)=><View key={i} style={s.exampleRow}><View style={s.exampleLine}><Text style={s.example}>{item.target}</Text><Pressable accessibilityRole="button" accessibilityLabel={"Listen to "+item.target} onPress={()=>{void playLessonSpeech(Speech,item.target,{language:speechLanguage,rate:speechRate});}}><Text style={s.exampleListen}>▶ Listen</Text></Pressable></View>{item.support?<Text style={s.blockBody}>{item.support}</Text>:null}{item.note?<Text style={s.detail}>{item.note}</Text>:null}{item.alternatives?.map((alternative,alternativeIndex)=><View key={alternativeIndex} style={s.exampleLine}><Text style={s.detail}>Also natural: {alternative}</Text><Pressable accessibilityRole="button" accessibilityLabel={"Listen to "+alternative} onPress={()=>{void playLessonSpeech(Speech,alternative,{language:speechLanguage,rate:speechRate});}}><Text style={s.exampleListen}>▶ Listen</Text></Pressable></View>)}</View>)}</>:null}
   {block.type==="listening"?<ListeningActivity key={lessonId+":"+block.id} lessonId={lessonId} activityId={block.id} title={block.title} instruction={block.instruction} audioUrl={block.audio_url} linkedQuestionPrompt={linkedListeningExercise?.type==="exercise"?linkedListeningExercise.prompt:null} transcriptUnlocked={content.blocks.some(candidate=>candidate.type==="exercise"&&candidate.listening_activity_id===block.id&&(history[candidate.id]?.length??0)>0)} onPlaybackComplete={()=>setCompletedListeningIds(current=>current.includes(block.id)?current:[...current,block.id])}/>:null}
   {block.type==="exercise"?<><Text style={s.blockHeading}>{completedExerciseIds.includes(block.id)?"Practise again":"Try it"}</Text>{completedExerciseIds.includes(block.id)?<Pressable accessibilityRole="button" onPress={()=>onReviewExercise(null)} style={s.saveWord}><Text style={s.saveWordText}>Return to lesson sequence</Text></Pressable>:null}<Text style={s.detail}>{block.instruction}</Text><Text style={s.blockBody}>{block.prompt}</Text>
    <Link href={{pathname:"/gabroo",params:{lessonId,exerciseId:block.id}}} style={s.saveWordText}>Practise this exercise with Gabroo →</Link>
    {block.response_type==="single_choice"?block.options?.map(option=><Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityHint={`Choose ${option.label} as your answer.`} accessibilityState={{checked:answers[block.id]===option.id,disabled:historyLoading||!!historyError||busyExercise!==null}} onPress={()=>setAnswers(block.id,option.id)} disabled={historyLoading||!!historyError||busyExercise!==null} style={[s.option,answers[block.id]===option.id&&s.optionSelected]}><Text style={s.blockBody}>{option.label}</Text></Pressable>):<TextInput accessibilityLabel={`Answer: ${block.prompt}`} accessibilityHint="Enter your response here. Your answer is locked while Gabroo checks it." value={answers[block.id]??""} onChangeText={value=>setAnswers(block.id,value)} editable={!historyLoading&&!historyError&&busyExercise===null} multiline placeholder="Write your answer…" placeholderTextColor={colors.textMuted} style={s.answerInput}/>}
    <PrimaryButton label={busyExercise===block.id?"Saving…":reviewingExerciseId===block.id?"Save revision":"Check answer"} onPress={()=>onSubmit(block.id)} disabled={historyLoading||!!historyError||busyExercise!==null||!(answers[block.id]??"").trim()}/>
    {revisionSaved[block.id]?<Text accessibilityLiveRegion="polite" style={s.success}>Revision saved. Your next review has been scheduled.</Text>:null}{results[block.id]?<View style={s.feedback}><Text style={results[block.id]!.correct?s.correct:s.incorrect}>{results[block.id]!.correct?"Correct":"Keep practising"}</Text><Text style={s.blockBody}>{results[block.id]!.feedback}</Text>{results[block.id]!.feedback_category?<Text style={s.detail}>Practice focus: {({grammar:"Grammar",vocabulary:"Vocabulary",spelling:"Spelling",meaning:"Meaning",word_order:"Word order",other:"General practice"} as const)[results[block.id]!.feedback_category!]}</Text>:null}</View>:null}
    {block.listening_activity_id&&results[block.id]?<Text style={s.detail}>{getListeningAttemptGuidance({isListening:true,isCorrect:results[block.id]!.correct})}</Text>:null}
    {block.listening_activity_id&&attempts.length>0?(()=>{const summary=getListeningReviewSummary(attempts);return summary?<View style={s.feedback}><Text style={s.historyHeading}>LISTENING PRACTICE PROGRESS</Text><Text style={s.blockBody}>{summary.attemptCount} saved attempt{summary.attemptCount===1?"":"s"} · {summary.correctCount} correct ({summary.accuracyPercent}%)</Text><Text style={s.detail}>{summary.recommendation}</Text></View>:null;})():null}
    {attempts.length>0?<View style={s.history}><Text style={s.historyHeading}>YOUR RECENT ATTEMPTS</Text>{attempts.slice(0,3).map((attempt,index)=><View key={attempt.attempted_at+"-"+index} style={s.historyRow}><Text style={attempt.is_correct?s.correct:s.incorrect}>{attempt.is_correct?"Correct":"Try again"}</Text><Text style={s.detail}>Your answer: {attempt.response}</Text>{attempt.feedback?<Text style={s.detail}>{attempt.feedback}</Text>:null}{attempt.feedback_category?<Text style={s.detail}>Practice focus: {({grammar:"Grammar",vocabulary:"Vocabulary",spelling:"Spelling",meaning:"Meaning",word_order:"Word order",other:"General practice"} as const)[attempt.feedback_category]}</Text>:null}<Text style={s.historyDate}>{new Date(attempt.attempted_at).toLocaleString()}</Text></View>)}</View>:null}
   </>:null}
  </View>;
  })}
 </View>;
}

export default function LessonScreen(){
 const {id,exerciseId}=useLocalSearchParams<{id:string;exerciseId?:string}>();
 const requestedExerciseId=typeof exerciseId==="string"&&/^[a-z0-9_-]{1,64}$/i.test(exerciseId)?exerciseId:null;
 const [data,setData]=useState<LearningLessonDetail|null>(null);
 const [progress,setProgress]=useState(0);
 const [speechRate,setSpeechRate]=useState(1);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [nextLesson,setNextLesson]=useState<NextLearningRecommendation["recommendation"]>(null);
 const [nextLessonChecked,setNextLessonChecked]=useState(false);
 const [progressOverview,setProgressOverview]=useState<LearningProgressOverview|null>(null);
 const [error,setError]=useState("");
 const [prerequisiteBlocked,setPrerequisiteBlocked]=useState(false);
 const [answers,setAnswersState]=useState<Record<string,string>>({});
 const [exerciseResults,setExerciseResults]=useState<Record<string,{correct:boolean;feedback:string;feedback_category?:"grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other"}>>({});
 const [revisionSaved,setRevisionSaved]=useState<Record<string,boolean>>({});
 const [revisionHistory,setRevisionHistory]=useState<Record<string,LearningRevisionAttempt[]>>({});
 const [revisionHistoryError,setRevisionHistoryError]=useState("");
 const [exerciseHistory,setExerciseHistory]=useState<Record<string,LearningExerciseAttempt[]>>({});
 const [historyLoading,setHistoryLoading]=useState(false);
 const [historyError,setHistoryError]=useState("");
 const historyRequestId=useRef(0);
 const lessonActionRequestId=useRef(0);
 const exerciseSubmissionInFlight=useRef<string|null>(null);
 const currentLessonId=useRef(id);
 currentLessonId.current=id;
 useEffect(()=>()=>{void cancelLessonSpeech(Speech);},[id]);
 const [busyExercise,setBusyExercise]=useState<string|null>(null);
 const [reviewingExerciseId,setReviewingExerciseId]=useState<string|null>(null);
 const [savedVocabulary,setSavedVocabulary]=useState<Record<string,boolean>>({});
 const [savingVocabulary,setSavingVocabulary]=useState<string|null>(null);
 const exerciseIds=data?.lesson.content.blocks.filter((block):block is Extract<LearnerLessonContent["blocks"][number],{type:"exercise"}>=>block.type==="exercise").map(block=>block.id)??[];
 const exerciseSequence=getLessonExerciseSequence(exerciseIds,exerciseHistory,exerciseResults);
 const completedExerciseIds=exerciseSequence.completedIds;
 const activeExerciseId=exerciseSequence.activeId;
 const setAnswer=(exerciseId:string,value:string)=>{
  setAnswersState(current=>({...current,[exerciseId]:value}));
  setRevisionSaved(current=>{if(!current[exerciseId])return current;const updated={...current};delete updated[exerciseId];return updated;});
  // Once the learner edits an answer, the previous checker feedback is stale.
  setExerciseResults(current=>{
   if(!current[exerciseId])return current;
   const updated={...current};
   delete updated[exerciseId];
   return updated;
  });
 };
 async function saveVocabulary(term:string,meaning:string,example?:string){if(!id||savingVocabulary)return;const requestId=lessonActionRequestId.current;setSavingVocabulary(term);setError("");try{await saveLearnerVocabulary({source_term:term,target_term:meaning,example,lesson_id:id});if(isCurrentLessonRequest(requestId,lessonActionRequestId.current,id,currentLessonId.current))setSavedVocabulary(current=>({...current,[term]:true}));}catch(e){if(isCurrentLessonRequest(requestId,lessonActionRequestId.current,id,currentLessonId.current))setError(e instanceof Error?e.message:"Could not save this word.");}finally{if(isCurrentLessonRequest(requestId,lessonActionRequestId.current,id,currentLessonId.current))setSavingVocabulary(null);}}
 async function loadExerciseHistory(lessonId:string,ids:string[]){const requestId=++historyRequestId.current;setHistoryLoading(ids.length>0);setHistoryError("");if(ids.length===0){setExerciseHistory({});setRevisionHistory({});setRevisionHistoryError("");setHistoryLoading(false);return;}setRevisionHistoryError("");const outcomes=await Promise.all(ids.map(async exerciseId=>{try{return {exerciseId,attempts:(await getLearningExerciseAttempts(lessonId,exerciseId)).attempts,error:""};}catch(reason){return {exerciseId,attempts:null,error:reason instanceof Error?reason.message:"Could not restore exercise history."};}}));if(requestId!==historyRequestId.current)return;setExerciseHistory(current=>({...current,...Object.fromEntries(outcomes.filter(item=>item.attempts!==null).map(item=>[item.exerciseId,item.attempts!]))}));const revisionOutcomes=await Promise.all(ids.map(async exerciseId=>{try{return {exerciseId,attempts:(await getLearningRevisionAttempts(lessonId,exerciseId)).attempts};}catch{return {exerciseId,attempts:null};}}));if(requestId!==historyRequestId.current)return;setRevisionHistory(current=>({...current,...Object.fromEntries(revisionOutcomes.filter(item=>item.attempts!==null).map(item=>[item.exerciseId,item.attempts!]))}));if(revisionOutcomes.some(item=>item.attempts===null))setRevisionHistoryError("Revision history could not be restored. Retry exercise history to load your saved revision attempts.");const failures=outcomes.filter(item=>item.error);if(failures.length)setHistoryError("We could not restore your saved exercise history. Retry before continuing so completed exercises are not repeated or skipped.");setHistoryLoading(false);}
 async function submitExercise(exerciseId:string){
  if(!id||busyExercise||exerciseSubmissionInFlight.current||historyLoading||historyError)return;
  const lessonId=id;
  const requestId=lessonActionRequestId.current;
  const submissionKey=lessonId+"::"+exerciseId+"::"+requestId;
  exerciseSubmissionInFlight.current=submissionKey;
  setBusyExercise(exerciseId);setError("");
  const isCurrent=()=>isCurrentLessonRequest(requestId,lessonActionRequestId.current,lessonId,currentLessonId.current);
  try{
   const isRevision=reviewingExerciseId===exerciseId;
   const result=isRevision
    ?await submitLearningRevisionAttempt(lessonId,exerciseId,answers[exerciseId]??"")
    :await submitLearningExerciseAttempt(lessonId,exerciseId,answers[exerciseId]??"");
   if(!isCurrent())return;
   setExerciseResults(current=>({...current,[exerciseId]:result.result}));
   if(isRevision){
    setRevisionSaved(current=>({...current,[exerciseId]:true}));
    try{const revisionHistoryResult=await getLearningRevisionAttempts(lessonId,exerciseId);if(isCurrent())setRevisionHistory(current=>({...current,[exerciseId]:revisionHistoryResult.attempts}));}catch{if(isCurrent())setRevisionHistoryError("Your revision was saved, but its history could not be refreshed. Retry exercise history to load it.");}
   }else{
    try{
     const history=await getLearningExerciseAttempts(lessonId,exerciseId);
     if(isCurrent())setExerciseHistory(current=>({...current,[exerciseId]:history.attempts}));
    }catch{
     if(isCurrent())setHistoryError("Your answer was saved, but its history could not be refreshed. Restore saved exercise history before continuing.");
    }
   }
  }catch(e){
   if(isCurrent())setError(e instanceof Error?e.message:"Could not check this answer.");
  }finally{
   if(exerciseSubmissionInFlight.current===submissionKey)exerciseSubmissionInFlight.current=null;
   if(isCurrent())setBusyExercise(null);
  }
 }
 useEffect(()=>{let active=true;void getLearnerMe().then(learner=>{if(active)setSpeechRate(learner.preferences?.gabroo_speech_rate??1);}).catch(()=>undefined);historyRequestId.current+=1;lessonActionRequestId.current+=1;exerciseSubmissionInFlight.current=null;setData(null);setBusy(false);setSavingVocabulary(null);setMessage("");setError("");setPrerequisiteBlocked(false);setNextLesson(null);setNextLessonChecked(false);setProgressOverview(null);setAnswersState({});setExerciseResults({});setRevisionSaved({});setRevisionHistory({});setRevisionHistoryError("");setExerciseHistory({});setHistoryError("");setHistoryLoading(false);setBusyExercise(null);setReviewingExerciseId(null);if(id)void getLearningLesson(id).then(async value=>{if(!active)return;setData(value);setProgress(value.progress?.progress_percent??0);void listLearnerVocabulary().then(({items})=>{if(active)setSavedVocabulary(Object.fromEntries(items.filter(item=>item.status==="active").map(item=>[item.source_term,true])));}).catch(()=>undefined);const exercises=value.lesson.content.blocks.filter((block):block is Extract<LearnerLessonContent["blocks"][number],{type:"exercise"}>=>block.type==="exercise");if(active&&requestedExerciseId&&exercises.some(exercise=>exercise.id===requestedExerciseId))setReviewingExerciseId(requestedExerciseId);if(active)await loadExerciseHistory(id,exercises.map(exercise=>exercise.id));}).catch(e=>{if(active){if(e instanceof AuthApiError&&e.status===409){setPrerequisiteBlocked(true);setError("");}else setError(e instanceof Error?e.message:"Could not load this lesson.");}});return()=>{active=false;historyRequestId.current+=1;lessonActionRequestId.current+=1;};},[id,requestedExerciseId]);
 async function save(value:number){
  if(!id||busy)return;
  const requestId=lessonActionRequestId.current;
  setBusy(true);setMessage("");setError("");
  try{const result=await saveLearningLessonProgress(id,value);if(!isCurrentLessonRequest(requestId,lessonActionRequestId.current,id,currentLessonId.current))return;setProgress(result.progress.progress_percent);setData(current=>current?{...current,progress:result.progress}:current);setMessage(value===100?"Lesson marked complete. Your progress is saved.":"Your lesson progress is saved.");if(value===100){const [recommendationResult,progressResult]=await Promise.allSettled([getNextLearningRecommendation(),getLearningProgressOverview()]);if(!isCurrentLessonRequest(requestId,lessonActionRequestId.current,id,currentLessonId.current))return;if(recommendationResult.status==="fulfilled"){setNextLesson(recommendationResult.value.recommendation);setNextLessonChecked(true);}else setNextLessonChecked(false);if(progressResult.status==="fulfilled")setProgressOverview(progressResult.value);}}
  catch(e){if(isCurrentLessonRequest(requestId,lessonActionRequestId.current,id,currentLessonId.current))setError(e instanceof Error?e.message:"Could not save your progress.");}
  finally{if(isCurrentLessonRequest(requestId,lessonActionRequestId.current,id,currentLessonId.current))setBusy(false);}
 }
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.page}>
  <Link href="/learn" style={s.back}>‹ Your learning path</Link>
  <View style={s.header}><BrandMark size={42}/><Eyebrow>GABENGLISH LESSON</Eyebrow></View>
  {prerequisiteBlocked&&data?.lesson.id!==id?<SurfaceCard soft><Eyebrow>ONE STEP AT A TIME</Eyebrow><Text style={s.title}>This lesson is not unlocked yet</Text><Text style={s.body}>You need to finish the earlier lesson or lessons in your learning path before starting here. Complete the previous step first, then come back — your progress will unlock this lesson automatically.</Text><Link href="/learn" style={s.saveWordText}>Go to my learning path →</Link></SurfaceCard>:null}
  {error&&data?.lesson.id!==id&&!prerequisiteBlocked?<SurfaceCard><Text style={s.error}>{error}</Text></SurfaceCard>:null}
  {data?.lesson.id!==id&&!error&&!prerequisiteBlocked?<SurfaceCard><Text style={s.detail}>Loading lesson…</Text></SurfaceCard>:null}
  {data?.lesson.id===id?<>
   <SurfaceCard soft><Eyebrow>{data.lesson.learning_direction==="ml_to_en"?"ENGLISH THROUGH MALAYALAM":"MALAYALAM THROUGH ENGLISH"}</Eyebrow><Text style={s.title}>{data.lesson.title}</Text><Text style={s.meta}>Lesson version {data.lesson.version} · Target language: {data.lesson.target_language.toUpperCase()}</Text>
   {data.lesson.register?<Text style={s.detail}>Register: {data.lesson.register}</Text>:null}
   {data.lesson.dialect_scope?<Text style={s.detail}>Language context: {data.lesson.dialect_scope}</Text>:null}
   {data.lesson.script_mode==="native_with_optional_romanisation"?<Text style={s.detail}>Malayalam script is primary. Romanisation is an optional support.</Text>:null}
   <Link href={{pathname:"/gabroo",params:{lessonId:data.lesson.id}}} style={s.saveWordText}>Ask Gabroo about this lesson →</Link><Pressable accessibilityRole="button" accessibilityLabel="Stop spoken examples" onPress={()=>{void cancelLessonSpeech(Speech);}} style={s.saveWord}><Text style={s.saveWordText}>■ Stop spoken examples</Text></Pressable>
   </SurfaceCard>
   <SurfaceCard><Eyebrow>YOUR PROGRESS</Eyebrow><Text style={s.progress}>{progress}%</Text><View style={s.track}><View style={[s.fill,{width:`${progress}%` as `${number}%`}]}/></View><Text style={s.detail}>{data.progress?.status==="completed"?"Completed":data.progress?.status==="in_progress"?"In progress":"Not started"}</Text><Text style={s.body}>Save your place as you work through this lesson. Completion is recorded only when you mark it complete.</Text>
    <View style={s.actions}>{milestones.map(value=><Pressable key={value} accessibilityRole="button" accessibilityLabel={value===100?"Mark lesson complete":`Save lesson progress at ${value} percent`} accessibilityHint={value===100?"Available after every lesson exercise is completed and exercise history is restored.":"Save your current lesson progress at this milestone."} accessibilityState={{selected:progress===value,disabled:busy||(value===100&&(historyLoading||!!historyError||completedExerciseIds.length<exerciseIds.length))}} disabled={busy||(value===100&&(historyLoading||!!historyError||completedExerciseIds.length<exerciseIds.length))} onPress={()=>void save(value)} style={[s.milestone,progress===value&&s.selected]}><Text style={[s.milestoneText,progress===value&&s.selectedText]}>{value===100?"Complete":value+"%"}</Text></Pressable>)}</View>
    {busy?<Text style={s.detail}>Saving progress…</Text>:null}{message?<Text accessibilityLiveRegion="polite" style={s.success}>{message}</Text>:null}{error?<Text style={s.error}>{error}</Text>:null}
    <PrimaryButton label={busy?"Saving…":"Save progress"} onPress={()=>void save(progress)} disabled={busy||(progress===100&&(historyLoading||!!historyError||completedExerciseIds.length<exerciseIds.length))}/>
    {exerciseIds.length>completedExerciseIds.length?<Text style={s.detail}>Complete every exercise correctly to unlock lesson completion.</Text>:null}
   </SurfaceCard>
   <>{progressOverview?<SurfaceCard soft><Eyebrow>YOUR LEARNING MILESTONE</Eyebrow><Text style={s.progress}>{progressOverview.summary.progress_percent}%</Text><View style={s.track}><View style={[s.fill,{width:`${progressOverview.summary.progress_percent}%` as `${number}%`}]}/></View><Text style={s.detail}>{progressOverview.summary.completed_lessons} of {progressOverview.summary.total_lessons} published lessons completed across your learning path.</Text><Text style={s.detail}>{progressOverview.summary.started_lessons} lessons started · {progressOverview.summary.total_courses} courses available</Text></SurfaceCard>:null}</>
   {nextLessonChecked&&nextLesson?<SurfaceCard soft><Eyebrow>YOUR NEXT LESSON</Eyebrow><Text style={s.blockHeading}>{nextLesson.lesson.title}</Text><Text style={s.detail}>{nextLesson.course.title} · {nextLesson.module.title}</Text><Text style={s.body}>{nextLesson.reason}</Text><Link href={{pathname:"/lesson/[id]",params:{id:nextLesson.lesson.id}}} style={s.saveWordText}>Continue learning →</Link></SurfaceCard>:null}
   {nextLessonChecked&&!nextLesson?<SurfaceCard soft><Eyebrow>LEARNING PATH COMPLETE</Eyebrow><Text style={s.blockHeading}>You have completed all currently published lessons.</Text><Text style={s.detail}>Check back when your educator publishes the next lesson.</Text></SurfaceCard>:null}
   <SurfaceCard><Eyebrow>LEARN</Eyebrow>{exerciseIds.length>0?<><Text accessibilityLiveRegion="polite" style={s.detail}>Exercise {completedExerciseIds.length} of {exerciseIds.length} completed · Finish each one to unlock the next.</Text>{historyLoading?<Text accessibilityLiveRegion="polite" style={s.detail}>Restoring your saved exercise history…</Text>:null}{historyError?<View><Text style={s.error}>{historyError}</Text><Pressable accessibilityRole="button" disabled={historyLoading} onPress={()=>void loadExerciseHistory(id,exerciseIds)}><Text style={s.saveWordText}>{historyLoading?"Restoring exercise history…":"Retry exercise history"}</Text></Pressable></View>:null}{revisionHistoryError?<View style={{gap:6,marginTop:8}}><Text style={s.error}>{revisionHistoryError}</Text><Pressable accessibilityRole="button" accessibilityLabel="Retry restoring revision history" disabled={historyLoading} onPress={()=>void loadExerciseHistory(id,exerciseIds)}><Text style={s.saveWordText}>{historyLoading?"Restoring revision history…":"Retry revision history"}</Text></Pressable></View>:null}</>:null}{exerciseIds.length>0&&activeExerciseId===null?<View style={{gap:8}}><Text accessibilityLiveRegion="polite" style={s.completedExercise}>✓ All lesson exercises completed. Great work!</Text><Text style={s.detail}>Take the next step: use what you learned in a fresh conversation, not just the exercise examples.</Text><Link href={{pathname:"/gabroo",params:{lessonId:data.lesson.id,practiceMode:"lesson_transfer"}}} style={s.saveWordText}>Practise this lesson in a new situation with Gabroo →</Link></View>:null}<LessonBlocks key={data.lesson.id} lessonId={data.lesson.id} content={data.lesson.content} answers={answers} setAnswers={setAnswer} results={exerciseResults} revisionSaved={revisionSaved} revisionHistory={revisionHistory} revisionHistoryError={revisionHistoryError} onRetryHistory={()=>{void loadExerciseHistory(id,exerciseIds);}} history={exerciseHistory} onSubmit={submitExercise} busyExercise={busyExercise} onSaveVocabulary={saveVocabulary} savedVocabulary={savedVocabulary} savingVocabulary={savingVocabulary} activeExerciseId={activeExerciseId} completedExerciseIds={completedExerciseIds} historyLoading={historyLoading} historyError={historyError} reviewingExerciseId={reviewingExerciseId} onReviewExercise={setReviewingExerciseId} speechRate={speechRate} speechLanguage={getLessonSpeechLocales(data.lesson.learning_direction).targetLanguage} sourceSpeechLanguage={getLessonSpeechLocales(data.lesson.learning_direction).sourceLanguage}/></SurfaceCard>
  </>:!error?<Text style={s.detail}>Loading lesson…</Text>:null}
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.background},page:{flexGrow:1,padding:space.xl,paddingBottom:36,gap:space.lg},back:{color:colors.primary,fontSize:13,fontWeight:"900"},header:{alignItems:"center",gap:8},title:{fontSize:23,fontWeight:"900",color:colors.primaryStrong,marginTop:8},meta:{fontSize:11,color:colors.textMuted,marginTop:8},detail:{fontSize:12,lineHeight:19,color:colors.textMuted,marginTop:7},body:{fontSize:13,lineHeight:20,color:colors.textMuted,marginTop:10},contentBlock:{gap:8,paddingVertical:8},blockHeading:{fontSize:15,fontWeight:"900",color:colors.primaryStrong},blockBody:{fontSize:13,lineHeight:21,color:colors.text},vocabRow:{paddingVertical:10,borderBottomWidth:1,borderBottomColor:colors.border,gap:4},saveWord:{alignSelf:"flex-start",paddingVertical:6,paddingHorizontal:10,borderRadius:10,backgroundColor:colors.surfaceSoft,marginTop:4},saveWordText:{fontSize:11,fontWeight:"900",color:colors.primary},vocabTerm:{fontSize:15,fontWeight:"900",color:colors.primary},exampleRow:{padding:12,borderRadius:radius.md,backgroundColor:colors.surfaceSoft,gap:5},exampleLine:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8},example:{flex:1,fontSize:14,fontWeight:"800",lineHeight:21,color:colors.primaryStrong},exampleListen:{fontSize:10,fontWeight:"900",color:colors.primary},option:{padding:10,borderWidth:1,borderColor:colors.border,borderRadius:radius.md},optionSelected:{borderColor:colors.primary,backgroundColor:colors.surfaceSoft},answerInput:{minHeight:88,borderWidth:1,borderColor:colors.border,borderRadius:radius.md,padding:12,color:colors.text,textAlignVertical:"top"},feedback:{padding:12,borderRadius:radius.md,backgroundColor:colors.surfaceSoft,gap:5},history:{marginTop:8,paddingTop:10,borderTopWidth:1,borderTopColor:colors.border,gap:8},historyHeading:{fontSize:10,fontWeight:"900",letterSpacing:1,color:colors.textMuted},historyRow:{paddingVertical:7,borderBottomWidth:1,borderBottomColor:colors.border,gap:3},historyDate:{fontSize:10,color:colors.textMuted},correct:{fontSize:13,fontWeight:"900",color:"#19734B"},attemptHistory:{marginTop:10,paddingTop:10,borderTopWidth:1,borderTopColor:colors.border,gap:8},attemptHeading:{fontSize:9,fontWeight:"900",letterSpacing:0.7,color:colors.textMuted},attemptRow:{padding:9,borderRadius:radius.md,backgroundColor:colors.surfaceSoft,gap:4},attemptResult:{fontSize:10,fontWeight:"900",color:colors.danger},attemptCorrect:{color:colors.success},attemptResponse:{fontSize:11,lineHeight:16,color:colors.text},attemptDate:{fontSize:9,color:colors.textMuted},completedExercise:{fontSize:12,fontWeight:"900",color:"#19734B",paddingVertical:7},incorrect:{fontSize:13,fontWeight:"900",color:colors.primaryStrong},progress:{fontSize:30,fontWeight:"900",color:colors.primaryStrong,marginTop:8},track:{height:9,borderRadius:9,backgroundColor:colors.border,overflow:"hidden",marginTop:12},fill:{height:9,backgroundColor:colors.primary,borderRadius:9},actions:{flexDirection:"row",flexWrap:"wrap",gap:8,marginVertical:16},milestone:{borderWidth:1,borderColor:colors.border,borderRadius:radius.md,paddingVertical:10,paddingHorizontal:13},selected:{backgroundColor:colors.primary,borderColor:colors.primary},milestoneText:{fontSize:12,fontWeight:"800",color:colors.text},selectedText:{color:"#FFFFFF"},success:{fontSize:12,color:"#19734B",marginBottom:10},error:{fontSize:12,color:"#B42318"},});
