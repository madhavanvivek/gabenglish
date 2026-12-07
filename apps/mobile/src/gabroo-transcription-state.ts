export type GabrooTranscriptionActivity = {
 uploadActive:boolean;
 operationActive:boolean;
 recordingPresent:boolean;
 audioUriPresent:boolean;
};

/** True while any stage of a learner transcription can be interrupted. */
export function isGabrooTranscriptionActive(activity:GabrooTranscriptionActivity):boolean{
 return activity.uploadActive||activity.operationActive||activity.recordingPresent||activity.audioUriPresent;
}
