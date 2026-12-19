import {readFileSync,readdirSync} from "node:fs";
import {resolve} from "node:path";
import {isIsoTimestamp} from "./iso-timestamp.mjs";

const root=process.cwd();
const readJson=path=>JSON.parse(readFileSync(resolve(root,path),"utf8"));
const register=readJson("content/review/stage-one-review-register.json");
const manifest=readJson("content/review/stage-one-listening-recording-manifest.json");
const seed=readJson("content/seed/ml-en-stage1-starter-pack.json");
const listening=readJson("content/seed/stage-one-listening-script-pack.json");
const enrichmentDirectory=resolve(root,"content/editorial");
const enrichmentFiles=readdirSync(enrichmentDirectory).filter(name=>/^stage-one-enrichment-batch-\\d{2}\\.json$/.test(name)).sort();
const enrichmentEntries=enrichmentFiles.flatMap(file=>{
 const batch=JSON.parse(readFileSync(resolve(enrichmentDirectory,file),"utf8"));
 return (batch.lessons??[]).map(item=>({id:batch.content_id+"::"+item.lesson_id,lesson_id:item.lesson_id,source:"content/editorial/"+file}));
});
const errors=[];
const fail=message=>errors.push(message);
const isIso=isIsoTimestamp;
const unique=(items,label)=>{
 const seen=new Set();
 for(const item of items){if(seen.has(item))fail(`${label} contains duplicate ID: ${item}`);seen.add(item);}
};
const lessonIds=new Set(seed.items.map(item=>item.id));
const scriptIds=new Set(listening.audio_assets.map(item=>item.id));
const requiredLessonRoles=["kerala_malayalam_editor","english_language_editor","learning_designer"];
const requiredListeningRoles=["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"];
const reviewStatuses=new Set(["pending","in_review","changes_requested","approved","not_applicable"]);
const itemStatuses=new Set(["pending_review","in_review","changes_requested","approved","blocked"]);

if(register.schema_version!=="gabenglish.editorial-review-register.v1")fail("Unsupported editorial review register schema_version.");
if(register.locale!=="ml-IN"||register.stage!==1||register.language_pair?.join("->")!=="ml->en")fail("Editorial review register must target Malayalam-to-English Stage 1.");
if(!register.policy?.learner_import_blocked_until_all_required_reviews_approved)fail("Learner import must remain blocked until all required reviews are approved.");
if(register.policy?.reviewer_identity_required!==true||register.policy?.reviewed_at_must_be_iso_8601!==true)fail("Reviewer identity and ISO-8601 review timestamps must be mandatory.");
const lessons=register.lesson_reviews??[];
const scripts=register.listening_reviews??[];
if(lessons.length!==seed.items.length)fail(`Lesson review count ${lessons.length} does not match seed count ${seed.items.length}.`);
if(scripts.length!==listening.audio_assets.length)fail(`Listening review count ${scripts.length} does not match script pack count ${listening.audio_assets.length}.`);
unique(lessons.map(x=>x.id),"Lesson review register");
unique(scripts.map(x=>x.id),"Listening review register");
for(const item of lessons){
 if(!lessonIds.has(item.id))fail(`Unknown lesson review ID: ${item.id}`);
 if(item.kind!=="lesson")fail(`Lesson item ${item.id} has invalid kind.`);
}
for(const item of scripts){
 if(!scriptIds.has(item.id))fail(`Unknown listening script review ID: ${item.id}`);
 if(item.kind!=="listening_script")fail(`Listening item ${item.id} has invalid kind.`);
}
const enrichedLessonIds=new Set(enrichmentEntries.map(entry=>entry.lesson_id));
for(const lessonId of lessonIds)if(!enrichedLessonIds.has(lessonId))fail(`Stage 1 lesson ${lessonId} has no independent-practice and spaced-review enrichment.`);
for(const entry of enrichmentEntries)if(!lessonIds.has(entry.lesson_id))fail(`Enrichment entry ${entry.id} references an unknown Stage 1 lesson.`);

function validateReviewItems(items,requiredRoles,label,additionalRoles=[]){
 const rolesToValidate=[...requiredRoles,...additionalRoles];
 for(const item of items){
  if(!item.reviewers||typeof item.reviewers!=="object"||Array.isArray(item.reviewers))fail(`${label} ${item.id} has an invalid reviewers collection.`);
  else for(const role of Object.keys(item.reviewers)){
   if(!rolesToValidate.includes(role))fail(`${label} ${item.id} contains an unsupported reviewer role: ${role}.`);
  }
  if(!itemStatuses.has(item.status))fail(`${label} ${item.id} has invalid item status: ${item.status}`);
  for(const role of rolesToValidate){
   const review=item.reviewers?.[role];
   if(!review){fail(`${label} ${item.id} is missing required reviewer role ${role}.`);continue;}
   if(!reviewStatuses.has(review.status))fail(`${label} ${item.id} has invalid ${role} status.`);
   if(["in_review","changes_requested","approved"].includes(review.status)&&(typeof review.reviewer!=="string"||!review.reviewer.trim()||!isIso(review.reviewed_at)))fail(`${label} ${item.id} has an active review without reviewer identity and ISO-8601 timestamp for ${role}.`);
   if(review.status==="pending"&&(review.reviewer!==null||review.reviewed_at!==null))fail(`${label} ${item.id} has reviewer metadata on a pending ${role} review.`);
   if(review.status==="changes_requested"&&Array.isArray(review.notes)&&!review.notes.some(note=>typeof note?.text==="string"&&note.text.trim()))fail(`${label} ${item.id} requests changes without reviewer notes for ${role}.`);
   if(!Array.isArray(review.notes))fail(`${label} ${item.id} has an invalid notes collection for ${role}.`);
   else for(const note of review.notes){
    if(!note||typeof note.text!=="string"||!note.text.trim()||typeof note.reviewer!=="string"||!note.reviewer.trim()||!isIso(note.reviewed_at))fail(`${label} ${item.id} has an incomplete or invalid reviewer note for ${role}.`);
   }
  }
  const statuses=requiredRoles.map(role=>item.reviewers?.[role]?.status);
  if(item.decision!==null&&item.decision!=="approved"&&item.decision!=="changes_requested")fail(`${label} ${item.id} has an unsupported editorial decision: ${item.decision}.`);
  if(item.decision==="changes_requested"&&!statuses.includes("changes_requested"))fail(`${label} ${item.id} records a changes-requested decision without a reviewer requesting changes.`);
  if(item.status==="changes_requested"&&item.decision!=="changes_requested")fail(`${label} ${item.id} has changes_requested status without a matching editorial decision.`);
  if(item.updated_at!==null&&item.updated_at!==undefined&&!isIso(item.updated_at))fail(`${label} ${item.id} has an invalid updated_at timestamp.`);
  if(!Array.isArray(item.decision_notes))fail(`${label} ${item.id} has an invalid decision_notes collection.`);
  else for(const note of item.decision_notes){
   if(!note||typeof note.text!=="string"||!note.text.trim()||typeof note.reviewer!=="string"||!note.reviewer.trim()||!requiredRoles.includes(note.role)||!isIso(note.reviewed_at))fail(`${label} ${item.id} has an incomplete or invalid decision note.`);
  }
  const allApproved=statuses.every(status=>status==="approved");
  const expectedStatus=allApproved?"approved":statuses.includes("changes_requested")?"changes_requested":statuses.includes("in_review")?"in_review":"pending_review";
  if(item.status!=="blocked"&&item.status!==expectedStatus)fail(`${label} ${item.id} status ${item.status} does not match reviewer state ${expectedStatus}.`);
  if(item.status==="blocked"&&item.decision==="approved")fail(`${label} ${item.id} cannot be both blocked and approved.`);
  if(item.decision==="approved"&&!allApproved)fail(`${label} ${item.id} records approval before all required roles are approved.`);
  if(allApproved&&item.decision!=="approved")fail(`${label} ${item.id} has all reviewer sign-offs but no approved decision.`);
 }
}
validateReviewItems(lessons,requiredLessonRoles,"Lesson");
validateReviewItems(scripts,requiredListeningRoles,"Listening script",["audio_qa"]);
const approvedLessons=lessons.filter(x=>x.status==="approved"&&x.decision==="approved").length;
const approvedScripts=scripts.filter(x=>x.status==="approved"&&x.decision==="approved").length;
if(register.summary?.lesson_count!==seed.items.length||register.summary?.listening_script_count!==listening.audio_assets.length)fail("Review register summary counts do not match source packs.");
if(register.summary?.lesson_items!==lessons.length)fail("Review register lesson_items summary is stale.");
if(register.summary?.approved_lessons!==approvedLessons)fail("Review register approved_lessons summary is stale.");
if(register.summary?.approved_listening_scripts!==approvedScripts)fail("Review register approved_listening_scripts summary is stale.");

if(manifest.schema_version!=="gabenglish.listening-recording-manifest.v1")fail("Unsupported listening recording manifest schema_version.");
if(manifest.status!=="planning_only")fail("Listening recording manifest must remain planning_only until a separately approved production workflow exists.");
const assets=manifest.assets??[];
if(assets.length!==listening.audio_assets.length*2)fail(`Expected two recording slots per listening script; found ${assets.length}.`);
unique(assets.map(x=>x.id),"Listening recording manifest");
const profiles=new Set(["slow_clear","natural_paced"]);
const slotsByScript=new Map();
const recordingStatuses=new Set(["blocked_pending_script_approval","ready_to_record","recorded_pending_qa","qa_changes_requested","qa_approved","blocked"]);
const qaStatuses=new Set(["not_started","in_progress","changes_requested","approved"]);
const listeningById=new Map(listening.audio_assets.map(script=>[script.id,script]));
for(const asset of assets){
 const script=listeningById.get(asset.listening_script_id);
 if(!script)fail(`Recording slot ${asset.id} references an unknown listening script.`);
 if(!lessonIds.has(asset.lesson_id))fail(`Recording slot ${asset.id} references an unknown lesson.`);
 if(script&&asset.lesson_id!==script.lesson_id)fail(`Recording slot ${asset.id} is linked to the wrong lesson for its listening script.`);
 if(!profiles.has(asset.profile))fail(`Recording slot ${asset.id} has an invalid playback profile.`);
 if(asset.id!==`${asset.listening_script_id}.${asset.profile}`)fail(`Recording slot ${asset.id} does not match its script/profile identity.`);
 if(!recordingStatuses.has(asset.status))fail(`Recording slot ${asset.id} has an invalid recording status: ${asset.status}`);
 if(!qaStatuses.has(asset.qa_status))fail(`Recording slot ${asset.id} has an invalid QA status: ${asset.qa_status}`);
 const slots=slotsByScript.get(asset.listening_script_id)??new Set();slots.add(asset.profile);slotsByScript.set(asset.listening_script_id,slots);
 const requiredQaChecks=["script_approved","speaker_assignment_confirmed","wording_matches_approved_script","pronunciation_checked","intelligibility_phone_speaker","intelligibility_headphones","no_clipping_or_distortion","noise_floor_acceptable","leading_trailing_silence_checked","loudness_consistent","playback_profile_verified","transcript_timing_verified"];
 const qaCheckValues=asset.checks&&typeof asset.checks==="object"?Object.entries(asset.checks):[];
 if(requiredQaChecks.some(key=>!Object.hasOwn(asset.checks??{},key)))fail(`Recording slot ${asset.id} is missing one or more required audio QA checks.`);
 if(qaCheckValues.some(([key,value])=>!requiredQaChecks.includes(key)||!["pending","passed","failed","not_applicable"].includes(value)))fail(`Recording slot ${asset.id} contains an unknown QA check or outcome.`);
 if(asset.status==="qa_approved"&&asset.qa_status!=="approved")fail(`QA-approved slot ${asset.id} must have approved QA status.`);
 if(asset.qa_status==="approved"&&asset.status!=="qa_approved")fail(`Slot ${asset.id} cannot record approved QA while its recording status is not qa_approved.`);
 if(asset.status==="qa_approved"&&(!asset.audio_file||!asset.checksum_sha256||!Number.isFinite(asset.duration_ms)||!asset.qa_reviewer?.trim()||!isIso(asset.qa_reviewed_at)))fail(`QA-approved slot ${asset.id} is missing real recording or QA evidence.`);
 if(asset.status==="qa_approved"&&requiredQaChecks.some(key=>asset.checks?.[key]!=="passed"))fail(`QA-approved slot ${asset.id} must pass every required audio QA check.`);
 if(asset.qa_notes!==undefined&&!Array.isArray(asset.qa_notes))fail(`Recording slot ${asset.id} has an invalid QA notes collection.`);
 if(asset.recording_history!==undefined&&!Array.isArray(asset.recording_history))fail(`Recording slot ${asset.id} has an invalid recording history collection.`);
 if(Array.isArray(asset.recording_history))for(const prior of asset.recording_history){
  let priorReferenceValid=false;
  try{
   const reference=new URL(prior.audio_file);
   priorReferenceValid=["https:","s3:","gs:"].includes(reference.protocol)&&Boolean(reference.hostname)&&Boolean(reference.pathname&&reference.pathname!=="/")&&!reference.username&&!reference.password&&!reference.search&&!reference.hash;
  }catch{}
  if(!priorReferenceValid||typeof prior.checksum_sha256!=="string"||!/^[a-f0-9]{64}$/i.test(prior.checksum_sha256)||!Number.isSafeInteger(prior.duration_ms)||prior.duration_ms<=0||typeof prior.recorded_by!=="string"||!prior.recorded_by.trim()||!isIso(prior.recorded_at))fail(`Recording slot ${asset.id} has incomplete archived take provenance.`);
  if(prior.qa_status!=="changes_requested"||typeof prior.qa_reviewer!=="string"||!prior.qa_reviewer.trim()||!isIso(prior.qa_reviewed_at))fail(`Recording slot ${asset.id} may archive only a take explicitly returned for QA changes with reviewer evidence.`);
  if(!prior.checks||typeof prior.checks!=="object"||requiredQaChecks.some(key=>!["pending","passed","failed","not_applicable"].includes(prior.checks[key])))fail(`Recording slot ${asset.id} has an invalid archived QA check snapshot.`);
  if(prior.qa_notes!==undefined&&!Array.isArray(prior.qa_notes))fail(`Recording slot ${asset.id} has invalid archived QA notes.`);
 }
 if(Array.isArray(asset.qa_notes))for(const note of asset.qa_notes){if(!note||typeof note.text!=="string"||!note.text.trim()||typeof note.reviewer!=="string"||!note.reviewer.trim()||!isIso(note.reviewed_at))fail(`Recording slot ${asset.id} has an incomplete or invalid QA note.`);}
 if(asset.status==="qa_changes_requested"&&(!Array.isArray(asset.qa_notes)||!asset.qa_notes.some(note=>typeof note?.text==="string"&&note.text.trim())))fail(`Recording slot ${asset.id} must include a reviewer note when QA changes are requested.`);
 if(["in_progress","changes_requested","approved"].includes(asset.qa_status)&&!asset.audio_file)fail(`Recording slot ${asset.id} needs a real audio file before QA can start or be completed.`);
 if(["in_progress","changes_requested","approved"].includes(asset.qa_status)&&(!asset.qa_reviewer?.trim()||!isIso(asset.qa_reviewed_at)))fail(`Recording slot ${asset.id} is missing QA reviewer identity and ISO-8601 timestamp.`);
 if(["recorded_pending_qa","qa_changes_requested","qa_approved"].includes(asset.status)&&!asset.audio_file)fail(`Recording slot ${asset.id} needs a real audio file before audio QA can proceed.`);
 if(asset.status==="qa_changes_requested"&&asset.qa_status!=="changes_requested")fail(`Slot ${asset.id} with requested QA changes must use changes_requested QA status.`);
 if(asset.qa_status==="changes_requested"&&!qaCheckValues.some(([key,value])=>requiredQaChecks.includes(key)&&value==="failed"))fail(`Slot ${asset.id} must record at least one failed check when QA changes are requested.`);
 if(asset.audio_file){
  let assetReferenceValid=false;
  if(typeof asset.audio_file==="string"&&asset.audio_file.trim()){
   try{
    const reference=new URL(asset.audio_file);
    assetReferenceValid=["https:","s3:","gs:"].includes(reference.protocol)&&Boolean(reference.hostname)&&Boolean(reference.pathname&&reference.pathname!=="/")&&!reference.username&&!reference.password&&!reference.search&&!reference.hash;
   }catch{}
  }
  if(!assetReferenceValid||typeof asset.checksum_sha256!=="string"||!/^[a-f0-9]{64}$/i.test(asset.checksum_sha256)||!Number.isSafeInteger(asset.duration_ms)||asset.duration_ms<=0||typeof asset.recorded_by!=="string"||!asset.recorded_by.trim()||!isIso(asset.recorded_at))fail(`Recorded slot ${asset.id} is missing valid recording provenance (durable HTTPS/S3/GS asset reference, 64-character SHA-256, positive integer duration, recorder identity, and ISO-8601 timestamp).`);
 }
 const review=scripts.find(x=>x.id===asset.listening_script_id);
 const scriptApproved=review?.status==="approved"&&review.decision==="approved"&&requiredListeningRoles.every(role=>review.reviewers?.[role]?.status==="approved");
 if(!scriptApproved&&asset.audio_file)fail(`Recording slot ${asset.id} cannot contain a recording before its script receives all editorial approvals.`);
 if(!scriptApproved&&asset.status!=="blocked_pending_script_approval")fail(`Recording slot ${asset.id} must remain blocked until its script is approved.`);
 if(scriptApproved&&asset.status==="blocked_pending_script_approval")fail(`Recording slot ${asset.id} must be advanced from the script-approval block after all script sign-offs are complete.`);
}
for(const id of scriptIds){const slots=slotsByScript.get(id);if(!slots||slots.size!==2||![...profiles].every(profile=>slots.has(profile)))fail(`Listening script ${id} must have exactly one slot for each playback profile.`);}
for(const review of scripts){
 const audioQaReview=review.reviewers?.audio_qa;
 if(["in_review","changes_requested","approved"].includes(audioQaReview?.status)){
  for(const profile of profiles){
   const slot=assets.find(asset=>asset.listening_script_id===review.id&&asset.profile===profile);
   if(!slot?.audio_file){
    fail(`Listening script ${review.id} cannot enter audio_qa review until both recording profiles have real audio files.`);
   }
   if(audioQaReview.status==="approved"&&(!slot||slot.status!=="qa_approved"||slot.qa_status!=="approved")){
    fail(`Listening script ${review.id} cannot record audio_qa approval until both recording profiles pass QA with evidence.`);
   }
  }
  if(audioQaReview.status==="changes_requested"&&!assets.some(asset=>asset.listening_script_id===review.id&&(
   (asset.status==="qa_changes_requested"&&asset.qa_status==="changes_requested")||
   (Array.isArray(asset.recording_history)&&asset.recording_history.some(prior=>prior.qa_status==="changes_requested"&&typeof prior.qa_reviewer==="string"&&prior.qa_reviewer.trim()&&isIso(prior.qa_reviewed_at)))
  ))){
   fail(`Listening script ${review.id} cannot record audio_qa changes_requested without a recording profile marked qa_changes_requested.`);
  }
 }
}
if(errors.length){for(const error of errors)console.error(`FAIL: ${error}`);process.exitCode=1;}
else console.log(`Stage 1 editorial review valid: ${lessons.length} lessons, ${scripts.length} listening scripts, ${assets.length} recording slots; ${approvedLessons} lessons and ${approvedScripts} scripts approved.`);
