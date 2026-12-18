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
