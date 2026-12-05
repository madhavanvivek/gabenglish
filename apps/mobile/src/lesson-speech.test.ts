import {describe,expect,it,vi} from "vitest";
import {playLessonSpeech,type LessonSpeechAdapter} from "./lesson-speech.js";

describe("playLessonSpeech",()=>{
 it("stops the previous clip before speaking the selected lesson text",async()=>{
  const events:string[]=[];
  const adapter:LessonSpeechAdapter={
   stop:vi.fn(async()=>{events.push("stop");}),
   speak:vi.fn((text,options)=>{events.push("speak:"+text+":"+options.language+":"+options.rate);})
  };

  await playLessonSpeech(adapter,"I need some water.",{language:"en-IN",rate:0.85});

  expect(events).toEqual(["stop","speak:I need some water.:en-IN:0.85"]);
  expect(adapter.stop).toHaveBeenCalledOnce();
  expect(adapter.speak).toHaveBeenCalledWith("I need some water.",{language:"en-IN",rate:0.85});
 });

 it("does not overlap speech if stopping the previous clip fails",async()=>{
  const adapter:LessonSpeechAdapter={stop:vi.fn(async()=>{throw new Error("audio stop failed");}),speak:vi.fn()};

  await expect(playLessonSpeech(adapter,"Hello.",{language:"en-IN",rate:1})).rejects.toThrow("audio stop failed");
  expect(adapter.speak).not.toHaveBeenCalled();
 });
});
