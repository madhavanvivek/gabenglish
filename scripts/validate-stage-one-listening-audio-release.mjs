import {readFile} from "node:fs/promises";
import {resolve} from "node:path";

const manifestPath=resolve(process.cwd(),"content/review/stage-one-listening-recording-manifest.json");
const manifest=JSON.parse(await readFile(manifestPath,"utf8"));
const requiredChecks=[
 "script_approved",
 "speaker_assignment_confirmed",
 "wording_matches_approved_script",
 "pronunciation_checked",
 "intelligibility_phone_speaker",
 "intelligibility_headphones",
 "no_clipping_or_distortion",
 "noise_floor_acceptable",
 "leading_trailing_silence_checked",
 "loudness_consistent",
 "playback_profile_verified",
 "transcript_timing_verified"
];
const validTimestamp=value=>typeof value==="string"&&/^\\d{4}-\\d{2}-\\d{2}T/.test(value)&&!Number.isNaN(Date.parse(value));
const errors=[];
if(manifest.schema_version!=="gabenglish.listening-recording-manifest.v1")errors.push("Unsupported recording manifest schema.");
if(manifest.release_policy?.no_learner_playback_before_audio_qa_approval!==true)errors.push("Learner playback must remain blocked until audio QA approval.");
if(!Array.isArray(manifest.assets))errors.push("Recording manifest assets must be an array.");
const ids=new Set();
let eligible=0,blocked=0;
for(const asset of manifest.assets??[]){
 const label=asset.id||"<missing-id>";
 if(!asset.id||ids.has(asset.id))errors.push(label+": missing or duplicate asset ID.");
 ids.add(asset.id);
 if(asset.status==="qa_approved"||asset.qa_status==="approved"){
  const fail=message=>errors.push(label+": "+message);
  if(asset.status!=="qa_approved"||asset.qa_status!=="approved")fail("QA approval status fields must agree.");
  if(typeof asset.audio_file!=="string")fail("approved audio requires an HTTPS asset URL.");
  else{try{const url=new URL(asset.audio_file);if(url.protocol!=="https:"||url.username||url.password)fail("approved audio URL must use HTTPS without embedded credentials.");}catch{fail("approved audio URL is invalid.");}}
  if(typeof asset.checksum_sha256!=="string"||! /^[a-f0-9]{64}$/.test(asset.checksum_sha256))fail("approved audio requires a lowercase SHA-256 checksum.");
  if(!Number.isSafeInteger(asset.duration_ms)||asset.duration_ms<=0)fail("approved audio requires a positive integer duration_ms.");
  if(typeof asset.recorded_by!=="string"||!asset.recorded_by.trim())fail("approved audio requires recording provenance (recorded_by).");
  if(!validTimestamp(asset.recorded_at))fail("approved audio requires a valid recorded_at timestamp.");
  if(typeof asset.qa_reviewer!=="string"||!asset.qa_reviewer.trim())fail("approved audio requires an independent QA reviewer identity.");
  if(!validTimestamp(asset.qa_reviewed_at))fail("approved audio requires a valid qa_reviewed_at timestamp.");
  for(const check of requiredChecks)if(asset.checks?.[check]!=="passed")fail("required QA check is not passed: "+check+".");
  if(!errors.some(error=>error.startsWith(label+": ")))eligible++;
 }else blocked++;
}
if(errors.length){process.stderr.write("Listening audio release validation failed:\\n"+errors.map(error=>"- "+error).join("\\n")+"\\n");process.exitCode=1;}
else process.stdout.write("Listening audio release validation passed: "+eligible+" QA-approved assets eligible for playback; "+blocked+" assets remain blocked. Metadata validation does not download audio or independently verify its checksum.\\n");
