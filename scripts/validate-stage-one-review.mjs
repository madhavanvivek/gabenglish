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
const enrichmentFiles=readdirSync(enrichmentDirectory).filter(name=>/^stage-one-enrichment-batch-\d{2}\.json$/.test(name)).sort();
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
const listeningAssets=listening.audio_assets??[];
unique(listeningAssets.map(asset=>asset.id),"Listening script pack");
for(const asset of listeningAssets){
 if(typeof asset.id!=="string"||!asset.id.trim())fail("Listening script has a missing or invalid ID.");
 if(typeof asset.lesson_id!=="string"||!asset.lesson_id.trim())fail(`Listening script ${asset.id} has a missing or invalid lesson ID.`);
 if(!lessonIds.has(asset.lesson_id))fail(`Listening script ${asset.id} references unknown lesson ${asset.lesson_id}.`);
 if(asset.audio_status!=="script_only")fail(`Listening script ${asset.id} must remain script_only until recording and QA are authorised.`);
 if(typeof asset.title!=="string"||!asset.title.trim())fail(`Listening script ${asset.id} is missing a learner-facing title.`);
 if(typeof asset.purpose!=="string"||!asset.purpose.trim())fail(`Listening script ${asset.id} is missing its learning purpose.`);
 if(typeof asset.speaker_notes!=="string"||!asset.speaker_notes.trim())fail(`Listening script ${asset.id} is missing speaker guidance.`);
 if(!Array.isArray(asset.production_notes)||asset.production_notes.length===0||asset.production_notes.some(note=>typeof note!=="string"||!note.trim()))fail(`Listening script ${asset.id} must include non-empty production notes.`);
 if(asset.transcript_policy!=="hide_until_first_attempt")fail(`Listening script ${asset.id} must hide its transcript until the first attempt.`);
 if(!Array.isArray(asset.playback_profiles)||asset.playback_profiles.length!==2||!asset.playback_profiles.includes("slow_clear")||!asset.playback_profiles.includes("natural_paced"))fail(`Listening script ${asset.id} must define slow_clear and natural_paced playback profiles.`);
 if(!Array.isArray(asset.turns)||asset.turns.length<2)fail(`Listening script ${asset.id} must contain at least two dialogue turns.`);
 else{
  const speakers=new Set(asset.turns.map(turn=>turn.speaker).filter(speaker=>typeof speaker==="string"&&speaker.trim()));
  if(speakers.size<2)fail(`Listening script ${asset.id} must contain at least two distinct speakers.`);
  for(const [index,turn] of asset.turns.entries()){
  if(typeof turn.speaker!=="string"||!turn.speaker.trim()||typeof turn.text!=="string"||!turn.text.trim())fail(`Listening script ${asset.id} has an incomplete dialogue turn at index ${index}.`);
  else if(!/[A-Za-z]/u.test(turn.text)||/[ഀ-ൿ]/u.test(turn.text))fail(`Listening script ${asset.id} turn ${index} must contain English dialogue text only.`);
  }
 }
 if(!Array.isArray(asset.checks)||asset.checks.length<2||asset.checks.length>4)fail(`Listening script ${asset.id} must contain between two and four comprehension checks.`);
 else{
  unique(asset.checks.map(check=>check.id),`Listening script ${asset.id} check set`);
  for(const check of asset.checks){
   if(typeof check.id!=="string"||!check.id.trim())fail(`Listening script ${asset.id} has a comprehension check with a missing or invalid ID.`);
   if(typeof check.prompt_ml!=="string"||!check.prompt_ml.trim())fail(`Listening script ${asset.id} check ${check.id} is missing its Malayalam prompt.`);
   else if(!/[ഀ-ൿ]/u.test(check.prompt_ml))fail(`Listening script ${asset.id} check ${check.id} prompt must contain Malayalam text.`);
   if(!Array.isArray(check.choices)||check.choices.length<2||check.choices.length>4)fail(`Listening script ${asset.id} check ${check.id} must contain between two and four choices.`);
   else{
    unique(check.choices.map(choice=>choice.id),`Listening script ${asset.id} check ${check.id} choices`);
    if(check.choices.some(choice=>typeof choice.id!=="string"||!choice.id.trim()))fail(`Listening script ${asset.id} check ${check.id} contains a missing or invalid choice ID.`);
    if(check.choices.some(choice=>typeof choice.label!=="string"||!choice.label.trim()))fail(`Listening script ${asset.id} check ${check.id} contains an empty choice label.`);
    else{
     if(check.choices.some(choice=>!/[A-Za-z]/u.test(choice.label)||/[ഀ-ൿ]/u.test(choice.label)))fail(`Listening script ${asset.id} check ${check.id} choices must contain English labels only.`);
     const labels=check.choices.map(choice=>choice.label.normalize("NFKC").trim().toLocaleLowerCase("en").replace(/\\s+/gu," "));
     if(new Set(labels).size!==labels.length)fail(`Listening script ${asset.id} check ${check.id} contains duplicate choice labels.`);
    }
    if(!check.choices.some(choice=>choice.id===check.correct_option_id))fail(`Listening script ${asset.id} check ${check.id} references a correct option that does not exist.`);
   }
   if(typeof check.evidence_tag!=="string"||!check.evidence_tag.trim())fail(`Listening script ${asset.id} check ${check.id} is missing its evidence tag.`);
  }
 }
}
if(listeningAssets.length!==40)fail(`Stage 1 listening script pack must contain 40 scripts; found ${listeningAssets.length}.`);
const lessonsWithListening=new Set(listeningAssets.map(asset=>asset.lesson_id));
for(const lessonId of lessonIds)if(!lessonsWithListening.has(lessonId))fail(`Stage 1 lesson ${lessonId} has no listening script.`);
for(const asset of listeningAssets){
 if(asset.audio_url!==undefined||asset.audio_file!==undefined||asset.recording_url!==undefined)fail(`Script-only listening activity ${asset.id} must not contain a playable audio reference.`);
 if(asset.audio_status==="script_only"&&asset.recorded_at!==undefined)fail(`Script-only listening activity ${asset.id} must not contain recording provenance.`);
}
const requiredLessonRoles=["kerala_malayalam_editor","english_language_editor","learning_designer"];
const requiredListeningRoles=["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"];
const requiredEnrichmentRoles=["kerala_malayalam_editor","english_language_editor","learning_designer"];
const reviewStatuses=new Set(["pending","in_review","changes_requested","approved","not_applicable"]);
const itemStatuses=new Set(["pending_review","in_review","changes_requested","approved","blocked"]);

if(register.schema_version!=="gabenglish.editorial-review-register.v1")fail("Unsupported editorial review register schema_version.");
if(register.locale!=="ml-IN"||register.stage!==1||register.language_pair?.join("->")!=="ml->en")fail("Editorial review register must target Malayalam-to-English Stage 1.");
if(!register.policy?.learner_import_blocked_until_all_required_reviews_approved)fail("Learner import must remain blocked until all required reviews are approved.");
if(register.policy?.reviewer_identity_required!==true||register.policy?.reviewed_at_must_be_iso_8601!==true)fail("Reviewer identity and ISO-8601 review timestamps must be mandatory.");
const lessons=register.lesson_reviews??[];
const scripts=register.listening_reviews??[];
const enrichments=register.enrichment_reviews??[];
if(lessons.length!==seed.items.length)fail(`Lesson review count ${lessons.length} does not match seed count ${seed.items.length}.`);
if(scripts.length!==listening.audio_assets.length)fail(`Listening review count ${scripts.length} does not match script pack count ${listening.audio_assets.length}.`);
if(enrichments.length!==enrichmentEntries.length)fail(`Enrichment review count ${enrichments.length} does not match enrichment entry count ${enrichmentEntries.length}.`);
unique(lessons.map(x=>x.id),"Lesson review register");
unique(scripts.map(x=>x.id),"Listening review register");
unique(enrichments.map(x=>x.id),"Enrichment review register");
for(const item of lessons){
 if(!lessonIds.has(item.id))fail(`Unknown lesson review ID: ${item.id}`);
 if(item.kind!=="lesson")fail(`Lesson item ${item.id} has invalid kind.`);
}
for(const item of scripts){
 if(!scriptIds.has(item.id))fail(`Unknown listening script review ID: ${item.id}`);
 if(item.kind!=="listening_script")fail(`Listening item ${item.id} has invalid kind.`);
}
for(const item of enrichments){
 const expected=enrichmentEntries.find(entry=>entry.id===item.id);
 if(!expected)fail(`Unknown enrichment review ID: ${item.id}`);
 if(item.kind!=="enrichment")fail(`Enrichment item ${item.id} has invalid kind.`);
 if(expected&&item.lesson_id!==expected.lesson_id)fail(`Enrichment item ${item.id} has an incorrect lesson reference.`);
 if(expected&&item.source!==expected.source)fail(`Enrichment item ${item.id} has an incorrect source reference.`);
}
function validateReviewItems(items,requiredRoles,label){
 for(const item of items){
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
validateReviewItems(enrichments,requiredEnrichmentRoles,"Enrichment");
const approvedLessons=lessons.filter(x=>x.status==="approved"&&x.decision==="approved").length;
const approvedScripts=scripts.filter(x=>x.status==="approved"&&x.decision==="approved").length;
const approvedEnrichments=enrichments.filter(x=>x.status==="approved"&&x.decision==="approved").length;
if(register.summary?.lesson_count!==seed.items.length||register.summary?.listening_script_count!==listening.audio_assets.length||register.summary?.enrichment_entry_count!==enrichmentEntries.length)fail("Review register summary counts do not match source packs.");
if(register.summary?.lesson_items!==lessons.length)fail("Review register lesson_items summary is stale.");
if(register.summary?.approved_lessons!==approvedLessons)fail("Review register approved_lessons summary is stale.");
if(register.summary?.approved_listening_scripts!==approvedScripts)fail("Review register approved_listening_scripts summary is stale.");
if(register.summary?.approved_enrichment_entries!==approvedEnrichments)fail("Review register approved_enrichment_entries summary is stale.");

if(manifest.schema_version!=="gabenglish.listening-recording-manifest.v1")fail("Unsupported listening recording manifest schema_version.");
if(manifest.status!=="planning_only")fail("Listening recording manifest must remain planning_only until a separately approved production workflow exists.");
for(const key of ["no_recording_before_script_editorial_approval","no_learner_playback_before_audio_qa_approval","no_provider_or_paid_generation_authorized","preserve_exact_approved_script_wording"]){
 if(manifest.release_policy?.[key]!==true)fail(`Listening recording release policy ${key} must remain enabled.`);
}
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
 if(asset.status==="blocked_pending_script_approval"&&(asset.audio_file!==null||asset.checksum_sha256!==null||asset.duration_ms!==null||asset.recorded_by!==null||asset.recorded_at!==null||asset.qa_status!=="not_started"||asset.qa_reviewer!==null||asset.qa_reviewed_at!==null))fail(`Blocked recording slot ${asset.id} must not contain recording or QA evidence before script approval.`);
 if(asset.status==="blocked_pending_script_approval"&&qaCheckValues.some(([,value])=>value!=="pending"))fail(`Blocked recording slot ${asset.id} must keep every audio QA check pending until script approval.`);
 if(asset.status==="qa_approved"&&asset.qa_status!=="approved")fail(`QA-approved slot ${asset.id} must have approved QA status.`);
 if(asset.qa_status==="approved"&&asset.status!=="qa_approved")fail(`Slot ${asset.id} cannot record approved QA while its recording status is not qa_approved.`);
 if(asset.status==="qa_approved"&&(!asset.audio_file||!asset.checksum_sha256||!Number.isFinite(asset.duration_ms)||!asset.qa_reviewer?.trim()||!isIso(asset.qa_reviewed_at)))fail(`QA-approved slot ${asset.id} is missing real recording or QA evidence.`);
 if(asset.status==="qa_approved"&&requiredQaChecks.some(key=>asset.checks?.[key]!=="passed"))fail(`QA-approved slot ${asset.id} must pass every required audio QA check.`);
 if(["in_progress","changes_requested","approved"].includes(asset.qa_status)&&!asset.audio_file)fail(`Recording slot ${asset.id} needs a real audio file before QA can start or be completed.`);
 if(["recorded_pending_qa","qa_changes_requested","qa_approved"].includes(asset.status)&&!asset.audio_file)fail(`Recording slot ${asset.id} needs a real audio file before audio QA can proceed.`);
 if(asset.status==="qa_changes_requested"&&asset.qa_status!=="changes_requested")fail(`Slot ${asset.id} with requested QA changes must use changes_requested QA status.`);
 if(asset.qa_status==="changes_requested"&&!qaCheckValues.some(([key,value])=>requiredQaChecks.includes(key)&&value==="failed"))fail(`Slot ${asset.id} must record at least one failed check when QA changes are requested.`);
 if(asset.audio_file&&(!asset.checksum_sha256||!Number.isFinite(asset.duration_ms)||!asset.recorded_by?.trim()||!isIso(asset.recorded_at)))fail(`Recorded slot ${asset.id} is missing recording provenance.`);
 const recordingEvidencePresent=asset.checksum_sha256!==null||asset.duration_ms!==null||asset.recorded_by!==null||asset.recorded_at!==null;
 if(recordingEvidencePresent&&!asset.audio_file)fail(`Recording slot ${asset.id} contains recording provenance without an audio file.`);
 if(asset.qa_status==="not_started"&&(asset.qa_reviewer!==null||asset.qa_reviewed_at!==null))fail(`Recording slot ${asset.id} must not contain QA reviewer metadata before QA starts.`);
 if(asset.qa_status==="not_started"&&qaCheckValues.some(([,value])=>value!=="pending"))fail(`Recording slot ${asset.id} must keep all QA checks pending until QA starts.`);
 if(asset.qa_status==="changes_requested"&&asset.status!=="qa_changes_requested")fail(`Slot ${asset.id} cannot record requested QA changes while its recording status is ${asset.status}.`);
 if(["in_progress","changes_requested","approved"].includes(asset.qa_status)&&(!asset.qa_reviewer?.trim()||!isIso(asset.qa_reviewed_at)))fail(`Recording slot ${asset.id} needs reviewer identity and timestamp for its active or completed QA status.`);
 const review=scripts.find(x=>x.id===asset.listening_script_id);
 const scriptApproved=review?.status==="approved"&&review.decision==="approved"&&requiredListeningRoles.every(role=>review.reviewers?.[role]?.status==="approved");
 if(!scriptApproved&&asset.status!=="blocked_pending_script_approval")fail(`Recording slot ${asset.id} must remain blocked until its script is approved.`);
 if(scriptApproved&&asset.status==="blocked_pending_script_approval")fail(`Recording slot ${asset.id} must be advanced from the script-approval block after all script sign-offs are complete.`);
}
for(const id of scriptIds){const slots=slotsByScript.get(id);if(!slots||slots.size!==2||![...profiles].every(profile=>slots.has(profile)))fail(`Listening script ${id} must have exactly one slot for each playback profile.`);}
if(errors.length){for(const error of errors)console.error(`FAIL: ${error}`);process.exitCode=1;}
else console.log(`Stage 1 editorial review valid: ${lessons.length} lessons, ${scripts.length} listening scripts, ${enrichments.length} enrichment entries, ${assets.length} recording slots; ${approvedLessons} lessons, ${approvedScripts} scripts and ${approvedEnrichments} enrichments approved.`);
