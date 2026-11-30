import {TextToSpeechClient} from "@google-cloud/text-to-speech";
import {loadConfig} from "./config.js";

const config=loadConfig();
if(config.GABROO_TTS_PROVIDER!=="google"||!config.GOOGLE_CLOUD_PROJECT){
 throw new Error("Set GABROO_TTS_PROVIDER=google and GOOGLE_CLOUD_PROJECT before listing Google TTS voices.");
}
const client=new TextToSpeechClient({projectId:config.GOOGLE_CLOUD_PROJECT});
try{
 const [malayalam,english]=await Promise.all([
  client.listVoices({languageCode:"ml-IN"}),
  client.listVoices({languageCode:"en-IN"})
 ]);
 const summarize=(voices:typeof malayalam[0]["voices"])=> (voices??[]).map(voice=>({
  name:voice.name,
  languageCodes:voice.languageCodes,
  ssmlGender:voice.ssmlGender,
  naturalSampleRateHertz:voice.naturalSampleRateHertz
 }));
 process.stdout.write(JSON.stringify({
  project:config.GOOGLE_CLOUD_PROJECT,
  voices:{"ml-IN":summarize(malayalam[0].voices),"en-IN":summarize(english[0].voices)}
 },null,2)+"\n");
}finally{
 await client.close();
}
