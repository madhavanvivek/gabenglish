import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,rm,writeFile,mkdir} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";

const script=resolve(fileURLToPath(new URL(".",import.meta.url)),"validate-stage-one-listening-audio-release.mjs");
const checks=["script_approved","speaker_assignment_confirmed","wording_matches_approved_script","pronunciation_checked","intelligibility_phone_speaker","intelligibility_headphones","no_clipping_or_distortion","noise_floor_acceptable","leading_trailing_silence_checked","loudness_consistent","playback_profile_verified","transcript_timing_verified"];
function fixture(approved=false){
 const asset={id:"ml-en.stage1.listen.fixture.slow_clear",status:approved?"qa_approved":"blocked_pending_script_approval",qa_status:approved?"approved":"not_started",audio_file:approved?"https://cdn.example.test/audio/fixture.m4a":null,checksum_sha256:approved?"a".repeat(64):null,duration_ms:approved?3200:null,recorded_by:approved?"speaker-01":null,recorded_at:approved?"2026-12-08T10:00:00.000Z":null,qa_reviewer:approved?"qa-reviewer-01":null,qa_reviewed_at:approved?"2026-12-08T11:00:00.000Z":null,checks:Object.fromEntries(checks.map(check=>[check,approved?"passed":"pending"]))};
 return {schema_version:"gabenglish.listening-recording-manifest.v1",release_policy:{no_learner_playback_before_audio_qa_approval:true},assets:[asset]};
}
async function run(data){
 const dir=await mkdtemp(join(tmpdir(),"gabenglish-audio-release-"));
 try{
  await mkdir(join(dir,"content/review"),{recursive:true});
  await writeFile(join(dir,"content/review/stage-one-listening-recording-manifest.json"),JSON.stringify(data));
  return spawnSync(process.execPath,[script],{cwd:dir,encoding:"utf8"});
 }finally{await rm(dir,{recursive:true,force:true});}
}
test("unrecorded assets remain blocked and are not eligible for playback",async()=>{
 const result=await run(fixture());
 assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/0 QA-approved assets eligible for playback; 1 assets remain blocked/);
});
test("complete independently approved audio metadata passes the release gate",async()=>{
 const result=await run(fixture(true));
 assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/1 QA-approved assets eligible for playback; 0 assets remain blocked/);
 assert.match(result.stdout,/does not download audio or independently verify its checksum/);
});
test("QA approval without real audio metadata is rejected",async()=>{
 const data=fixture(true);data.assets[0].audio_file=null;data.assets[0].checksum_sha256=null;
 const result=await run(data);
 assert.notEqual(result.status,0);
 assert.match(result.stderr,/requires an HTTPS asset URL/);
 assert.match(result.stderr,/requires a lowercase SHA-256 checksum/);
});
test("a failed required QA check blocks playback eligibility",async()=>{
 const data=fixture(true);data.assets[0].checks.intelligibility_phone_speaker="failed";
 const result=await run(data);
 assert.notEqual(result.status,0);
 assert.match(result.stderr,/required QA check is not passed: intelligibility_phone_speaker/);
});
test("approved audio must use HTTPS and valid provenance",async()=>{
 const data=fixture(true);data.assets[0].audio_file="http://cdn.example.test/audio.m4a";data.assets[0].recorded_at="yesterday";
 const result=await run(data);
 assert.notEqual(result.status,0);
 assert.match(result.stderr,/must use HTTPS/);
 assert.match(result.stderr,/valid recorded_at timestamp/);
});
