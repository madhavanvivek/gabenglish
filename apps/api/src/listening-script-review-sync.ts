export type ListeningReviewStatus="pending"|"in_review"|"changes_requested"|"approved";
export type RegisterReviewerNote={text:string;reviewer:string;reviewed_at:string};
export type RegisterDecisionNote=RegisterReviewerNote & {role:string};

export function projectListeningReviewerNotes(input:{
 status:ListeningReviewStatus;
 notes:string|null;
 reviewer:string|null;
 reviewedAt:Date|string|null;
}):RegisterReviewerNote[]{
 if(input.status==="pending"||!input.notes)return [];
 if(!input.reviewer||!input.reviewedAt)throw new Error("An active reviewer note requires authenticated reviewer identity and review timestamp.");
 const timestamp=input.reviewedAt instanceof Date?input.reviewedAt.getTime():Date.parse(input.reviewedAt);
 if(!Number.isFinite(timestamp))throw new Error("Reviewer note timestamp is invalid.");
 const reviewedAt=new Date(timestamp).toISOString();
 return [{text:input.notes,reviewer:input.reviewer,reviewed_at:reviewedAt}];
}

export function projectListeningDecisionNotes(
 reviewers:Record<string,{notes:RegisterReviewerNote[]}|undefined>,
 roles:readonly string[]
):RegisterDecisionNote[]{
 return roles.flatMap(role=>(reviewers[role]?.notes??[]).map(note=>({...note,role})));
}
