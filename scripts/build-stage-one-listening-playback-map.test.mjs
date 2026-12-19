import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildStageOneListeningPlaybackMap} from "./build-stage-one-listening-playback-map.mjs";

const read=path=>JSON.parse(readFileSync(path,"utf8"));
const fixtures=()=>({
 lessonPack:read("content/seed/ml-en-stage1-starter-pack.json"),
 listeningPack:read("content/seed/stage-one-listening-script-pack.json"),
 reviewRegister:read("content/review/stage-one-review-register.json"),
 recordingManifest:read("content/review/stage-one-listening-recording-manifest.json")
});
const reviewedAt="2026-12-19T06:00:00.000Z";
function approveReview(review){
 for(const reviewer of Object.values(review.reviewers)){
  reviewer.status="approved";
  reviewer.reviewer="Stage 1 human reviewer";
  reviewer.reviewed_at=reviewedAt;
 }
 review.status="approved";
 review.decision="approved";
 review.updated_at=reviewedAt;
}
function approveRecording(asset,profile){
 asset.status="qa_approved";
 asset.audio_file="https://cdn.example.com/stage1/"+asset.listening_script_id+"/"+profile+".wav";
 asset.checksum_sha256="a".repeat(64);
 asset.duration_ms=42000;
 asset.recorded_by="Stage 1 voice artist";
 asset.recorded_at=reviewedAt;
 asset.qa_status="approved";
 asset.qa_reviewer="Human audio QA reviewer";
 asset.qa_reviewed_at=reviewedAt;
 for(const key of Object.keys(asset.checks))asset.checks[key]="passed";
}
test("keeps every Stage 1 listening script blocked while editorial and audio approvals are pending",()=>{
 const result=buildStageOneListeningPlaybackMap(fixtures());
 assert.equal(result.status,"blocked");
 assert.equal(result.summary.listening_script_count,33);
 assert.equal(result.summary.eligible_count,0);
 assert.equal(result.summary.blocked_count,33);
 assert.equal(result.summary.recording_profile_count,0);
 assert.ok(result.blocked.every(item=>item.reasons.includes("lesson_editorial_approval_incomplete")));
 assert.ok(result.blocked.every(item=>item.reasons.includes("listening_script_or_audio_qa_approval_incomplete")));
});
test("allows only a lesson and listening script with complete human approvals and two QA-approved recordings",()=>{
 const data=fixtures();
 const script=data.listeningPack.audio_assets[0];
 approveReview(data.reviewRegister.lesson_reviews.find(item=>item.id===script.lesson_id));
 approveReview(data.reviewRegister.listening_reviews.find(item=>item.id===script.id));
 for(const profile of ["slow_clear","natural_paced"]){
  approveRecording(data.recordingManifest.assets.find(item=>item.listening_script_id===script.id&&item.profile===profile),profile);
 }
 const result=buildStageOneListeningPlaybackMap(data);
 assert.equal(result.summary.eligible_count,1);
 assert.equal(result.summary.blocked_count,32);
 assert.equal(result.summary.recording_profile_count,2);
 assert.deepEqual(result.eligible[0].audio_profiles,{
  slow_clear:"https://cdn.example.com/stage1/"+script.id+"/slow_clear.wav",
  natural_paced:"https://cdn.example.com/stage1/"+script.id+"/natural_paced.wav"
 });
});
test("does not allow learner playback when either recording profile fails a required QA check",()=>{
 const data=fixtures();
 const script=data.listeningPack.audio_assets[0];
 approveReview(data.reviewRegister.lesson_reviews.find(item=>item.id===script.lesson_id));
 approveReview(data.reviewRegister.listening_reviews.find(item=>item.id===script.id));
 for(const profile of ["slow_clear","natural_paced"]){
  approveRecording(data.recordingManifest.assets.find(item=>item.listening_script_id===script.id&&item.profile===profile),profile);
 }
 const slow=data.recordingManifest.assets.find(item=>item.listening_script_id===script.id&&item.profile==="slow_clear");
 slow.checks.pronunciation_checked="pending";
 const result=buildStageOneListeningPlaybackMap(data);
 assert.equal(result.summary.eligible_count,0);
 assert.ok(result.blocked[0].reasons.includes("slow_clear:audio_qa_checks_incomplete"));
});
test("does not allow the same recording URL to be used for both playback profiles",()=>{
 const data=fixtures();
 const script=data.listeningPack.audio_assets[0];
 approveReview(data.reviewRegister.lesson_reviews.find(item=>item.id===script.lesson_id));
 approveReview(data.reviewRegister.listening_reviews.find(item=>item.id===script.id));
 for(const profile of ["slow_clear","natural_paced"]){
  approveRecording(data.recordingManifest.assets.find(item=>item.listening_script_id===script.id&&item.profile===profile),profile);
 }
 const natural=data.recordingManifest.assets.find(item=>item.listening_script_id===script.id&&item.profile==="natural_paced");
 natural.audio_file="https://cdn.example.com/stage1/"+script.id+"/slow_clear.wav";
 const result=buildStageOneListeningPlaybackMap(data);
 assert.equal(result.summary.eligible_count,0);
 assert.ok(result.blocked[0].reasons.includes("playback_profiles_must_use_distinct_recordings"));
});

test("keeps playback blocked when either release policy is disabled",()=>{
 const data=fixtures();
 data.recordingManifest.release_policy.no_learner_playback_before_audio_qa_approval=false;
 const result=buildStageOneListeningPlaybackMap(data);
 assert.equal(result.summary.eligible_count,0);
 assert.ok(result.blocked.every(item=>item.reasons.includes("learner_playback_before_audio_qa_policy_not_enabled")));
});

test("fails closed when duplicate recording slots exist for an otherwise approved script",()=>{
 const data=fixtures();
 const script=data.listeningPack.audio_assets[0];
 approveReview(data.reviewRegister.lesson_reviews.find(item=>item.id===script.lesson_id));
 approveReview(data.reviewRegister.listening_reviews.find(item=>item.id===script.id));
 for(const profile of ["slow_clear","natural_paced"]){
  approveRecording(data.recordingManifest.assets.find(item=>item.listening_script_id===script.id&&item.profile===profile),profile);
 }
 data.recordingManifest.assets.push({...data.recordingManifest.assets.find(item=>item.id===script.id+".slow_clear")});
 const result=buildStageOneListeningPlaybackMap(data);
 assert.equal(result.summary.eligible_count,0);
 assert.ok(result.blocked[0].reasons.includes("slow_clear:duplicate_recording_slot"));
});

test("fails closed when duplicate editorial review records exist for a lesson",()=>{
 const data=fixtures();
 const script=data.listeningPack.audio_assets[0];
 approveReview(data.reviewRegister.lesson_reviews.find(item=>item.id===script.lesson_id));
 approveReview(data.reviewRegister.listening_reviews.find(item=>item.id===script.id));
 data.reviewRegister.lesson_reviews.push({...data.reviewRegister.lesson_reviews.find(item=>item.id===script.lesson_id)});
 const result=buildStageOneListeningPlaybackMap(data);
 assert.equal(result.summary.eligible_count,0);
 assert.ok(result.blocked[0].reasons.includes("duplicate_lesson_review_id"));
});
