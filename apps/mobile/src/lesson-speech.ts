export type LessonSpeechOptions={language:string;rate:number};

export type LessonSpeechAdapter={
 stop:()=>Promise<void>;
 speak:(text:string,options:LessonSpeechOptions)=>void;
};

let playbackSequence=0;

/** Stop the previous phrase and let only the most recently requested clip start. */
export async function playLessonSpeech(adapter:LessonSpeechAdapter,text:string,options:LessonSpeechOptions):Promise<boolean>{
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
