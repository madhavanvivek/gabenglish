import {useCallback,useEffect,useState} from "react";
import {ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {router} from "expo-router";
import {SafeAreaView} from "react-native-safe-area-context";
import {colors,radius,space} from "../src/theme";
import {BrandMark} from "../src/ui";
import {EducatorApiError,educatorHasSession,getEducatorIdentity,loginEducator,listSpeakingAttemptReviews,logoutEducator,submitSpeakingAttemptReview,type SpeakingAttemptReviewItem} from "../src/educator-api";

type ReviewFilter="pending"|"reviewed"|"revision_requested";
export default function EducatorReviewScreen(){
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [signedIn,setSignedIn]=useState(false);
 const [isSuperadmin,setIsSuperadmin]=useState(false);
 const [checking,setChecking]=useState(true);
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(false);
 const [filter,setFilter]=useState<ReviewFilter>("pending");
 const [items,setItems]=useState<SpeakingAttemptReviewItem[]>([]);
 const [feedback,setFeedback]=useState<Record<string,string>>({});
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 useEffect(()=>{
  let active=true;
  Promise.all([educatorHasSession(),getEducatorIdentity()]).then(([value,identity])=>{
   if(active){setSignedIn(value);setIsSuperadmin(Boolean(identity?.roles.includes("superadmin")));}
  }).catch(()=>{if(active)setSignedIn(false);})
   .finally(()=>{if(active)setChecking(false);});
  return()=>{active=false;};
 },[]);
 const load=useCallback(async()=>{
  setLoading(true);setError("");
  try{const result=await listSpeakingAttemptReviews(filter);setItems(result.items);}
  catch(reason){setError(reason instanceof Error?reason.message:"Could not load speaking attempts.");if(reason instanceof EducatorApiError&&reason.status===401)setSignedIn(false);}
  finally{setLoading(false);}
 },[filter]);
 useEffect(()=>{if(signedIn)void load();},[signedIn,load]);
 const signIn=async()=>{
  if(busy||!email.trim()||!password)return;
  setBusy(true);setError("");setNotice("");
  try{await loginEducator(email.trim(),password);setPassword("");setSignedIn(true);setNotice("You are signed in to the educator review workspace.");}
  catch(reason){setError(reason instanceof Error?reason.message:"Could not sign in.");}
  finally{setBusy(false);}
 };
 const review=async(item:SpeakingAttemptReviewItem,decision:"reviewed"|"revision_requested")=>{
  const note=feedback[item.attempt_id]?.trim()??"";
  if(busy||(decision==="revision_requested"&&!note))return;
  setBusy(true);setError("");setNotice("");
  try{
   await submitSpeakingAttemptReview(item.attempt_id,{decision,...(note?{feedback:note}:{})});
   setFeedback(current=>({...current,[item.attempt_id]:""}));
   setNotice(decision==="reviewed"?"Speaking attempt marked as reviewed.":"Revision feedback sent to the learner.");
   await load();
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not save the review.");}
  finally{setBusy(false);}
 };
 const signOut=async()=>{
  setBusy(true);setError("");setNotice("");
  try{await logoutEducator();setSignedIn(false);setItems([]);setNotice("You have signed out of educator review.");}
  catch(reason){setError(reason instanceof Error?reason.message:"Could not sign out.");}
  finally{setBusy(false);}
 };
 if(checking)return <SafeAreaView style={s.safe}><View style={s.center}><ActivityIndicator color={colors.primary}/><Text style={s.muted}>Checking educator session…</Text></View></SafeAreaView>;
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
  <View style={s.header}><BrandMark size={44}/><Text style={s.brand}>Educator review</Text><Text style={s.subtitle}>Gabenglish · Speaking practice</Text></View>
  {!signedIn?<View style={s.card}>
   <Text style={s.eyebrow}>EDUCATOR ACCESS</Text><Text style={s.heading}>Sign in to review speaking attempts</Text>
   <TextInput value={email} onChangeText={setEmail} placeholder="Educator email" autoCapitalize="none" keyboardType="email-address" autoComplete="email" style={s.input}/>
   <TextInput value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry autoComplete="password" style={s.input}/>
   <Pressable accessibilityRole="button" disabled={busy||!email.trim()||!password} onPress={()=>void signIn()} style={[s.primary,(busy||!email.trim()||!password)&&s.disabled]}>{busy?<ActivityIndicator color="#fff"/>:<Text style={s.primaryText}>Sign in</Text>}</Pressable>
   <Text style={s.muted}>Only accounts assigned the educator or superadmin role can access learner transcripts.</Text>
  </View>:<>
   <View style={s.row}><View><Text style={s.eyebrow}>REVIEW WORKSPACE</Text><Text style={s.heading}>Learner speaking attempts</Text></View><Pressable accessibilityRole="button" onPress={()=>void signOut()} disabled={busy}><Text style={s.link}>Sign out</Text></Pressable></View>{isSuperadmin?<Pressable accessibilityRole="button" onPress={()=>router.push("/superadmin/educator-assignments" as never)} style={s.refresh}><Text style={s.link}>Manage educator assignments →</Text></Pressable>:null}
   <View style={s.filters}>{(["pending","reviewed","revision_requested"] as ReviewFilter[]).map(value=><Pressable key={value} accessibilityRole="button" accessibilityState={{selected:filter===value}} onPress={()=>setFilter(value)} style={[s.filter,filter===value&&s.filterSelected]}><Text style={[s.filterText,filter===value&&s.filterTextSelected]}>{value==="revision_requested"?"Revision requested":value[0]!.toUpperCase()+value.slice(1)}</Text></Pressable>)}</View>
   {loading?<View style={s.center}><ActivityIndicator color={colors.primary}/><Text style={s.muted}>Loading learner attempts…</Text></View>:items.length===0?<View style={s.card}><Text style={s.heading}>No attempts in this view</Text><Text style={s.muted}>No learner attempts are assigned to this educator in this view. Ask a superadmin to create or restore an educator-to-learner assignment.</Text></View>:items.map(item=><View key={item.attempt_id} style={s.card}>
    <View style={s.row}><Text style={s.eyebrow}>{item.course_code} · VERSION {item.version_number}</Text><Text style={s.status}>{item.review_status.replace("_"," ")}</Text></View>
    <Text style={s.heading}>{item.lesson_title}</Text>
    <Text style={s.muted}>{item.learner_display_name||"Learner"} · {new Date(item.submitted_at).toLocaleString()}</Text>
    <View style={s.transcript}><Text style={s.eyebrow}>LEARNER TRANSCRIPT</Text><Text style={s.transcriptText}>{item.response_text}</Text></View>
    <Text style={s.eyebrow}>OBSERVABLE EVIDENCE</Text><View style={s.tags}>{item.evidence_tags.map(tag=><Text key={tag} style={s.tag}>{tag.replace(/_/g," ")}</Text>)}</View>
    {item.review_feedback?<View style={s.feedback}><Text style={s.eyebrow}>PREVIOUS FEEDBACK</Text><Text style={s.muted}>{item.review_feedback}</Text></View>:null}
    {item.review_status==="pending"?<>
     <TextInput multiline value={feedback[item.attempt_id]??""} onChangeText={value=>setFeedback(current=>({...current,[item.attempt_id]:value.slice(0,2000)}))} placeholder="Optional feedback. Required if requesting another attempt." style={s.feedbackInput}/>
     <View style={s.actions}>
      <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void review(item,"reviewed")} style={[s.primary,s.action]}><Text style={s.primaryText}>Mark reviewed</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={busy||!(feedback[item.attempt_id]?.trim())} onPress={()=>void review(item,"revision_requested")} style={[s.secondary,s.action,(busy||!(feedback[item.attempt_id]?.trim()))&&s.disabled]}><Text style={s.secondaryText}>Request revision</Text></Pressable>
     </View>
    </>:<Text style={s.muted}>Reviewed by {item.reviewer_email||"educator"}{item.reviewed_at?" · "+new Date(item.reviewed_at).toLocaleDateString():""}</Text>}
   </View>)}
   <Pressable accessibilityRole="button" disabled={loading} onPress={()=>void load()} style={s.refresh}><Text style={s.link}>{loading?"Refreshing…":"Refresh queue ↻"}</Text></Pressable>
   <Text style={s.disclaimer}>Review the learner’s observable speaking evidence and give practical feedback. This review does not automatically award scores, mastery, certificates or lesson progress.</Text>
  </>}
  {error?<Text style={s.error}>{error}</Text>:null}{notice?<Text style={s.notice}>{notice}</Text>:null}
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.background},page:{flexGrow:1,padding:space.xl,paddingBottom:40,gap:space.lg},
 header:{alignItems:"center",gap:5,marginBottom:8},brand:{fontSize:23,fontWeight:"900",color:colors.primaryStrong},subtitle:{fontSize:11,color:colors.textMuted},
 card:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.lg,padding:space.lg,gap:10},
 eyebrow:{fontSize:9,fontWeight:"900",letterSpacing:1,color:colors.textMuted},heading:{fontSize:17,fontWeight:"900",color:colors.primaryStrong},muted:{fontSize:12,lineHeight:18,color:colors.textMuted},
 input:{borderWidth:1,borderColor:colors.border,borderRadius:radius.md,padding:12,color:colors.text,backgroundColor:colors.surfaceSoft},
 primary:{minHeight:44,borderRadius:radius.md,backgroundColor:colors.primary,alignItems:"center",justifyContent:"center",paddingHorizontal:14,paddingVertical:10},
 primaryText:{fontSize:12,fontWeight:"900",color:"#FFFFFF"},secondary:{minHeight:44,borderRadius:radius.md,borderWidth:1,borderColor:colors.primary,alignItems:"center",justifyContent:"center",paddingHorizontal:14,paddingVertical:10},
 secondaryText:{fontSize:12,fontWeight:"900",color:colors.primary},disabled:{opacity:0.45},center:{alignItems:"center",justifyContent:"center",padding:24,gap:10},
 row:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:10},link:{fontSize:12,fontWeight:"900",color:colors.primary},
 filters:{flexDirection:"row",flexWrap:"wrap",gap:7},filter:{paddingVertical:8,paddingHorizontal:11,borderWidth:1,borderColor:colors.border,borderRadius:radius.md},filterSelected:{backgroundColor:colors.primary,borderColor:colors.primary},
 filterText:{fontSize:10,fontWeight:"800",color:colors.text},filterTextSelected:{color:"#FFFFFF"},status:{fontSize:9,fontWeight:"900",color:colors.textMuted,textTransform:"uppercase"},
 transcript:{padding:12,borderRadius:radius.md,backgroundColor:colors.surfaceSoft,gap:7},transcriptText:{fontSize:14,lineHeight:21,color:colors.text},
 tags:{flexDirection:"row",flexWrap:"wrap",gap:6},tag:{fontSize:10,fontWeight:"700",color:colors.primaryStrong,backgroundColor:colors.surfaceSoft,borderRadius:10,paddingHorizontal:9,paddingVertical:6},
 feedback:{padding:10,borderRadius:radius.md,backgroundColor:colors.surfaceSoft,gap:5},feedbackInput:{minHeight:78,borderWidth:1,borderColor:colors.border,borderRadius:radius.md,padding:11,textAlignVertical:"top",color:colors.text},
 actions:{flexDirection:"row",gap:8,flexWrap:"wrap"},action:{flex:1},refresh:{alignSelf:"center",padding:10},disclaimer:{fontSize:10,lineHeight:16,color:colors.textMuted},error:{fontSize:12,color:colors.danger},notice:{fontSize:12,color:colors.success}
});
