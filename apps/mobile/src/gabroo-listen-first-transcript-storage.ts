import * as SecureStore from "expo-secure-store";

function keyFor(conversationId:string){
 return "gabroo_listen_first_heard_v1_"+conversationId;
}

/** Persist that this learner completed playback for this tutor reply on this device. */
export async function markGabrooListenFirstReplyHeard(conversationId:string,messageId:string):Promise<void>{
 if(!/^[0-9a-f-]{36}$/i.test(conversationId)||!messageId.trim())throw new Error("Invalid Gabroo listening receipt.");
 await SecureStore.setItemAsync(keyFor(conversationId),messageId);
}

/** Return the reply already heard on this device, if any. */
export async function getGabrooListenFirstReplyHeard(conversationId:string):Promise<string|null>{
 if(!/^[0-9a-f-]{36}$/i.test(conversationId))return null;
 return SecureStore.getItemAsync(keyFor(conversationId));
}
