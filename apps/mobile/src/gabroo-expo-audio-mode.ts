export type GabrooLegacyAudioMode={
 allowsRecordingIOS?:boolean;
 playsInSilentModeIOS?:boolean;
 shouldDuckAndroid?:boolean;
};

export type GabrooExpoAudioMode={
 allowsRecording:boolean;
 playsInSilentMode:boolean;
 interruptionMode:"duckOthers"|"doNotMix";
 interruptionModeAndroid:"duckOthers"|"doNotMix";
};

/** Translate the existing Gabroo mode contract to Expo SDK 53 expo-audio. */
export function mapGabrooAudioMode(mode:GabrooLegacyAudioMode):GabrooExpoAudioMode{
 const interruption=mode.shouldDuckAndroid?"duckOthers":"doNotMix";
 return {
  allowsRecording:mode.allowsRecordingIOS??false,
  playsInSilentMode:mode.playsInSilentModeIOS??true,
  interruptionMode:interruption,
  interruptionModeAndroid:interruption
 };
}
