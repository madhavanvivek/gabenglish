export function appendUniqueMessagesById<T extends {id:string}>(current:readonly T[],incoming:readonly T[]):T[]{
 const seen=new Set(current.map(message=>message.id));
 const next=[...current];
 for(const message of incoming){
  if(seen.has(message.id))continue;
  seen.add(message.id);
  next.push(message);
 }
 return next;
}
