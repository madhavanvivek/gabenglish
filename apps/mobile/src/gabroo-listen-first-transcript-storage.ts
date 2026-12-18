import * as SecureStore from "expo-secure-store";

const CONVERSATION_ID_PATTERN=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function keyFor(conversationId:string){
 return "gabroo_listen_first_heard_v1_"+conversationId;
}

/** Persist that this learner completed playback for this tutor reply on this device. */
export async function markGabrooListenFirstReplyHeard(conversationId:string,messageId:string):Promise<void>{
 if(!CONVERSATION_ID_PATTERN.test(conversationId)||!messageId.trim())throw new Error("Invalid Gabroo listening receipt.");
 await SecureStore.setItemAsync(keyFor(conversationId),messageId);
}

/** Return the reply already heard on this device, if any. */
export async function getGabrooListenFirstReplyHeard(conversationId:string):Promise<string|null>{
 if(!CONVERSATION_ID_PATTERN.test(conversationId))return null;
 return SecureStore.getItemAsync(keyFor(conversationId));
}
