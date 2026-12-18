import {useCallback,useRef,useState} from "react";
import {Link,useFocusEffect} from "expo-router";
import {ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {AuthApiError,getLatestFreeDiagnosticReport,getLearnerVocabularyStats,getLearningProgressOverview,getLearningPracticeFocusSummary,getNextLearningRecommendation,getSubscriptionStatus,type LearnerVocabularyStats,type LearningPracticeFocusSummary,type LearningProgressOverview,type LatestStageOneCheckpoint,type NextLearningRecommendation,type SavedFreeDiagnosticReport,type StageOneLearnerFeedback,type StageOneReassessment,getStageOneLearnerFeedback,getLatestStageOneCheckpoint,startStageOneAssessment,submitStageOneAssessment,startStageOneReassessment} from "../src/auth-api";
import {BrandMark,Eyebrow,SurfaceCard} from "../src/ui";
import {colors,radius,space} from "../src/theme";
import {getLearningMilestones} from "../src/learning-milestones";
import {getNextLearningStep,normalizeNonNegativeCount,normalizePercentage} from "../src/next-learning-step";
import {beginRequestGeneration,invalidateRequestGeneration,isRequestGenerationCurrent} from "../src/request-generation";

export default function ProgressScreen(){
 const [report,setReport]=useState<SavedFreeDiagnosticReport|null>(null);
 const [learningProgress,setLearningProgress]=useState<LearningProgressOverview|null>(null);
 const [practiceFocus,setPracticeFocus]=useState<LearningPracticeFocusSummary|null>(null);
 const [vocabularyStats,setVocabularyStats]=useState<LearnerVocabularyStats|null>(null);
 const [nextRecommendation,setNextRecommendation]=useState<NextLearningRecommendation|null>(null);
 const [stageOneFeedback,setStageOneFeedback]=useState<StageOneLearnerFeedback|null>(null);
 const [stageOneCheckpoint,setStageOneCheckpoint]=useState<LatestStageOneCheckpoint|null>(null);
 const [reassessment,setReassessment]=useState<StageOneReassessment|null>(null);
 const [reassessmentLoading,setReassessmentLoading]=useState(false);
 const [checkpointActionLoading,setCheckpointActionLoading]=useState(false);
 const [checkpointReflection,setCheckpointReflection]=useState("");
 const [confidenceConfirmed,setConfidenceConfirmed]=useState(false);
 const [reportLoading,setReportLoading]=useState(true);
 const [progressLoading,setProgressLoading]=useState(true);
 const [error,setError]=useState("");
 const [progressError,setProgressError]=useState("");
 const [refreshKey,setRefreshKey]=useState(0);
 const loadGeneration=useRef(0);
 const beginReassessment=useCallback(async()=>{
  setReassessmentLoading(true);setProgressError("");
  try{const value=await startStageOneReassessment();setReassessment(value);}
  catch(reason){setProgressError(reason instanceof Error?reason.message:"Could not start your practice checkpoint.");}
  finally{setReassessmentLoading(false);}
 },[]);
 const createCheckpoint=useCallback(async()=>{
  setCheckpointActionLoading(true);setProgressError("");
  try{await startStageOneAssessment();setRefreshKey(value=>value+1);}
  catch(reason){setProgressError(reason instanceof Error?reason.message:"Could not start your Stage 1 checkpoint.");}
  finally{setCheckpointActionLoading(false);}
 },[]);
 const submitCheckpoint=useCallback(async(assessmentId:string)=>{
  if(!confidenceConfirmed){setProgressError("Please confirm your confidence before submitting.");return;}
  setCheckpointActionLoading(true);setProgressError("");
  try{await submitStageOneAssessment(assessmentId,{learner_confidence_confirmed:true,learner_reflection:checkpointReflection.trim()||undefined});setCheckpointReflection("");setConfidenceConfirmed(false);setRefreshKey(value=>value+1);}
  catch(reason){setProgressError(reason instanceof Error?reason.message:"Could not submit your checkpoint.");}
  finally{setCheckpointActionLoading(false);}
 },[confidenceConfirmed,checkpointReflection]);
 const load=useCallback(async()=>{
  const generation=beginRequestGeneration(loadGeneration);
  const isCurrent=()=>isRequestGenerationCurrent(loadGeneration,generation);
  setError("");setProgressError("");setReportLoading(true);setProgressLoading(true);
  const reportTask=(async()=>{
   try{
    const value=await getLatestFreeDiagnosticReport();
    if(isCurrent())setReport(value);
   }catch(reason){
    if(!isCurrent())return;
    setReport(null);
    if(!(reason instanceof AuthApiError&&[401,404].includes(reason.status??0)))setError(reason instanceof Error?reason.message:"Could not load your progress snapshot.");
   }finally{if(isCurrent())setReportLoading(false);}
  })();
  const stageFeedbackTask=(async()=>{
   try{
    const [feedback,checkpoint]=await Promise.all([getStageOneLearnerFeedback(),getLatestStageOneCheckpoint()]);
    if(!isCurrent())return;
    setStageOneFeedback(feedback);setStageOneCheckpoint(checkpoint);
    if(checkpoint.assessment?.status==="in_progress"&&checkpoint.assessment.reassessment_of_assessment_id){
     try{const resumed=await startStageOneReassessment();if(isCurrent())setReassessment(resumed);}
     catch{if(isCurrent())setReassessment(null);}
    }else if(isCurrent())setReassessment(null);
   }catch(reason){if(isCurrent()){setStageOneFeedback(null);setStageOneCheckpoint(null);setReassessment(null);}}
  })();
  const learningTask=(async()=>{
   try{
    const subscription=await getSubscriptionStatus();
    if(!isCurrent())return;
    if(subscription.active){
     const [progress,vocabulary,recommendation,focus]=await Promise.all([getLearningProgressOverview(),getLearnerVocabularyStats().catch(()=>null),getNextLearningRecommendation().catch(()=>null),getLearningPracticeFocusSummary().catch(()=>null)]);
     if(!isCurrent())return;
     setLearningProgress(progress);setVocabularyStats(vocabulary?.stats??null);setNextRecommendation(recommendation);setPracticeFocus(focus);
    }else{
     setLearningProgress(null);setVocabularyStats(null);setNextRecommendation(null);setPracticeFocus(null);
    }
   }catch(reason){
    if(!isCurrent())return;
    setLearningProgress(null);setVocabularyStats(null);setNextRecommendation(null);setPracticeFocus(null);
    setProgressError(reason instanceof Error?reason.message:"Could not load your course progress.");
   }finally{if(isCurrent())setProgressLoading(false);}
  })();
  await Promise.all([reportTask,learningTask,stageFeedbackTask]);
 },[]);
 useFocusEffect(useCallback(()=>{void load();return ()=>{invalidateRequestGeneration(loadGeneration);};},[load,refreshKey]));
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.page}>
  <View style={s.header}><Link href="/home" style={s.back}>‹ Home</Link><BrandMark size={42}/><Text style={s.brand}>Your progress</Text><Text style={s.subtitle}>A clear picture of what we have learned so far.</Text></View>\n  <SurfaceCard soft><Eyebrow>STAGE 1 PREPARATION</Eyebrow><Text style={s.cardTitle}>See what your first checkpoint will cover</Text><Text style={s.body}>Explore the five learning areas and understand what meaningful progress looks like. This guide is not a test or a stage-placement decision.</Text><Link href="/stage-one-checkpoint" style={s.action}>Open Stage 1 checkpoint guide →</Link></SurfaceCard>
  {stageOneCheckpoint&&!stageOneCheckpoint.assessment?<SurfaceCard soft>
   <Eyebrow>READY WHEN YOU ARE</Eyebrow><Text style={s.cardTitle}>Start your Stage 1 checkpoint</Text>
   <Text style={s.body}>Create a checkpoint to collect learning evidence. Evidence must come from supported learning activities; draft lessons are not available for this process.</Text>
   <Pressable accessibilityRole="button" disabled={checkpointActionLoading} onPress={()=>void createCheckpoint()} style={s.primaryAction}><Text style={s.primaryActionText}>{checkpointActionLoading?"Starting…":"Start Stage 1 checkpoint"}</Text></Pressable>
  </SurfaceCard>:null}
  {stageOneCheckpoint?.assessment?<SurfaceCard soft>
   <Eyebrow>YOUR STAGE 1 CHECKPOINT</Eyebrow>
   <Text style={s.cardTitle}>{stageOneCheckpoint.assessment.status==="in_progress"?"Checkpoint in progress":stageOneCheckpoint.assessment.status==="submitted"?"Submitted for review":stageOneCheckpoint.assessment.status==="under_educator_review"?"Educator review in progress":stageOneCheckpoint.assessment.status==="reviewed"?"Checkpoint reviewed":"Checkpoint closed"}</Text>
   <Text style={s.body}>Evidence collected: {stageOneCheckpoint.evidence.length}. This is a record of submitted evidence, not a score or stage decision.</Text>
   {stageOneCheckpoint.evidence.map(item=><View key={item.id} style={s.courseRow}>
    <Text style={s.courseTitle}>{({functional_vocabulary:"Everyday vocabulary",grammar_and_patterns:"Grammar and patterns",listening_comprehension:"Listening comprehension",sentence_construction:"Sentence construction",guided_conversation:"Guided conversation"} as const)[item.domain]}</Text>
    <Text style={s.courseMeta}>{item.review_status==="pending"?"Awaiting educator review":item.review_status==="approved"?"Approved by educator":item.review_status==="needs_revision"?"More practice requested":"Not approved"} · {new Date(item.created_at).toLocaleDateString()}</Text>
   </View>)}
   {stageOneCheckpoint.assessment.status==="in_progress"?<>
    <Text style={s.courseMeta}>Your checkpoint is still open. Add evidence through supported learning activities, then confirm your confidence before submitting it for educator review.</Text>
    {stageOneCheckpoint.evidence.length>0?<View style={s.submitPanel}>
     <Text style={s.courseTitle}>Ready to submit?</Text>
     <Text style={s.body}>Submitting sends your collected evidence to an educator. It does not change your learning stage.</Text>
     <TextInput value={checkpointReflection} onChangeText={setCheckpointReflection} placeholder="Optional reflection: what felt easy or difficult?" multiline maxLength={1000} style={s.reflectionInput} accessibilityLabel="Optional checkpoint reflection"/>
     <Pressable accessibilityRole="checkbox" accessibilityState={{checked:confidenceConfirmed}} onPress={()=>setConfidenceConfirmed(value=>!value)} style={s.confirmRow}>
      <View style={[s.confirmBox,confidenceConfirmed?s.confirmBoxChecked:null]}><Text style={s.confirmTick}>{confidenceConfirmed?"✓":""}</Text></View>
      <Text style={s.bodyFlex}>I have reviewed my evidence and feel ready to submit it for educator review.</Text>
     </Pressable>
     <Pressable accessibilityRole="button" disabled={checkpointActionLoading||!confidenceConfirmed} onPress={()=>void submitCheckpoint(stageOneCheckpoint.assessment!.id)} style={[s.primaryAction,(!confidenceConfirmed||checkpointActionLoading)?s.disabledAction:null]}><Text style={s.primaryActionText}>{checkpointActionLoading?"Submitting…":"Submit for educator review"}</Text></Pressable>
    </View>:<Text style={s.courseMeta}>At least one evidence item is required before submission. Your checkpoint cannot be submitted empty.</Text>}
   </>:null}
   <Text style={s.courseMeta}>Your stage changes only through an explicit educator decision.</Text>
  </SurfaceCard>:null}
  {stageOneFeedback?.assessment?<SurfaceCard>
   <Eyebrow>STAGE 1 · EDUCATOR FEEDBACK</Eyebrow>
   <Text style={s.cardTitle}>Your checkpoint review</Text>
   <Text style={s.body}>{stageOneFeedback.assessment.status==="submitted"?"Your checkpoint has been submitted and is waiting for educator review.":stageOneFeedback.assessment.status==="under_educator_review"?"An educator has started reviewing your evidence. Feedback will appear here as each item is reviewed.":"Your checkpoint review is complete."}</Text>
   {stageOneFeedback.assessment.learner_reflection?<Text style={s.courseMeta}>Your reflection: {stageOneFeedback.assessment.learner_reflection}</Text>:null}
   {stageOneFeedback.assessment.final_decision?<View style={s.limits}>
    <Text style={s.limitsTitle}>{stageOneFeedback.assessment.final_decision==="stage_1_completed"?"Stage 1 completed":stageOneFeedback.assessment.final_decision==="more_practice_required"?"More practice recommended":"Checkpoint decision deferred"}</Text>
    {stageOneFeedback.assessment.final_decision_note?<Text style={s.limitText}>{stageOneFeedback.assessment.final_decision_note}</Text>:null}
    <Text style={s.limitText}>This is an educator's Stage 1 decision. It does not automatically unlock Stage 2.</Text>
   </View>:null}
   {stageOneFeedback.assessment.final_decision==="more_practice_required"&&!reassessment?<Pressable accessibilityRole="button" disabled={reassessmentLoading} onPress={()=>void beginReassessment()} style={{paddingVertical:12}}><Text style={s.action}>{reassessmentLoading?"Preparing practice…":"Start targeted practice"}</Text></Pressable>:null}
   {reassessment?<View style={s.limits}><Text style={s.limitsTitle}>Your targeted practice plan</Text><Text style={s.limitText}>Complete these suggested lessons, then collect new evidence for another educator review.</Text>{reassessment.practice_plan.map(item=><View key={item.domain} style={s.courseRow}><Text style={s.courseTitle}>{item.domain.replaceAll("_"," ")}</Text><Text style={s.body}>{item.practice}</Text><Text style={s.courseMeta}>Curriculum references: {item.lesson_ids.join(", ")}</Text><Text style={s.courseMeta}>These Stage 1 lesson references are still being reviewed and are not openable yet. Only published lessons appear in your learning path.</Text><Link href="/learn" style={s.action}>Browse currently published lessons →</Link>{item.educator_feedback?<Text style={s.courseMeta}>Educator feedback: {item.educator_feedback}</Text>:null}</View>)}</View>:null}
   {stageOneFeedback.feedback.map((item,index)=><View key={item.domain+"-"+index} style={s.courseRow}>
    <Text style={s.courseTitle}>{({functional_vocabulary:"Everyday vocabulary",grammar_and_patterns:"Grammar and sentence patterns",listening_comprehension:"Listening comprehension",sentence_construction:"Sentence construction",guided_conversation:"Guided conversation"} as const)[item.domain]}</Text>
    <Text style={s.courseMeta}>Educator score: {item.rubric_score}/4 · {item.review_status==="approved"?"Approved":item.review_status==="needs_revision"?"More practice recommended":"Not approved"}</Text>
    {item.educator_feedback?<Text style={s.body}>{item.educator_feedback}</Text>:null}
   </View>)}
   {stageOneFeedback.pending_evidence_count>0?<Text style={s.courseMeta}>{stageOneFeedback.pending_evidence_count} evidence item(s) are still awaiting review.</Text>:null}
   <Text style={s.courseMeta}>This feedback does not automatically change your learning stage.</Text>
  </SurfaceCard>:null}
  {reportLoading?<View style={s.loading}><ActivityIndicator color={colors.primary} size="large"/><Text style={s.muted}>Loading your latest report…</Text></View>:report?<>
   <View style={s.hero}><Eyebrow>YOUR LATEST FREE ANALYSIS</Eyebrow><Text style={s.heroTitle}>Your learning snapshot</Text><Text style={s.heroBody}>This is an evidence summary from your latest conversation-based analysis, not a final proficiency score or a verified stage placement.</Text><Text style={s.date}>Saved {new Date(report.created_at).toLocaleDateString()}</Text></View>
   <View style={s.stats}><SurfaceCard soft><Text style={s.stat}>{report.report.response_count}</Text><Text style={s.statLabel}>Responses analysed</Text></SurfaceCard><SurfaceCard><Text style={s.stat}>{report.report.extended_samples}</Text><Text style={s.statLabel}>Extended samples</Text></SurfaceCard><SurfaceCard><Text style={s.stat}>{report.report.brief_samples}</Text><Text style={s.statLabel}>Brief samples</Text></SurfaceCard></View>
   <SurfaceCard><Text style={s.cardTitle}>Gabroo's explanation</Text><Text style={s.body}>{report.gabroo_explanation}</Text></SurfaceCard>
   <SurfaceCard><Text style={s.cardTitle}>Patterns observed</Text>{report.report.observed_patterns.length?report.report.observed_patterns.map((item,index)=><View key={index} style={s.listRow}><Text style={s.bullet}>•</Text><Text style={s.bodyFlex}>{item}</Text></View>):<Text style={s.body}>There is not enough evidence to describe reliable patterns yet.</Text>}</SurfaceCard>
   <SurfaceCard soft><Text style={s.cardTitle}>Suggested next steps</Text>{report.report.next_steps.length?report.report.next_steps.map((item,index)=><View key={index} style={s.listRow}><Text style={s.stepNumber}>{index+1}</Text><Text style={s.bodyFlex}>{item}</Text></View>):<Text style={s.body}>Gabroo will suggest next steps after more learning evidence is available.</Text>}</SurfaceCard>
   {report.report.limitations.length>0?<View style={s.limits}><Text style={s.limitsTitle}>What this report cannot tell you yet</Text>{report.report.limitations.map((item,index)=><Text key={index} style={s.limitText}>• {item}</Text>)}</View>:null}
  </>:<View style={s.empty}><Text style={s.emptyTitle}>Your first learning snapshot is waiting.</Text><Text style={s.body}>Complete the free conversation-based English analysis to save an initial snapshot here. It remains available without a paid subscription.</Text><Link href="/" style={s.action}>Start free English analysis →</Link></View>}

  {progressLoading?<SurfaceCard soft><ActivityIndicator color={colors.primary}/><Text style={s.muted}>Loading course progress…</Text></SurfaceCard>:null}
  {!!progressError?<View style={s.error}><Text style={s.errorText}>{progressError}</Text><Pressable onPress={()=>setRefreshKey(value=>value+1)}><Text style={s.retry}>Retry course progress</Text></Pressable></View>:null}
  {learningProgress?<SurfaceCard>
   <Eyebrow>COURSE PROGRESS</Eyebrow>
   <Text style={s.cardTitle}>Your learning journey</Text>
   <Text style={s.courseOverall}>{normalizePercentage(learningProgress.summary.progress_percent)}%</Text>
   <View style={s.courseTrack}><View style={[s.courseFill,{width:`${normalizePercentage(learningProgress.summary.progress_percent)}%` as `${number}%`}]}/></View>
   <Text style={s.body}>{normalizeNonNegativeCount(learningProgress.summary.completed_lessons)} of {normalizeNonNegativeCount(learningProgress.summary.total_lessons)} lessons completed · {normalizeNonNegativeCount(learningProgress.summary.started_lessons)} started</Text>
   {learningProgress.courses.length?learningProgress.courses.map(course=><View key={course.id} style={s.courseRow}>
    <View style={s.courseHeader}><Text style={s.courseTitle}>{course.title}</Text><Text style={s.coursePercent}>{normalizePercentage(course.progress_percent)}%</Text></View>
    <View style={s.courseTrack}><View style={[s.courseFill,{width:`${normalizePercentage(course.progress_percent)}%` as `${number}%`}]}/></View>
    <Text style={s.courseMeta}>{normalizeNonNegativeCount(course.completed_lessons)}/{normalizeNonNegativeCount(course.total_lessons)} lessons completed · {normalizeNonNegativeCount(course.started_lessons)} started</Text>
    {course.description?<Text style={s.courseDescription}>{course.description}</Text>:null}
   </View>):<Text style={s.body}>Published lessons for this learning direction will appear here as they become available.</Text>}
  </SurfaceCard>:null}
  {practiceFocus&&normalizeNonNegativeCount(practiceFocus.summary.categorized_incorrect_attempts)>0?<SurfaceCard>
   <Eyebrow>AREAS TO PRACTISE</Eyebrow>
   <Text style={s.cardTitle}>Your recorded practice focus</Text>
   <Text style={s.body}>{normalizeNonNegativeCount(practiceFocus.summary.categorized_incorrect_attempts)} incorrect attempts across {normalizeNonNegativeCount(practiceFocus.summary.categories)} educator-labelled focus areas. These are practice signals from checked exercises, not an assessment of your overall English ability.</Text>
   {practiceFocus.categories.map(item=><View key={item.category} style={s.courseRow}>
    <View style={s.courseHeader}><Text style={s.courseTitle}>{({grammar:"Grammar",vocabulary:"Vocabulary",spelling:"Spelling",meaning:"Meaning",word_order:"Word order",other:"General practice"} as const)[item.category]}</Text><Text style={s.coursePercent}>{normalizeNonNegativeCount(item.incorrect_attempts)} attempts</Text></View>
    <Text style={s.courseMeta}>{normalizeNonNegativeCount(item.lessons_affected)} {normalizeNonNegativeCount(item.lessons_affected)===1?"lesson":"lessons"} · based on educator feedback</Text>
    {item.suggested_lesson_id?<Link href={{pathname:"/practice/[id]",params:{id:item.suggested_lesson_id,exerciseId:item.suggested_exercise_id??undefined}}} style={s.action}>Start focused practice: {item.suggested_lesson_title??"Open lesson"} →</Link>:null}
   </View>)}
  </SurfaceCard>:null}
  {nextRecommendation?.recommendation&&!normalizeNonNegativeCount(vocabularyStats?.due_items)?<SurfaceCard soft>
   <Eyebrow>{nextRecommendation.recommendation.kind==="resume"?"PICK UP WHERE YOU LEFT OFF":"YOUR NEXT LESSON"}</Eyebrow>
   <Text style={s.cardTitle}>{nextRecommendation.recommendation.lesson.title}</Text>
   <Text style={s.body}>{nextRecommendation.recommendation.course.title} · {nextRecommendation.recommendation.module.title}</Text>
   {nextRecommendation.recommendation.kind==="resume"?<Text style={s.courseMeta}>{normalizePercentage(nextRecommendation.recommendation.lesson.progress_percent)}% completed</Text>:null}
   <Text style={s.body}>{nextRecommendation.recommendation.reason}</Text>
   <Link href={{pathname:"/lesson/[id]",params:{id:nextRecommendation.recommendation.lesson.id}}} style={s.action}> {nextRecommendation.recommendation.kind==="resume"?"Resume lesson":"Start next lesson"} →</Link>
  </SurfaceCard>:null}
  {vocabularyStats?<SurfaceCard>
   <Eyebrow>VOCABULARY PRACTICE</Eyebrow>
   <Text style={s.cardTitle}>Words you're building</Text>
   <View style={s.vocabularyStats}>
    <View style={s.vocabularyStat}><Text style={s.vocabularyValue}>{normalizeNonNegativeCount(vocabularyStats.active_items)}</Text><Text style={s.vocabularyLabel}>Saved words</Text></View>
    <View style={s.vocabularyStat}><Text style={s.vocabularyValue}>{normalizeNonNegativeCount(vocabularyStats.due_items)}</Text><Text style={s.vocabularyLabel}>Due for review</Text></View>
    <View style={s.vocabularyStat}><Text style={s.vocabularyValue}>{normalizeNonNegativeCount(vocabularyStats.reviewed_last_7_days)}</Text><Text style={s.vocabularyLabel}>Reviews · 7 days</Text></View>
    <View style={s.vocabularyStat}><Text style={s.vocabularyValue}>{normalizeNonNegativeCount(vocabularyStats.practice_days_last_7_days)}/7</Text><Text style={s.vocabularyLabel}>Practice days</Text></View>
   </View>
   <Text style={s.body}>{normalizeNonNegativeCount(vocabularyStats.reviewed_last_7_days)?normalizePercentage(normalizeNonNegativeCount(vocabularyStats.positive_ratings_last_7_days)/normalizeNonNegativeCount(vocabularyStats.reviewed_last_7_days)*100)+"% of recent reviews were rated Hard, Good or Easy. These are self-reported recall signals, not a measure of overall English proficiency.":"Your vocabulary review activity will appear here after your first review."}</Text>
   <Link href="/vocabulary" style={s.action}>Open vocabulary review →</Link>
  </SurfaceCard>:null}
  {learningProgress?<SurfaceCard soft>
   <Eyebrow>LEARNING MILESTONES</Eyebrow>
   <Text style={s.cardTitle}>Celebrate the progress you can verify</Text>
   <Text style={s.body}>Milestones are based on completed published lessons and recorded vocabulary reviews — not logins or unverified activity.</Text>
   {getLearningMilestones({completedLessons:normalizeNonNegativeCount(learningProgress.summary.completed_lessons),courses:learningProgress.courses.map(course=>({totalLessons:normalizeNonNegativeCount(course.total_lessons),completedLessons:normalizeNonNegativeCount(course.completed_lessons)})),vocabularyReviewsLast7Days:normalizeNonNegativeCount(vocabularyStats?.reviewed_last_7_days),vocabularyPracticeDaysLast7Days:normalizeNonNegativeCount(vocabularyStats?.practice_days_last_7_days,7)}).map(item=><View key={item.id} style={s.milestoneRow}><View style={s.milestoneCopy}><Text style={s.milestoneTitle}>{item.title}</Text><Text style={s.milestoneDescription}>{item.description}</Text><Text style={s.milestoneProgress}>{item.progressLabel}</Text></View><Text accessibilityLabel={item.achieved?"Milestone achieved":"Milestone not yet achieved"} style={[s.milestoneMark,item.achieved&&s.milestoneAchieved]}>{item.achieved?"✓":"○"}</Text></View>)}
  </SurfaceCard>:null}
  {learningProgress&&(normalizeNonNegativeCount(vocabularyStats?.due_items)>0||!nextRecommendation?.recommendation)?<SurfaceCard soft>
   <Eyebrow>YOUR NEXT SMALL STEP</Eyebrow>
   {(()=>{const step=getNextLearningStep({dueVocabularyCount:normalizeNonNegativeCount(vocabularyStats?.due_items),nextLesson:nextRecommendation?.recommendation?{id:nextRecommendation.recommendation.lesson.id,title:nextRecommendation.recommendation.lesson.title,kind:nextRecommendation.recommendation.kind}:null});return <><Text style={s.cardTitle}>{step.title}</Text><Text style={s.body}>{step.description}</Text><Link href={step.href} style={s.action}>{step.actionLabel} →</Link></>;})()}
  </SurfaceCard>:null}
  {!!error&&<View style={s.error}><Text style={s.errorText}>{error}</Text><Pressable onPress={()=>setRefreshKey(value=>value+1)}><Text style={s.retry}>Try again</Text></Pressable></View>}
  <View style={s.footerCard}><Text style={s.footerTitle}>Revisit what you've learned</Text><Text style={s.footerBody}>Open any published lesson, revisit saved exercise feedback and practise completed exercises again without losing your progress.</Text><Link href="/revision" style={s.action}>Open revision library →</Link></View>
  <View style={s.footerCard}><Text style={s.footerTitle}>Build your vocabulary</Text><Text style={s.footerBody}>Review saved words with a spaced repetition schedule that adapts to your answers.</Text><Link href="/vocabulary" style={s.action}>Review vocabulary →</Link></View>
  <View style={s.footerCard}><Text style={s.footerTitle}>Ready for a little practice?</Text><Text style={s.footerBody}>Talk to Gabroo about your goals and ask for a gentle practice conversation.</Text><Link href="/gabroo" style={s.action}>Talk to Gabroo →</Link></View>
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.background},page:{flexGrow:1,padding:space.xl,paddingBottom:36,gap:space.lg},header:{alignItems:"center",gap:7},back:{alignSelf:"flex-start",color:colors.primary,fontSize:13,fontWeight:"900",marginBottom:6},brand:{fontSize:25,fontWeight:"900",color:colors.text},subtitle:{fontSize:12,color:colors.textMuted,textAlign:"center"},loading:{paddingVertical:60,alignItems:"center",gap:12},muted:{fontSize:12,color:colors.textMuted},
 courseOverall:{fontSize:28,fontWeight:"900",color:colors.primaryStrong,marginTop:8}, milestoneRow:{flexDirection:"row",alignItems:"center",gap:12,paddingVertical:12,borderTopWidth:1,borderTopColor:colors.border},milestoneCopy:{flex:1,gap:3},milestoneTitle:{fontSize:12,fontWeight:"900",color:colors.text},milestoneDescription:{fontSize:10,lineHeight:15,color:colors.textMuted},milestoneProgress:{fontSize:10,fontWeight:"800",color:colors.primary},milestoneMark:{fontSize:20,color:colors.textMuted},milestoneAchieved:{color:colors.success},courseTrack:{height:8,borderRadius:8,backgroundColor:colors.border,overflow:"hidden",marginTop:10},courseFill:{height:8,borderRadius:8,backgroundColor:colors.primary},courseRow:{paddingTop:14,marginTop:12,borderTopWidth:1,borderTopColor:colors.border},courseHeader:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8},courseTitle:{fontSize:13,fontWeight:"900",color:colors.text,flex:1},coursePercent:{fontSize:12,fontWeight:"900",color:colors.primary},courseMeta:{fontSize:10,color:colors.textMuted,marginTop:7},courseDescription:{fontSize:11,lineHeight:16,color:colors.textMuted,marginTop:4},vocabularyStats:{flexDirection:"row",flexWrap:"wrap",gap:8,marginTop:12},vocabularyStat:{width:"47%",padding:10,borderRadius:radius.md,backgroundColor:colors.surfaceSoft},vocabularyValue:{fontSize:20,fontWeight:"900",color:colors.primaryStrong},vocabularyLabel:{fontSize:10,fontWeight:"800",color:colors.textMuted,marginTop:3},hero:{backgroundColor:colors.primaryStrong,borderRadius:radius.xl,padding:space.xl},heroTitle:{fontSize:22,fontWeight:"900",color:"#FFFFFF",marginTop:8},heroBody:{fontSize:12,lineHeight:18,color:"#F0E8FA",marginTop:7},date:{fontSize:10,color:"#DCCCF1",marginTop:13},stats:{flexDirection:"row",gap:8},stat:{fontSize:23,fontWeight:"900",color:colors.primaryStrong},statLabel:{fontSize:9,lineHeight:13,color:colors.textMuted,marginTop:5},cardTitle:{fontSize:15,fontWeight:"900",color:colors.text},body:{fontSize:12,lineHeight:19,color:colors.textMuted,marginTop:8},listRow:{flexDirection:"row",alignItems:"flex-start",gap:9,marginTop:10},bullet:{fontSize:16,color:colors.secondary},bodyFlex:{flex:1,fontSize:12,lineHeight:18,color:colors.textMuted},stepNumber:{width:21,height:21,borderRadius:8,backgroundColor:"#E8DDF7",color:colors.primaryStrong,fontSize:11,fontWeight:"900",textAlign:"center",textAlignVertical:"center",overflow:"hidden"},limits:{backgroundColor:"#FFF1D8",borderRadius:radius.lg,padding:15},limitsTitle:{fontSize:12,fontWeight:"900",color:"#80520C"},limitText:{fontSize:11,lineHeight:17,color:"#765B2C",marginTop:6},empty:{backgroundColor:colors.surfaceSoft,borderRadius:radius.xl,padding:20},emptyTitle:{fontSize:18,fontWeight:"900",color:colors.primaryStrong},action:{fontSize:12,fontWeight:"900",color:colors.primary,marginTop:13},primaryAction:{backgroundColor:colors.primaryStrong,borderRadius:radius.lg,paddingVertical:13,paddingHorizontal:16,alignItems:"center",marginTop:12},primaryActionText:{color:"#FFFFFF",fontSize:13,fontWeight:"900"},disabledAction:{opacity:.45},submitPanel:{marginTop:14,padding:13,borderRadius:radius.lg,backgroundColor:colors.surfaceSoft,gap:8},reflectionInput:{minHeight:76,borderWidth:1,borderColor:colors.border,borderRadius:radius.md,padding:11,color:colors.text,fontSize:13,textAlignVertical:"top",backgroundColor:colors.surface},confirmRow:{flexDirection:"row",alignItems:"center",gap:10,paddingVertical:7},confirmBox:{width:22,height:22,borderWidth:1.5,borderColor:colors.primary,borderRadius:6,alignItems:"center",justifyContent:"center"},confirmBoxChecked:{backgroundColor:colors.primaryStrong,borderColor:colors.primaryStrong},confirmTick:{fontSize:14,fontWeight:"900",color:"#FFFFFF"},error:{backgroundColor:"#FCE8E6",padding:13,borderRadius:12},errorText:{fontSize:12,color:colors.danger},retry:{fontSize:11,fontWeight:"900",color:colors.primary,marginTop:8},footerCard:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.lg,padding:16},footerTitle:{fontSize:14,fontWeight:"900",color:colors.text},footerBody:{fontSize:11,lineHeight:17,color:colors.textMuted,marginTop:5}
});
