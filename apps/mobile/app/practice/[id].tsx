import {useEffect,useRef,useState} from "react";
import {Link,useLocalSearchParams} from "expo-router";
import {ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {getLearningLesson,getLearningRevisionAttempts,submitLearningRevisionAttempt,type LearningRevisionAttempt,type LearningLessonDetail} from "../../src/auth-api";
import {BrandMark,Eyebrow,PrimaryButton,SurfaceCard} from "../../src/ui";
import type {LearnerLessonContent} from "@gabenglish/contracts";
import {colors,space} from "../../src/theme";
import {beginRequestGeneration,invalidateRequestGeneration,isRequestGenerationCurrent} from "../../src/request-generation";
import {getRevisionFocusCategory,getRevisionRetryGuidance} from "../../src/revision-practice-guidance";
import {getFocusedPracticeCategoryLabel,getFocusedPracticeCopy} from "../../src/focused-practice-copy";
import {createRevisionHistorySnapshot} from "../../src/lesson-exercise-history";
import {getSafeExerciseAttempts} from "../../src/lesson-exercise-flow";
import {claimRevisionSubmission,releaseRevisionSubmission} from "../../src/revision-submission-guard";

type Exercise=Extract<LearnerLessonContent["blocks"][number],{type:"exercise"}>;
type RevisionResult={correct:boolean;feedback:string;feedback_category?:"grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other"};

export default function FocusedPracticeScreen(){
 const {id,exerciseId}=useLocalSearchParams<{id:string;exerciseId:string}>();
 const [lesson,setLesson]=useState<LearningLessonDetail|null>(null);
 const [exercise,setExercise]=useState<Exercise|null>(null);
 const [answer,setAnswer]=useState("");
 const [result,setResult]=useState<RevisionResult|null>(null);
 const [history,setHistory]=useState<LearningRevisionAttempt[]>([]);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [historyError,setHistoryError]=useState("");
 const [historyLoading,setHistoryLoading]=useState(false);
 const loadGeneration=useRef(0);
 const actionGeneration=useRef(0);
 const submitInFlight=useRef<string|null>(null);
 const direction=lesson?.lesson.learning_direction??"ml_to_en";
 const ui=getFocusedPracticeCopy(direction);

 useEffect(()=>{
  const generation=beginRequestGeneration(loadGeneration);
  // A request from the previous route must not keep the next practice session locked.
  submitInFlight.current=null;
  let active=true;
  setLoading(true);setBusy(false);setHistoryLoading(false);setError("");setHistoryError("");setLesson(null);setExercise(null);setHistory([]);setAnswer("");setResult(null);
  if(!id||!exerciseId){setError(getFocusedPracticeCopy("en_to_ml").incomplete);setLoading(false);return ()=>{active=false;invalidateRequestGeneration(loadGeneration);invalidateRequestGeneration(actionGeneration);};}
  void (async()=>{
   try{
    const detail=await getLearningLesson(id);
    const target=detail.lesson.content.blocks.find((block):block is Exercise=>block.type==="exercise"&&block.id===exerciseId);
    if(!target)throw new Error(getFocusedPracticeCopy(detail.lesson.learning_direction).unavailable);
    if(!active||!isRequestGenerationCurrent(loadGeneration,generation))return;
    // Render the exercise independently of the optional saved-history request.
    setLesson(detail);setExercise(target);
    // The exercise is ready now; do not keep the page-level loading state
    // active while the separate history request is still in flight.
    setLoading(false);
    setHistoryLoading(true);
    try{
     const saved=await getLearningRevisionAttempts(id,exerciseId);
     if(active&&isRequestGenerationCurrent(loadGeneration,generation))setHistory(getSafeExerciseAttempts(saved.attempts));
    }catch(reason){
     if(active&&isRequestGenerationCurrent(loadGeneration,generation)){
      setHistory(createRevisionHistorySnapshot(null));
      setHistoryError(reason instanceof Error?reason.message:"Revision history is temporarily unavailable. Restore it before submitting another answer.");
     }
    }finally{
     if(active&&isRequestGenerationCurrent(loadGeneration,generation))setHistoryLoading(false);
    }
   }catch(reason){if(active&&isRequestGenerationCurrent(loadGeneration,generation))setError(reason instanceof Error?reason.message:ui.openError);}
   finally{if(active&&isRequestGenerationCurrent(loadGeneration,generation))setLoading(false);}
  })();
  return ()=>{active=false;invalidateRequestGeneration(loadGeneration);invalidateRequestGeneration(actionGeneration);};
 },[id,exerciseId]);

 function updateAnswer(value:string){
  setAnswer(value);
  setResult(null);
  setError("");
 }
 async function checkAnswer(){
  const submittedAnswer=answer.trim();
  if(!id||!exerciseId||!submittedAnswer||historyError||historyLoading)return;
  const screenGeneration=loadGeneration.current;
  // Claim before advancing the request generation: a rapid second tap must
  // not invalidate the first request before the UI has time to rerender.
  const submissionKey=id+"::"+exerciseId+"::"+(actionGeneration.current+1);
  if(!claimRevisionSubmission(submitInFlight,submissionKey))return;
  const generation=beginRequestGeneration(actionGeneration);
  const isCurrent=()=>isRequestGenerationCurrent(actionGeneration,generation)&&isRequestGenerationCurrent(loadGeneration,screenGeneration);
  setBusy(true);setError("");setHistoryError("");setResult(null);
  try{
   const response=await submitLearningRevisionAttempt(id,exerciseId,submittedAnswer);
   if(!isCurrent())return;
   setResult(response.result);
   setAnswer("");
   try{
    const saved=await getLearningRevisionAttempts(id,exerciseId);
    if(isCurrent())setHistory(getSafeExerciseAttempts(saved.attempts));
   }catch(reason){
    if(isCurrent()){setHistory(createRevisionHistorySnapshot(null));setHistoryError(reason instanceof Error?reason.message:"Your answer was saved, but revision history could not refresh.");}
   }
  }catch(reason){
   if(isCurrent())setError(reason instanceof Error?reason.message:"Could not check this practice answer.");
  }finally{
   releaseRevisionSubmission(submitInFlight,submissionKey);
   if(isCurrent())setBusy(false);
  }
 }

 async function retryHistory(){
  if(!id||!exerciseId||busy||historyLoading)return;
  const screenGeneration=loadGeneration.current;
  const generation=beginRequestGeneration(actionGeneration);
  const isCurrent=()=>isRequestGenerationCurrent(actionGeneration,generation)&&isRequestGenerationCurrent(loadGeneration,screenGeneration);
  setHistoryLoading(true);
  try{
   const saved=await getLearningRevisionAttempts(id,exerciseId);
   if(isCurrent()){setHistory(getSafeExerciseAttempts(saved.attempts));setHistoryError("");}
  }catch(reason){
   if(isCurrent()){setHistory(createRevisionHistorySnapshot(null));setHistoryError(reason instanceof Error?reason.message:"Could not restore saved revision history. Please retry.");}
  }finally{
   if(isCurrent())setHistoryLoading(false);
  }
 }

 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.page}>
  <Link href="/progress" style={s.back}>{ui.back}</Link>
  <View style={s.header}><BrandMark size={42}/><Eyebrow>{ui.eyebrow}</Eyebrow><Text style={s.title}>{ui.title}</Text><Text style={s.subtitle}>{ui.subtitle}</Text></View>
  {loading?<SurfaceCard><ActivityIndicator color={colors.primary}/><Text style={s.body}>{ui.preparing}</Text></SurfaceCard>:null}
  {error?<SurfaceCard><Text style={s.error}>{error}</Text><Link href="/progress" style={s.action}>{ui.returnProgress}</Link></SurfaceCard>:null}
  {lesson&&exercise?<>
   <SurfaceCard soft>
    <Eyebrow>{lesson.lesson.learning_direction==="ml_to_en"?"ENGLISH THROUGH MALAYALAM":"MALAYALAM THROUGH ENGLISH"}</Eyebrow>
    <Text style={s.lessonTitle}>{lesson.lesson.title}</Text>
    <Text style={s.body}>{ui.exercisePrefix} · {exercise.id}</Text>
    <Text style={s.instruction}>{exercise.instruction}</Text>
    <Text style={s.prompt}>{exercise.prompt}</Text>
    {exercise.response_type==="single_choice"?(exercise.options??[]).map(option=><Pressable key={option.id} accessibilityRole="radio" accessibilityState={{checked:answer===option.id,disabled:busy||historyLoading||!!historyError}} disabled={busy||historyLoading||!!historyError} onPress={()=>updateAnswer(option.id)} style={[s.option,answer===option.id&&s.optionSelected]}><Text style={s.optionText}>{option.label}</Text></Pressable>):<TextInput accessibilityLabel={ui.answerPrefix+exercise.prompt} value={answer} onChangeText={updateAnswer} multiline editable={!busy&&!historyLoading&&!historyError} placeholder={ui.placeholder} placeholderTextColor={colors.textMuted} style={s.input}/>}
    <PrimaryButton label={busy?ui.checking:ui.check} onPress={()=>void checkAnswer()} disabled={busy||historyLoading||!!historyError||!answer.trim()}/>
    {result?<View style={s.feedback}><Text style={result.correct?s.correct:s.incorrect}>{result.correct?ui.correct:ui.retry}</Text><Text style={s.body}>{result.feedback}</Text>{!result.correct?<Text style={s.nextStep}>{getRevisionRetryGuidance(lesson.lesson.learning_direction,result.feedback_category)}</Text>:null}{result.feedback_category?<Text style={s.focus}>{ui.practiceFocus}: {getFocusedPracticeCategoryLabel(direction,result.feedback_category)}</Text>:null}</View>:null}
   </SurfaceCard>
   <SurfaceCard>
    <Eyebrow>{ui.historyEyebrow}</Eyebrow><Text style={s.lessonTitle}>{ui.historyTitle}</Text>
    <Text style={s.body}>{ui.historyCount(history.length)} {ui.historyNote}</Text>
    {historyLoading?<Text accessibilityLiveRegion="polite" style={s.body}>{ui.historyLoading}</Text>:null}
    {historyError?<View><Text style={s.error}>{historyError}</Text><Pressable accessibilityRole="button" disabled={historyLoading||busy} onPress={()=>void retryHistory()} style={s.action}><Text style={s.action}>{historyLoading?ui.historyLoading:ui.historyRetry}</Text></Pressable></View>:null}
    {history.length?history.slice(0,10).map((item,index)=><View key={item.attempted_at+"-"+index} style={s.historyRow}>
     <Text style={item.is_correct?s.correct:s.incorrect}>{item.is_correct?"Correct":"Needs another try"}</Text>
     <Text style={s.historyAnswer}>{item.response}</Text>
     {item.feedback?<Text style={s.body}>{item.feedback}</Text>:null}
     {item.feedback_category?<Text style={s.focus}>{ui.practiceFocus}: {getFocusedPracticeCategoryLabel(direction,item.feedback_category)}</Text>:null}
     <Text style={s.date}>{new Date(item.attempted_at).toLocaleString()}</Text>
    </View>):<Text style={s.body}>{ui.historyEmpty}</Text>}
   </SurfaceCard>
   {result?.correct?<Link href={{pathname:"/lesson/[id]",params:{id}}} style={s.action}>{ui.continueLesson}</Link>:null}
   <Link href={{pathname:"/gabroo",params:{lessonId:id,exerciseId,practiceMode:"revision",...((getRevisionFocusCategory(result?.feedback_category,history))?{revisionFocus:getRevisionFocusCategory(result?.feedback_category,history)}:{})}}} style={s.action}>{ui.gabrooHint}</Link>
  </>:null}
 </ScrollView></SafeAreaView>;
}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.background},page:{flexGrow:1,padding:space.xl,paddingBottom:36,gap:space.lg},
 back:{color:colors.primary,fontSize:13,fontWeight:"900"},header:{alignItems:"center",gap:8},title:{fontSize:24,fontWeight:"900",color:colors.text,textAlign:"center"},subtitle:{fontSize:12,lineHeight:19,color:colors.textMuted,textAlign:"center"},
 lessonTitle:{fontSize:18,fontWeight:"900",color:colors.text,marginTop:7},body:{fontSize:12,lineHeight:19,color:colors.textMuted,marginTop:7},instruction:{fontSize:13,lineHeight:20,color:colors.text,marginTop:18,fontWeight:"700"},prompt:{fontSize:18,lineHeight:26,color:colors.text,fontWeight:"900",marginTop:8,marginBottom:12},
 option:{padding:13,borderWidth:1,borderColor:colors.border,borderRadius:12,marginBottom:8,backgroundColor:colors.surface},optionSelected:{borderColor:colors.primary,backgroundColor:colors.surfaceSoft},optionText:{fontSize:13,color:colors.text,fontWeight:"700"},
 input:{minHeight:100,borderWidth:1,borderColor:colors.border,borderRadius:12,padding:12,color:colors.text,fontSize:14,textAlignVertical:"top",marginBottom:12},
 feedback:{marginTop:14,padding:12,borderRadius:12,backgroundColor:colors.surfaceSoft},nextStep:{fontSize:13,lineHeight:20,color:colors.text,marginTop:9,fontWeight:"700"},correct:{fontSize:14,fontWeight:"900",color:colors.success},incorrect:{fontSize:14,fontWeight:"900",color:colors.danger},focus:{fontSize:12,fontWeight:"800",color:colors.primary,marginTop:7},
 historyRow:{borderTopWidth:1,borderTopColor:colors.border,paddingTop:12,marginTop:12,gap:3},historyAnswer:{fontSize:13,color:colors.text,fontWeight:"700"},date:{fontSize:10,color:colors.textMuted,marginTop:4},error:{fontSize:12,lineHeight:18,color:colors.danger},action:{fontSize:13,fontWeight:"900",color:colors.primary,paddingVertical:8}
});
