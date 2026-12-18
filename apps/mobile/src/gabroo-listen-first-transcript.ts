/** Identify a listen-first activity request without depending on mutable UI state. */
export function isGabrooListenFirstPrompt(message:string):boolean {
 return message.includes("LISTEN FIRST, THEN SPEAK");
}

/** Conceal only the first tutor reply selected for a listen-first exercise. */
export function shouldConcealGabrooListenFirstTranscript(
 messageId:string,
 hiddenMessageId:string|null,
):boolean {
 return hiddenMessageId!==null&&messageId===hiddenMessageId;
}

/** Find the tutor reply paired with the latest listen-first learner prompt. */
export function findPendingGabrooListenFirstReply(
 messages:ReadonlyArray<{id:string;role:string;content:string}>,
):string|null {
 let latestPromptIndex=-1;
 for(let index=0;index<messages.length;index++){
  const message=messages[index];
  if(message.role==="user"&&isGabrooListenFirstPrompt(message.content))latestPromptIndex=index;
 }
 if(latestPromptIndex<0)return null;
 for(let index=latestPromptIndex+1;index<messages.length;index++){
  const message=messages[index];
  if(message.role==="assistant")return message.id;
  if(message.role==="user")return null;
 }
 return null;
}

/** Record a listen-first receipt only after every segment finishes on the active playback run. */
export function shouldRecordGabrooListenFirstPlaybackReceipt(
 messageId:string,
 hiddenMessageId:string|null,
 allSegmentsCompleted:boolean,
 playbackStillCurrent:boolean,
 playbackConversationId:string|null,
 activeConversationId:string|null,
):boolean {
 return allSegmentsCompleted&&playbackStillCurrent&&!!playbackConversationId&&playbackConversationId===activeConversationId&&shouldConcealGabrooListenFirstTranscript(messageId,hiddenMessageId);
}
