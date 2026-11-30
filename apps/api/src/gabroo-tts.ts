import type {FastifyInstance,FastifyRequest} from "fastify";
import type {Pool} from "pg";
import {
 GABROO_TTS_AUDIO_ENCODINGS,
 GabrooTtsError,
 synthesizeGabrooSpeech,
 type GabrooSpeechSynthesisProvider
} from "@gabenglish/contracts";
import type {AppConfig} from "./config.js";
import {authenticateLearner} from "./auth.js";
import {getActiveSubscriptionEntitlement} from "./subscriptions.js";
import {createGabrooRecognitionRequestLifecycle} from "./gabroo-recognition-lifecycle.js";

function sendError(reply:any,requestId:string,status:number,code:string,message:string){
 return reply.code(status).send({error:{code,message,request_id:requestId}});
}
function headerValue(request:FastifyRequest,name:string):string|undefined{
 const value=request.headers[name];
 return typeof value==="string"?value:undefined;
}

/** Authenticated, subscription-gated speech synthesis. Audio stays in memory. */
export async function registerGabrooTtsRoutes(
 app:FastifyInstance,pool:Pool,config:AppConfig,provider?:GabrooSpeechSynthesisProvider
){
 app.get("/api/v1/gabroo/speech/status",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return sendError(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in with your verified account to check Gabroo speech availability.");
  const entitlement=await getActiveSubscriptionEntitlement(pool,learner.id);
  if(!entitlement)return sendError(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active Gabenglish subscription is required to use Gabroo speech.");
  return {available:Boolean(provider),supported_languages:["ml-IN","en-IN"],supported_audio_encodings:GABROO_TTS_AUDIO_ENCODINGS};
 });

 app.post("/api/v1/gabroo/speech",async(request,reply)=>{
  const learner=await authenticateLearner(request,pool,config);
  if(!learner)return sendError(reply,request.id,401,"VERIFIED_ACCOUNT_REQUIRED","Please sign in with your verified account to use Gabroo speech.");
  const entitlement=await getActiveSubscriptionEntitlement(pool,learner.id);
  if(!entitlement)return sendError(reply,request.id,403,"PAID_SUBSCRIPTION_REQUIRED","An active Gabenglish subscription is required to use Gabroo speech.");
  if(!provider)return sendError(reply,request.id,503,"PROVIDER_UNAVAILABLE","Gabroo speech synthesis is not configured yet.");
  const lifecycle=createGabrooRecognitionRequestLifecycle(request.raw,reply.raw);
  try{
   const result=await synthesizeGabrooSpeech({
    request:request.body as Parameters<typeof synthesizeGabrooSpeech>[0]["request"],
    provider,
    signal:lifecycle.signal
   });
   if(lifecycle.signal.aborted)return reply;
   return reply
    .header("cache-control","no-store")
    .header("x-gabroo-speaking-rate",String(result.speakingRate))
    .type(result.mimeType)
    .send(Buffer.from(result.audio));
  }catch(error){
   if(error instanceof GabrooTtsError){
    const status=error.code==="INVALID_REQUEST"?400:
     error.code==="INVALID_TIMEOUT"?500:
     error.code==="PROVIDER_TIMEOUT"?504:
     error.code==="INVALID_AUDIO"?502:503;
    const message=error.code==="INVALID_REQUEST"?"The speech request is invalid.":
     error.code==="PROVIDER_TIMEOUT"?"Gabroo speech took too long. Please try again.":
     error.code==="PROVIDER_UNAVAILABLE"?"Gabroo speech synthesis is not configured yet.":
     "Gabroo speech is temporarily unavailable. Please try again.";
    return sendError(reply,request.id,status,error.code,message);
   }
   request.log.error({request_id:request.id},"Gabroo speech synthesis failed");
   return sendError(reply,request.id,503,"PROVIDER_FAILED","Gabroo speech is temporarily unavailable. Please try again.");
  }finally{
   lifecycle.cleanup();
  }
 });
}
