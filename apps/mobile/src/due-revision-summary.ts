export function getDueRevisionSummary(revisionAttempts:number,lastOutcome:"again"|"good"|null):string{
 const attempts=Number.isFinite(revisionAttempts)?Math.max(0,Math.floor(revisionAttempts)):0;
 const count=attempts===1?"1 revision attempt":attempts+" revision attempts";
 if(attempts===0)return "First revision is due";
 if(lastOutcome==="again")return count+" · Last recall needs another look";
 if(lastOutcome==="good")return count+" · Last recall was marked good";
 return count+" · Ready to practise again";
}
