import {describe,expect,it,vi} from "vitest";
import {cancelLessonSpeech,getLessonSpeechLocales,playLessonSpeech,playLessonSpeechToCompletion,type LessonSpeechAdapter} from "./lesson-speech.js";

describe("getLessonSpeechLocales",()=>{
 it("uses Malayalam support and Indian English targets for Malayalam-to-English lessons",()=>{
  expect(getLessonSpeechLocales("ml_to_en")).toEqual({sourceLanguage:"ml-IN",targetLanguage:"en-IN"});
 });
 it("reverses voices for English-to-Malayalam lessons",()=>{
  expect(getLessonSpeechLocales("en_to_ml")).toEqual({sourceLanguage:"en-IN",targetLanguage:"ml-IN"});
 });
});

describe("playLessonSpeech",()=>{
 it("stops the previous clip before speaking the selected lesson text",async()=>{
  const events:string[]=[];
  const adapter:LessonSpeechAdapter={
   stop:vi.fn(async()=>{events.push("stop");}),
   speak:vi.fn((text,options)=>{events.push("speak:"+text+":"+options.language+":"+options.rate);})
  };

  await expect(playLessonSpeech(adapter,"I need some water.",{language:"en-IN",rate:0.85})).resolves.toBe(true);

  expect(events).toEqual(["stop","speak:I need some water.:en-IN:0.85"]);
  expect(adapter.stop).toHaveBeenCalledOnce();
  expect(adapter.speak).toHaveBeenCalledWith("I need some water.",{language:"en-IN",rate:0.85});
 });

 it("does not start or stop audio for an empty phrase",async()=>{
  const adapter:LessonSpeechAdapter={stop:vi.fn(async()=>{}),speak:vi.fn()};

  await expect(playLessonSpeech(adapter,"   \n  ",{language:"en-IN",rate:1})).resolves.toBe(false);
  expect(adapter.stop).not.toHaveBeenCalled();
  expect(adapter.speak).not.toHaveBeenCalled();
 });

 it("trims accidental surrounding whitespace before playback",async()=>{
  const adapter:LessonSpeechAdapter={stop:vi.fn(async()=>{}),speak:vi.fn()};

  await expect(playLessonSpeech(adapter,"  Hello there.  ",{language:"en-IN",rate:1})).resolves.toBe(true);
  expect(adapter.speak).toHaveBeenCalledWith("Hello there.",{language:"en-IN",rate:1});
 });

 it("does not start another clip if stopping the previous clip fails",async()=>{
  const adapter:LessonSpeechAdapter={stop:vi.fn(async()=>{throw new Error("audio stop failed");}),speak:vi.fn()};

  await expect(playLessonSpeech(adapter,"Hello.",{language:"en-IN",rate:1})).resolves.toBe(false);
  expect(adapter.speak).not.toHaveBeenCalled();
 });

 it("returns false when the platform speech adapter throws",async()=>{
  const adapter:LessonSpeechAdapter={stop:vi.fn(async()=>{}),speak:vi.fn(()=>{throw new Error("speech unavailable");})};

  await expect(playLessonSpeech(adapter,"Hello.",{language:"en-IN",rate:1})).resolves.toBe(false);
  expect(adapter.speak).toHaveBeenCalledOnce();
 });

 it("allows only the latest rapid playback request to speak",async()=>{
  let releaseFirstStop!:()=>void;
  const firstStop=new Promise<void>(resolve=>{releaseFirstStop=resolve;});
  const stop=vi.fn().mockImplementationOnce(()=>firstStop).mockResolvedValue(undefined);
  const adapter:LessonSpeechAdapter={stop,speak:vi.fn()};

  const first=playLessonSpeech(adapter,"First phrase",{language:"en-IN",rate:1});
  await expect(playLessonSpeech(adapter,"Second phrase",{language:"en-IN",rate:0.9})).resolves.toBe(true);
  releaseFirstStop();
  await expect(first).resolves.toBe(false);

  expect(adapter.speak).toHaveBeenCalledOnce();
  expect(adapter.speak).toHaveBeenCalledWith("Second phrase",{language:"en-IN",rate:0.9});
 });
 it("cancels a pending phrase when the lesson screen exits",async()=>{
  let releaseStop!:()=>void;
  const pendingStop=new Promise<void>(resolve=>{releaseStop=resolve;});
  const adapter:LessonSpeechAdapter={stop:vi.fn().mockImplementationOnce(()=>pendingStop).mockResolvedValue(undefined),speak:vi.fn()};

  const playback=playLessonSpeech(adapter,"Pending phrase",{language:"en-IN",rate:1});
  await cancelLessonSpeech(adapter);
  releaseStop();

  await expect(playback).resolves.toBe(false);
  expect(adapter.speak).not.toHaveBeenCalled();
 });
});


describe("playLessonSpeechToCompletion",()=>{
 it("does not report the first listen complete until the platform confirms playback finished",async()=>{
  let finish!:()=>void;
  const adapter:LessonSpeechAdapter={
   stop:vi.fn(async()=>{}),
   speak:vi.fn((_text,options)=>{finish=options.onDone!;})
  };
  const playback=playLessonSpeechToCompletion(adapter,"A complete dialogue.",{language:"en-IN",rate:1});
  await vi.waitFor(()=>expect(adapter.speak).toHaveBeenCalledOnce());
  let settled=false;
  void playback.then(()=>{settled=true;});
  await Promise.resolve();
  expect(settled).toBe(false);
  finish();
  await expect(playback).resolves.toBe(true);
 });

 it("does not count interrupted or failed playback as a completed first listen",async()=>{
  let stopPlayback!:()=>void;
  const adapter:LessonSpeechAdapter={
   stop:vi.fn(async()=>{}),
   speak:vi.fn((_text,options)=>{stopPlayback=options.onStopped!;})
  };
  const playback=playLessonSpeechToCompletion(adapter,"A complete dialogue.",{language:"en-IN",rate:1});
  await vi.waitFor(()=>expect(adapter.speak).toHaveBeenCalledOnce());
  stopPlayback();
  await expect(playback).resolves.toBe(false);
 });

 it("does not count a platform speech error as a completed first listen",async()=>{
  let fail!:()=>void;
  const adapter:LessonSpeechAdapter={
   stop:vi.fn(async()=>{}),
   speak:vi.fn((_text,options)=>{fail=()=>options.onError?.(new Error("TTS failed"));})
  };
  const playback=playLessonSpeechToCompletion(adapter,"A complete dialogue.",{language:"en-IN",rate:1});
  await vi.waitFor(()=>expect(adapter.speak).toHaveBeenCalledOnce());
  fail();
  await expect(playback).resolves.toBe(false);
 });

 it("cancels active playback when the learner leaves the lesson",async()=>{
  const adapter:LessonSpeechAdapter={
   stop:vi.fn(async()=>{}),
   speak:vi.fn()
  };
  const playback=playLessonSpeechToCompletion(adapter,"A complete dialogue.",{language:"en-IN",rate:1});
  await vi.waitFor(()=>expect(adapter.speak).toHaveBeenCalledOnce());
  await cancelLessonSpeech(adapter);
  await expect(playback).resolves.toBe(false);
  expect(adapter.stop).toHaveBeenCalledTimes(2);
 });

});