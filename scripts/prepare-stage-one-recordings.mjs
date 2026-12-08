import {readFile,rename,unlink,writeFile} from "node:fs/promises";
import {resolve} from "node:path";

const root=process.cwd();
const registerPath=resolve(root,"content/review/stage-one-review-register.json");
const manifestPath=resolve(root,"content/review/stage-one-listening-recording-manifest.json");
const register=JSON.parse(await readFile(registerPath,"utf8"));
const manifest=JSON.parse(await readFile(manifestPath,"utf8"));
const roles=["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"];
const iso=value=>typeof value==="string"&&!Number.isNaN(Date.parse(value))&&/^\d{4}-\d{2}-\d{2}T/.test(value);
if(manifest.schema_version!=="gabenglish.listening-recording-manifest.v1")throw new Error("Unsupported recording manifest schema.");
if(manifest.release_policy?.no_recording_before_script_editorial_approval!==true)throw new Error("Recording-before-approval policy must remain enabled.");
if(!Array.isArray(register.listening_reviews)||!Array.isArray(manifest.assets))throw new Error("Review register or recording manifest is malformed.");
const reviews=new Map(register.listening_reviews.map(item=>[item.id,item]));
if(reviews.size!==register.listening_reviews.length)throw new Error("Duplicate listening script review IDs.");
const slotsByScript=new Map();
const seenSlotIds=new Set();
const profiles=["slow_clear","natural_paced"];
const recordingStatuses=["blocked_pending_script_approval","ready_to_record","recorded_pending_qa","qa_changes_requested","qa_approved","blocked"];
for(const slot of manifest.assets){
 if(!slot.id||seenSlotIds.has(slot.id))throw new Error("Recording manifest contains a missing or duplicate slot ID.");
 seenSlotIds.add(slot.id);
 if(!reviews.has(slot.listening_script_id))throw new Error("Recording slot references an unknown script: "+slot.id);
 if(!profiles.includes(slot.profile))throw new Error("Recording slot has an unsupported profile: "+slot.id);
 if(slot.id!==slot.listening_script_id+"."+slot.profile)throw new Error("Recording slot ID does not match its script and profile: "+slot.id);
 if(!recordingStatuses.includes(slot.status))throw new Error("Recording slot has an unsupported status: "+slot.id);
 const slots=slotsByScript.get(slot.listening_script_id)??[];
 slots.push(slot);slotsByScript.set(slot.listening_script_id,slots);
}
for(const [id,item] of reviews){
 const slots=slotsByScript.get(id)??[];
 if(slots.length!==2||new Set(slots.map(slot=>slot.profile)).size!==2||!profiles.every(profile=>slots.some(slot=>slot.profile===profile)))throw new Error("Script must have exactly one slow-clear and one natural-paced recording slot: "+id);
 for(const role of roles){
  const review=item.reviewers?.[role];
  if(!review)throw new Error("Missing required editorial reviewer "+role+" for "+id);
  if(review.status==="approved"&&(!review.reviewer?.trim()||!iso(review.reviewed_at)))throw new Error("Approval lacks reviewer identity or timestamp for "+id+" / "+role);
 }
 const approved=item.status==="approved"&&item.decision==="approved"&&roles.every(role=>item.reviewers[role].status==="approved");
 for(const slot of slots){
  if(approved){
   if(slot.status==="blocked_pending_script_approval")slot.status="ready_to_record";
   else if(slot.status==="ready_to_record"){}
   else if(!slot.audio_file)throw new Error("Unexpected recording status for approved script "+id+": "+slot.status);
  }else if(slot.status==="ready_to_record"){
   if(slot.audio_file)throw new Error("Cannot revoke recording readiness after audio exists; use an audited production correction for "+slot.id);
   slot.status="blocked_pending_script_approval";
  }
 }
}
const eligible=[...slotsByScript.values()].flat().filter(slot=>slot.status==="ready_to_record").length;
const blocked=[...slotsByScript.values()].flat().filter(slot=>slot.status==="blocked_pending_script_approval").length;
const write=process.argv.includes("--write");
if(!write){
 process.stdout.write("Dry run: "+eligible+" recording slots are ready; "+blocked+" remain blocked. No files changed. Re-run with --write to update the manifest.\n");
}else{
 const temporaryPath=manifestPath+"."+process.pid+".tmp";
 try{
  await writeFile(temporaryPath,JSON.stringify(manifest,null,2)+"\n",{encoding:"utf8",flag:"wx"});
  await rename(temporaryPath,manifestPath);
 }finally{
  await unlink(temporaryPath).catch(error=>{if(error.code!=="ENOENT")throw error;});
 }
 process.stdout.write("Recording readiness updated: "+eligible+" ready-to-record slots; "+blocked+" remain blocked. No audio was created or marked QA-approved.\n");
}
