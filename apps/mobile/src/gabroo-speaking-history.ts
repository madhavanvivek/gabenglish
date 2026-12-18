import type {GabrooSpeakingActivity} from "./auth-api";

/**
 * Merge a cursor page of older speaking turns into the currently displayed
 * activity. Prefer the already-visible copy when a turn appears in both pages,
 * keep turns in chronological order, and take pagination metadata from the
 * newly fetched (older) page.
 */
export function mergeGabrooSpeakingHistoryPages(
 current:GabrooSpeakingActivity,
 older:GabrooSpeakingActivity
):GabrooSpeakingActivity {
 const byId=new Map<string,GabrooSpeakingActivity["turns"][number]>();
 for(const turn of older.turns)byId.set(turn.id,turn);
 for(const turn of current.turns)byId.set(turn.id,turn);
 const turns=[...byId.values()].sort((a,b)=>a.sequence_number-b.sequence_number);
 return {...older,turns};
}

/**
 * A page request may update the visible history only while both its
 * conversation and the action generation that started it remain current.
 */
export function isGabrooSpeakingHistoryRequestCurrent(input:{
 activeConversationId:string|null;
 requestedConversationId:string;
 actionGeneration:number;
 currentActionGeneration:number;
}):boolean {
 return input.activeConversationId===input.requestedConversationId&&
  input.actionGeneration===input.currentActionGeneration;
}

/**
 * Re-check request identity inside a state updater. React may defer an updater
 * after the response handler's initial guard, so checking only before scheduling
 * the update can let an old page overwrite a newly selected conversation.
 */
export function mergeGabrooSpeakingHistoryPageForRequest(
 current:GabrooSpeakingActivity|null,
 older:GabrooSpeakingActivity,
 request:{activeConversationId:string|null;requestedConversationId:string;actionGeneration:number;currentActionGeneration:number}
):GabrooSpeakingActivity|null {
 if(!isGabrooSpeakingHistoryRequestCurrent(request))return current;
 return current?mergeGabrooSpeakingHistoryPages(current,older):older;
}
