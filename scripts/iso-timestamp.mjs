/** Strict ISO-8601 timestamp validation for human review provenance. */
export function isIsoTimestamp(value){
 if(typeof value!=="string")return false;
 const match=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
 if(!match)return false;
 const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
 const hour=Number(match[4]),minute=Number(match[5]),second=Number(match[6]);
 const leap=year%4===0&&(year%100!==0||year%400===0);
 const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
 if(month<1||month>12||day<1||day>days[month-1])return false;
 if(hour>23||minute>59||second>59)return false;
 if(match[8]!=="Z"){
  const offsetHour=Number(match[10]),offsetMinute=Number(match[11]);
  if(offsetHour>14||offsetMinute>59||(offsetHour===14&&offsetMinute!==0))return false;
 }
 return Number.isFinite(Date.parse(value));
}
