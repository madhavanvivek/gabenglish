import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {isIsoTimestamp} from "./iso-timestamp.mjs";

const root=process.cwd();
const errors=[];
const fail=message=>errors.push(message);
const readJson=path=>{
 try {
  const value=JSON.parse(readFileSync(resolve(root,path),"utf8"));
  if(!value||typeof value!=="object"||Array.isArray(value)){
   fail(path+": expected a JSON object at the document root.");
   return {};
  }
  return value;
 } catch(error) {
  fail(path+": unable to read valid JSON ("+error.message+").");
  return {};
 }
};
const asArray=(value,label)=>{
 if(!Array.isArray(value)){fail(label+" must be an array.");return [];}
 return value;
};
const unique=(values,label)=>{
 const seen=new Set();
 for(const value of values){
  if(typeof value!=="string"||!value.trim())continue;
  if(seen.has(value))fail(`${label} contains duplicate ID: ${value}`);
  seen.add(value);
 }
};
const validObjects=(items,label)=>{
 return items.filter((item,index)=>{
  if(!item||typeof item!=="object"||Array.isArray(item)){
   fail(label+"["+index+"] must be an object.");
   return false;
  }
  return true;
 });
};
const register=readJson("content/review/stage-one-review-register.json");
const manifest=readJson("content/review/stage-one-listening-recording-manifest.json");
const seed=readJson("content/seed/ml-en-stage1-starter-pack.json");
const listening=readJson("content/seed/stage-one-listening-script-pack.json");
const isIso=isIsoTimestamp;
const seedLessons=validObjects(asArray(seed.items,"Stage 1 seed items"),"Stage 1 seed items");
const listeningAssets=validObjects(asArray(listening.audio_assets,"Listening script assets"),"Listening script assets");
const lessonIds=new Set(seedLessons.map(item=>item.id).filter(id=>typeof id==="string"));
const scriptIds=new Set(listeningAssets.map(item=>item.id).filter(id=>typeof id==="string"));
const requiredLessonRoles=["kerala_malayalam_editor","english_language_editor","learning_designer"];
const requiredListeningRoles=["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"];
const reviewStatuses=new Set(["pending","in_review","changes_requested","approved","not_applicable"]);
const itemStatuses=new Set(["pending_review","in_review","changes_requested","approved","blocked"]);

if(register.schema_version!=="gabenglish.editorial-review-register.v1")fail("Unsupported editorial review register schema_version.");
if(register.locale!=="ml-IN"||register.stage!==1||(!Array.isArray(register.language_pair)||register.language_pair.join("->")!=="ml->en"))fail("Editorial review register must target Malayalam-to-English Stage 1.");
if(!register.policy?.learner_import_blocked_until_all_required_reviews_approved)fail("Learner import must remain blocked until all required reviews are approved.");
if(register.policy?.reviewer_identity_required!==true||register.policy?.reviewed_at_must_be_iso_8601!==true)fail("Reviewer identity and ISO-8601 review timestamps must be mandatory.");
const lessons=validObjects(asArray(register.lesson_reviews,"Review register lesson_reviews"),"Review register lesson_reviews");
const scripts=validObjects(asArray(register.listening_reviews,"Review register listening_reviews"),"Review register listening_reviews");
if(lessons.length!==seedLessons.length)fail(`Lesson review count ${lessons.length} does not match seed count ${seedLessons.length}.`);
if(scripts.length!==listeningAssets.length)fail(`Listening review count ${scripts.length} does not match script pack count ${listeningAssets.length}.`);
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
function validateReviewItems(items,requiredRoles,label){
 for(const item of items){
  if(!item||typeof item!=="object"||Array.isArray(item)){fail(`${label} contains a non-object item.`);continue;}
  if(!itemStatuses.has(item.status))fail(`${label} ${item.id} has invalid item status: ${item.status}`);
  for(const role of requiredRoles){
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
validateReviewItems(scripts,requiredListeningRoles,"Listening script");
const approvedLessons=lessons.filter(x=>x.status==="approved"&&x.decision==="approved").length;
const approvedScripts=scripts.filter(x=>x.status==="approved"&&x.decision==="approved").length;
if(register.summary?.lesson_count!==seedLessons.length||register.summary?.listening_script_count!==listeningAssets.length)fail("Review register summary counts do not match source packs.");
if(register.summary?.lesson_items!==lessons.length)fail("Review register lesson_items summary is stale.");
if(register.summary?.approved_lessons!==approvedLessons)fail("Review register approved_lessons summary is stale.");
if(register.summary?.approved_listening_scripts!==approvedScripts)fail("Review register approved_listening_scripts summary is stale.");

if(manifest.schema_version!=="gabenglish.listening-recording-manifest.v1")fail("Unsupported listening recording manifest schema_version.");
if(manifest.status!=="planning_only")fail("Listening recording manifest must remain planning_only until a separately approved production workflow exists.");
const assets=validObjects(asArray(manifest.assets,"Recording manifest assets"),"Recording manifest assets");
if(assets.length!==listeningAssets.length*2)fail(`Expected two recording slots per listening script; found ${assets.length}.`);
unique(assets.map(x=>x.id),"Listening recording manifest");
const profiles=new Set(["slow_clear","natural_paced"]);
const slotsByScript=new Map();
const recordingStatuses=new Set(["blocked_pending_script_approval","ready_to_record","recorded_pending_qa","qa_changes_requested","qa_approved","blocked"]);
const qaStatuses=new Set(["not_started","in_progress","changes_requested","approved"]);
const listeningById=new Map(listeningAssets.map(script=>[script.id,script]));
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
 if(asset.status==="qa_approved"&&(!asset.audio_file||!asset.checksum_sha256||!Number.isFinite(asset.duration_ms)||!(typeof asset.qa_reviewer==="string"&&asset.qa_reviewer.trim())||!isIso(asset.qa_reviewed_at)))fail(`QA-approved slot ${asset.id} is missing real recording or QA evidence.`);
 if(asset.status==="qa_approved"&&requiredQaChecks.some(key=>asset.checks?.[key]!=="passed"))fail(`QA-approved slot ${asset.id} must pass every required audio QA check.`);
 if(["in_progress","changes_requested","approved"].includes(asset.qa_status)&&!asset.audio_file)fail(`Recording slot ${asset.id} needs a real audio file before QA can start or be completed.`);
 if(["recorded_pending_qa","qa_changes_requested","qa_approved"].includes(asset.status)&&!asset.audio_file)fail(`Recording slot ${asset.id} needs a real audio file before audio QA can proceed.`);
 if(asset.status==="qa_changes_requested"&&asset.qa_status!=="changes_requested")fail(`Slot ${asset.id} with requested QA changes must use changes_requested QA status.`);
 if(asset.qa_status==="changes_requested"&&!qaCheckValues.some(([key,value])=>requiredQaChecks.includes(key)&&value==="failed"))fail(`Slot ${asset.id} must record at least one failed check when QA changes are requested.`);
 if(asset.audio_file&&(!asset.checksum_sha256||!Number.isFinite(asset.duration_ms)||!(typeof asset.recorded_by==="string"&&asset.recorded_by.trim())||!isIso(asset.recorded_at)))fail(`Recorded slot ${asset.id} is missing recording provenance.`);
 const review=scripts.find(x=>x.id===asset.listening_script_id);
 const scriptApproved=review?.status==="approved"&&review.decision==="approved"&&requiredListeningRoles.every(role=>review.reviewers?.[role]?.status==="approved");
 if(!scriptApproved&&asset.status!=="blocked_pending_script_approval")fail(`Recording slot ${asset.id} must remain blocked until its script is approved.`);
 if(scriptApproved&&asset.status==="blocked_pending_script_approval")fail(`Recording slot ${asset.id} must be advanced from the script-approval block after all script sign-offs are complete.`);
}
for(const id of scriptIds){const slots=slotsByScript.get(id);if(!slots||slots.size!==2||![...profiles].every(profile=>slots.has(profile)))fail(`Listening script ${id} must have exactly one slot for each playback profile.`);}
if(errors.length){for(const error of errors)console.error(`FAIL: ${error}`);process.exitCode=1;}
else console.log(`Stage 1 editorial review valid: ${lessons.length} lessons, ${scripts.length} listening scripts, ${assets.length} recording slots; ${approvedLessons} lessons and ${approvedScripts} scripts approved.`);
