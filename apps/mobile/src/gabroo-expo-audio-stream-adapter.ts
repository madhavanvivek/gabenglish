import type {GabrooNativeAudioStream} from "./gabroo-native-audio-capture";

/** Structural subset of expo-audio's AudioStream class, kept dependency-free for SDK 53 CI. */
export type ExpoAudioStreamPort={
 start:()=>Promise<void>;
 stop:()=>void|Promise<void>;
 isStreaming?:boolean;
 sampleRate?:number;
 channels?:number;
};

export type ExpoAudioPcmBuffer={
 data:ArrayBuffer;
 encoding:"float32"|"int16";
 sampleRate:number;
 channels:number;
 timestamp?:number;
};

export type GabrooCaptureControllerPort={
 attachStream:(stream:GabrooNativeAudioStream)=>void;
 onBuffer:(buffer:ExpoAudioPcmBuffer)=>void;
};

/**
 * Bind the `stream` member returned by Expo SDK 56+'s `useAudioStream`
 * hook and the matching `onBuffer` callback supplied in its hook options to
 * the tested foreground capture controller. Keep this adapter structural so
 * the SDK 53 app can typecheck and test the capture pipeline before its native
 * dependency upgrade; do not import the hook from this module yet.
 *
 * The actual sample rate/channels from every native callback are preserved;
 * the PCM normalizer, not the requested stream configuration, decides the
 * exact wire format.
 */
export function attachGabrooExpoAudioStream(input:{
 stream:ExpoAudioStreamPort;
 controller:GabrooCaptureControllerPort;
 requestedSampleRate?:number;
 requestedChannels?:number;
}){
 const nativeStream:GabrooNativeAudioStream={
  start:()=>input.stream.start(),
  stop:()=>input.stream.stop(),
  get sampleRate(){return input.stream.sampleRate??input.requestedSampleRate??48_000;},
  get channels(){return input.stream.channels??input.requestedChannels??1;},
  get isStreaming(){return input.stream.isStreaming??false;}
 };
 input.controller.attachStream(nativeStream);
 return {
  onBuffer:(buffer:ExpoAudioPcmBuffer)=>input.controller.onBuffer({
   data:buffer.data,
   encoding:buffer.encoding,
   sampleRate:buffer.sampleRate,
   channels:buffer.channels
  })
 };
}
