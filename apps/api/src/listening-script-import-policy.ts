export interface ListeningScriptImportSnapshot {
 source_version:string;
 content:unknown;
}

export function stableListeningScriptJson(value:unknown):string{
 return JSON.stringify(value,(_key,item)=>item&&typeof item==="object"&&!Array.isArray(item)
  ?Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b)))
  :item);
}

/** A changed source revision invalidates sign-offs; formatting/key order alone does not. */
export function shouldResetListeningScriptReviews(
 existing:ListeningScriptImportSnapshot|undefined,
 incoming:ListeningScriptImportSnapshot
):boolean{
 if(!existing)return false;
 return existing.source_version!==incoming.source_version||
  stableListeningScriptJson(existing.content)!==stableListeningScriptJson(incoming.content);
}
