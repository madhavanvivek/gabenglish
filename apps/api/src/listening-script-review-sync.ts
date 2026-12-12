export type ListeningReviewStatus="pending"|"in_review"|"changes_requested"|"approved";
export type RegisterReviewerNote={text:string;reviewer:string;reviewed_at:string};
export type RegisterDecisionNote=RegisterReviewerNote & {role:string};

function parseReviewTimestamp(value:Date|string):number|null{
 if(value instanceof Date){
  const timestamp=value.getTime();
  return Number.isFinite(timestamp)?timestamp:null;
 }
 const match=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
 if(!match)return null;
 const [,yearText,monthText,dayText,hourText,minuteText,secondText,zone,sign,offsetHourText,offsetMinuteText]=match;
 const year=Number(yearText),month=Number(monthText),day=Number(dayText);
 const hour=Number(hourText),minute=Number(minuteText),second=Number(secondText);
 const daysInMonth=new Date(Date.UTC(year,month,0)).getUTCDate();
 if(month<1||month>12||day<1||day>daysInMonth||hour>23||minute>59||second>59)return null;
 if(zone!=="Z"){
  const offsetHour=Number(offsetHourText),offsetMinute=Number(offsetMinuteText);
  if(offsetHour>14||offsetMinute>59||(offsetHour===14&&offsetMinute!==0))return null;
 }
 const timestamp=Date.parse(value);
 return Number.isFinite(timestamp)?timestamp:null;
}

export function projectListeningReviewerNotes(input:{
 status:ListeningReviewStatus;
 notes:string|null;
 reviewer:string|null;
 reviewedAt:Date|string|null;
}):RegisterReviewerNote[]{
 if(input.status==="pending"||!input.notes)return [];
 if(!input.reviewer||!input.reviewedAt)throw new Error("An active reviewer note requires authenticated reviewer identity and review timestamp.");
 const timestamp=parseReviewTimestamp(input.reviewedAt);
 if(timestamp===null)throw new Error("Reviewer note timestamp is invalid.");
 const reviewedAt=new Date(timestamp).toISOString();
 return [{text:input.notes,reviewer:input.reviewer,reviewed_at:reviewedAt}];
}

export function projectListeningDecisionNotes(
 reviewers:Record<string,{notes:RegisterReviewerNote[]}|undefined>,
 roles:readonly string[]
):RegisterDecisionNote[]{
 return roles.flatMap(role=>(reviewers[role]?.notes??[]).map(note=>({...note,role})));
}
