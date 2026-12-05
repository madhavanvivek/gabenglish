export type LessonSpeechOptions={language:string;rate:number};

export type LessonSpeechAdapter={
 stop:()=>Promise<void>;
 speak:(text:string,options:LessonSpeechOptions)=>void;
};

/** Stop the previous phrase before starting another lesson audio clip. */
export async function playLessonSpeech(adapter:LessonSpeechAdapter,text:string,options:LessonSpeechOptions):Promise<void>{
 await adapter.stop();
 adapter.speak(text,options);
}
