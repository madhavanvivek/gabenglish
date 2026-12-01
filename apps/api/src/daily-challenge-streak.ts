export function localDateForTimezone(date:Date,timezone:string){
 let parts:Intl.DateTimeFormatPart[];
 try{
  parts=new Intl.DateTimeFormat("en-US",{
   timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit"
  }).formatToParts(date);
 }catch{
  parts=new Intl.DateTimeFormat("en-US",{
   timeZone:"UTC",year:"numeric",month:"2-digit",day:"2-digit"
  }).formatToParts(date);
 }
 const values=Object.fromEntries(parts.filter(part=>part.type!=="literal").map(part=>[part.type,part.value]));
 return values.year+"-"+values.month+"-"+values.day;
}
