import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {dirname,resolve} from "node:path";

const root=process.cwd();
const readJson=path=>JSON.parse(readFileSync(resolve(root,path),"utf8"));
const lessonRoles=["kerala_malayalam_editor","english_language_editor","learning_designer"];
const scriptRoles=["kerala_malayalam_editor","english_language_editor","listening_assessment_designer","audio_qa"];
const profiles=["slow_clear","natural_paced"];
const qaChecks=["script_approved","speaker_assignment_confirmed","wording_matches_approved_script","pronunciation_checked","intelligibility_phone_speaker","intelligibility_headphones","no_clipping_or_distortion","noise_floor_acceptable","leading_trailing_silence_checked","loudness_consistent","playback_profile_verified","transcript_timing_verified"];
const iso=value=>typeof value==="string"&&Number.isFinite(Date.parse(value))&&/^\d{4}-\d\d-\d\dT/.test(value);
const approved=(review,roles)=>Boolean(review&&review.status==="approved"&&review.decision==="approved"&&roles.every(role=>review.reviewers?.[role]?.status==="approved"&&review.reviewers[role].reviewer?.trim()&&iso(review.reviewers[role].reviewed_at)));
function durableHttpsObjectUrl(value){
 if(typeof value!=="string"||!value.trim())return false;
 try{
  const url=new URL(value);
  return url.protocol==="https:"&&Boolean(url.hostname)&&url.pathname!=="/"&&!url.username&&!url.password&&!url.search&&!url.hash;
 }catch{return false;}
}
function recordingReady(asset,scriptId,profile){
 const reasons=[];
 if(!asset){reasons.push("recording_slot_missing");return reasons;}
 if(asset.listening_script_id!==scriptId||asset.profile!==profile)reasons.push("recording_slot_identity_mismatch");
 if(asset.status!=="qa_approved"||asset.qa_status!=="approved")reasons.push("recording_not_qa_approved");
 if(!durableHttpsObjectUrl(asset.audio_file))reasons.push("durable_https_audio_asset_missing");
 if(typeof asset.checksum_sha256!=="string"||!/^[a-f0-9]{64}$/i.test(asset.checksum_sha256))reasons.push("recording_checksum_missing_or_invalid");
 if(!Number.isSafeInteger(asset.duration_ms)||asset.duration_ms<=0)reasons.push("recording_duration_missing_or_invalid");
 if(typeof asset.recorded_by!=="string"||!asset.recorded_by.trim()||!iso(asset.recorded_at))reasons.push("recording_provenance_incomplete");
 if(typeof asset.qa_reviewer!=="string"||!asset.qa_reviewer.trim()||!iso(asset.qa_reviewed_at))reasons.push("audio_qa_provenance_incomplete");
 if(qaChecks.some(key=>asset.checks?.[key]!=="passed"))reasons.push("audio_qa_checks_incomplete");
 return reasons;
}

/** Build a read-only allowlist of learner-playable listening assets. */
export function buildStageOneListeningPlaybackMap({lessonPack,listeningPack,reviewRegister,recordingManifest}){
 const uniqueIndex=(items,keyOf)=> {
  const index=new Map();
  const duplicates=new Set();
  for(const item of items??[]){
   const key=keyOf(item);
   if(index.has(key))duplicates.add(key);
   else index.set(key,item);
  }
  return {index,duplicates};
 };
 const lessonReviews=uniqueIndex(reviewRegister.lesson_reviews,item=>item.id);
 const scriptReviews=uniqueIndex(reviewRegister.listening_reviews,item=>item.id);
 const recordings=uniqueIndex(recordingManifest.assets,item=>item.id);
 const lessonIds=uniqueIndex(lessonPack.items,item=>item.id);
 const scriptIds=uniqueIndex(listeningPack.audio_assets,item=>item.id);
 const eligible=[];
 const blocked=[];
 const policyErrors=[];
 if(reviewRegister.policy?.learner_import_blocked_until_all_required_reviews_approved!==true)policyErrors.push("learner_import_review_gate_not_enabled");
 if(recordingManifest.release_policy?.no_recording_before_script_editorial_approval!==true)policyErrors.push("recording_before_editorial_approval_policy_not_enabled");
 if(recordingManifest.release_policy?.no_learner_playback_before_audio_qa_approval!==true)policyErrors.push("learner_playback_before_audio_qa_policy_not_enabled");
 for(const script of listeningPack.audio_assets??[]){
  const reasons=[...policyErrors];
  const lessonReview=lessonReviews.index.get(script.lesson_id);
  const scriptReview=scriptReviews.index.get(script.id);
  if(!lessonPack.items?.some(item=>item.id===script.lesson_id))reasons.push("lesson_not_in_pack");
  if(lessonIds.duplicates.has(script.lesson_id))reasons.push("duplicate_lesson_id");
  if(scriptIds.duplicates.has(script.id))reasons.push("duplicate_listening_script_id");
  if(lessonReviews.duplicates.has(script.lesson_id))reasons.push("duplicate_lesson_review_id");
  if(scriptReviews.duplicates.has(script.id))reasons.push("duplicate_listening_review_id");
  if(!approved(lessonReview,lessonRoles))reasons.push("lesson_editorial_approval_incomplete");
  if(!approved(scriptReview,scriptRoles))reasons.push("listening_script_or_audio_qa_approval_incomplete");
  const profileAssets={};
  for(const profile of profiles){
   const recordingId=script.id+"."+profile;
   const slot=recordings.index.get(recordingId);
   if(recordings.duplicates.has(recordingId))reasons.push(profile+":duplicate_recording_slot");
   const slotReasons=recordingReady(slot,script.id,profile);
   if(slotReasons.length)reasons.push(...slotReasons.map(reason=>profile+":"+reason));
   else if(!recordings.duplicates.has(recordingId))profileAssets[profile]=slot.audio_file;
  }
  if(profileAssets.slow_clear&&profileAssets.natural_paced&&profileAssets.slow_clear===profileAssets.natural_paced)reasons.push("playback_profiles_must_use_distinct_recordings");
  if(reasons.length){
   blocked.push({listening_script_id:script.id,lesson_id:script.lesson_id,reasons:[...new Set(reasons)]});
  }else{
   eligible.push({
    lesson_id:script.lesson_id,
    listening_script_id:script.id,
    title:script.title,
    purpose:script.purpose,
    transcript_policy:script.transcript_policy,
    audio_profiles:{slow_clear:profileAssets.slow_clear,natural_paced:profileAssets.natural_paced}
   });
  }
 }
 return {
  schema_version:"gabenglish.stage1-listening-playback-map.v1",
  content_id:lessonPack.content_id,
  pack_version:lessonPack.version,
  status:blocked.length===0&&eligible.length>0?"all_eligible":eligible.length>0?"partially_eligible":"blocked",
  summary:{listening_script_count:(listeningPack.audio_assets??[]).length,eligible_count:eligible.length,blocked_count:blocked.length,recording_profile_count:eligible.length*2},
  eligible,
  blocked
 };
}

function main(){
 const args=process.argv.slice(2);
 if(args[0]==="--")args.shift();
 let outputPath=null;
 let requireAll=false;
 for(let index=0;index<args.length;index++){
  if(args[index]==="--output"&&args[index+1])outputPath=args[++index];
  else if(args[index]==="--require-all")requireAll=true;
  else throw new Error("Unknown or incomplete argument: "+args[index]);
 }
 const result=buildStageOneListeningPlaybackMap({
  lessonPack:readJson("content/seed/ml-en-stage1-starter-pack.json"),
  listeningPack:readJson("content/seed/stage-one-listening-script-pack.json"),
  reviewRegister:readJson("content/review/stage-one-review-register.json"),
  recordingManifest:readJson("content/review/stage-one-listening-recording-manifest.json")
 });
 const serialized=JSON.stringify(result,null,2)+"\n";
 if(outputPath){
  const destination=resolve(root,outputPath);
  mkdirSync(dirname(destination),{recursive:true});
  writeFileSync(destination,serialized,{flag:"wx"});
  console.log("Wrote "+result.summary.eligible_count+" eligible listening scripts to "+destination+".");
 }else process.stdout.write(serialized);
 if(requireAll&&result.summary.blocked_count>0)process.exitCode=1;
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(new URL(import.meta.url).pathname))main();
