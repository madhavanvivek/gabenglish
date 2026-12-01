export type SkillEvidenceStatus="insufficient_evidence"|"strong"|"needs_practice"|"developing";

export function classifySkillEvidence(exerciseCount:number,accuracy:number):SkillEvidenceStatus{
 if(!Number.isSafeInteger(exerciseCount)||exerciseCount<0)throw new Error("Exercise count must be a non-negative safe integer.");
 if(!Number.isFinite(accuracy)||accuracy<0||accuracy>100)throw new Error("Accuracy must be a percentage from 0 to 100.");
 if(exerciseCount<5)return "insufficient_evidence";
 if(accuracy>=80)return "strong";
 if(accuracy<=50)return "needs_practice";
 return "developing";
}
