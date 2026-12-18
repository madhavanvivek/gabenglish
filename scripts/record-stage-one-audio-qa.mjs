import {readFileSync,writeFileSync} from "node:fs";
import {isIsoTimestamp} from "./iso-timestamp.mjs";

const args=process.argv.slice(2);
if(args[0]==="--")args.shift();
const values=new Map();
const checks=[];
const flags=new Set(["--script-id","--profile","--status","--reviewer","--notes","--reviewed-at","--dry-run","--check"]);
for(let i=0;i<args.length;i++){
 const flag=args[i];
 if(flag==="--help"){
  console.log("Usage: pnpm stage1:record-audio-qa -- --script-id ID --profile slow_clear|natural_paced --status in_progress|changes_requested|approved --reviewer NAME [--check key=pending|passed|failed|not_applicable]... [--notes TEXT] [--reviewed-at ISO_TIMESTAMP] [--dry-run]");
  process.exit(0);
 }
 if(!flags.has(flag))throw new Error("Unknown option: "+flag);
 if(flag==="--dry-run"){if(values.has("dry-run"))throw new Error("Duplicate option: "+flag);values.set("dry-run","true");continue;}
 if(!args[i+1]||args[i+1].startsWith("--"))throw new Error("Expected a value after "+flag+".");
 const value=args[++i];
 if(flag==="--check"){checks.push(value);continue;}
 const key=flag.slice(2);
 if(values.has(key))throw new Error("Duplicate option: "+flag);
 values.set(key,value);
}
for(const key of ["script-id","profile","status","reviewer"])if(!values.get(key)?.trim())throw new Error("Missing --"+key+".");
const scriptId=values.get("script-id");
const profile=values.get("profile");
const status=values.get("status");
const reviewer=values.get("reviewer").trim();
const notes=values.get("notes")?.trim()??"";
if(!["slow_clear","natural_paced"].includes(profile))throw new Error("--profile must be slow_clear or natural_paced.");
if(!["in_progress","changes_requested","approved"].includes(status))throw new Error("Unsupported audio QA status.");
if(status==="changes_requested"&&!notes)throw new Error("Provide --notes when requesting audio changes.");
const reviewedAt=values.get("reviewed-at")??new Date().toISOString();
if(!isIsoTimestamp(reviewedAt))throw new Error("--reviewed-at must be a real ISO-8601 calendar timestamp with an explicit timezone.");
const requiredChecks=[
 "script_approved","speaker_assignment_confirmed","wording_matches_approved_script","pronunciation_checked",
 "intelligibility_phone_speaker","intelligibility_headphones","no_clipping_or_distortion","noise_floor_acceptable",
 "leading_trailing_silence_checked","loudness_consistent","playback_profile_verified","transcript_timing_verified"
];
const outcomes=new Map();
for(const entry of checks){
 const split=entry.indexOf("=");
 if(split<1)throw new Error("Each --check must use key=outcome.");
 const key=entry.slice(0,split),outcome=entry.slice(split+1);
 if(!requiredChecks.includes(key))throw new Error("Unknown audio QA check: "+key);
 if(!["pending","passed","failed","not_applicable"].includes(outcome))throw new Error("Invalid outcome for "+key+".");
 if(outcomes.has(key))throw new Error("Duplicate audio QA check: "+key);
 outcomes.set(key,outcome);
}
const manifestPath="content/review/stage-one-listening-recording-manifest.json";
const registerPath="content/review/stage-one-review-register.json";
const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
const register=JSON.parse(readFileSync(registerPath,"utf8"));
if(manifest.status!=="planning_only")throw new Error("Audio QA recording tool only operates on the planning-only Stage 1 manifest.");
const review=register.listening_reviews.find(item=>item.id===scriptId);
if(!review)throw new Error("Unknown listening script ID: "+scriptId);
const editorialRoles=["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"];
if(!editorialRoles.every(role=>review.reviewers?.[role]?.status==="approved"))throw new Error("Audio QA cannot begin until all three listening-script editorial roles are approved.");
const slots=manifest.assets.filter(item=>item.listening_script_id===scriptId);
if(slots.length!==2||!slots.some(item=>item.profile==="slow_clear")||!slots.some(item=>item.profile==="natural_paced"))throw new Error("The listening script must have exactly one slot for each recording profile.");
for(const slot of slots){
 if(!slot.audio_file||!slot.checksum_sha256||!/^[a-f0-9]{64}$/i.test(slot.checksum_sha256)||!Number.isFinite(slot.duration_ms)||slot.duration_ms<=0||!slot.recorded_by?.trim()||!isIsoTimestamp(slot.recorded_at)){
  throw new Error("Both recording profiles need real audio files, SHA-256 checksums, durations and recording provenance before audio QA can begin.");
 }
}
const slot=slots.find(item=>item.profile===profile);
if(status==="approved"){
 for(const key of requiredChecks){
  if(outcomes.has(key))slot.checks[key]=outcomes.get(key);
  if(slot.checks[key]!=="passed")throw new Error("Audio QA approval requires every check to be passed; unresolved: "+key+".");
 }
 if([...outcomes.keys()].some(key=>!requiredChecks.includes(key)))throw new Error("Unknown QA check.");
}else{
 for(const [key,outcome] of outcomes)slot.checks[key]=outcome;
 if(status==="changes_requested"&&!requiredChecks.some(key=>slot.checks[key]==="failed"))throw new Error("A change request requires at least one failed recording QA check.");
}
slot.qa_status=status==="approved"?"approved":status==="changes_requested"?"changes_requested":"in_progress";
slot.status=status==="approved"?"qa_approved":status==="changes_requested"?"qa_changes_requested":"recorded_pending_qa";
slot.qa_reviewer=reviewer;
slot.qa_reviewed_at=reviewedAt;
if(notes){
 slot.qa_notes=[...(slot.qa_notes??[]),{text:notes,reviewer,reviewed_at:reviewedAt}];
}
const bothApproved=slots.every(item=>item.status==="qa_approved"&&item.qa_status==="approved");
const anyChanges=slots.some(item=>item.status==="qa_changes_requested"&&item.qa_status==="changes_requested");
const qaReview=review.reviewers.audio_qa;
qaReview.status=bothApproved?"approved":anyChanges?"changes_requested":"in_review";
qaReview.reviewer=reviewer;
qaReview.reviewed_at=reviewedAt;
if(notes)qaReview.notes=[...(qaReview.notes??[]),{text:notes,reviewer,reviewed_at:reviewedAt}];
const manifestOutput=JSON.stringify(manifest,null,2)+"\n";
const registerOutput=JSON.stringify(register,null,2)+"\n";
if(values.get("dry-run")==="true"){
 console.log(JSON.stringify({manifest,register},null,2));
 process.exit(0);
}
writeFileSync(manifestPath,manifestOutput);
writeFileSync(registerPath,registerOutput);
console.log("Updated audio QA for "+scriptId+" / "+profile+": "+status+"; audio_qa reviewer status: "+qaReview.status+". Run pnpm validate:stage1-review before committing.");
