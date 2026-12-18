import {useCallback,useRef,useState} from "react";
import {Link,useFocusEffect} from "expo-router";
import {ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {AuthApiError,getLearningExerciseAttempts,getLearningLesson,getPublishedLearningCatalog,getDueLessonRevisions,type DueLessonRevision,type LearningExerciseAttempt,type PublishedLearningCatalog} from "../src/auth-api";
import {BrandMark,Eyebrow,SurfaceCard} from "../src/ui";
import {colors,radius,space} from "../src/theme";
import {getRevisionExerciseSummary} from "../src/revision-exercise-summary";
import {getDueRevisionSummary} from "../src/due-revision-summary";
import {beginRequestGeneration,invalidateRequestGeneration,isRequestGenerationCurrent} from "../src/request-generation";

export default function RevisionScreen(){
 const [catalog,setCatalog]=useState<PublishedLearningCatalog|null>(null);
 const [dueRevisions,setDueRevisions]=useState<DueLessonRevision[]>([]);
 const [dueCount,setDueCount]=useState(0);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [dueError,setDueError]=useState("");
 const [expandedLessonId,setExpandedLessonId]=useState<string|null>(null);
 const [exerciseHistory,setExerciseHistory]=useState<Record<string,LearningExerciseAttempt[]>>({});
 const [historyLoading,setHistoryLoading]=useState(false);
 const [historyError,setHistoryError]=useState("");
 const catalogGeneration=useRef(0);
 const historyGeneration=useRef(0);
 const load=useCallback(async()=>{
  const generation=beginRequestGeneration(catalogGeneration);
  const isCurrent=()=>isRequestGenerationCurrent(catalogGeneration,generation);
  setLoading(true);setError("");setDueError("");
  const [catalogResult,dueResult]=await Promise.allSettled([
   getPublishedLearningCatalog(),getDueLessonRevisions()
  ]);
  if(!isCurrent())return;
  if(catalogResult.status==="fulfilled")setCatalog(catalogResult.value);
  else{
   setCatalog(null);
   const reason=catalogResult.reason;
   if(!(reason instanceof AuthApiError&&[401,403].includes(reason.status??0)))setError(reason instanceof Error?reason.message:"Could not load your revision library.");
  }
  if(dueResult.status==="fulfilled"){
   setDueRevisions(dueResult.value.revisions);
   setDueCount(dueResult.value.due_count);
  }else{
   setDueRevisions([]);setDueCount(0);
   const reason=dueResult.reason;
   if(reason instanceof AuthApiError&&reason.status===403)setDueError("Scheduled reviews require an active subscription. You can still browse and practise published lessons below.");
   else if(reason instanceof AuthApiError&&reason.status===401)setDueError("Please sign in again to load your scheduled reviews.");
   else setDueError(reason instanceof Error?reason.message:"Could not load your scheduled reviews. Try again.");
  }
  setLoading(false);
 },[]);
 useFocusEffect(useCallback(()=>{void load();return ()=>{invalidateRequestGeneration(catalogGeneration);invalidateRequestGeneration(historyGeneration);};},[load]));
 async function toggleLesson(lessonId:string,force=false){
  const requestId=beginRequestGeneration(historyGeneration);
  if(expandedLessonId===lessonId&&!force){setExpandedLessonId(null);setHistoryError("");return;}
  setExpandedLessonId(lessonId);setHistoryLoading(true);setHistoryError("");setExerciseHistory({});
  try{
   const detail=await getLearningLesson(lessonId);
   if(!isRequestGenerationCurrent(historyGeneration,requestId))return;
   const exercises=detail.lesson.content.blocks.filter((block):block is Extract<typeof detail.lesson.content.blocks[number],{type:"exercise"}>=>block.type==="exercise");
   const outcomes=await Promise.all(exercises.map(async exercise=>{
    try{return {id:exercise.id,attempts:(await getLearningExerciseAttempts(lessonId,exercise.id)).attempts};}
    catch(reason){return {id:exercise.id,error:reason instanceof Error?reason.message:"Could not load saved attempts."};}
   }));
   if(!isRequestGenerationCurrent(historyGeneration,requestId))return;
   const restored:Record<string,LearningExerciseAttempt[]>={};
   for(const outcome of outcomes){if("attempts" in outcome&&Array.isArray(outcome.attempts))restored[outcome.id]=outcome.attempts as LearningExerciseAttempt[];}
   setExerciseHistory(restored);
   if(outcomes.some(item=>"error" in item))setHistoryError("Some saved exercise histories could not be loaded. Open the lesson to retry its complete history.");
  }catch(reason){if(isRequestGenerationCurrent(historyGeneration,requestId))setHistoryError(reason instanceof Error?reason.message:"Could not load this lesson's revision history.");}
  finally{if(isRequestGenerationCurrent(historyGeneration,requestId))setHistoryLoading(false);}
 }

 const lessons=catalog?.courses.flatMap(course=>course.modules.flatMap(module=>module.lessons.map(lesson=>({course,module,lesson}))))??[];
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.page}>
  <View style={s.header}><Link href="/progress" style={s.back}>‹ Your progress</Link><BrandMark size={42}/><Text style={s.title}>Revision library</Text><Text style={s.subtitle}>Return to a published lesson and practise its exercises again at your own pace.</Text></View>
  {dueError?<SurfaceCard><Eyebrow>SCHEDULED REVIEWS</Eyebrow><Text style={s.error}>{dueError}</Text><Pressable accessibilityRole="button" disabled={loading} onPress={()=>void load()} style={s.retry}><Text style={s.retryText}>{loading?"Refreshing…":"Retry scheduled reviews"}</Text></Pressable></SurfaceCard>:null}
  {dueRevisions.length>0?<SurfaceCard><Eyebrow>DUE FOR A QUICK REVIEW</Eyebrow><Text style={s.introTitle}>{dueCount} lesson{dueCount===1?"":"s"} ready to revisit{dueCount>dueRevisions.length?` · showing ${dueRevisions.length}`:""}</Text><Text style={s.body}>These lessons are scheduled for revision. Revisit the exercises at your own pace; this is practice, not a test.</Text>{dueRevisions.map(item=><View key={item.lesson_id} style={s.dueItem}><View style={s.dueCopy}><Text style={s.lessonTitle}>{item.lesson_title}</Text><Text style={s.lessonMeta}>{item.course_title} · {item.module_title}</Text><Text style={s.lessonMeta}>Due {new Date(item.due_at).toLocaleDateString()}</Text><Text style={s.lessonMeta}>{getDueRevisionSummary(item.revision_attempts,item.last_outcome)}</Text></View><Link href={{pathname:"/lesson/[id]",params:{id:item.lesson_id}}} accessibilityRole="link" accessibilityLabel={`Revise ${item.lesson_title}`} accessibilityHint="Opens this published lesson so you can practise its exercises again." style={s.historyAction}>Revise →</Link></View>)}</SurfaceCard>:null}
  <SurfaceCard soft><Eyebrow>YOUR REVISION SPACE</Eyebrow><Text style={s.introTitle}>Learn it, revisit it, make it yours.</Text><Text style={s.body}>Open any lesson below. Completed exercises keep their saved attempts and feedback, and you can choose “Practise again” to try a fresh answer. Your original completion stays recorded.</Text></SurfaceCard>
  {loading?<View style={s.loading}><ActivityIndicator color={colors.primary}/><Text style={s.body}>Loading published lessons…</Text></View>:null}
  {error?<SurfaceCard><Text style={s.error}>{error}</Text><Pressable accessibilityRole="button" onPress={()=>void load()} style={s.retry}><Text style={s.retryText}>Try again</Text></Pressable></SurfaceCard>:null}
  {!loading&&!error&&lessons.length===0?<SurfaceCard soft><Text style={s.emptyTitle}>No published lessons yet</Text><Text style={s.body}>Lessons for your learning direction will appear here when they are published.</Text><Link href="/learn" style={s.action}>Explore learning →</Link></SurfaceCard>:null}
  {!loading&&!error?catalog?.courses.map(course=><SurfaceCard key={course.id}>
   <Eyebrow>COURSE</Eyebrow><Text style={s.courseTitle}>{course.title}</Text>{course.description?<Text style={s.body}>{course.description}</Text>:null}
   {course.modules.map(module=><View key={module.id} style={s.module}>
    <Text style={s.moduleTitle}>{module.title}</Text>
    {module.lessons.map((lesson,index)=><View key={lesson.id}>
     <Pressable accessibilityRole="button" accessibilityState={{expanded:expandedLessonId===lesson.id}} onPress={()=>void toggleLesson(lesson.id)} style={s.lesson}>
      <View style={s.lessonNumber}><Text style={s.lessonNumberText}>{index+1}</Text></View>
      <View style={s.lessonCopy}><Text style={s.lessonTitle}>{lesson.title}</Text><Text style={s.lessonMeta}> {expandedLessonId===lesson.id?"Hide saved attempt summary":"Show saved attempts and mistakes"}</Text></View>
      <Text style={s.arrow}>{expandedLessonId===lesson.id?"⌄":"›"}</Text>
     </Pressable>
     {expandedLessonId===lesson.id?<View style={s.historyPanel}>
      {historyLoading?<View style={s.historyLoading}><ActivityIndicator size="small" color={colors.primary}/><Text style={s.lessonMeta}>Loading saved attempts…</Text></View>:null}
      {historyError?<View><Text style={s.historyError}>{historyError}</Text><Pressable accessibilityRole="button" onPress={()=>void toggleLesson(lesson.id,true)} style={s.retry}><Text style={s.retryText}>Retry saved history</Text></Pressable></View>:null}
      {!historyLoading&&!historyError?(()=>{
       const exerciseIds=Object.keys(exerciseHistory);
       const summary=getRevisionExerciseSummary(exerciseIds,exerciseHistory);
       return summary.length?summary.map(item=><View key={item.exerciseId} style={s.historyItem}>
        <Text style={s.historyTitle}>{item.latestCorrect?"Latest attempt correct":"Needs another look"}</Text>
        <Text style={s.historyMeta}>{item.incorrectCount} incorrect · {item.correctCount} correct · {item.attemptCount} total attempts</Text>
        <Text style={s.historyResponse}>Latest answer: {item.latestResponse}</Text>
        {item.latestFeedback?<Text style={s.historyFeedback}>{item.latestFeedback}</Text>:null}
        <Text style={s.historyMeta}>Last practised {new Date(item.lastAttemptedAt).toLocaleDateString()}</Text>
        <Link href={{pathname:"/lesson/[id]",params:{id:lesson.id,exerciseId:item.exerciseId}}} style={s.historyAction}>Retry this exact exercise in lesson →</Link>
        <Link href={{pathname:"/gabroo",params:{lessonId:lesson.id,exerciseId:item.exerciseId,practiceMode:"revision"}}} style={s.historyAction}>Practise this exercise with Gabroo →</Link>
       </View>):<Text style={s.historyEmpty}>No saved exercise attempts yet. Open the lesson to start practising.</Text>;
      })():null}
      <Link href={{pathname:"/lesson/[id]",params:{id:lesson.id}}} style={s.action}>Open lesson and practise →</Link>
     </View>:null}
    </View>)}
   </View>)}
  </SurfaceCard>):null}
  <Link href="/gabroo" style={s.gabroo}>Need a hint? Practise with Gabroo →</Link>
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.background},
 dueItem:{flexDirection:"row",alignItems:"center",gap:8,paddingVertical:11,borderTopWidth:1,borderTopColor:colors.border},dueCopy:{flex:1,gap:3},page:{flexGrow:1,padding:space.xl,paddingBottom:36,gap:space.lg},header:{alignItems:"center",gap:7},back:{alignSelf:"flex-start",color:colors.primary,fontSize:13,fontWeight:"900",marginBottom:6},title:{fontSize:25,fontWeight:"900",color:colors.text},subtitle:{fontSize:12,lineHeight:18,color:colors.textMuted,textAlign:"center"},introTitle:{fontSize:17,fontWeight:"900",color:colors.primaryStrong,marginTop:8},body:{fontSize:12,lineHeight:19,color:colors.textMuted,marginTop:7},loading:{padding:30,alignItems:"center",gap:10},error:{fontSize:12,color:colors.danger},retry:{alignSelf:"flex-start",paddingVertical:10},retryText:{fontSize:12,fontWeight:"900",color:colors.primary},emptyTitle:{fontSize:17,fontWeight:"900",color:colors.primaryStrong},action:{fontSize:12,fontWeight:"900",color:colors.primary,marginTop:12},courseTitle:{fontSize:17,fontWeight:"900",color:colors.primaryStrong,marginTop:7},module:{marginTop:16,paddingTop:12,borderTopWidth:1,borderTopColor:colors.border},moduleTitle:{fontSize:12,fontWeight:"900",color:colors.text,marginBottom:5},lesson:{flexDirection:"row",alignItems:"center",gap:10,paddingVertical:12,borderTopWidth:1,borderTopColor:colors.border},lessonNumber:{width:28,height:28,borderRadius:14,backgroundColor:colors.surfaceSoft,alignItems:"center",justifyContent:"center"},lessonNumberText:{fontSize:11,fontWeight:"900",color:colors.primary},lessonCopy:{flex:1},lessonTitle:{fontSize:12,fontWeight:"900",color:colors.text},lessonMeta:{fontSize:10,color:colors.textMuted,marginTop:3},arrow:{fontSize:22,color:colors.primary},historyPanel:{marginLeft:38,padding:12,marginBottom:10,borderRadius:radius.md,backgroundColor:colors.surfaceSoft,gap:9},historyLoading:{flexDirection:"row",alignItems:"center",gap:8},historyItem:{paddingVertical:8,borderBottomWidth:1,borderBottomColor:colors.border,gap:4},historyTitle:{fontSize:11,fontWeight:"900",color:colors.primaryStrong},historyAction:{fontSize:10,fontWeight:"900",color:colors.primary,marginTop:4},historyMeta:{fontSize:9,color:colors.textMuted},historyResponse:{fontSize:11,lineHeight:16,color:colors.text},historyFeedback:{fontSize:10,lineHeight:15,color:colors.textMuted},historyEmpty:{fontSize:10,lineHeight:15,color:colors.textMuted},historyError:{fontSize:10,lineHeight:15,color:colors.danger},gabroo:{fontSize:12,fontWeight:"900",color:colors.primary,textAlign:"center",paddingVertical:12}
});
