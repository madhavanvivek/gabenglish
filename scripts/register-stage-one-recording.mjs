import {createHash} from "node:crypto";
import {readFileSync,writeFileSync,statSync} from "node:fs";
import {resolve} from "node:path";
import {isIsoTimestamp} from "./iso-timestamp.mjs";

const args=process.argv.slice(2);
if(args[0]==="--")args.shift();
const values=new Map();
const flags=new Set(["--script-id","--profile","--audio-file","--source-file","--duration-ms","--recorded-by","--recorded-at","--dry-run","--replace-after-changes-requested"]);
for(let i=0;i<args.length;i++){
 const flag=args[i];
 if(flag==="--help"){
  console.log("Usage: pnpm stage1:register-recording -- --script-id ID --profile slow_clear|natural_paced --audio-file https://... --source-file /path/to/recording.wav --duration-ms N --recorded-by NAME [--recorded-at ISO_TIMESTAMP] [--replace-after-changes-requested] [--dry-run]");
  process.exit(0);
 }
 if(!flags.has(flag))throw new Error("Unknown option: "+flag);
 if(flag==="--dry-run"||flag==="--replace-after-changes-requested"){
  const key=flag.slice(2);
  if(values.has(key))throw new Error("Duplicate option: "+flag);
  values.set(key,"true");continue;
 }
 if(!args[i+1]||args[i+1].startsWith("--"))throw new Error("Expected a value after "+flag+".");
 if(values.has(flag.slice(2)))throw new Error("Duplicate option: "+flag);
 values.set(flag.slice(2),args[++i]);
}
for(const key of ["script-id","profile","audio-file","source-file","duration-ms","recorded-by"])if(!values.get(key)?.trim())throw new Error("Missing --"+key+".");
const scriptId=values.get("script-id"),profile=values.get("profile");
if(!["slow_clear","natural_paced"].includes(profile))throw new Error("--profile must be slow_clear or natural_paced.");
const reference=values.get("audio-file").trim();
let parsed;
try{parsed=new URL(reference);}catch{throw new Error("--audio-file must be a durable https://, s3://, or gs:// asset reference.");}
if(!["https:","s3:","gs:"].includes(parsed.protocol)||!parsed.hostname)throw new Error("--audio-file must be a durable https://, s3://, or gs:// asset reference.");
if(parsed.username||parsed.password||parsed.search||parsed.hash||!parsed.pathname||parsed.pathname==="/")throw new Error("--audio-file must identify a durable object path and must not contain credentials, query parameters, or fragments; use a stable object reference.");
const sourcePath=resolve(values.get("source-file"));
const info=statSync(sourcePath);
if(!info.isFile()||info.size===0)throw new Error("--source-file must point to a non-empty local recording file.");
const bytes=readFileSync(sourcePath);
const checksum=createHash("sha256").update(bytes).digest("hex");
const duration=Number(values.get("duration-ms"));
if(!Number.isSafeInteger(duration)||duration<=0)throw new Error("--duration-ms must be a positive integer.");
const recordedBy=values.get("recorded-by").trim();
const recordedAt=values.get("recorded-at")??new Date().toISOString();
if(!isIsoTimestamp(recordedAt))throw new Error("--recorded-at must be a real ISO-8601 calendar timestamp with an explicit timezone.");
const manifestPath="content/review/stage-one-listening-recording-manifest.json";
const registerPath="content/review/stage-one-review-register.json";
const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
const register=JSON.parse(readFileSync(registerPath,"utf8"));
if(manifest.status!=="planning_only")throw new Error("Recording registration only operates on the planning-only Stage 1 manifest.");
const review=register.listening_reviews.find(item=>item.id===scriptId);
if(!review)throw new Error("Unknown listening script ID: "+scriptId);
const editorialRoles=["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"];
if(review.status!=="approved"||review.decision!=="approved"||!editorialRoles.every(role=>review.reviewers?.[role]?.status==="approved"))throw new Error("Recording is blocked until the listening script and all three editorial roles are approved.");
const slots=manifest.assets.filter(item=>item.listening_script_id===scriptId);
if(slots.length!==2||!slots.some(item=>item.profile==="slow_clear")||!slots.some(item=>item.profile==="natural_paced"))throw new Error("The listening script must have exactly one slot for each recording profile.");
const slot=slots.find(item=>item.profile===profile);
if(!slot)throw new Error("No recording slot exists for the selected profile.");
const replacingAfterQaChanges=values.get("replace-after-changes-requested")==="true";
if(replacingAfterQaChanges){
 if(slot.status!=="qa_changes_requested"||slot.qa_status!=="changes_requested")throw new Error("--replace-after-changes-requested is only allowed for a profile explicitly returned for changes by audio QA.");
 if(!slot.audio_file||!slot.checksum_sha256||!slot.recorded_by||!slot.recorded_at)throw new Error("The rejected take is missing its provenance and cannot be archived safely.");
 slot.recording_history=[...(slot.recording_history??[]),{
  audio_file:slot.audio_file,checksum_sha256:slot.checksum_sha256,duration_ms:slot.duration_ms,
  recorded_by:slot.recorded_by,recorded_at:slot.recorded_at,
  qa_status:slot.qa_status,qa_reviewer:slot.qa_reviewer,qa_reviewed_at:slot.qa_reviewed_at,
  checks:{...slot.checks},qa_notes:[...(slot.qa_notes??[])]
 }];
 for(const key of Object.keys(slot.checks??{}))slot.checks[key]="pending";
 slot.qa_status="not_started";
 slot.qa_reviewer=null;
 slot.qa_reviewed_at=null;
 const audioQaReview=review.reviewers.audio_qa;
 audioQaReview.status="in_review";
 audioQaReview.reviewer=null;
 audioQaReview.reviewed_at=null;
 // Retain prior QA notes as an audit trail; the replacement take starts a fresh check set.
 // Reopen script-level audio QA so a reviewer must explicitly assess the replacement take.
}else{
 if(slot.status!=="ready_to_record"&&slot.status!=="blocked_pending_script_approval")throw new Error("This slot is already recorded or has entered QA; use --replace-after-changes-requested only after an explicit QA change request.");
 if(slot.audio_file||slot.checksum_sha256||slot.recorded_by||slot.recorded_at)throw new Error("This slot already contains recording evidence; existing takes cannot be overwritten.");
}
const other=slots.find(item=>item!==slot);
if(other.status==="blocked_pending_script_approval")other.status="ready_to_record";
slot.status="recorded_pending_qa";
slot.audio_file=reference;
slot.checksum_sha256=checksum;
slot.duration_ms=duration;
slot.recorded_by=recordedBy;
slot.recorded_at=recordedAt;
slot.qa_status="not_started";
const summary={script_id:scriptId,profile,audio_file:reference,checksum_sha256:checksum,duration_ms:duration,recorded_by:recordedBy,recorded_at:recordedAt,source_bytes:info.size};
if(values.get("dry-run")==="true"){console.log(JSON.stringify(summary,null,2));process.exit(0);}
writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
writeFileSync(registerPath,JSON.stringify(register,null,2)+"\n");
console.log("Registered "+scriptId+" / "+profile+" ("+info.size+" bytes; SHA-256 "+checksum+"). QA remains not_started. Run pnpm validate:stage1-review.");
