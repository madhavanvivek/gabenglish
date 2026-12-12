/** Accept a recognition response only while its request and conversation still own the UI. */
export function shouldAcceptGabrooTranscriptionResult(
 requestId:number,
 currentRequestId:number,
 captureConversationId:string,
 currentConversationId:string|null,
 screenFocused:boolean,
 appActive:boolean,
 consentGranted:boolean
):boolean {
 return requestId===currentRequestId
  && captureConversationId.length>0
  && captureConversationId===currentConversationId
  && screenFocused
  && appActive
  && consentGranted;
}

/** Choose background cleanup without racing an active native recorder operation. */
export function getGabrooTranscriptionBackgroundAction(
 uploadActive:boolean,
 nativeOperationActive:boolean,
 hasRecording:boolean,
 hasTemporaryUri:boolean
):"wait-for-upload"|"invalidate-native-operation"|"discard-audio"|"none" {
 if(uploadActive)return "wait-for-upload";
 if(nativeOperationActive)return "invalidate-native-operation";
 if(hasRecording||hasTemporaryUri)return "discard-audio";
 return "none";
}

/** True only while a capture still belongs to the conversation that created it. */
export function ownsGabrooTranscriptionCapture(
 captureConversationId:string,
 currentConversationId:string|null
):boolean {
 return captureConversationId.length>0&&captureConversationId===currentConversationId;
}

/** A failed request may discard audio only if both its request and capture are still current. */
export function shouldDiscardGabrooTranscriptionRequestAudio(
 requestId:number,
 currentRequestId:number,
 captureConversationId:string,
 currentConversationId:string|null
):boolean {
 return requestId===currentRequestId
  &&ownsGabrooTranscriptionCapture(captureConversationId,currentConversationId);
}

/** Discard an upload's capture after it settles whenever its request is no longer valid. */
export function shouldDiscardGabrooTranscriptionUploadAudio(
 requestId:number,
 currentRequestId:number,
 captureConversationId:string,
 currentConversationId:string|null,
 screenFocused:boolean,
 appActive:boolean,
 consentGranted:boolean
):boolean {
 return requestId!==currentRequestId
  ||!ownsGabrooTranscriptionCapture(captureConversationId,currentConversationId)
  ||!screenFocused
  ||!appActive
  ||!consentGranted;
}
