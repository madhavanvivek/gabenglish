/** Append server-returned messages without duplicating turns already shown in the conversation. */
export function appendUniqueGabrooMessages<T extends {id:string}>(current:T[],incoming:T[]):T[]{
 const seen=new Set(current.map(message=>message.id));
 const next=[...current];
 for(const message of incoming){
  if(seen.has(message.id))continue;
  seen.add(message.id);
  next.push(message);
 }
 return next;
}
