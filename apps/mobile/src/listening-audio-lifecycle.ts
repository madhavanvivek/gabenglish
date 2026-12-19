/** Audio should pause whenever the app is not in the foreground. */
export function shouldPauseListeningAudio(nextAppState:string):boolean{
 return nextAppState!=="active";
}

/** A newly loaded clip may start only in the foreground and without an earlier interruption. */
export function shouldStartListeningAudio(appState:string,wasInterrupted:boolean):boolean{
 return appState==="active"&&wasInterrupted===false;
}

/** Avoid overlapping native pause requests when iOS emits inactive then background. */
export function shouldBeginListeningPause(appState:string,pauseInFlight:boolean):boolean{
 return shouldPauseListeningAudio(appState)&&pauseInFlight===false;
}

/** Ignore completion callbacks from an unloaded or superseded native sound. */
export function isCurrentListeningPlayback(requestId:number,currentRequestId:number,mounted:boolean):boolean{
 return mounted&&requestId===currentRequestId;
}

/** Prevent native controls from overlapping audio load or pause operations. */
export function shouldDisableListeningControls(loading:boolean,pausing:boolean,changingSpeed:boolean=false,starting:boolean=false):boolean{
 return loading||pausing||changingSpeed||starting;
}

export type ListeningPlaybackProfile="natural"|"slow";
export type ListeningAudioProfiles={slow_clear:string;natural_paced:string};

/** Select the actual reviewed recording when both profiles are available. */
export function getListeningAudioSource(audioUrl:string|undefined,audioProfiles:ListeningAudioProfiles|undefined,profile:ListeningPlaybackProfile):string{
 if(audioProfiles)return audioProfiles[profile==="slow"?"slow_clear":"natural_paced"];
 return audioUrl??"";
}

/** Profile recordings are authored at their intended pace; only legacy clips use rate adjustment. */
export function getListeningAudioRate(audioProfiles:ListeningAudioProfiles|undefined,profile:ListeningPlaybackProfile):number{
 return audioProfiles?1:profile==="slow"?0.8:1;
}
