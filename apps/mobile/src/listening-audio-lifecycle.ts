/** Audio should pause whenever the app is not in the foreground. */
export function shouldPauseListeningAudio(nextAppState:string):boolean{
 return nextAppState!=="active";
}
