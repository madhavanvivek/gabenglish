import {useCallback,useState} from "react";
import {Link,useFocusEffect} from "expo-router";
import {ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {AuthApiError,getPublishedLearningCatalog,type PublishedLearningCatalog} from "../src/auth-api";
import {BrandMark,Eyebrow,SurfaceCard} from "../src/ui";
import {colors,space} from "../src/theme";

export default function RevisionScreen(){
 const [catalog,setCatalog]=useState<PublishedLearningCatalog|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const load=useCallback(async()=>{
  setLoading(true);setError("");
  try{setCatalog(await getPublishedLearningCatalog());}
  catch(reason){
   setCatalog(null);
   if(!(reason instanceof AuthApiError&&[401,403].includes(reason.status??0)))setError(reason instanceof Error?reason.message:"Could not load your revision library.");
  }finally{setLoading(false);}
 },[]);
 useFocusEffect(useCallback(()=>{void load();},[load]));
 const lessons=catalog?.courses.flatMap(course=>course.modules.flatMap(module=>module.lessons.map(lesson=>({course,module,lesson}))))??[];
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.page}>
  <View style={s.header}><Link href="/progress" style={s.back}>‹ Your progress</Link><BrandMark size={42}/><Text style={s.title}>Revision library</Text><Text style={s.subtitle}>Return to a published lesson and practise its exercises again at your own pace.</Text></View>
  <SurfaceCard soft><Eyebrow>YOUR REVISION SPACE</Eyebrow><Text style={s.introTitle}>Learn it, revisit it, make it yours.</Text><Text style={s.body}>Open any lesson below. Completed exercises keep their saved attempts and feedback, and you can choose “Practise again” to try a fresh answer. Your original completion stays recorded.</Text></SurfaceCard>
  {loading?<View style={s.loading}><ActivityIndicator color={colors.primary}/><Text style={s.body}>Loading published lessons…</Text></View>:null}
  {error?<SurfaceCard><Text style={s.error}>{error}</Text><Pressable accessibilityRole="button" onPress={()=>void load()} style={s.retry}><Text style={s.retryText}>Try again</Text></Pressable></SurfaceCard>:null}
  {!loading&&!error&&lessons.length===0?<SurfaceCard soft><Text style={s.emptyTitle}>No published lessons yet</Text><Text style={s.body}>Lessons for your learning direction will appear here when they are published.</Text><Link href="/learn" style={s.action}>Explore learning →</Link></SurfaceCard>:null}
  {!loading&&!error?catalog?.courses.map(course=><SurfaceCard key={course.id}>
   <Eyebrow>COURSE</Eyebrow><Text style={s.courseTitle}>{course.title}</Text>{course.description?<Text style={s.body}>{course.description}</Text>:null}
   {course.modules.map(module=><View key={module.id} style={s.module}>
    <Text style={s.moduleTitle}>{module.title}</Text>
    {module.lessons.map((lesson,index)=><Link key={lesson.id} href={{pathname:"/lesson/[id]",params:{id:lesson.id}}} style={s.lesson}>
     <View style={s.lessonNumber}><Text style={s.lessonNumberText}>{index+1}</Text></View>
     <View style={s.lessonCopy}><Text style={s.lessonTitle}>{lesson.title}</Text><Text style={s.lessonMeta}>Open lesson and review saved exercise feedback</Text></View>
     <Text style={s.arrow}>›</Text>
    </Link>)}
   </View>)}
  </SurfaceCard>):null}
  <Link href="/gabroo" style={s.gabroo}>Need a hint? Practise with Gabroo →</Link>
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.background},page:{flexGrow:1,padding:space.xl,paddingBottom:36,gap:space.lg},header:{alignItems:"center",gap:7},back:{alignSelf:"flex-start",color:colors.primary,fontSize:13,fontWeight:"900",marginBottom:6},title:{fontSize:25,fontWeight:"900",color:colors.text},subtitle:{fontSize:12,lineHeight:18,color:colors.textMuted,textAlign:"center"},introTitle:{fontSize:17,fontWeight:"900",color:colors.primaryStrong,marginTop:8},body:{fontSize:12,lineHeight:19,color:colors.textMuted,marginTop:7},loading:{padding:30,alignItems:"center",gap:10},error:{fontSize:12,color:colors.danger},retry:{alignSelf:"flex-start",paddingVertical:10},retryText:{fontSize:12,fontWeight:"900",color:colors.primary},emptyTitle:{fontSize:17,fontWeight:"900",color:colors.primaryStrong},action:{fontSize:12,fontWeight:"900",color:colors.primary,marginTop:12},courseTitle:{fontSize:17,fontWeight:"900",color:colors.primaryStrong,marginTop:7},module:{marginTop:16,paddingTop:12,borderTopWidth:1,borderTopColor:colors.border},moduleTitle:{fontSize:12,fontWeight:"900",color:colors.text,marginBottom:5},lesson:{flexDirection:"row",alignItems:"center",gap:10,paddingVertical:12,borderTopWidth:1,borderTopColor:colors.border},lessonNumber:{width:28,height:28,borderRadius:14,backgroundColor:colors.surfaceSoft,alignItems:"center",justifyContent:"center"},lessonNumberText:{fontSize:11,fontWeight:"900",color:colors.primary},lessonCopy:{flex:1},lessonTitle:{fontSize:12,fontWeight:"900",color:colors.text},lessonMeta:{fontSize:10,color:colors.textMuted,marginTop:3},arrow:{fontSize:22,color:colors.primary},gabroo:{fontSize:12,fontWeight:"900",color:colors.primary,textAlign:"center",paddingVertical:12}
});
