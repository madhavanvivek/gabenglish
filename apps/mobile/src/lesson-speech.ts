export type LessonSpeechOptions={language:string;rate:number};

export type LessonSpeechAdapter={
 stop:()=>Promise<void>;
 speak:(text:string,options:LessonSpeechOptions)=>void;
};

export type LessonSpeechLocales={sourceLanguage:string;targetLanguage:string};

/** Resolve lesson speech voices from the learner's language direction. */
export function getLessonSpeechLocales(direction:"ml_to_en"|"en_to_ml"):LessonSpeechLocales{
 return direction==="ml_to_en"
  ?{sourceLanguage:"ml-IN",targetLanguage:"en-IN"}
  :{sourceLanguage:"en-IN",targetLanguage:"ml-IN"};
}

let playbackSequence=0;

/** Invalidate pending playback and stop any clip when the lesson screen is left. */
export async function cancelLessonSpeech(adapter:Pick<LessonSpeechAdapter,"stop">):Promise<void>{
 playbackSequence++;
 try{await adapter.stop();}catch{
  // Navigation cleanup must not surface audio-provider stop errors.
 }
}

/** Stop the previous phrase and let only the most recently requested clip start. */
export async function playLessonSpeech(adapter:LessonSpeechAdapter,text:string,options:LessonSpeechOptions):Promise<boolean>{
 if(!text.trim())return false;
 const request=++playbackSequence;
 try{
  await adapter.stop();
 }catch{
  // Do not start a new clip if the previous one could not be stopped.
  return false;
 }
 if(request!==playbackSequence)return false;
 adapter.speak(text,options);
 return true;
}
