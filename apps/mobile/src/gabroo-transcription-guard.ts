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
