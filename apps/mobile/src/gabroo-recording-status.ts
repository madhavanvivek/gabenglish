/**
 * Treat an unexpected native recording stop as terminal. Intentional stops
 * detach the status listener before calling stopAndUnloadAsync().
 */
export function shouldFailClosedOnGabrooRecordingStatus(input:{
 captureExpected:boolean;
 isRecording:boolean;
}):boolean{
 return input.captureExpected&&!input.isRecording;
}
