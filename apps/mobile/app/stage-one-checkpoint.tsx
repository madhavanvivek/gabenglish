import {Link} from "expo-router";
import {ScrollView,StyleSheet,Text,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {BrandMark,Eyebrow,SurfaceCard} from "../src/ui";
import {colors,radius,space} from "../src/theme";
import {stageOneCheckpointDomains} from "../src/stage-one-checkpoint";

export default function StageOneCheckpointScreen(){
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.page}>
  <View style={s.header}><Link href="/progress" style={s.back}>‹ Your progress</Link><BrandMark size={44}/><Text style={s.brand}>Stage 1 checkpoint</Text><Text style={s.subtitle}>Know what you are building before you move ahead.{"\n"}മുന്നോട്ട് പോകുന്നതിന് മുമ്പ് എന്താണ് പഠിക്കേണ്ടതെന്ന് മനസ്സിലാക്കാം.</Text></View>
  <SurfaceCard soft><Eyebrow>PREPARATION GUIDE · NOT A TEST / പരിശീലന മാർഗ്ഗരേഖ · പരീക്ഷയല്ല</Eyebrow><Text style={s.heroTitle}>Your first English foundations</Text><Text style={s.heroMalayalam}>നിങ്ങളുടെ ഇംഗ്ലീഷ് പഠനത്തിന്റെ ആദ്യഘട്ടം</Text><Text style={s.body}>This guide explains the five areas Gabenglish will look at when a reviewed Stage 1 assessment becomes available. It does not score you, save assessment evidence or decide whether you can move to another stage.</Text><Text style={s.bodyMalayalam}>പരിശോധനയ്ക്കുള്ള അഞ്ച് മേഖലകൾ ഈ മാർഗ്ഗരേഖ പരിചയപ്പെടുത്തുന്നു. ഇവിടെ മാർക്ക് നൽകുകയോ പഠനതെളിവുകൾ സൂക്ഷിക്കുകയോ അടുത്ത ഘട്ടത്തിലേക്ക് മാറ്റാൻ തീരുമാനിക്കുകയോ ചെയ്യുന്നില്ല.</Text></SurfaceCard>
  {stageOneCheckpointDomains.map(item=><SurfaceCard key={item.number}><View style={s.domainHeader}><Text style={s.number}>{item.number}</Text><Text style={s.domainTitle}>{item.title}</Text></View><Text style={s.domainMalayalam}>{item.titleMl}</Text><Text style={s.body}>{item.description}</Text><Text style={s.bodyMalayalam}>{item.descriptionMl}</Text><Text style={s.evidenceLabel}>What meaningful evidence looks like / പഠനതെളിവ്</Text><Text style={s.evidence}>{item.evidence}</Text><Text style={s.bodyMalayalam}>{item.evidenceMl}</Text></SurfaceCard>)}
  <SurfaceCard soft><Eyebrow>YOUR OWN REFLECTION</Eyebrow><Text style={s.domainTitle}>How confident do you feel?</Text><Text style={s.domainMalayalam}>നിങ്ങൾക്ക് എത്രത്തോളം ആത്മവിശ്വാസമുണ്ട്?</Text><Text style={s.body}>Think about each area. Which one feels comfortable? Which one would you like Gabroo to practise with you again? This reflection is for your guidance only and is not stored as an assessment result.</Text><Text style={s.bodyMalayalam}>ഏത് മേഖലയിലാണ് നിങ്ങൾക്ക് കൂടുതൽ ആത്മവിശ്വാസം? ഏത് കാര്യമാണ് ഗബ്രൂവിനൊപ്പം വീണ്ടും പരിശീലിക്കാൻ ആഗ്രഹിക്കുന്നത്? ഇത് നിങ്ങളുടെ സ്വന്തം വിലയിരുത്തലിനുള്ളതാണ്; ഫലമായി സൂക്ഷിക്കില്ല.</Text></SurfaceCard>
  <SurfaceCard><Eyebrow>KEEP LEARNING</Eyebrow><Text style={s.domainTitle}>Build confidence one conversation at a time</Text><Text style={s.domainMalayalam}>ഓരോ സംഭാഷണത്തിലൂടെയും ആത്മവിശ്വാസം വളർത്താം</Text><Text style={s.body}>Complete published lessons, practise with Gabroo and revisit vocabulary. Educator-reviewed tasks and a real evidence history will be required before a formal checkpoint can be offered.</Text><Text style={s.bodyMalayalam}>പ്രസിദ്ധീകരിച്ച പാഠങ്ങൾ പൂർത്തിയാക്കുക, ഗബ്രൂവിനൊപ്പം പരിശീലിക്കുക, വാക്കുകൾ വീണ്ടും പഠിക്കുക. ഔദ്യോഗിക ചെക്ക്‌പോയിന്റിന് അധ്യാപകൻ പരിശോധിച്ച പ്രവർത്തനങ്ങളും യഥാർത്ഥ പഠനതെളിവുകളും ആവശ്യമാണ്.</Text><Link href="/learn" style={s.action}>Explore your learning path →</Link><Link href="/gabroo" style={s.action}>Practise with Gabroo →</Link></SurfaceCard>
  <Text style={s.footer}>Stage 1 checkpoint design is in development. No stage placement or progression decision is made on this screen.</Text>
 </ScrollView></SafeAreaView>;
}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.background},
 page:{padding:space.xl,gap:space.lg,paddingBottom:48},
 header:{alignItems:"center",gap:space.sm,paddingBottom:space.sm},
 back:{alignSelf:"flex-start",color:colors.primary,fontSize:14,fontWeight:"800",marginBottom:space.sm},
 brand:{fontSize:27,fontWeight:"900",color:colors.text,textAlign:"center"},
 subtitle:{fontSize:14,color:colors.textMuted,textAlign:"center",lineHeight:21},
 heroTitle:{fontSize:22,fontWeight:"900",color:colors.text,marginTop:space.sm,marginBottom:space.sm},
 domainHeader:{flexDirection:"row",alignItems:"center",gap:space.md,marginBottom:space.sm},
 number:{fontSize:12,fontWeight:"900",color:colors.primary,backgroundColor:"#EDE2FC",overflow:"hidden",padding:9,borderRadius:radius.sm},
  domainTitle:{fontSize:18,fontWeight:"900",color:colors.text,flex:1},
  domainMalayalam:{fontSize:16,fontWeight:"800",color:colors.text,lineHeight:25},
  heroMalayalam:{fontSize:17,fontWeight:"800",color:colors.text,lineHeight:26,marginBottom:space.sm},
  bodyMalayalam:{fontSize:14,color:colors.text,lineHeight:24},

 body:{fontSize:14,color:colors.textMuted,lineHeight:22},
 evidenceLabel:{fontSize:12,fontWeight:"900",color:colors.primary,marginTop:space.md,marginBottom:space.xs,textTransform:"uppercase",letterSpacing:.5},
 evidence:{fontSize:14,color:colors.text,lineHeight:21},
 action:{fontSize:15,fontWeight:"800",color:colors.primary,marginTop:space.md},
 footer:{fontSize:12,color:colors.textMuted,lineHeight:18,textAlign:"center",paddingHorizontal:space.md}
});
