import {isIsoTimestamp} from "./iso-timestamp.mjs";
const ACTIVE_REVIEW_STATUSES=new Set(["in_review","changes_requested","approved"]);
export function validateReviewerEvidence(review){
 const errors=[];
 if(!review||typeof review!=="object")return ["review record must be an object"];
 if(ACTIVE_REVIEW_STATUSES.has(review.status)&&
  (typeof review.reviewer!=="string"||!review.reviewer.trim()||!isIsoTimestamp(review.reviewed_at))){
  errors.push("active review requires reviewer identity and a valid ISO-8601 timestamp");
 }
 if(review.status==="pending"&&(review.reviewer!==null||review.reviewed_at!==null)){
  errors.push("pending review cannot retain reviewer identity or timestamp");
 }
 if(!Array.isArray(review.notes))errors.push("review notes must be an array");
 else for(const note of review.notes){
  if(!note||typeof note.text!=="string"||!note.text.trim()||typeof note.reviewer!=="string"||!note.reviewer.trim()||!isIsoTimestamp(note.reviewed_at)){
   errors.push("review note requires text, reviewer identity and a valid ISO-8601 timestamp");
  }
 }
 if(review.status==="changes_requested"){
  const matching=Array.isArray(review.notes)&&review.notes.some(note=>
   typeof note?.text==="string"&&note.text.trim()&&note.reviewer===review.reviewer&&note.reviewed_at===review.reviewed_at
  );
  if(!matching)errors.push("changes_requested review requires a matching reviewer note");
 }
 return errors;
}
