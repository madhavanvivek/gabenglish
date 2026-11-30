import pg from "pg";
import {loadConfig} from "./config.js";
import {buildApp} from "./app.js";
import {createOpenAICompatibleGabrooProvider} from "./gabroo-openai-provider.js";
import {TextToSpeechClient} from "@google-cloud/text-to-speech";
import {createGoogleCloudGabrooTtsProvider,type GoogleTextToSpeechClient} from "./google-gabroo-tts-provider.js";
const config=loadConfig();
const pool=config.DATABASE_URL?new pg.Pool({connectionString:config.DATABASE_URL,max:10,connectionTimeoutMillis:3000}):null;
const developmentOtpDelivery=config.NODE_ENV==="development"?{send:async()=>true}:undefined;
const gabrooProvider=config.GABROO_API_KEY&&config.GABROO_API_MODEL
 ?createOpenAICompatibleGabrooProvider({apiKey:config.GABROO_API_KEY,baseUrl:config.GABROO_API_BASE_URL,model:config.GABROO_API_MODEL,maxOutputTokens:config.GABROO_API_MAX_OUTPUT_TOKENS})
 :undefined;
const googleTtsClient=config.GABROO_TTS_PROVIDER==="google"
 ?new TextToSpeechClient({projectId:config.GOOGLE_CLOUD_PROJECT})
 :undefined;
const gabrooTtsProvider=googleTtsClient?createGoogleCloudGabrooTtsProvider({
 client:googleTtsClient as unknown as GoogleTextToSpeechClient,
 voiceNames:{
  ...(config.GABROO_TTS_ML_VOICE_NAME?{"ml-IN":config.GABROO_TTS_ML_VOICE_NAME}:{}),
  ...(config.GABROO_TTS_EN_VOICE_NAME?{"en-IN":config.GABROO_TTS_EN_VOICE_NAME}:{})
 }
}):undefined;
const app=await buildApp(config,async()=>{if(!pool)return false;await pool.query("SELECT 1");return true;},pool??undefined,developmentOtpDelivery,gabrooProvider,undefined,gabrooTtsProvider);
const shutdown=async()=>{await app.close();await googleTtsClient?.close();await pool?.end();process.exit(0);};
process.once("SIGINT",()=>void shutdown());process.once("SIGTERM",()=>void shutdown());
try{await app.listen({host:config.HOST,port:config.PORT});}catch(e){app.log.error(e);await googleTtsClient?.close();await pool?.end();process.exit(1);}
