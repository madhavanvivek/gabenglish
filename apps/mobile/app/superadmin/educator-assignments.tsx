import {useCallback,useEffect,useState} from "react";
import {ActivityIndicator,Alert,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {router} from "expo-router";
import {colors,radius,space} from "../../src/theme";
import {BrandMark} from "../../src/ui";
import {EducatorApiError,createEducatorAssignment,getEducatorAssignmentOptions,getEducatorIdentity,listEducatorAssignments,loginEducator,logoutEducator,revokeEducatorAssignment,type EducatorAssignment,type EducatorAssignmentOptions} from "../../src/educator-api";

export default function EducatorAssignmentManagementScreen(){
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [signedIn,setSignedIn]=useState(false);
 const [checking,setChecking]=useState(true);
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(false);
 const [search,setSearch]=useState("");
 const [appliedSearch,setAppliedSearch]=useState("");
 const [options,setOptions]=useState<EducatorAssignmentOptions|null>(null);
 const [assignments,setAssignments]=useState<EducatorAssignment[]>([]);
 const [educatorId,setEducatorId]=useState("");
 const [learnerId,setLearnerId]=useState("");
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 useEffect(()=>{
  let active=true;
  getEducatorIdentity().then(identity=>{
   if(!active)return;
   if(identity?.roles.includes("superadmin"))setSignedIn(true);
   else if(identity)setError("This account does not have superadmin permission.");
  }).catch(()=>{if(active)setError("Could not verify the administrator session.");})
   .finally(()=>{if(active)setChecking(false);});
  return()=>{active=false;};
 },[]);
 const refresh=useCallback(async()=>{
  setLoading(true);setError("");
  try{
   const [directory,current]=await Promise.all([getEducatorAssignmentOptions(appliedSearch),listEducatorAssignments()]);
   setOptions(directory);setAssignments(current.assignments);
  }catch(reason){
   setError(reason instanceof Error?reason.message:"Could not load educator assignments.");
   if(reason instanceof EducatorApiError&&reason.status===401)setSignedIn(false);
  }finally{setLoading(false);}
 },[appliedSearch]);
 useEffect(()=>{if(signedIn)void refresh();},[signedIn,refresh]);
 const signIn=async()=>{
  if(busy||!email.trim()||!password)return;
  setBusy(true);setError("");setNotice("");
  try{
   const admin=await loginEducator(email.trim(),password);
   setPassword("");
   if(!admin.roles.includes("superadmin")){setError("This screen is restricted to superadmins. Your educator access is unchanged.");return;}
   setSignedIn(true);setNotice("Superadmin access verified.");
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not sign in.");}
  finally{setBusy(false);}
 };
 const assign=async()=>{
  if(!educatorId||!learnerId||busy)return;
  setBusy(true);setError("");setNotice("");
  try{
   await createEducatorAssignment(educatorId,learnerId);
   setEducatorId("");setLearnerId("");
   setNotice("Learner assignment saved.");
   await refresh();
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not create assignment.");}
  finally{setBusy(false);}
 };
 const revoke=async(item:EducatorAssignment)=>{
  if(busy)return;
  setBusy(true);setError("");setNotice("");
  try{
   await revokeEducatorAssignment(item.id);
   setNotice("Educator access to this learner has been revoked.");
   await refresh();
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not revoke assignment.");}
  finally{setBusy(false);}
 };
 const signOut=async()=>{
  setBusy(true);
  try{await logoutEducator();setSignedIn(false);setAssignments([]);setOptions(null);}
  catch(reason){setError(reason instanceof Error?reason.message:"Could not sign out.");}
  finally{setBusy(false);}
 };
 if(checking)return <SafeAreaView style={s.safe}><View style={s.center}><ActivityIndicator color={colors.primary}/><Text style={s.muted}>Verifying superadmin access…</Text></View></SafeAreaView>;
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
  <View style={s.header}><BrandMark size={44}/><Text style={s.brand}>Educator assignments</Text><Text style={s.subtitle}>Gabenglish · Superadmin workspace</Text></View>
  {!signedIn?<View style={s.card}>
   <Text style={s.eyebrow}>SUPERADMIN ACCESS</Text><Text style={s.heading}>Sign in to manage learner access</Text>
   <TextInput value={email} onChangeText={setEmail} placeholder="Administrator email" autoCapitalize="none" keyboardType="email-address" autoComplete="email" style={s.input}/>
   <TextInput value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry autoComplete="password" style={s.input}/>
   <Pressable accessibilityRole="button" disabled={busy||!email.trim()||!password} onPress={()=>void signIn()} style={[s.primary,(busy||!email.trim()||!password)&&s.disabled]}>{busy?<ActivityIndicator color="#fff"/>:<Text style={s.primaryText}>Sign in</Text>}</Pressable>
   <Text style={s.muted}>Only superadmins can grant or revoke educator access to learner transcripts.</Text>
  </View>:<>
   <View style={s.row}><View><Text style={s.eyebrow}>ACCESS CONTROL</Text><Text style={s.heading}>Assign a learner</Text></View><Pressable onPress={()=>void signOut()} disabled={busy}><Text style={s.link}>Sign out</Text></Pressable></View>
   <View style={s.card}>
    <Text style={s.muted}>Search by educator email, learner email or learner display name. Results are limited to 25 per category.</Text>
    <TextInput value={search} onChangeText={setSearch} placeholder="Search educators or learners" autoCapitalize="none" style={s.input}/>
    <Pressable accessibilityRole="button" onPress={()=>setAppliedSearch(search.trim())} disabled={loading} style={s.secondary}><Text style={s.secondaryText}>Search directory</Text></Pressable>
    {options?<>
     <Text style={s.eyebrow}>SELECT EDUCATOR ({options.educators.length})</Text>
     {options.educators.length===0?<Text style={s.muted}>No active educator accounts found.</Text>:options.educators.map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityState={{selected:educatorId===item.id}} onPress={()=>setEducatorId(item.id)} style={[s.option,educatorId===item.id&&s.optionSelected]}><Text style={[s.optionText,educatorId===item.id&&s.selectedText]}>{item.email}</Text><Text style={s.muted}>{educatorId===item.id?"Selected":"Tap to select"}</Text></Pressable>)}
     <Text style={s.eyebrow}>SELECT LEARNER ({options.learners.length})</Text>
     {options.learners.length===0?<Text style={s.muted}>No active learner accounts found.</Text>:options.learners.map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityState={{selected:learnerId===item.id}} onPress={()=>setLearnerId(item.id)} style={[s.option,learnerId===item.id&&s.optionSelected]}><Text style={[s.optionText,learnerId===item.id&&s.selectedText]}>{item.display_name||"Learner"}</Text><Text style={s.muted}>{item.email||"No email"} · {learnerId===item.id?"Selected":"Tap to select"}</Text></Pressable>)}
    </>:null}
    <Pressable accessibilityRole="button" disabled={busy||!educatorId||!learnerId} onPress={()=>void assign()} style={[s.primary,(busy||!educatorId||!learnerId)&&s.disabled]}>{busy?<ActivityIndicator color="#fff"/>:<Text style={s.primaryText}>Grant review access</Text>}</Pressable>
   </View>
   <View style={s.row}><Text style={s.heading}>Active assignments</Text><Text style={s.muted}>{assignments.length} shown</Text></View><Text style={s.muted}>Showing up to the latest 100 active assignments.</Text>
   {loading?<View style={s.center}><ActivityIndicator color={colors.primary}/><Text style={s.muted}>Loading assignments…</Text></View>:assignments.length===0?<View style={s.card}><Text style={s.muted}>No active educator-to-learner assignments yet.</Text></View>:assignments.map(item=><View key={item.id} style={s.card}>
    <Text style={s.optionText}>{item.learner_display_name||"Learner"}</Text>
    <Text style={s.muted}>{item.educator_email}</Text>
    <Text style={s.muted}>Assigned {new Date(item.assigned_at).toLocaleDateString()} by {item.assigned_by_email}</Text>
    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>Alert.alert("Revoke educator access?",`This will stop ${item.educator_email} from accessing this learner’s speaking transcripts and future review actions. Existing review records will remain.`,[{text:"Keep access",style:"cancel"},{text:"Revoke access",style:"destructive",onPress:()=>void revoke(item)}])} style={s.danger}><Text style={s.dangerText}>Revoke access</Text></Pressable>
   </View>)}
   <Pressable accessibilityRole="button" onPress={()=>router.replace("/educator" as never)} style={s.refresh}><Text style={s.link}>Back to educator review →</Text></Pressable>
   <Text style={s.disclaimer}>Revoking an assignment prevents future transcript access and review actions for that educator. Existing review records remain in the audit history.</Text>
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
 primaryText:{fontSize:12,fontWeight:"900",color:"#FFFFFF"},secondary:{minHeight:40,borderRadius:radius.md,borderWidth:1,borderColor:colors.primary,alignItems:"center",justifyContent:"center",paddingHorizontal:14,paddingVertical:9},
 secondaryText:{fontSize:12,fontWeight:"900",color:colors.primary},disabled:{opacity:0.45},center:{alignItems:"center",justifyContent:"center",padding:24,gap:10},
 row:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:10},link:{fontSize:12,fontWeight:"900",color:colors.primary},
 option:{padding:11,borderWidth:1,borderColor:colors.border,borderRadius:radius.md,gap:4},optionSelected:{borderColor:colors.primary,backgroundColor:colors.surfaceSoft},
 optionText:{fontSize:13,fontWeight:"800",color:colors.text},selectedText:{color:colors.primaryStrong},
 danger:{alignSelf:"flex-start",paddingVertical:8,paddingHorizontal:12,borderRadius:radius.md,backgroundColor:"#FDECEC"},dangerText:{fontSize:11,fontWeight:"900",color:colors.danger},
 refresh:{alignSelf:"center",padding:10},disclaimer:{fontSize:10,lineHeight:16,color:colors.textMuted},error:{fontSize:12,color:colors.danger},notice:{fontSize:12,color:colors.success}
});
