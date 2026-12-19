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
