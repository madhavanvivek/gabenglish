import {createHash,randomInt} from "node:crypto";
import {chmod,lstat,mkdir,readdir,realpath,unlink,writeFile} from "node:fs/promises";
import {dirname,isAbsolute,relative,resolve,sep} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {createGoogleCloudTtsProvider} from "../google-cloud-tts-provider.js";

const CANDIDATES=[
 {voice:"ml-IN-Standard-B",family:"Standard"},
 {voice:"ml-IN-Standard-D",family:"Standard"},
 {voice:"ml-IN-Wavenet-B",family:"WaveNet"},
 {voice:"ml-IN-Wavenet-D",family:"WaveNet"}
] as const;

const INPUT_MODES=["text","ssml"] as const;
const REPOSITORY_ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"../../../..");
const DEFAULT_OUTPUT_DIRECTORY=resolve(REPOSITORY_ROOT,".local/gabroo-voice-auditions");

function isWithin(parent:string,child:string):boolean{
 const rel=relative(parent,child);
 return rel===""||(!rel.startsWith(".."+sep)&&rel!==".."&&!isAbsolute(rel));
}

export async function assertGabrooAuditionOutputDirectoryRealPath(repositoryRoot:string,defaultOutputDirectory:string,outputDirectory:string):Promise<void>{
 const repositoryPath=resolve(repositoryRoot);
 const defaultPath=resolve(defaultOutputDirectory);
 const outputPath=resolve(outputDirectory);
 // Explicit external output directories are supported. For repository-local
 // paths, also verify filesystem resolution: a symlinked .local parent must
 // not redirect private voice samples outside the ignored repository folder.
 if(!isWithin(repositoryPath,outputPath))return;
 const [realRepository,realDefault,realOutput]=await Promise.all([
  realpath(repositoryPath),
  realpath(defaultPath),
  realpath(outputPath)
 ]);
 if(!isWithin(realRepository,realDefault)||!isWithin(realDefault,realOutput)){
  throw new Error("Audition output must resolve inside the real git-ignored .local/gabroo-voice-auditions directory; symbolic-link parents are not allowed.");
 }
}

export function resolveGabrooAuditionOutputDirectory(configured?:string):string{
 const candidate=configured?resolve(REPOSITORY_ROOT,configured):DEFAULT_OUTPUT_DIRECTORY;
 if(isWithin(REPOSITORY_ROOT,candidate)&&!isWithin(DEFAULT_OUTPUT_DIRECTORY,candidate)){
  throw new Error("Audition samples inside the repository must remain under the git-ignored .local/gabroo-voice-auditions directory.");
 }
 return candidate;
}

const SEGMENTS=[
 {id:"01-greeting",label:"Greeting and introduction",text:"ഹായ്, വിവേക്! ഞാൻ ഗബ്രൂ. ഇന്ന് നമുക്ക് ഇംഗ്ലീഷ് കുറച്ച് കുറച്ചായി, സുഖമായി പഠിക്കാം. തെറ്റുകൾ വന്നാലും പ്രശ്നമില്ല. ഞാൻ കൂടെയുണ്ട്!"},
 {id:"02-code-switch",label:"Natural Malayalam-English code-switch",text:"നിങ്ങൾ ഇന്ന് എന്താണ് ചെയ്തത്? അത് ആദ്യം മലയാളത്തിൽ പറയാം. പിന്നെ നമുക്ക് അതേ കാര്യം simple English-ൽ പറയാൻ ശ്രമിക്കാം."},
 {id:"03-english-clarity",label:"English teaching clarity",text:"Try this sentence: ‘I went to the market yesterday.’ Listen once, then say it in your own voice. Take your time."},
 {id:"04-gentle-correction",label:"Gentle correction",text:"നല്ല ശ്രമം! ചെറിയൊരു മാറ്റം മാത്രം മതി. ‘I go yesterday’ എന്നതിന് പകരം ‘I went yesterday’ എന്ന് പറയാം. കാരണം yesterday കഴിഞ്ഞുപോയ സമയമാണ്. ഒന്ന് കൂടി ശ്രമിക്കാമോ?"},
 {id:"05-friendly-humour",label:"Friendly humour",text:"Grammar-നെ പേടിക്കണ്ട! അത് ഒരു വലിയ monster ഒന്നുമല്ല. നമുക്ക് ഓരോ ചെറിയ step ആയി പിടിച്ചെടുക്കാം."},
 {id:"06-patient-response",label:"Patient response",text:"സമയം എടുത്തോളൂ. വേഗത്തിൽ പറയേണ്ട കാര്യമില്ല. നിങ്ങൾക്ക് എളുപ്പമുള്ള രീതിയിൽ പറയൂ. ആവശ്യമെങ്കിൽ ഞാൻ പതുക്കെ വീണ്ടും പറയാം."},
 {id:"07-follow-up",label:"Follow-up question",text:"ഇപ്പോൾ നിങ്ങൾക്ക് ഇഷ്ടമുള്ള ഒരു ഭക്ഷണത്തെക്കുറിച്ച് രണ്ട് ചെറിയ English sentences പറയാമോ?"}
] as const;

export async function createGabrooGoogleTtsAuditionPack(options:{
 apiKey:string;
 outputDirectory:string;
 synthesize?:(voice:string,text:string,inputMode:"text"|"ssml")=>Promise<Uint8Array>;
 englishLanguageCode?:string;
}):Promise<{outputDirectory:string;variantCount:number;sampleCount:number}>{
 if(!options.apiKey.trim())throw new Error("A server-side Google Cloud TTS API key is required.");
 const outputDirectory=resolve(options.outputDirectory);
 await mkdir(outputDirectory,{recursive:true,mode:0o700});
 const outputDirectoryInfo=await lstat(outputDirectory);
 if(outputDirectoryInfo.isSymbolicLink()||!outputDirectoryInfo.isDirectory())throw new Error("Audition output path must be a real directory, not a symbolic link or file.");
 await assertGabrooAuditionOutputDirectoryRealPath(REPOSITORY_ROOT,DEFAULT_OUTPUT_DIRECTORY,outputDirectory);
 await chmod(outputDirectory,0o700);
 // Never overwrite a previous blind packet or spend provider quota before
 // discovering that the destination already contains an earlier/partial run.
 const existingEntries=await readdir(outputDirectory);
 if(existingEntries.includes(".gabroo-audition.lock"))throw new Error("Another audition run is already using this directory. Wait for it to finish or choose a fresh directory.");
 if(existingEntries.length>0)throw new Error("Audition output directory is not empty. Choose a fresh directory so earlier samples and reviewer mappings remain unchanged.");
 // Serialize concurrent runs targeting the same fresh directory. The lock is
 // created exclusively, before any provider request, and released on every exit.
 const lockPath=resolve(outputDirectory,".gabroo-audition.lock");
 await writeFile(lockPath,String(process.pid)+"\n",{mode:0o600,flag:"wx"});
 try{
 const synthesize=options.synthesize??(async(voice,text,inputMode)=>{
  const provider=createGoogleCloudTtsProvider({
   GABROO_GOOGLE_TTS_API_KEY:options.apiKey,
   GABROO_GOOGLE_TTS_VOICE:voice,
   GABROO_GOOGLE_TTS_LANGUAGE_CODE:"ml-IN",
   GABROO_GOOGLE_TTS_ENGLISH_LANGUAGE_CODE:options.englishLanguageCode||"en-US",
   GABROO_GOOGLE_TTS_INPUT_MODE:inputMode
  });
  if(!provider)throw new Error("Google Cloud TTS provider could not be configured.");
  const result=await provider.synthesize({text,speed:1,signal:new AbortController().signal});
  return result.audio;
 });
 const reviewerManifest={
  title:"Gabroo blind voice audition",
  locale:"ml-IN",
  format:"audio/mpeg",
  generated_at:new Date().toISOString(),
  script_sha256:createHash("sha256").update(JSON.stringify(SEGMENTS)).digest("hex"),
  instructions:"Listen in a randomized order. Each voice appears twice: plain text and bilingual SSML. Score each blind code independently using docs/ai/GABROO_VOICE_AUDITION_PROTOCOL.md. Do not compare labels until scoring is complete. This packet does not approve a voice.",
  variants:[] as {blind_code:string;samples:{sample_id:string;label:string;file:string}[]}[]
 };
 const privateMapping:{blind_code:string;provider:string;voice_id:string;model_family:string;input_mode:"text"|"ssml"}[]=[];
 let sampleCount=0;
 const tasks=CANDIDATES.flatMap(candidate=>INPUT_MODES.map(inputMode=>({candidate,inputMode})));
 for(let index=tasks.length-1;index>0;index-=1){const swap=randomInt(index+1);[tasks[index],tasks[swap]]=[tasks[swap]!,tasks[index]!];}
 let blindIndex=0;
 for(const task of tasks){
  const {candidate,inputMode}=task;
  blindIndex+=1;
  const blindCode="SAMPLE-"+String(blindIndex).padStart(2,"0");
  const candidateDirectory=resolve(outputDirectory,blindCode);
  await mkdir(candidateDirectory,{mode:0o700});
  await chmod(candidateDirectory,0o700);
  const samples:{sample_id:string;label:string;file:string}[]=[];
  for(const segment of SEGMENTS){
   const audio=await synthesize(candidate.voice,segment.text,inputMode);
   if(audio.byteLength===0)throw new Error("Provider returned empty audio for "+blindCode+"/"+segment.id+".");
   const filename=segment.id+".mp3";
   await writeFile(resolve(candidateDirectory,filename),audio,{mode:0o600,flag:"wx"});
   samples.push({sample_id:segment.id,label:segment.label,file:blindCode+"/"+filename});
   sampleCount+=1;
  }
  reviewerManifest.variants.push({blind_code:blindCode,samples});
  privateMapping.push({blind_code:blindCode,provider:"Google Cloud Text-to-Speech",voice_id:candidate.voice,model_family:candidate.family,input_mode:inputMode});
  }
 // Publish the private mapping first. The reviewer manifest is the public
 // completion marker and must never advertise a packet without its mapping.
 await writeFile(resolve(outputDirectory,"mapping.private.json"),JSON.stringify({
  warning:"RESTRICTED: do not share this file with blind reviewers.",
  generated_at:reviewerManifest.generated_at,
  variants:privateMapping
 },null,2)+"\n",{mode:0o600,flag:"wx"});
 await writeFile(resolve(outputDirectory,"reviewer-manifest.json"),JSON.stringify(reviewerManifest,null,2)+"\n",{mode:0o600,flag:"wx"});
 return {outputDirectory,variantCount:tasks.length,sampleCount};
 }finally{
  await unlink(lockPath).catch(()=>undefined);
 }
}

async function main():Promise<void>{
 const args=process.argv.slice(2);
 if(args.includes("--help")||args.includes("-h")){
  process.stdout.write("Usage: pnpm --filter @gabenglish/api audition:google-tts -- --confirm-provider-usage\n");
  process.stdout.write("Requires GABROO_GOOGLE_TTS_API_KEY. Optional GABROO_AUDITION_OUTPUT_DIR defaults to .local/gabroo-voice-auditions and must be empty (use a fresh directory for each run). Generates 56 paid-or-quota-counted samples: four voices × two input modes × seven scripts.\n");
  return;
 }
 if(!args.includes("--confirm-provider-usage")){
  process.stderr.write("No provider requests were made. Re-run with --confirm-provider-usage only after confirming Google Cloud access, billing and usage limits.\n");
  process.exitCode=2;
  return;
 }
 const apiKey=process.env.GABROO_GOOGLE_TTS_API_KEY?.trim();
 if(!apiKey){
  process.stderr.write("GABROO_GOOGLE_TTS_API_KEY is not configured. No provider requests were made.\n");
  process.exitCode=2;
  return;
 }
 try{
  const result=await createGabrooGoogleTtsAuditionPack({
   apiKey,
   outputDirectory:resolveGabrooAuditionOutputDirectory(process.env.GABROO_AUDITION_OUTPUT_DIR),
   englishLanguageCode:process.env.GABROO_GOOGLE_TTS_ENGLISH_LANGUAGE_CODE
  });
  process.stdout.write(JSON.stringify(result,null,2)+"\n");
  process.stdout.write("Keep mapping.private.json restricted. Share only the blind-coded MP3 folders and reviewer-manifest.json.\n");
 }catch{
  process.stderr.write("Gabroo voice audition stopped. Check the server-side key, Google TTS access, quota and local output directory. Partial samples may exist; no voice was approved.\n");
  process.exitCode=1;
 }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)void main();
