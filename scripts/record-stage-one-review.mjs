import {readFileSync,writeFileSync} from "node:fs";
import {isIsoTimestamp} from "./iso-timestamp.mjs";

const args=process.argv.slice(2);
if(args[0]==="--")args.shift();
const values=new Map();
const allowedFlags=new Set(["--kind","--id","--role","--status","--reviewer","--notes","--reviewed-at","--dry-run"]);
for(let index=0;index<args.length;index++){
 const key=args[index];
 if(!allowedFlags.has(key)&&key!=="--help")throw new Error(`Unknown option: ${key}`);
 if(values.has(key.slice(2)))throw new Error(`Duplicate option: ${key}`);
 if(key==="--help"){console.log("Usage: pnpm stage1:record-review -- --kind lesson|listening_script|enrichment|speaking_alignment --id ID --role ROLE --status in_review|changes_requested|approved|pending --reviewer NAME [--notes TEXT] [--reviewed-at ISO_TIMESTAMP] [--dry-run]");process.exit(0);}
 if(key==="--dry-run"){values.set("dry-run","true");continue;}
 if(!key.startsWith("--")||!args[index+1]||args[index+1].startsWith("--"))throw new Error(`Expected a value after ${key}.`);
 values.set(key.slice(2),args[++index]);
}
const required=["kind","id","role","status"];
for(const key of required)if(!values.get(key))throw new Error(`Missing --${key}.`);
const kind=values.get("kind");
const id=values.get("id");
const role=values.get("role");
const status=values.get("status");
const reviewer=values.get("reviewer")?.trim()??"";
const notes=values.get("notes")?.trim()??"";
const allowed={
 lesson:["kerala_malayalam_editor","english_language_editor","learning_designer"],
 enrichment:["kerala_malayalam_editor","english_language_editor","learning_designer"],
 listening_script:["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"],
 speaking_alignment:["kerala_malayalam_editor","english_language_editor","learning_designer"]
};
if(!allowed[kind])throw new Error("--kind must be lesson, listening_script, enrichment or speaking_alignment.");
if(!allowed[kind].includes(role))throw new Error(`Role ${role} is not an editorial sign-off role for ${kind}; audio QA is a separate post-recording gate.`);
if(!["pending","in_review","changes_requested","approved"].includes(status))throw new Error("Unsupported review status.");
if(status!=="pending"&&!reviewer)throw new Error("Provide --reviewer for every active review decision.");
if(status==="changes_requested"&&!notes)throw new Error("Provide --notes when requesting changes.");
if(status==="pending"&&notes)throw new Error("Do not attach reviewer notes when resetting a review to pending.");
if(status==="pending"&&(reviewer||values.has("reviewed-at")))throw new Error("Do not provide --reviewer or --reviewed-at when resetting a review to pending.");
const reviewedAt=status==="pending"?null:(values.get("reviewed-at")??new Date().toISOString());
if(reviewedAt&&!isIsoTimestamp(reviewedAt))throw new Error("--reviewed-at must be a real ISO-8601 calendar timestamp with an explicit timezone.");
const alignmentKind=kind==="speaking_alignment";
const registerPath=alignmentKind?"content/review/stage-one-speaking-alignment-register.json":"content/review/stage-one-review-register.json";
const register=JSON.parse(readFileSync(registerPath,"utf8"));
const collection=alignmentKind?register.findings:kind==="lesson"?register.lesson_reviews:kind==="listening_script"?register.listening_reviews:register.enrichment_reviews;
const item=collection.find(entry=>entry.id===id);
if(!item)throw new Error(`Unknown ${kind} ID: ${id}`);
if(!item.reviewers?.[role])throw new Error(`Review role ${role} is not configured for ${id}.`);
const review=item.reviewers[role];
review.status=status;
review.reviewer=status==="pending"?null:reviewer;
review.reviewed_at=reviewedAt;
if(notes)review.notes=[...(review.notes??[]),{text:notes,reviewer,reviewed_at:reviewedAt}];
const allApproved=allowed[kind].every(requiredRole=>item.reviewers?.[requiredRole]?.status==="approved");
const hasChanges=allowed[kind].some(requiredRole=>item.reviewers?.[requiredRole]?.status==="changes_requested");
const hasInReview=allowed[kind].some(requiredRole=>item.reviewers?.[requiredRole]?.status==="in_review");
item.status=allApproved?"approved":item.status==="blocked"?"blocked":hasChanges?"changes_requested":hasInReview?"in_review":"pending_review";
item.decision=allApproved?"approved":hasChanges?"changes_requested":null;
item.updated_at=new Date().toISOString();
if(notes)item.decision_notes=[...(item.decision_notes??[]),{text:notes,role,reviewer,reviewed_at:reviewedAt}];
if(alignmentKind){
 register.summary.approved_findings=register.findings.filter(entry=>entry.status==="approved"&&entry.decision==="approved").length;
}else{
 register.summary.approved_lessons=register.lesson_reviews.filter(entry=>entry.status==="approved"&&entry.decision==="approved").length;
 register.summary.approved_enrichment_entries=(register.enrichment_reviews??[]).filter(entry=>entry.status==="approved"&&entry.decision==="approved").length;
 register.summary.approved_listening_scripts=register.listening_reviews.filter(entry=>entry.status==="approved"&&entry.decision==="approved").length;
}
const output=JSON.stringify(register,null,2)+"\n";
if(values.get("dry-run")==="true"){console.log(output);process.exit(0);}
writeFileSync(registerPath,output);
console.log(`Updated ${kind} ${id}: ${role} -> ${status}; item status: ${item.status}. Run pnpm ${alignmentKind?"validate:curriculum":"validate:stage1-review"} before committing.`);
