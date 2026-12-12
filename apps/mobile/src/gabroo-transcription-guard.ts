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
