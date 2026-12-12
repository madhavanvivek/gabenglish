/** Accept a recognition response only while its request and conversation still own the UI. */
export function shouldAcceptGabrooTranscriptionResult(
 requestId:number,
 currentRequestId:number,
 captureConversationId:string,
 currentConversationId:string|null,
 screenFocused:boolean,
 appActive:boolean
):boolean {
 return requestId===currentRequestId
  && captureConversationId.length>0
  && captureConversationId===currentConversationId
  && screenFocused
  && appActive;
}

/** Cleanup may touch capture state only while the original conversation still owns it. */
export function shouldDiscardGabrooTranscriptionCapture(
 requestConversationId:string,
 currentConversationId:string|null
):boolean {
 return requestConversationId.length>0&&requestConversationId===currentConversationId;
}

export interface GabrooTranscriptionStartConditions {
 conversationSelected:boolean;
 learnerConsentGranted:boolean;
 recognitionAvailable:boolean;
 microphonePermissionGranted:boolean;
 appActive:boolean;
 screenFocused:boolean;
 recordingOperationInFlight:boolean;
 transcriptionUploadInFlight:boolean;
 transcriptionRecordingExists:boolean;
 localTestRecordingExists:boolean;
}

/** Do not begin a transcription capture unless every prerequisite is already satisfied. */
export function shouldStartGabrooTranscription(conditions:GabrooTranscriptionStartConditions):boolean {
 return conditions.conversationSelected
  && conditions.learnerConsentGranted
  && conditions.recognitionAvailable
  && conditions.microphonePermissionGranted
  && conditions.appActive
  && conditions.screenFocused
  && !conditions.recordingOperationInFlight
  && !conditions.transcriptionUploadInFlight
  && !conditions.transcriptionRecordingExists
  && !conditions.localTestRecordingExists;
}
