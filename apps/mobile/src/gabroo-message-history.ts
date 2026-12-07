/** Append server-returned messages without duplicating turns already shown in the conversation. */
export function appendUniqueGabrooMessages<T extends {id:string}>(current:T[],incoming:T[]):T[]{
 const seen=new Set<string>();
 const next:T[]=[];
 for(const message of [...current,...incoming]){
  if(seen.has(message.id))continue;
  seen.add(message.id);
  next.push(message);
 }
 return next;
}
