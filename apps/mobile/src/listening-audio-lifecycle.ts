/** Audio should pause whenever the app is not in the foreground. */
export function shouldPauseListeningAudio(nextAppState:string):boolean{
 return nextAppState!=="active";
}

/** A newly loaded clip may start only in the foreground and without an earlier interruption. */
export function shouldStartListeningAudio(appState:string,wasInterrupted:boolean):boolean{
 return appState==="active"&&wasInterrupted===false;
}
