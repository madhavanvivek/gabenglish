import {useCallback,useRef,useState} from "react";
import {Link,useFocusEffect} from "expo-router";
import {ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {AuthApiError,getLearnerMe,getSubscriptionStatus,listGabrooConversations,getLearnerVocabularyStats,getLearningProgressOverview,updateLearnerPreferences,type LearnerMe,type SubscriptionStatus,type GabrooConversation,type LearningProgressOverview,getDueLessonRevisions,type DueLessonRevision} from "../src/auth-api";
import {BrandMark,SurfaceCard,Eyebrow} from "../src/ui";
import {colors,radius,space} from "../src/theme";
import {adjustGabrooSpeechRate,resolveLearningDirection} from "../src/learner-settings";
import {getDailySpeakingPrompt} from "../src/daily-speaking-prompt";
import {getNextLearningStep,normalizeNonNegativeCount,normalizePercentage} from "../src/next-learning-step";

export default function HomeScreen(){
 const [learner,setLearner]=useState<LearnerMe|null>(null);
 const [subscription,setSubscription]=useState<SubscriptionStatus|null>(null);
 const [conversations,setConversations]=useState<GabrooConversation[]>([]);
 const [dueVocabularyCount,setDueVocabularyCount]=useState(0);
 const [dueLessonRevisions,setDueLessonRevisions]=useState<DueLessonRevision[]>([]);
 const [dueRevisionCount,setDueRevisionCount]=useState(0);
 const [dueRevisionError,setDueRevisionError]=useState("");
 const [inProgressLessonCount,setInProgressLessonCount]=useState(0);
 const [completedLessons,setCompletedLessons]=useState(0);
 const [totalLessons,setTotalLessons]=useState(0);
 const [courseProgress,setCourseProgress]=useState<LearningProgressOverview["courses"]>([]);
 const [practiceDaysLast7,setPracticeDaysLast7]=useState(0);
 const [loading,setLoading]=useState(true);
 const [savingSpeed,setSavingSpeed]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [speechRate,setSpeechRate]=useState(1);
 const [learningDirection,setLearningDirection]=useState<"ml_to_en"|"en_to_ml">("ml_to_en");
 const [savingDirection,setSavingDirection]=useState(false);
 const [refreshKey,setRefreshKey]=useState(0);
 const loadRequestId=useRef(0);
 const load=useCallback(async()=>{
  const requestId=++loadRequestId.current;
  const isCurrent=()=>requestId===loadRequestId.current;
  setLoading(true);setError("");setNotice("");setDueVocabularyCount(0);setDueLessonRevisions([]);setDueRevisionCount(0);setDueRevisionError("");setInProgressLessonCount(0);setCompletedLessons(0);setTotalLessons(0);setPracticeDaysLast7(0);setCourseProgress([]);
  try{
   const me=await getLearnerMe();
   if(!isCurrent())return;
   setLearner(me);setSpeechRate(me.preferences?.gabroo_speech_rate??1);setLearningDirection(resolveLearningDirection(me.preferences?.learning_direction));
   const status=await getSubscriptionStatus();
   if(!isCurrent())return;
   setSubscription(status);
   if(status.active){
    const [conversationResult,vocabularyResult,progressResult,dueRevisionResult]=await Promise.allSettled([
     listGabrooConversations(),getLearnerVocabularyStats(),getLearningProgressOverview(),getDueLessonRevisions()
    ]);
    if(!isCurrent())return;
    if(conversationResult.status==="fulfilled")setConversations(conversationResult.value.conversations);
    else if(!(conversationResult.reason instanceof AuthApiError&&conversationResult.reason.status===403))setConversations([]);
    const progressSummary=progressResult.status==="fulfilled"?progressResult.value.summary:null;
    const startedCount=normalizeNonNegativeCount(progressSummary?.started_lessons);
    const completedCount=normalizeNonNegativeCount(progressSummary?.completed_lessons);
    setDueVocabularyCount(normalizeNonNegativeCount(vocabularyResult.status==="fulfilled"?vocabularyResult.value.stats.due_items:0));
    if(dueRevisionResult.status==="fulfilled"){
     setDueLessonRevisions(dueRevisionResult.value.revisions);setDueRevisionCount(normalizeNonNegativeCount(dueRevisionResult.value.due_count));setDueRevisionError("");
    }else{
     setDueLessonRevisions([]);setDueRevisionCount(0);
     const reason=dueRevisionResult.reason;
     setDueRevisionError(reason instanceof AuthApiError&&reason.status===403
      ?"Scheduled lesson reviews need an active subscription. Your published lessons are still available below."
      :reason instanceof AuthApiError&&reason.status===401
       ?"Please sign in again to load your scheduled lesson reviews."
       :reason instanceof Error?reason.message:"Could not load scheduled lesson reviews.");
    }
    setInProgressLessonCount(Math.max(0,startedCount-completedCount));
    setCompletedLessons(completedCount);
    setTotalLessons(normalizeNonNegativeCount(progressSummary?.total_lessons));
    setCourseProgress(progressResult.status==="fulfilled"?progressResult.value.courses:[]);
    setPracticeDaysLast7(normalizeNonNegativeCount(vocabularyResult.status==="fulfilled"?vocabularyResult.value.stats.practice_days_last_7_days:0,7));
   }else{setConversations([]);setDueVocabularyCount(0);setDueLessonRevisions([]);setDueRevisionCount(0);setDueRevisionError("");setInProgressLessonCount(0);setCompletedLessons(0);setTotalLessons(0);setPracticeDaysLast7(0);}
  }catch(reason){
   if(isCurrent())setError(reason instanceof Error?reason.message:"Could not load your learning home.");
  }finally{if(isCurrent())setLoading(false);}
 },[]);
 useFocusEffect(useCallback(()=>{
  void load();
  return ()=>{loadRequestId.current+=1;};
 },[load,refreshKey]));
 const saveDirection=async(next:"ml_to_en"|"en_to_ml")=>{
  if(next===learningDirection||savingDirection)return;
  const previous=learningDirection;setLearningDirection(next);setSavingDirection(true);setError("");setNotice("");
  try{
   await updateLearnerPreferences({learning_direction:next});
   const me=await getLearnerMe();setLearner(me);setLearningDirection(resolveLearningDirection(me.preferences?.learning_direction));
   setNotice("Your learning direction preference is saved.");
  }catch(reason){setLearningDirection(previous);setError(reason instanceof Error?reason.message:"Could not save your learning direction.");}
  finally{setSavingDirection(false);}
 };
 const changeSpeed=async(delta:number)=>{
  const next=adjustGabrooSpeechRate(speechRate,delta);
  if(next===speechRate||savingSpeed)return;
  const previous=speechRate;setSpeechRate(next);setSavingSpeed(true);setNotice("");setError("");
  try{await updateLearnerPreferences({gabroo_speech_rate:next});setNotice("Gabroo's speaking speed preference is saved.");}
  catch(reason){setSpeechRate(previous);setError(reason instanceof Error?reason.message:"Could not save the speaking speed.");}
  finally{setSavingSpeed(false);}
 };
 const firstName=learner?.user.display_name?.trim().split(/\s+/)[0];
 const active=subscription?.active===true;
 const dailyPrompt=getDailySpeakingPrompt(learningDirection,new Date(),{dueVocabularyCount,inProgressLessonCount},learner?.user.timezone);
 const nextStep=getNextLearningStep({dueVocabularyCount,nextLesson:null});
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.page}>
  <View style={s.header}><View style={s.brandRow}><BrandMark size={42}/><View><Text style={s.brand}>Gabenglish</Text><Text style={s.tagline}>YOUR ENGLISH, YOUR PACE</Text></View></View><Link href="/account" asChild><Pressable accessibilityRole="button" style={s.profile}><Text style={s.profileText}>Profile</Text></Pressable></Link></View>
  {loading?<View style={s.loading}><ActivityIndicator size="large" color={colors.primary}/><Text style={s.muted}>Getting your learning space ready…</Text></View>:<>
   <View style={s.welcome}><Eyebrow>YOUR LEARNING SPACE</Eyebrow><Text style={s.greeting}>Hello{firstName?" "+firstName:""}! 👋</Text><Text style={s.intro}>{learningDirection==="ml_to_en"?"A little English, a little confidence — and Gabroo whenever you need a conversation.":"Learn Malayalam at your pace, with English explanations and Gabroo as your conversation buddy."}</Text></View>
   {active&&dueRevisionError?<Pressable accessibilityRole="button" accessibilityLabel="Scheduled lesson reviews could not be loaded. Retry." onPress={()=>setRefreshKey(value=>value+1)} style={s.dueRevision}><Text style={s.dueRevisionEyebrow}>SCHEDULED REVIEWS</Text><Text style={s.dueRevisionBody}>{dueRevisionError}</Text><Text style={s.dueRevisionAction}>Retry loading reviews →</Text></Pressable>:null}
   {active&&dueRevisionCount>0?<Link href="/revision" asChild><Pressable accessibilityRole="button" accessibilityLabel={dueRevisionCount+" lessons are ready for revision"} style={s.dueRevision}><View style={s.dueRevisionTop}><Text style={s.dueRevisionEyebrow}>LESSONS READY TO REVISIT</Text><Text style={s.dueRevisionCount}>{dueRevisionCount}</Text></View><Text style={s.dueRevisionTitle}>A little review goes a long way</Text><Text style={s.dueRevisionBody}>{dueLessonRevisions.slice(0,2).map(item=>item.lesson_title).join(" · ")}{dueRevisionCount>dueLessonRevisions.length?" · showing "+dueLessonRevisions.length+" of "+dueRevisionCount+" due":dueRevisionCount>2?" · and "+(dueRevisionCount-2)+" more in your queue":""}</Text><Text style={s.dueRevisionAction}>Open your revision queue →</Text></Pressable></Link>:null}
   {active&&learningDirection==="ml_to_en"&&nextStep.kind==="vocabulary"?<Link href={nextStep.href} asChild><Pressable accessibilityRole="button" accessibilityLabel={nextStep.actionLabel} style={s.nextStep}><View style={s.nextStepCopy}><Text style={s.nextStepEyebrow}>YOUR NEXT LEARNING STEP</Text><Text style={s.nextStepTitle}>{nextStep.title}</Text><Text style={s.nextStepDescription}>{nextStep.description}</Text></View><Text style={s.nextStepArrow}>→</Text></Pressable></Link>:null}
   {active&&learningDirection==="ml_to_en"?<Link href="/gabroo" asChild><Pressable accessibilityRole="button" accessibilityLabel="Open today's speaking practice with Gabroo" style={s.dailyPractice}><View style={s.dailyPracticeTop}><Text style={s.dailyPracticeEyebrow}>TODAY’S SPEAKING PRACTICE</Text><Text style={s.dailyPracticeArrow}>→</Text></View><Text style={s.dailyPracticeTitle}>{dailyPrompt.title}</Text><Text style={s.dailyPracticePrompt}>{dailyPrompt.prompt}</Text><Text style={s.dailyPracticeHint}>{dailyPrompt.practiceHint}</Text><Text style={s.dailyPracticeAction}>Open Gabroo’s practice prompt</Text></Pressable></Link>:<SurfaceCard soft><Eyebrow>{learningDirection==="en_to_ml"?"MALAYALAM LEARNING PATH":"YOUR DAILY PRACTICE"}</Eyebrow><Text style={s.cardTitle}>{learningDirection==="en_to_ml"?"Malayalam lessons are being prepared":"Unlock daily speaking practice"}</Text><Text style={s.body}>{learningDirection==="en_to_ml"?"Your Malayalam learning preference is saved. Reviewed lessons and Gabroo’s Malayalam teaching experience will appear here when they are ready.":"An active subscription unlocks daily speaking practice with Gabroo. Your learning progress and free analysis remain available."}</Text>{!active?<Link href="/account" style={s.textLink}>View subscription options →</Link>:null}</SurfaceCard>}
   <SurfaceCard soft><Eyebrow>YOUR LEARNING DIRECTION</Eyebrow><Text style={s.cardTitle}>What would you like to learn?</Text><Text style={s.body}>Choose the language you want to learn. Your selection is saved to your account. The Malayalam course is still being prepared.</Text><Pressable accessibilityRole="button" accessibilityState={{selected:learningDirection==="ml_to_en"}} disabled={savingDirection} onPress={()=>void saveDirection("ml_to_en")} style={[s.directionOption,learningDirection==="ml_to_en"&&s.directionSelected]}><View style={s.directionCopy}><Text style={s.directionTitle}>English through Malayalam</Text><Text style={s.directionSub}>Learn English with Malayalam support</Text></View><Text style={s.directionMark}>{learningDirection==="ml_to_en"?"✓":"○"}</Text></Pressable><Pressable accessibilityRole="button" accessibilityState={{selected:learningDirection==="en_to_ml"}} disabled={savingDirection} onPress={()=>void saveDirection("en_to_ml")} style={[s.directionOption,learningDirection==="en_to_ml"&&s.directionSelected]}><View style={s.directionCopy}><Text style={s.directionTitle}>Malayalam through English</Text><Text style={s.directionSub}>Learn Malayalam with English explanations</Text></View><Text style={s.directionMark}>{learningDirection==="en_to_ml"?"✓":"○"}</Text></Pressable><Text style={s.directionNote}>{learningDirection==="ml_to_en"?"Your current English-learning journey remains selected.":"Malayalam learning is being prepared. Your selection is saved, but its reviewed lessons and full learning experience are not yet available."}</Text></SurfaceCard>
   <View style={s.hero}><View style={s.heroTop}><View style={s.avatar}><Text style={s.avatarText}>G</Text></View><View style={s.heroCopy}><Text style={s.heroEyebrow}>YOUR EVERYDAY LEARNING BUDDY</Text><Text style={s.heroTitle}>Talk to Gabroo</Text></View></View><Text style={s.heroBody}>{learningDirection==="ml_to_en"?"Start with any topic. Ask a question, practise a real-life situation, or simply say hello. You don't need to choose a lesson first.":"Start a conversation with Gabroo. Malayalam-specific teaching and reviewed lessons are still being prepared."}</Text>{active?<Link href="/gabroo" asChild><Pressable style={s.heroButton}><Text style={s.heroButtonText}>Start talking with Gabroo  →</Text></Pressable></Link>:<Link href="/account" asChild><Pressable style={s.heroButton}><Text style={s.heroButtonText}>View account and subscription  →</Text></Pressable></Link>}<Text style={s.heroFoot}>{active?"Included in your active Gabenglish subscription.":"An active subscription is required for open conversations."}</Text></View>
   <SurfaceCard soft><View style={s.cardHeading}><Text style={s.cardTitle}>Small steps, real progress</Text><Link href="/progress" style={s.textLink}>See details →</Link></View><View style={s.progressSnapshot}><View style={s.progressMetric}><Text style={s.progressValue}>{completedLessons}{totalLessons>0?"/"+totalLessons:""}</Text><Text style={s.progressLabel}>Lessons completed</Text></View><View style={s.progressMetric}><Text style={s.progressValue}>{practiceDaysLast7}/7</Text><Text style={s.progressLabel}>Vocabulary practice days</Text></View><View style={s.progressMetric}><Text style={s.progressValue}>{dueVocabularyCount}</Text><Text style={s.progressLabel}>Words due to review</Text></View></View><Text style={s.progressNote}>Practice days are based on recorded vocabulary reviews in the last 7 days, not a daily login streak.</Text></SurfaceCard>
   {courseProgress.length>0?<SurfaceCard><View style={s.cardHeading}><Text style={s.cardTitle}>Course progress</Text><Link href="/learn" style={s.textLink}>Open learning path →</Link></View>{courseProgress.map(course=><View key={course.id} style={s.courseProgress}><View style={s.courseProgressHeading}><Text style={s.courseProgressTitle} numberOfLines={2}>{course.title}</Text><Text style={s.courseProgressPercent}>{normalizePercentage(course.progress_percent)}%</Text></View><View style={s.courseTrack}><View style={[s.courseFill,{width:`${normalizePercentage(course.progress_percent)}%` as `${number}%`}]}/></View><Text style={s.courseProgressMeta}>{course.completed_lessons} of {course.total_lessons} lessons completed · {course.started_lessons} started</Text></View>)}</SurfaceCard>:null}
   <View style={s.sectionHead}><Text style={s.sectionTitle}>Your learning activity</Text><Text style={s.sectionMeta}>LIVE ACCOUNT DATA</Text></View>
   <View style={s.statsRow}><SurfaceCard soft><Text style={s.statValue}>{active?conversations.length:"—"}</Text><Text style={s.statLabel}>Saved conversations</Text></SurfaceCard><SurfaceCard><Text style={[s.statValue,{color:active?colors.success:colors.warning}]}>{active?"Active":"Free access"}</Text><Text style={s.statLabel}>Subscription</Text></SurfaceCard></View>
   <SurfaceCard><View style={s.cardHeading}><Text style={s.cardTitle}>Continue a conversation</Text><Link href="/gabroo" style={s.textLink}>Open all →</Link></View>{!active?<Text style={s.body}>Your free English analysis and account remain available. Choose a plan from your account to unlock Gabroo conversations.</Text>:conversations.length===0?<Text style={s.body}>Your conversations will appear here after your first chat with Gabroo.</Text>:conversations.slice(0,3).map(item=><Link key={item.id} href="/gabroo" asChild><Pressable style={s.conversation}><View style={s.conversationIcon}><Text>💬</Text></View><View style={s.conversationCopy}><Text style={s.conversationTitle}>{item.title??"Conversation with Gabroo"}</Text><Text style={s.conversationMeta}>{item.turn_count} exchanges · {new Date(item.updated_at).toLocaleDateString()}</Text></View><Text style={s.chevron}>›</Text></Pressable></Link>)}</SurfaceCard>
   <SurfaceCard soft><Eyebrow>MAKE IT COMFORTABLE</Eyebrow><Text style={s.cardTitle}>Gabroo speaking speed</Text><Text style={s.body}>Choose a pace that is easy to understand. Your preference is saved to your account and used when Gabroo speaks aloud.</Text><View style={s.speedRow}><Pressable accessibilityRole="button" accessibilityLabel="Slow down Gabroo" disabled={speechRate<=.75||savingSpeed} onPress={()=>void changeSpeed(-.05)} style={[s.speedButton,(speechRate<=.75||savingSpeed)&&s.disabled]}><Text style={s.speedButtonText}>−</Text></Pressable><View style={s.speedValue}><Text style={s.speedNumber}>{speechRate.toFixed(2).replace(/0$/,"")}×</Text><Text style={s.speedCaption}>PLAYBACK SPEED</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Speed up Gabroo" disabled={speechRate>=1.5||savingSpeed} onPress={()=>void changeSpeed(.05)} style={[s.speedButton,(speechRate>=1.5||savingSpeed)&&s.disabled]}><Text style={s.speedButtonText}>+</Text></Pressable></View><Pressable onPress={()=>void changeSpeed(1-speechRate)} disabled={savingSpeed||speechRate===1} style={s.reset}><Text style={s.resetText}>Reset to normal · 1.0×</Text></Pressable></SurfaceCard>
   <View style={s.bottomLinks}><Link href="/learn" style={s.bottomLink}>{learningDirection==="ml_to_en"?"Explore English learning path →":"Explore Malayalam learning path →"}</Link><Link href="/progress" style={s.bottomLink}>Your progress →</Link><Link href="/" style={s.bottomLink}>Free English analysis</Link><Link href="/account" style={s.bottomLink}>Account and preferences</Link></View>
  </>}
  {!!notice&&<Text accessibilityLiveRegion="polite" style={s.notice}>{notice}</Text>}{!!error&&<View style={s.error}><Text style={s.errorText}>{error}</Text><Pressable onPress={()=>setRefreshKey(value=>value+1)}><Text style={s.retry}>Try again</Text></Pressable></View>}
  <Text style={s.footer}>Learn at your own pace. No pressure, just progress.</Text>
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.background},
 dueRevision:{padding:16,borderRadius:radius.xl,backgroundColor:"#F1EAFE",borderWidth:1,borderColor:"#D8C6F4",gap:6},dueRevisionTop:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},dueRevisionEyebrow:{fontSize:9,fontWeight:"900",letterSpacing:1,color:colors.primaryStrong},dueRevisionCount:{fontSize:22,fontWeight:"900",color:colors.primaryStrong},dueRevisionTitle:{fontSize:15,fontWeight:"900",color:colors.text},dueRevisionBody:{fontSize:11,lineHeight:16,color:colors.textMuted},dueRevisionAction:{fontSize:11,fontWeight:"900",color:colors.primary,marginTop:3},page:{flexGrow:1,padding:space.xl,paddingBottom:36,gap:space.lg},
 header:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},brandRow:{flexDirection:"row",alignItems:"center",gap:11},brand:{fontSize:20,fontWeight:"900",color:colors.text},tagline:{fontSize:9,fontWeight:"900",letterSpacing:1.1,color:colors.secondary,marginTop:3},profile:{paddingVertical:9,paddingHorizontal:13,borderRadius:radius.pill,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border},profileText:{fontSize:12,fontWeight:"800",color:colors.primaryStrong},
 loading:{paddingVertical:70,alignItems:"center",gap:12},muted:{color:colors.textMuted,fontSize:13},welcome:{paddingTop:8,gap:6},nextStep:{flexDirection:"row",alignItems:"center",gap:12,backgroundColor:"#FFF7E8",borderWidth:1,borderColor:"#F0D9A8",borderRadius:radius.xl,padding:space.lg},nextStepCopy:{flex:1,gap:5},nextStepEyebrow:{fontSize:9,fontWeight:"900",letterSpacing:1,color:"#8B5A12"},nextStepTitle:{fontSize:15,fontWeight:"900",color:colors.text},nextStepDescription:{fontSize:11,lineHeight:16,color:colors.textMuted},nextStepArrow:{fontSize:20,fontWeight:"900",color:"#8B5A12"},dailyPractice:{backgroundColor:"#F1EAFE",borderWidth:1,borderColor:"#DCCCF1",borderRadius:radius.xl,padding:space.lg,gap:7},dailyPracticeTop:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},dailyPracticeEyebrow:{fontSize:9,fontWeight:"900",letterSpacing:1,color:colors.primaryStrong},dailyPracticeArrow:{fontSize:18,fontWeight:"900",color:colors.primary},dailyPracticeTitle:{fontSize:17,fontWeight:"900",color:colors.primaryStrong},dailyPracticePrompt:{fontSize:12,lineHeight:19,color:colors.text},dailyPracticeHint:{fontSize:10,lineHeight:16,color:colors.textMuted},dailyPracticeAction:{fontSize:11,fontWeight:"900",color:colors.primary,marginTop:4},greeting:{fontSize:30,fontWeight:"900",color:colors.text},intro:{fontSize:14,lineHeight:21,color:colors.textMuted},
 hero:{backgroundColor:colors.primaryStrong,borderRadius:radius.xl,padding:space.xl,gap:13},heroTop:{flexDirection:"row",alignItems:"center",gap:12},avatar:{width:52,height:52,borderRadius:18,backgroundColor:"#FFFFFF",alignItems:"center",justifyContent:"center"},avatarText:{fontSize:31,fontWeight:"900",color:colors.primary},heroCopy:{flex:1},heroEyebrow:{fontSize:9,fontWeight:"900",letterSpacing:1,color:"#D9C5FF"},heroTitle:{fontSize:23,fontWeight:"900",color:"#FFFFFF",marginTop:3},heroBody:{fontSize:13,lineHeight:20,color:"#F1EAFE"},heroButton:{backgroundColor:colors.accent,borderRadius:radius.md,minHeight:50,alignItems:"center",justifyContent:"center",paddingHorizontal:12},heroButtonText:{fontSize:14,fontWeight:"900",color:colors.text},heroFoot:{fontSize:10,lineHeight:15,color:"#E0D1F6"},
 sectionHead:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:4},progressSnapshot:{flexDirection:"row",gap:8,marginTop:12},progressMetric:{flex:1,minWidth:0,padding:9,borderRadius:radius.md,backgroundColor:colors.surface},progressValue:{fontSize:19,fontWeight:"900",color:colors.primaryStrong},progressLabel:{fontSize:9,lineHeight:13,color:colors.textMuted,marginTop:4},progressNote:{fontSize:9,lineHeight:14,color:colors.textMuted,marginTop:10},courseProgress:{paddingVertical:11,borderTopWidth:1,borderTopColor:colors.border,gap:7},courseProgressHeading:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:10},courseProgressTitle:{flex:1,fontSize:12,fontWeight:"800",color:colors.text},courseProgressPercent:{fontSize:12,fontWeight:"900",color:colors.primaryStrong},courseTrack:{height:7,borderRadius:99,backgroundColor:colors.border,overflow:"hidden"},courseFill:{height:7,borderRadius:99,backgroundColor:colors.primary},courseProgressMeta:{fontSize:10,color:colors.textMuted},sectionTitle:{fontSize:17,fontWeight:"900",color:colors.text},sectionMeta:{fontSize:9,fontWeight:"900",letterSpacing:1,color:colors.textMuted},statsRow:{flexDirection:"row",gap:10},statValue:{fontSize:23,fontWeight:"900",color:colors.primaryStrong},statLabel:{fontSize:11,color:colors.textMuted,marginTop:5},
 cardHeading:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:8},cardTitle:{fontSize:16,fontWeight:"900",color:colors.text,marginTop:4},directionOption:{flexDirection:"row",alignItems:"center",padding:13,borderRadius:radius.md,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,marginTop:10,gap:10},directionSelected:{borderColor:colors.primary,backgroundColor:"#F5EFFF"},directionCopy:{flex:1},directionTitle:{fontSize:13,fontWeight:"900",color:colors.text},directionSub:{fontSize:10,color:colors.textMuted,marginTop:4},directionMark:{fontSize:20,fontWeight:"900",color:colors.primary},directionNote:{fontSize:10,lineHeight:15,color:colors.textMuted,marginTop:9},textLink:{fontSize:11,fontWeight:"900",color:colors.primary},body:{fontSize:12,lineHeight:18,color:colors.textMuted,marginTop:8},conversation:{flexDirection:"row",alignItems:"center",paddingVertical:11,borderTopWidth:1,borderTopColor:colors.border,gap:10},conversationIcon:{width:34,height:34,borderRadius:12,backgroundColor:colors.surfaceSoft,alignItems:"center",justifyContent:"center"},conversationCopy:{flex:1},conversationTitle:{fontSize:12,fontWeight:"800",color:colors.text},conversationMeta:{fontSize:10,color:colors.textMuted,marginTop:4},chevron:{fontSize:23,color:colors.secondary},
 speedRow:{flexDirection:"row",alignItems:"center",justifyContent:"center",gap:25,marginTop:14},speedButton:{width:44,height:44,borderRadius:14,backgroundColor:colors.primary,alignItems:"center",justifyContent:"center"},speedButtonText:{fontSize:26,fontWeight:"700",color:"#FFFFFF"},speedValue:{alignItems:"center",minWidth:90},speedNumber:{fontSize:27,fontWeight:"900",color:colors.primaryStrong},speedCaption:{fontSize:9,fontWeight:"900",letterSpacing:1,color:colors.textMuted,marginTop:2},disabled:{opacity:.4},reset:{alignSelf:"center",padding:9,marginTop:3},resetText:{fontSize:11,fontWeight:"800",color:colors.primaryStrong},
 bottomLinks:{flexDirection:"row",justifyContent:"space-between",flexWrap:"wrap",gap:12},bottomLink:{fontSize:11,fontWeight:"800",color:colors.primary},notice:{fontSize:11,color:colors.success,textAlign:"center"},error:{backgroundColor:"#FCE8E6",padding:13,borderRadius:12},errorText:{fontSize:12,color:colors.danger},retry:{color:colors.primaryStrong,fontWeight:"900",marginTop:8},footer:{fontSize:10,color:colors.textMuted,textAlign:"center",marginTop:5}
});
