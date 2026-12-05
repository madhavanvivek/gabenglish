import {writeFile,mkdir} from "node:fs/promises";
import {dirname,resolve} from "node:path";
import {tmpdir} from "node:os";
import {loadConfig} from "../src/config.js";
import {createGoogleCloudTtsProvider} from "../src/google-cloud-tts-provider.js";

const config=loadConfig();
const provider=createGoogleCloudTtsProvider(config);
if(!provider){
 console.error("Google Cloud TTS audition is not configured. Set GABROO_GOOGLE_TTS_API_KEY and an explicit GABROO_GOOGLE_TTS_VOICE in apps/api/.env.");
 process.exitCode=1;
}else{
 const text="നമസ്കാരം! ഞാൻ ഗബ്രൂ ആണ്. ഇന്ന് നമുക്ക് കുറച്ച് English സംസാരിച്ച് പഠിക്കാം. Say: How are you today? അതിന്റെ അർത്ഥം: ഇന്ന് നിങ്ങൾക്ക് എങ്ങനെയുണ്ട്? ആദ്യം നീ തന്നെ ഉത്തരം പറയൂ.";
 const outputPath=resolve(process.env.GABROO_TTS_AUDITION_OUTPUT||resolve(tmpdir(),"gabroo-google-tts-audition.mp3"));
 const controller=new AbortController();
 try{
  const result=await provider.synthesize({text,speed:0.9,signal:controller.signal});
  if(result.contentType!=="audio/mpeg"||result.audio.byteLength===0)throw new Error("The provider did not return a usable MP3 audition sample.");
  await mkdir(dirname(outputPath),{recursive:true});
  await writeFile(outputPath,result.audio,{flag:"w"});
  console.log("Gabroo Google TTS audition sample created.");
  console.log("Voice:",config.GABROO_GOOGLE_TTS_VOICE);
  console.log("Language:",config.GABROO_GOOGLE_TTS_LANGUAGE_CODE);
  console.log("Speed: 0.9×");
  console.log("Duration (ms):",result.durationMs??"not reported");
  console.log("Audio bytes:",result.audio.byteLength);
  console.log("Output:",outputPath);
  console.log("This is an audition sample only; it does not approve or select the production Gabroo voice.");
 }catch(error){
  const message=error instanceof Error?error.message:"Unknown synthesis error";
  console.error("Gabroo TTS audition failed:",message);
  process.exitCode=1;
 }
}
