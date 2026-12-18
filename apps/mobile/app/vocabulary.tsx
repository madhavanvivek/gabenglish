import {useCallback,useEffect,useRef,useState} from "react";
import {Link,router,useFocusEffect} from "expo-router";
import {ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import * as Speech from "expo-speech";
import {SafeAreaView} from "react-native-safe-area-context";
import {AuthApiError,getLearnerMe,archiveLearnerVocabulary,getDueLearnerVocabulary,getLearnerVocabularyEvidence,getLearnerVocabularyHistory,getLearnerVocabularyStats,getPriorityLearnerVocabulary,listLearnerVocabulary,reviewLearnerVocabulary,type LearnerVocabularyEvidenceRecord,type LearnerVocabularyHistoryEvent,type LearnerVocabularyTransferReport,type LearnerVocabularyItem,type LearnerVocabularyStats,type VocabularyReviewPriorityItem} from "../src/auth-api";
import {BrandMark,Eyebrow,SurfaceCard} from "../src/ui";
import {filterVocabularyItems} from "../src/learner-settings";
import {formatVocabularyNextReview} from "../src/vocabulary-review-feedback";
import {createVocabularyConversationChallengePrompt} from "../src/vocabulary-practice-prompt";
import {vocabularyCueLabels} from "../src/vocabulary-cues";
import {formatVocabularySentenceAttempts,formatVocabularyUsageContext} from "../src/vocabulary-usage-context";
import {beginRequestGeneration,invalidateRequestGeneration,isRequestGenerationCurrent} from "../src/request-generation";
import {colors,radius,space} from "../src/theme";
import {cancelLessonSpeech,playLessonSpeech} from "../src/lesson-speech";
import {getVocabularySpeechLocales} from "../src/vocabulary-speech";

const ratings=[{id:"again",label:"Again"},{id:"hard",label:"Hard"},{id:"good",label:"Good"},{id:"easy",label:"Easy"}] as const;
type VocabularyView="due"|"saved";
export default function VocabularyScreen(){
 const [items,setItems]=useState<LearnerVocabularyItem[]>([]);
 const [learningDirection,setLearningDirection]=useState<"ml_to_en"|"en_to_ml">("ml_to_en");
 const [speechRate,setSpeechRate]=useState(1);
 useEffect(()=>()=>{void cancelLessonSpeech(Speech);},[]);
 const [savedItems,setSavedItems]=useState<LearnerVocabularyItem[]>([]);
 const [stats,setStats]=useState<LearnerVocabularyStats|null>(null);
 const [evidenceById,setEvidenceById]=useState<Record<string,LearnerVocabularyEvidenceRecord>>({});
 const [historyById,setHistoryById]=useState<Record<string,LearnerVocabularyHistoryEvent[]>>({});
 const [transferReportById,setTransferReportById]=useState<Record<string,LearnerVocabularyTransferReport>>({});
 const [historyOpenId,setHistoryOpenId]=useState<string|null>(null);
 const [historyLoadingId,setHistoryLoadingId]=useState<string|null>(null);
 const [practiceLoadingId,setPracticeLoadingId]=useState<string|null>(null);
 const [selectedChallengeIds,setSelectedChallengeIds]=useState<string[]>([]);
 const [challengeLoading,setChallengeLoading]=useState(false);
 const [priorityById,setPriorityById]=useState<Record<string,VocabularyReviewPriorityItem>>({});
 const [view,setView]=useState<VocabularyView>("due");
 const [search,setSearch]=useState("");
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState<string|null>(null);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [meaningRevealed,setMeaningRevealed]=useState(false);
 const [hintRevealed,setHintRevealed]=useState(false);
 const [sessionTotal,setSessionTotal]=useState(0);
 const [reviewedInSession,setReviewedInSession]=useState(0);
 const operationInFlight=useRef(false);
 const loadGeneration=useRef(0);
 const load=useCallback(async()=>{
  const generation=beginRequestGeneration(loadGeneration);
  setLoading(true);setError("");
  setHistoryById({});setTransferReportById({});setHistoryOpenId(null);setHistoryLoadingId(null);setSelectedChallengeIds([]);
  try{
   const [due,collection,analytics,priority,evidence]=await Promise.all([
    getDueLearnerVocabulary(50),
    listLearnerVocabulary(),
    getLearnerVocabularyStats().catch(()=>null),
    getPriorityLearnerVocabulary(50).catch(()=>null),
    getLearnerVocabularyEvidence().catch(()=>null)
   ]);
   if(!isRequestGenerationCurrent(loadGeneration,generation))return;
   const priorityItems=priority?.items??[];
   const priorityMap=Object.fromEntries(priorityItems.map(item=>[item.id,item]));
   setPriorityById(priorityMap);
   const dueById=new Map(due.items.map(item=>[item.id,item]));
   const prioritised=priorityItems.flatMap(item=>{const dueItem=dueById.get(item.id);return dueItem?[dueItem]:[];});
   const prioritisedIds=new Set(prioritised.map(item=>item.id));
   const orderedDue=[...prioritised,...due.items.filter(item=>!prioritisedIds.has(item.id))];
   setLearningDirection(due.learning_direction);
   void getLearnerMe().then(learner=>{if(isRequestGenerationCurrent(loadGeneration,generation))setSpeechRate(learner.preferences?.gabroo_speech_rate??1);}).catch(()=>undefined);
   setItems(orderedDue);
   setSessionTotal(orderedDue.length);
   setReviewedInSession(0);
   setMeaningRevealed(false);
   setHintRevealed(false);
   setSavedItems(collection.items.filter(item=>item.status==="active"));
   setStats(analytics?.stats??null);
   setEvidenceById(Object.fromEntries((evidence?.items??[]).map(item=>[item.id,item])));
  }catch(reason){
   if(isRequestGenerationCurrent(loadGeneration,generation)&&!(reason instanceof AuthApiError&&[401,403].includes(reason.status??0)))setError(reason instanceof Error?reason.message:"Could not load your vocabulary.");
  }finally{if(isRequestGenerationCurrent(loadGeneration,generation))setLoading(false);}
 },[]);
 const screenFocused=useRef(false);
 useFocusEffect(useCallback(()=>{screenFocused.current=true;void load();return ()=>{screenFocused.current=false;invalidateRequestGeneration(loadGeneration);};},[load]));
 async function toggleHistory(item:LearnerVocabularyItem){
  if(historyOpenId===item.id){setHistoryOpenId(null);return;}
  setHistoryOpenId(item.id);
  if(historyById[item.id])return;
  const generation=loadGeneration.current;
  setHistoryLoadingId(item.id);
  try{
   const result=await getLearnerVocabularyHistory(item.id);
   if(!isRequestGenerationCurrent(loadGeneration,generation))return;
   setHistoryById(current=>({...current,[item.id]:result.timeline}));
   setTransferReportById(current=>({...current,[item.id]:result.transfer_report}));
  }catch(reason){
   if(isRequestGenerationCurrent(loadGeneration,generation))setNotice(reason instanceof Error?reason.message:"Could not load this word's learning history.");
  }finally{setHistoryLoadingId(current=>current===item.id?null:current);}
 }
 function toggleChallengeWord(itemId:string){
  setSelectedChallengeIds(current=>current.includes(itemId)?current.filter(id=>id!==itemId):current.length<3?[...current,itemId]:current);
 }
 async function startMultiWordChallenge(){
  if(loading||error||challengeLoading||selectedChallengeIds.length<2)return;
  const selected=selectedChallengeIds.map(id=>savedItems.find(item=>item.id===id)).filter((item):item is LearnerVocabularyItem=>!!item);
  if(selected.length<2){setNotice("Choose at least two saved words.");return;}
  setChallengeLoading(true);setNotice("");
  try{
   const words=await Promise.all(selected.map(async item=>{
    const history=await getLearnerVocabularyHistory(item.id);
    const report=transferReportById[item.id]??history.transfer_report;
    const priorChallengeIds=new Set(history.timeline.filter(event=>event.type==="challenge_selection"&&event.conversation_id).map(event=>event.conversation_id as string));
    const priorChallengeUsageCount=history.timeline.filter(event=>event.type==="detected_usage"&&event.conversation_id&&priorChallengeIds.has(event.conversation_id)).length;
    return {
     term:item.source_term,meaning:item.target_term,example:item.example??undefined,
     recurringFocus:(["meaning_fit","grammar","context_naturalness"] as const).filter(dimension=>report.dimensions[dimension].recurring_focus),
     priorChallengeCount:priorChallengeIds.size,
     priorChallengeUsageCount
    };
   }));
   const prompt=createVocabularyConversationChallengePrompt({direction:learningDirection,words});
   if(!prompt)throw new Error("Could not prepare a challenge from these words.");
   router.push({pathname:"/gabroo",params:{vocabularyChallengePrompt:prompt,vocabularyChallengeItemIds:selected.map(item=>item.id).join(",")}});
  }catch(reason){
   setNotice(reason instanceof Error?reason.message:"Could not prepare the conversation challenge. Please try again.");
  }finally{setChallengeLoading(false);}
 }
 async function startAdaptivePractice(item:LearnerVocabularyItem){
  if(loading||error||practiceLoadingId)return;
  setPracticeLoadingId(item.id);setNotice("");
  try{
   const report=transferReportById[item.id]??(await getLearnerVocabularyHistory(item.id)).transfer_report;
   const focus=(["meaning_fit","grammar","context_naturalness"] as const).filter(dimension=>report.dimensions[dimension].recurring_focus);
   setTransferReportById(current=>({...current,[item.id]:report}));
   router.push({pathname:"/gabroo",params:{
    vocabularyTerm:item.source_term,vocabularyMeaning:item.target_term,
    vocabularyDirection:learningDirection,
    ...(item.example?{vocabularyExample:item.example}:{}),
    ...(priorityById[item.id]?{vocabularyRating:priorityById[item.id].latest_rating??"",vocabularySignal:priorityById[item.id].recall_signal}:{}),
    ...(focus.length?{vocabularyFocus:focus.join(",")}:{})
   }});
  }catch(reason){
   setNotice(reason instanceof Error?reason.message:"Could not prepare adaptive practice. Please try again.");
  }finally{setPracticeLoadingId(null);}
 }
 async function review(item:LearnerVocabularyItem,rating:"again"|"hard"|"good"|"easy"){
  if(loading||error||operationInFlight.current)return;
  operationInFlight.current=true;const generation=loadGeneration.current;setBusy(item.id);setError("");setNotice("");
  try{
   const result=await reviewLearnerVocabulary(item.id,rating);
   if(!isRequestGenerationCurrent(loadGeneration,generation))return;
   setItems(current=>current.filter(value=>value.id!==item.id));
   setReviewedInSession(current=>current+1);
   setMeaningRevealed(false);
   setHintRevealed(false);
   setPriorityById(current=>{const next={...current};delete next[item.id];return next;});
   setSavedItems(current=>current.map(value=>value.id===item.id?{...value,...result.item}:value));
   setNotice(`Saved. You'll see “${item.source_term}” again ${formatVocabularyNextReview(result.review.next_due_at)}.`);
   void getLearnerVocabularyStats().then(value=>{if(isRequestGenerationCurrent(loadGeneration,generation))setStats(value.stats);}).catch(()=>undefined);
   void getLearnerVocabularyEvidence().then(value=>{if(isRequestGenerationCurrent(loadGeneration,generation))setEvidenceById(Object.fromEntries(value.items.map(item=>[item.id,item])));}).catch(()=>undefined);
  }catch(reason){if(isRequestGenerationCurrent(loadGeneration,generation))setError(reason instanceof Error?reason.message:"Could not save your review.");}
  finally{operationInFlight.current=false;setBusy(null);if(screenFocused.current&&!isRequestGenerationCurrent(loadGeneration,generation))void load();}
 }
 async function archive(item:LearnerVocabularyItem){
  if(loading||error||operationInFlight.current)return;
  operationInFlight.current=true;const generation=loadGeneration.current;setBusy(item.id);setError("");setNotice("");
  try{
   await archiveLearnerVocabulary(item.id);
   if(!isRequestGenerationCurrent(loadGeneration,generation))return;
   const wasDueInSession=items.some(value=>value.id===item.id);
   setSavedItems(current=>current.filter(value=>value.id!==item.id));
   setItems(current=>current.filter(value=>value.id!==item.id));
   if(wasDueInSession){
    setSessionTotal(current=>Math.max(0,current-1));
    if(currentDueItem?.id===item.id){setMeaningRevealed(false);setHintRevealed(false);}
   }
   setNotice(`“${item.source_term}” was removed from your active vocabulary.`);
   void getLearnerVocabularyStats().then(value=>{if(isRequestGenerationCurrent(loadGeneration,generation))setStats(value.stats);}).catch(()=>undefined);
  }catch(reason){if(isRequestGenerationCurrent(loadGeneration,generation))setError(reason instanceof Error?reason.message:"Could not archive this word.");}
  finally{operationInFlight.current=false;setBusy(null);if(screenFocused.current&&!isRequestGenerationCurrent(loadGeneration,generation))void load();}
 }
 const currentDueItem=items[0]??null;
 const {sourceLanguage:sourceSpeechLanguage,targetLanguage:targetSpeechLanguage}=getVocabularySpeechLocales(learningDirection);
 const speakVocabulary=(text:string,language:string)=>{void playLessonSpeech(Speech,text,{language,rate:speechRate});};
 const listenControl=(text:string,language:string,label:string)=><Pressable accessibilityRole="button" accessibilityLabel={"Listen to "+label} accessibilityHint="Plays this word or sentence aloud in the selected language." onPress={()=>speakVocabulary(text,language)} style={s.listenButton}><Text style={s.listenButtonText}>▶ Listen</Text></Pressable>;
 const sessionProgressWidth=`${sessionTotal>0?Math.min(100,Math.round(reviewedInSession/sessionTotal*100)):0}%` as `${number}%`;
 const visible=view==="due"?(currentDueItem?[currentDueItem]:[]):filterVocabularyItems(savedItems,search);
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.page}>
  <View style={s.header}><Link href="/progress" style={s.back}>‹ Your progress</Link><BrandMark size={42}/><Text style={s.title}>My vocabulary</Text><Text style={s.subtitle}>Keep useful words close and make them part of everyday speech.</Text><Pressable accessibilityRole="button" accessibilityLabel="Stop vocabulary audio" onPress={()=>{void cancelLessonSpeech(Speech);}} style={s.stopAudio}><Text style={s.stopAudioText}>■ Stop audio</Text></Pressable></View>
  {stats?<SurfaceCard soft><Eyebrow>YOUR LAST 7 DAYS</Eyebrow><View style={s.statsGrid}>
   <View style={s.stat}><Text style={s.statValue}>{stats.active_items}</Text><Text style={s.statLabel}>Active words</Text></View>
   <View style={s.stat}><Text style={s.statValue}>{stats.due_items}</Text><Text style={s.statLabel}>Due now</Text></View>
   <View style={s.stat}><Text style={s.statValue}>{stats.reviewed_last_7_days}</Text><Text style={s.statLabel}>Reviews</Text></View>
   <View style={s.stat}><Text style={s.statValue}>{stats.practice_days_last_7_days}/7</Text><Text style={s.statLabel}>Days practiced</Text></View>
   <View style={s.stat}><Text style={s.statValue}>{stats.conversation_uses_total}</Text><Text style={s.statLabel}>Used in Gabroo chats</Text></View>
  </View><Text style={s.body}>{stats.reviewed_last_7_days?Math.round(stats.positive_ratings_last_7_days/stats.reviewed_last_7_days*100)+"% positive review ratings · "+stats.again_ratings_last_7_days+" marked Again":"Your review activity will appear here after your first vocabulary review."}</Text><Text style={s.priorityDisclaimer}>{stats.conversation_uses_last_7_days} saved-word uses detected in Gabroo chats in the last 7 days. A use is counted when your message contains a saved target-language word or phrase; it is a practice signal, not proof of understanding.</Text></SurfaceCard>:null}
  <View style={s.tabs}>
   <Pressable accessibilityRole="tab" accessibilityState={{selected:view==="due"}} onPress={()=>{setView("due");setMeaningRevealed(false);setHintRevealed(false);}} style={[s.tab,view==="due"&&s.tabActive]}><Text style={[s.tabText,view==="due"&&s.tabTextActive]}>Due now · {items.length}</Text></Pressable>
   <Pressable accessibilityRole="tab" accessibilityState={{selected:view==="saved"}} onPress={()=>setView("saved")} style={[s.tab,view==="saved"&&s.tabActive]}><Text style={[s.tabText,view==="saved"&&s.tabTextActive]}>Saved · {savedItems.length}</Text></Pressable>
  </View>
  {view==="saved"?<View style={s.searchWrap}>
   <TextInput accessibilityLabel="Search saved vocabulary" placeholder="Search words, meanings or examples" placeholderTextColor={colors.textMuted} value={search} onChangeText={setSearch} autoCapitalize="none" returnKeyType="search" style={s.searchInput}/>
   {search.length>0?<Pressable accessibilityRole="button" accessibilityLabel="Clear vocabulary search" onPress={()=>setSearch("")} style={s.clearSearch}><Text style={s.clearSearchText}>Clear</Text></Pressable>:null}
  </View>:null}
  {view==="saved"?<SurfaceCard soft><Text style={s.guidanceTitle}>Multi-word conversation</Text><Text style={s.guidanceBody}>Select two or three saved words to build a natural Gabroo role-play.</Text><Text style={s.guidanceBody}>{selectedChallengeIds.length} of 3 selected</Text><Pressable accessibilityRole="button" disabled={selectedChallengeIds.length<2||challengeLoading||loading} onPress={()=>void startMultiWordChallenge()} style={[s.challengeButton,(selectedChallengeIds.length<2||challengeLoading)&&s.challengeDisabled]}><Text style={s.challengeButtonText}>{challengeLoading?"Preparing role-play…":"Start conversation challenge →"}</Text></Pressable></SurfaceCard>:null}
  <SurfaceCard soft><Eyebrow>{view==="due"?"SPACED REPETITION":"YOUR WORD COLLECTION"}</Eyebrow><Text style={s.summary}>{view==="due"?items.length:savedItems.length} {view==="due"?(items.length===1?"word":"words"):(savedItems.length===1?"saved word":"saved words")}</Text><Text style={s.body}>{view==="due"?"Try to recall the meaning before revealing it. Then rate how well you remembered.":"Words saved from lessons stay here. Review a due word or archive words you no longer need."}</Text>{view==="due"&&sessionTotal>0?<><Text style={s.sessionCount}>{items.length>0?"WORD "+(reviewedInSession+1)+" OF "+sessionTotal:"SESSION COMPLETE"} · {reviewedInSession} REVIEWED</Text><View accessibilityRole="progressbar" accessibilityLabel="Vocabulary review session progress" accessibilityValue={{min:0,max:sessionTotal,now:Math.min(reviewedInSession,sessionTotal)}} style={s.progressTrack}><View style={[s.progressFill,{width:sessionProgressWidth}]}/></View></>:null}{view==="due"?<Text style={s.priorityDisclaimer}>Priority uses your review ratings and timing as guidance; it is not an independent memory test or proof of mastery.</Text>:null}</SurfaceCard>
  {loading?<View style={s.loading}><ActivityIndicator color={colors.primary}/><Text style={s.body}>Loading your vocabulary…</Text></View>:visible.length?visible.map(item=><SurfaceCard key={item.id}>
   {view==="saved"?<Pressable accessibilityRole="checkbox" accessibilityState={{checked:selectedChallengeIds.includes(item.id)}} onPress={()=>toggleChallengeWord(item.id)} style={[s.selectWordButton,selectedChallengeIds.includes(item.id)&&s.selectWordSelected]}><Text style={[s.selectWordText,selectedChallengeIds.includes(item.id)&&s.selectWordTextSelected]}>{selectedChallengeIds.includes(item.id)?"✓ Selected":"＋ Add to challenge"}</Text></Pressable>:null}
   <Text style={s.cueLabel}>{vocabularyCueLabels(learningDirection).source}</Text><View style={s.termRow}><View style={s.phraseLine}><Text style={s.term}>{item.source_term}</Text>{listenControl(item.source_term,sourceSpeechLanguage,item.source_term)}</View>{view==="due"&&priorityById[item.id]?<View style={s.priorityPill}><Text style={s.priorityText}>PRIORITY {priorityById[item.id].priority}</Text></View>:null}</View>{view==="due"?<><Pressable accessibilityRole="button" accessibilityLabel={meaningRevealed?"Hide meaning":"Reveal meaning"} accessibilityState={{expanded:meaningRevealed}} onPress={()=>setMeaningRevealed(value=>!value)} style={s.revealButton}><Text style={s.revealButtonText}>{meaningRevealed?"Hide meaning":"Reveal meaning"}</Text></Pressable>{item.example&&!meaningRevealed?<><Pressable accessibilityRole="button" accessibilityLabel={hintRevealed?"Hide example hint":"Show example hint"} accessibilityState={{expanded:hintRevealed}} onPress={()=>setHintRevealed(value=>!value)} style={s.hintButton}><Text style={s.hintButtonText}>{hintRevealed?"Hide example hint":"Show example hint"}</Text></Pressable>{hintRevealed?<View style={s.phraseLine}><Text style={s.example}>{item.example}</Text>{listenControl(item.example,targetSpeechLanguage,"example hint")}</View>:null}</>:null}{meaningRevealed?<><Text style={s.answerLabel}>{vocabularyCueLabels(learningDirection).target}</Text><View style={s.phraseLine}><Text style={s.meaning}>{item.target_term}</Text>{listenControl(item.target_term,targetSpeechLanguage,item.target_term)}</View>{item.example?<View style={s.phraseLine}><Text style={s.example}>{item.example}</Text>{listenControl(item.example,targetSpeechLanguage,item.example)}</View>:null}</>:null}</>:<><Text style={s.answerLabel}>{vocabularyCueLabels(learningDirection).target}</Text><View style={s.phraseLine}><Text style={s.meaning}>{item.target_term}</Text>{listenControl(item.target_term,targetSpeechLanguage,item.target_term)}</View>{item.example?<View style={s.phraseLine}><Text style={s.example}>{item.example}</Text>{listenControl(item.example,targetSpeechLanguage,item.example)}</View>:null}</>}
   {view==="due"&&priorityById[item.id]?<View style={s.guidance}><Text style={s.guidanceTitle}>{priorityById[item.id].action==="revisit_with_hint"?"Start with a small hint":priorityById[item.id].action==="practise_with_context"?"Practise in a new context":priorityById[item.id].action==="recall_without_hint"?"Try recalling it first":"Build a recall baseline"}</Text><Text style={s.guidanceBody}>{priorityById[item.id].recall_signal==="needs_revisit"?"Your last rating was Again, so this word is placed first for a supportive revisit.":priorityById[item.id].recall_signal==="effortful_recall"?"You marked this Hard after its previous interval; a little contextual practice may help.":priorityById[item.id].recall_signal==="recalled_after_interval"?"Your rating suggests you recalled this after the previous interval. Try it without a hint.":priorityById[item.id].recall_signal==="early_practice"?"This was reviewed before its previous interval. Keep recall practice light.":"There is not enough review history yet, so this item helps establish a baseline."}</Text></View>:null}
   {view==="saved"&&evidenceById[item.id]?<View style={s.guidance}>
    <Text style={s.guidanceTitle}>Learning evidence · not a mastery score</Text>
    <Text style={s.guidanceBody}>{evidenceById[item.id].evidence.learner_self_ratings.review_count} self-rating review(s) · Again {evidenceById[item.id].evidence.learner_self_ratings.ratings.again} · Hard {evidenceById[item.id].evidence.learner_self_ratings.ratings.hard} · Good {evidenceById[item.id].evidence.learner_self_ratings.ratings.good} · Easy {evidenceById[item.id].evidence.learner_self_ratings.ratings.easy}</Text>
    <Text style={s.guidanceBody}>{evidenceById[item.id].evidence.detected_usage.total} detected chat use(s) · {evidenceById[item.id].evidence.detected_usage.sentence_context_attempts} sentence-context attempt(s) · {evidenceById[item.id].evidence.detected_usage.conversation_count} conversation(s)</Text>
    {evidenceById[item.id].evidence.contextual_feedback.recorded_count>0?<>
     <Text style={s.guidanceBody}>Gabroo feedback · {evidenceById[item.id].evidence.contextual_feedback.recorded_count} structured model note(s)</Text>
     <Text style={s.guidanceBody}>Latest review — meaning: {evidenceById[item.id].evidence.contextual_feedback.latest_dimensions.meaning_fit??"—"} · grammar: {evidenceById[item.id].evidence.contextual_feedback.latest_dimensions.grammar??"—"} · context: {evidenceById[item.id].evidence.contextual_feedback.latest_dimensions.context_naturalness??"—"}</Text>
     {evidenceById[item.id].evidence.contextual_feedback.latest_feedback?<Text style={s.body}>{evidenceById[item.id].evidence.contextual_feedback.latest_feedback}</Text>:null}
    </>:<Text style={s.guidanceBody}>No structured Gabroo feedback recorded yet.</Text>}
    <Text style={s.priorityDisclaimer}>Gabroo-generated coaching notes are model feedback, not independently verified assessment or proof of mastery.</Text>
    <Pressable accessibilityRole="button" onPress={()=>void toggleHistory(item)} style={s.historyToggle}>
     <Text style={s.historyToggleText}>{historyOpenId===item.id?"Hide learning timeline":historyLoadingId===item.id?"Loading timeline…":"View learning timeline"}</Text>
    </Pressable>
    {historyOpenId===item.id?<View style={s.timeline}>
     {transferReportById[item.id]?<View style={s.transferReport}>
      <Text style={s.timelineTitle}>Cross-conversation coaching summary</Text>
      {transferReportById[item.id].status==="available"?<>
       <Text style={s.guidanceBody}>Latest feedback sample (up to 30) · {transferReportById[item.id].feedback_events} across {transferReportById[item.id].distinct_conversations} conversation(s)</Text>
       {(["meaning_fit","grammar","context_naturalness"] as const).map((dimension)=><View key={dimension} style={s.transferDimension}>
        <Text style={s.timelineTitle}>{dimension==="meaning_fit"?"Meaning fit":dimension==="grammar"?"Grammar":"Context naturalness"}</Text>
        <Text style={s.guidanceBody}>Appropriate: {transferReportById[item.id].dimensions[dimension].appropriate_events} · Needs work: {transferReportById[item.id].dimensions[dimension].needs_work_events} · Unclear: {transferReportById[item.id].dimensions[dimension].unclear_events}</Text>
        {transferReportById[item.id].dimensions[dimension].recurring_focus?<Text style={s.transferFocus}>Repeated coaching focus across {transferReportById[item.id].dimensions[dimension].conversations_with_needs_work} conversations</Text>:null}
       </View>)}
      </>:<Text style={s.guidanceBody}>Not enough structured Gabroo feedback to summarize across conversations yet.</Text>}
      <Text style={s.timelineNote}>This summary describes AI-generated coaching notes, not verified progress or a confirmed skill gap.</Text>
     </View>:null}

     {(historyById[item.id]??[]).length===0&&historyLoadingId!==item.id?<Text style={s.guidanceBody}>No learning events recorded for this word yet.</Text>:null}
     {(historyById[item.id]??[]).map(event=><View key={event.id} style={s.timelineEvent}>
      <Text style={s.timelineTitle}>{event.type==="self_rating"?"Review · "+event.rating:event.type==="detected_usage"?"Chat use · "+(event.usage_kind==="sentence_attempt"?"sentence attempt":"mention"):event.type==="challenge_selection"?"Multi-word challenge selected":"Gabroo feedback"}</Text>
      <Text style={s.timelineDate}>{new Date(event.occurred_at).toLocaleString()}</Text>
      {event.dimensions?<Text style={s.guidanceBody}>Meaning: {event.dimensions.meaning_fit} · Grammar: {event.dimensions.grammar} · Context: {event.dimensions.context_naturalness}</Text>:null}
      {event.feedback?<Text style={s.body}>{event.feedback}</Text>:null}
      <Text style={s.timelineNote}>{event.evidence_note}</Text>
     </View>)}
     {(historyById[item.id]??[]).length===50?<Text style={s.timelineNote}>Showing the latest 50 events.</Text>:null}
    </View>:null}
   </View>:null}
   <Text style={s.meta}>{item.repetitions} successful review(s) · {item.lapses} lapse(s) · {item.interval_days}-day interval{view==="saved"?" · "+formatVocabularyUsageContext(item.conversation_use_count,item.conversation_context_count)+" · "+formatVocabularySentenceAttempts(item.sentence_context_use_count):""}</Text>
   {(view==="saved"||meaningRevealed)?<Link href={{pathname:"/gabroo",params:{vocabularyTerm:item.source_term,vocabularyMeaning:item.target_term,vocabularyDirection:learningDirection,...(item.example?{vocabularyExample:item.example}:{}),...(priorityById[item.id]?{vocabularyRating:priorityById[item.id].latest_rating??"",vocabularySignal:priorityById[item.id].recall_signal}:{})}}} style={s.practiceLink}>Practise this word with Gabroo →</Link>:null}
   {(view==="saved"||meaningRevealed)?<Pressable accessibilityRole="button" disabled={practiceLoadingId!==null||loading} onPress={()=>void startAdaptivePractice(item)} style={s.adaptivePractice}>
    <Text style={s.practiceLink}>{practiceLoadingId===item.id?"Preparing practice…":"Try an adaptive practice with Gabroo →"}</Text>
   </Pressable>:null}
   {view==="due"?(meaningRevealed?<><Text style={s.rateHeading}>How well did you remember?</Text><View style={s.ratings}>{ratings.map(rating=><Pressable key={rating.id} accessibilityRole="button" disabled={busy!==null||loading||!!error} onPress={()=>void review(item,rating.id)} style={[s.rating,busy===item.id&&s.ratingBusy]}><Text style={s.ratingText}>{busy===item.id?"…":rating.label}</Text></Pressable>)}</View></>:<Text style={s.ratePrompt}>Reveal the meaning after you have tried to recall it. Then choose a rating.</Text>):<Pressable accessibilityRole="button" disabled={busy!==null||loading||!!error} onPress={()=>void archive(item)} style={s.archive}><Text style={s.archiveText}>{busy===item.id?"Archiving…":"Archive word"}</Text></Pressable>}
  </SurfaceCard>):<SurfaceCard soft><Text style={s.emptyTitle}>{view==="due"?(reviewedInSession>0?"Session complete!":"You're all caught up!"):search.trim()?"No matching words":"Your collection is empty"}</Text><Text style={s.body}>{view==="due"?(reviewedInSession>0?"Nice work. You have completed this review session. Your next due words will appear here when ready.":"Saved words will appear here when their next review is due. You can add words from your lessons."):search.trim()?"Try another word, meaning or example.":"Save useful words while learning a lesson and they will appear here for later practice."}</Text>{view==="due"||!search.trim()?<Link href="/learn" style={s.action}>Explore lessons →</Link>:null}{view==="due"&&savedItems.length>0?<Pressable accessibilityRole="button" onPress={()=>{setView("saved");setSearch("");}} style={s.savedPracticeAction}><Text style={s.action}>Practise saved words →</Text></Pressable>:null}</SurfaceCard>}
  {notice?<Text accessibilityLiveRegion="polite" style={s.notice}>{notice}</Text>:null}{error?<View style={s.error}><Text style={s.errorText}>{error}</Text><Pressable onPress={()=>void load()}><Text style={s.action}>Try again</Text></Pressable></View>:null}
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.background},sessionCount:{fontSize:10,fontWeight:"900",letterSpacing:1,color:colors.primary,marginTop:8},progressTrack:{height:6,borderRadius:radius.pill,backgroundColor:colors.border,overflow:"hidden",marginTop:8},progressFill:{height:6,borderRadius:radius.pill,backgroundColor:colors.primary},stopAudio:{alignSelf:"center",paddingVertical:7,paddingHorizontal:11,borderRadius:radius.md,backgroundColor:colors.surfaceSoft,marginTop:3},stopAudioText:{fontSize:10,fontWeight:"900",color:colors.primaryStrong},listenButton:{alignSelf:"flex-start",paddingVertical:6,paddingHorizontal:9,borderRadius:radius.md,backgroundColor:colors.surfaceSoft},listenButtonText:{fontSize:10,fontWeight:"900",color:colors.primaryStrong},phraseLine:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8,marginTop:5},revealButton:{marginTop:12,paddingVertical:12,paddingHorizontal:14,borderRadius:radius.md,backgroundColor:colors.primary,alignItems:"center"},revealButtonText:{fontSize:12,fontWeight:"900",color:"#FFFFFF"},hintButton:{alignSelf:"flex-start",paddingVertical:9,paddingHorizontal:12,borderRadius:radius.md,backgroundColor:colors.surfaceSoft,marginTop:8},hintButtonText:{fontSize:11,fontWeight:"900",color:colors.primaryStrong},ratePrompt:{fontSize:11,lineHeight:17,color:colors.textMuted,marginTop:12},rateHeading:{fontSize:12,fontWeight:"900",color:colors.text,marginTop:14},termRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8},priorityPill:{paddingVertical:5,paddingHorizontal:8,borderRadius:radius.pill,backgroundColor:"#F1EAFE"},priorityText:{fontSize:9,fontWeight:"900",color:colors.primaryStrong},guidance:{marginTop:10,padding:10,borderRadius:radius.md,backgroundColor:colors.surfaceSoft,gap:4},guidanceTitle:{fontSize:11,fontWeight:"900",color:colors.primaryStrong},guidanceBody:{fontSize:10,lineHeight:16,color:colors.textMuted},historyToggle:{alignSelf:"flex-start",paddingVertical:8,paddingHorizontal:10,borderRadius:radius.md,backgroundColor:colors.surface,marginTop:7},historyToggleText:{fontSize:10,fontWeight:"900",color:colors.primaryStrong},timeline:{marginTop:8,gap:9},timelineEvent:{paddingLeft:10,borderLeftWidth:2,borderLeftColor:colors.primary,gap:2},timelineTitle:{fontSize:10,fontWeight:"900",color:colors.text},timelineDate:{fontSize:9,color:colors.textMuted},timelineNote:{fontSize:9,lineHeight:14,color:colors.textMuted,fontStyle:"italic"},transferReport:{padding:10,borderRadius:radius.md,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,gap:6,marginBottom:8},transferDimension:{gap:2,paddingTop:5},transferFocus:{fontSize:9,fontWeight:"900",color:colors.primaryStrong},priorityDisclaimer:{fontSize:10,lineHeight:15,color:colors.textMuted,marginTop:8,fontStyle:"italic"},page:{flexGrow:1,padding:space.xl,paddingBottom:36,gap:space.lg},header:{alignItems:"center",gap:7},back:{alignSelf:"flex-start",color:colors.primary,fontSize:13,fontWeight:"900",marginBottom:6},title:{fontSize:25,fontWeight:"900",color:colors.text},subtitle:{fontSize:12,color:colors.textMuted,textAlign:"center"},searchWrap:{flexDirection:"row",alignItems:"center",gap:8,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.md,paddingHorizontal:12},searchInput:{flex:1,minHeight:46,fontSize:12,color:colors.text},clearSearch:{paddingVertical:8,paddingHorizontal:5},clearSearchText:{fontSize:11,fontWeight:"900",color:colors.primary},statsGrid:{flexDirection:"row",flexWrap:"wrap",gap:8,marginTop:10},stat:{width:"47%",padding:10,borderRadius:radius.md,backgroundColor:colors.surface},statValue:{fontSize:20,fontWeight:"900",color:colors.primaryStrong},statLabel:{fontSize:10,fontWeight:"800",color:colors.textMuted,marginTop:3},tabs:{flexDirection:"row",gap:8},tab:{flex:1,alignItems:"center",paddingVertical:12,borderRadius:radius.md,backgroundColor:colors.surfaceSoft},tabActive:{backgroundColor:colors.primary},tabText:{fontSize:12,fontWeight:"800",color:colors.textMuted},tabTextActive:{color:"#FFFFFF"},summary:{fontSize:22,fontWeight:"900",color:colors.primaryStrong,marginTop:7},body:{fontSize:12,lineHeight:19,color:colors.textMuted,marginTop:7},loading:{padding:32,alignItems:"center",gap:10},cueLabel:{fontSize:9,fontWeight:"900",letterSpacing:1.1,color:colors.textMuted,marginTop:8},answerLabel:{fontSize:9,fontWeight:"900",letterSpacing:1.1,color:colors.secondary,marginTop:12},term:{fontSize:21,fontWeight:"900",color:colors.primaryStrong},meaning:{fontSize:16,fontWeight:"800",color:colors.text,marginTop:5},example:{fontSize:12,lineHeight:18,color:colors.textMuted,marginTop:9},meta:{fontSize:10,color:colors.textMuted,marginTop:10},ratings:{flexDirection:"row",gap:6,marginTop:14},rating:{flex:1,alignItems:"center",paddingVertical:10,borderRadius:radius.md,backgroundColor:colors.surfaceSoft},ratingBusy:{opacity:0.5},ratingText:{fontSize:11,fontWeight:"900",color:colors.primaryStrong},archive:{alignSelf:"flex-start",paddingVertical:9,paddingHorizontal:13,borderRadius:radius.md,backgroundColor:colors.surfaceSoft,marginTop:12},archiveText:{fontSize:11,fontWeight:"900",color:colors.danger},emptyTitle:{fontSize:18,fontWeight:"900",color:colors.primaryStrong},practiceLink:{alignSelf:"flex-start",fontSize:12,fontWeight:"900",color:colors.primary,marginTop:14},adaptivePractice:{alignSelf:"flex-start",marginTop:14},challengeButton:{alignSelf:"flex-start",marginTop:10,paddingVertical:11,paddingHorizontal:14,borderRadius:radius.md,backgroundColor:colors.primary},challengeDisabled:{opacity:0.45},challengeButtonText:{fontSize:11,fontWeight:"900",color:"#FFFFFF"},selectWordButton:{alignSelf:"flex-start",paddingVertical:7,paddingHorizontal:10,borderRadius:radius.md,backgroundColor:colors.surfaceSoft,marginBottom:7},selectWordSelected:{backgroundColor:colors.primary},selectWordText:{fontSize:10,fontWeight:"900",color:colors.primaryStrong},selectWordTextSelected:{color:"#FFFFFF"},action:{fontSize:12,fontWeight:"900",color:colors.primary,marginTop:12},savedPracticeAction:{alignSelf:"flex-start",paddingVertical:5},notice:{fontSize:12,color:colors.secondary,fontWeight:"800"},error:{padding:13,borderRadius:radius.md,backgroundColor:"#FCE8E6"},errorText:{fontSize:12,color:colors.danger}
});
