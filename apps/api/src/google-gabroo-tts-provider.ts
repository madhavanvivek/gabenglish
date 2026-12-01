import type {
 GabrooSpeechSynthesisProvider,
 GabrooTtsValidatedRequest
} from "@gabenglish/contracts";

type GoogleAudioEncoding="MP3"|"OGG_OPUS"|"LINEAR16";
type GoogleLanguage="ml-IN"|"en-IN";
interface GoogleSynthesisResponse {audioContent?:Uint8Array|string|null;}
interface GoogleSynthesisCall extends Promise<[GoogleSynthesisResponse]> {cancel?:()=>void;}
export interface GoogleTextToSpeechClient {
 synthesizeSpeech(request:{
  input:{text:string};
  voice:{languageCode:GoogleLanguage;ssmlGender:"MALE";name?:string};
  audioConfig:{audioEncoding:GoogleAudioEncoding;speakingRate:number};
 }):GoogleSynthesisCall;
}
export type GabrooGoogleVoiceNames=Record<GoogleLanguage,string>;
const mimeTypes:Record<GoogleAudioEncoding,"audio/mpeg"|"audio/ogg"|"audio/wav">={
 MP3:"audio/mpeg",OGG_OPUS:"audio/ogg",LINEAR16:"audio/wav"
};

/**
 * Adapts the official Google Cloud Text-to-Speech Node client to Gabroo's
 * provider-neutral contract. Pass a client configured with ADC; never pass
 * credentials from the mobile application.
 */
export function createGoogleCloudGabrooTtsProvider(input:{
 client:GoogleTextToSpeechClient;
 voiceNames:GabrooGoogleVoiceNames;
}):GabrooSpeechSynthesisProvider{
 return {
  async synthesize(request:GabrooTtsValidatedRequest&{signal:AbortSignal}){
   if(request.signal.aborted)throw new Error("Speech synthesis cancelled.");
   const audioEncoding=request.audioEncoding;
   const voiceName=input.voiceNames[request.language];
   if(!voiceName?.trim())throw new Error("An explicitly approved Gabroo voice is required for "+request.language+".");
   const call=input.client.synthesizeSpeech({
    input:{text:request.text},
    voice:{
     languageCode:request.language,
     ssmlGender:"MALE",
     name:voiceName
    },
    audioConfig:{audioEncoding,speakingRate:request.speakingRate}
   });
   const cancel=()=>call.cancel?.();
   request.signal.addEventListener("abort",cancel,{once:true});
   try{
    const [response]=await call;
    if(request.signal.aborted)throw new Error("Speech synthesis cancelled.");
    const audio=typeof response.audioContent==="string"
     ?Buffer.from(response.audioContent,"base64")
     :response.audioContent;
    if(!(audio instanceof Uint8Array)||audio.byteLength===0){
     throw new Error("Google Cloud returned empty speech audio.");
    }
    return {audio,mimeType:mimeTypes[audioEncoding]};
   }finally{
    request.signal.removeEventListener("abort",cancel);
   }
  }
 };
}
