import {describe,expect,it,vi} from "vitest";
import {attachGabrooExpoAudioStream} from "./gabroo-expo-audio-stream-adapter";
import {createGabrooNativeAudioCaptureController} from "./gabroo-native-audio-capture";
import {createGabrooRealtimeAudioSender} from "./gabroo-realtime-audio-sender";
import {createGabrooRealtimeTurnCoordinator} from "./gabroo-realtime-turn";

const audio={codec:"pcm_s16le" as const,sample_rate_hz:16_000 as const,channels:1 as const};

describe("Gabroo native-to-realtime audio pipeline",()=>{
 it("routes a native PCM callback through capture, resampling, framing and turn drain",async()=>{
  const sent:Array<{sequence:number;bytes:number}>=[];
  const sender=createGabrooRealtimeAudioSender({
   sendFrame:(sequence,payload)=>sent.push({sequence,bytes:payload.byteLength}),
   getBufferedAmount:()=>0,isOpen:()=>true
  });
  const stream={
   sampleRate:48_000,channels:1,isStreaming:false,
   start:vi.fn(async()=>{stream.isStreaming=true;}),
   stop:vi.fn(async()=>{stream.isStreaming=false;})
  };
  const captureErrors:Error[]=[];
  let bridge:{onBuffer:(buffer:{data:ArrayBuffer;encoding:"float32"|"int16";sampleRate:number;channels:number;timestamp?:number})=>void}|undefined;
  const calls:string[]=[];
  const connection={
   startTurn:vi.fn(()=>calls.push("turn.start")),
   endTurn:vi.fn(()=>calls.push("turn.end")),
   interrupt:vi.fn((id:string)=>calls.push("turn.interrupt:"+id)),
   createAudioSender:vi.fn(()=>sender)
  };
  const coordinator=createGabrooRealtimeTurnCoordinator({
   connection,
   createCapture:turnSender=>{
    const controller=createGabrooNativeAudioCaptureController({
     requestPermission:async()=>true,
     sender:turnSender,
     isForeground:()=>true,
     onError:error=>captureErrors.push(error)
    });
    bridge=attachGabrooExpoAudioStream({
     stream,
     controller,
     requestedSampleRate:48_000,
     requestedChannels:1
    });
    return controller;
   }
  });

  await coordinator.start("native-pipeline-turn",audio);
  expect(coordinator.state).toBe("capturing");
  expect(stream.start).toHaveBeenCalledOnce();

  const samples=new Float32Array(4_800);
  for(let index=0;index<samples.length;index+=1){
   samples[index]=0.5*Math.sin(2*Math.PI*440*index/48_000);
  }
  const data=samples.buffer.slice(samples.byteOffset,samples.byteOffset+samples.byteLength);
  bridge!.onBuffer({data,encoding:"float32",sampleRate:48_000,channels:1,timestamp:1});
  await vi.waitFor(()=>expect(sent).toHaveLength(1));

  expect(sent).toEqual([{sequence:0,bytes:3_200}]);
  const stopped=await coordinator.stop();
  expect(stopped).toEqual({completed:true,reason:"audio_drained"});
  expect(stream.stop).toHaveBeenCalledOnce();
  expect(calls).toEqual(["turn.start","turn.end"]);
  expect(coordinator.state).toBe("idle");
  expect(captureErrors).toEqual([]);
 });

 it("does not forward callbacks received before capture starts or after the app backgrounds",async()=>{
  let foreground=true;
  const sender=createGabrooRealtimeAudioSender({
   sendFrame:()=>{},getBufferedAmount:()=>0,isOpen:()=>true
  });
  const stream={sampleRate:48_000,channels:1,isStreaming:false,start:async()=>{stream.isStreaming=true;},stop:async()=>{stream.isStreaming=false;}};
  const controller=createGabrooNativeAudioCaptureController({
   requestPermission:async()=>true,sender,isForeground:()=>foreground
  });
  const bridge=attachGabrooExpoAudioStream({stream,controller});
  const samples=new Float32Array(4_800);
  const data=samples.buffer.slice(samples.byteOffset,samples.byteOffset+samples.byteLength);
  bridge.onBuffer({data,encoding:"float32",sampleRate:48_000,channels:1});
  expect(sender.queuedBytes).toBe(0);
  await controller.start({consentGranted:true});
  foreground=false;
  bridge.onBuffer({data,encoding:"float32",sampleRate:48_000,channels:1});
  await vi.waitFor(()=>expect(controller.isActive).toBe(false));
  await vi.waitFor(()=>expect(sender.isClosed).toBe(true));
 });
});
