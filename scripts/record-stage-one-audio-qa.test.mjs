import test from "node:test";
import assert from "node:assert/strict";
import {cpSync,mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";

const root=resolve(".");
const script=resolve("scripts/record-stage-one-audio-qa.mjs");
const scriptId="ml-en.stage1.listen.shop-purchase";
const requiredChecks=[
 "script_approved","speaker_assignment_confirmed","wording_matches_approved_script","pronunciation_checked",
 "intelligibility_phone_speaker","intelligibility_headphones","no_clipping_or_distortion","noise_floor_acceptable",
 "leading_trailing_silence_checked","loudness_consistent","playback_profile_verified","transcript_timing_verified"
];
function fixture(){
 const dir=mkdtempSync(join(tmpdir(),"gabenglish-audio-qa-"));
 for(const path of ["scripts/record-stage-one-audio-qa.mjs","scripts/iso-timestamp.mjs","scripts/validate-stage-one-review.mjs","content/review/stage-one-review-register.json","content/review/stage-one-listening-recording-manifest.json","content/seed/ml-en-stage1-starter-pack.json","content/seed/stage-one-listening-script-pack.json"]){
  const target=join(dir,path);mkdirSync(join(target,".."),{recursive:true});cpSync(join(root,path),target);
 }
 cpSync(join(root,"content/editorial"),join(dir,"content/editorial"),{recursive:true});
 const registerPath=join(dir,"content/review/stage-one-review-register.json");
 const register=JSON.parse(readFileSync(registerPath,"utf8"));
 const review=register.listening_reviews.find(item=>item.id===scriptId);
 for(const role of ["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"]){
  review.reviewers[role].status="approved";
  review.reviewers[role].reviewer="Editorial reviewer";
  review.reviewers[role].reviewed_at="2026-12-18T12:00:00.000Z";
 }
 review.status="approved";review.decision="approved";review.updated_at="2026-12-18T12:00:00.000Z";
 register.summary.approved_listening_scripts=1;
 writeFileSync(registerPath,JSON.stringify(register,null,2)+"\n");
 const manifestPath=join(dir,"content/review/stage-one-listening-recording-manifest.json");
 const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
 for(const slot of manifest.assets.filter(item=>item.listening_script_id===scriptId)){
  slot.status="recorded_pending_qa";slot.audio_file="https://cdn.example.test/audio/"+slot.id+".wav";slot.checksum_sha256="a".repeat(64);
  slot.duration_ms=42000;slot.recorded_by="Audio recorder";slot.recorded_at="2026-12-18T12:00:00.000Z";
 }
 writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
 return dir;
}
function run(dir,args){return spawnSync(process.execPath,[join(dir,"scripts/record-stage-one-audio-qa.mjs"),...args],{cwd:dir,encoding:"utf8",timeout:30000});}
function checksArgs(value="passed"){return requiredChecks.flatMap(key=>["--check",key+"="+value]);}
function clean(dir){rmSync(dir,{recursive:true,force:true});}

test("audio QA recorder requires a reviewer and valid review identity",()=>{
 const dir=fixture();
 try{
  const result=run(dir,["--script-id",scriptId,"--profile","slow_clear","--status","in_progress"]);
  assert.notEqual(result.status,0);assert.match(result.stderr,/Missing --reviewer/);
 }finally{clean(dir);}
});
test("audio QA recorder rejects approval until every check passes",()=>{
 const dir=fixture();
 try{
  const args=["--script-id",scriptId,"--profile","slow_clear","--status","approved","--reviewer","QA reviewer",...checksArgs()];
  args[args.indexOf("pronunciation_checked=passed")]="pronunciation_checked=pending";
  const result=run(dir,args);
  assert.notEqual(result.status,0);assert.match(result.stderr,/approval requires every check to be passed/);
 }finally{clean(dir);}
});
test("audio QA recorder requires a failed check and notes for a change request",()=>{
 const dir=fixture();
 try{
  const result=run(dir,["--script-id",scriptId,"--profile","slow_clear","--status","changes_requested","--reviewer","QA reviewer","--notes","Pronunciation needs another take."]);
  assert.notEqual(result.status,0);assert.match(result.stderr,/requires at least one failed recording QA check/);
 }finally{clean(dir);}
});
test("audio QA recorder records a failed profile as a traceable change request",()=>{
 const dir=fixture();
 try{
  const args=["--script-id",scriptId,"--profile","slow_clear","--status","changes_requested","--reviewer","QA reviewer","--notes","Pronunciation needs another take.","--check","pronunciation_checked=failed"];
  const result=run(dir,args);
  assert.equal(result.status,0,result.stderr);
  const manifest=JSON.parse(readFileSync(join(dir,"content/review/stage-one-listening-recording-manifest.json"),"utf8"));
  const slot=manifest.assets.find(item=>item.listening_script_id===scriptId&&item.profile==="slow_clear");
  assert.equal(slot.status,"qa_changes_requested");assert.equal(slot.checks.pronunciation_checked,"failed");
  const register=JSON.parse(readFileSync(join(dir,"content/review/stage-one-review-register.json"),"utf8"));
  assert.equal(register.listening_reviews.find(item=>item.id===scriptId).reviewers.audio_qa.status,"changes_requested");
 }finally{clean(dir);}
});
test("audio QA recorder approves the reviewer role only after both profiles pass",()=>{
 const dir=fixture();
 try{
  const first=run(dir,["--script-id",scriptId,"--profile","slow_clear","--status","approved","--reviewer","QA reviewer",...checksArgs()]);
  assert.equal(first.status,0,first.stderr);
  let register=JSON.parse(readFileSync(join(dir,"content/review/stage-one-review-register.json"),"utf8"));
  assert.equal(register.listening_reviews.find(item=>item.id===scriptId).reviewers.audio_qa.status,"in_review");
  const second=run(dir,["--script-id",scriptId,"--profile","natural_paced","--status","approved","--reviewer","QA reviewer",...checksArgs()]);
  assert.equal(second.status,0,second.stderr);
  register=JSON.parse(readFileSync(join(dir,"content/review/stage-one-review-register.json"),"utf8"));
  assert.equal(register.listening_reviews.find(item=>item.id===scriptId).reviewers.audio_qa.status,"approved");
  const manifest=JSON.parse(readFileSync(join(dir,"content/review/stage-one-listening-recording-manifest.json"),"utf8"));
  assert.ok(manifest.assets.filter(item=>item.listening_script_id===scriptId).every(item=>item.status==="qa_approved"&&item.qa_status==="approved"));
  const validation=spawnSync(process.execPath,[join(dir,"scripts/validate-stage-one-review.mjs")],{cwd:dir,encoding:"utf8",timeout:30000});
  assert.equal(validation.status,0,validation.stderr);
  assert.match(validation.stdout,/1 scripts approved/);
 }finally{clean(dir);}
});
test("audio QA recorder dry-run does not change either review file",()=>{
 const dir=fixture();
 try{
  const manifestPath=join(dir,"content/review/stage-one-listening-recording-manifest.json");
  const registerPath=join(dir,"content/review/stage-one-review-register.json");
  const beforeManifest=readFileSync(manifestPath);const beforeRegister=readFileSync(registerPath);
  const result=run(dir,["--script-id",scriptId,"--profile","slow_clear","--status","approved","--reviewer","QA reviewer",...checksArgs(),"--dry-run"]);
  assert.equal(result.status,0,result.stderr);
  assert.deepEqual(readFileSync(manifestPath),beforeManifest);assert.deepEqual(readFileSync(registerPath),beforeRegister);
 }finally{clean(dir);}
});


test("audio QA recorder blocks scripts without all editorial sign-offs",()=>{
 const dir=fixture();
 try{
  const registerPath=join(dir,"content/review/stage-one-review-register.json");
  const register=JSON.parse(readFileSync(registerPath,"utf8"));
  register.listening_reviews.find(item=>item.id===scriptId).reviewers.english_language_editor.status="pending";
  writeFileSync(registerPath,JSON.stringify(register,null,2)+"\n");
  const result=run(dir,["--script-id",scriptId,"--profile","slow_clear","--status","in_progress","--reviewer","QA reviewer"]);
  assert.notEqual(result.status,0);assert.match(result.stderr,/cannot begin until all three listening-script editorial roles are approved/);
 }finally{clean(dir);}
});
test("audio QA recorder blocks review until both recording profiles have provenance",()=>{
 const dir=fixture();
 try{
  const manifestPath=join(dir,"content/review/stage-one-listening-recording-manifest.json");
  const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
  const other=manifest.assets.find(item=>item.listening_script_id===scriptId&&item.profile==="natural_paced");
  other.audio_file=null;
  writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
  const result=run(dir,["--script-id",scriptId,"--profile","slow_clear","--status","in_progress","--reviewer","QA reviewer"]);
  assert.notEqual(result.status,0);assert.match(result.stderr,/Both recording profiles need real audio files/);
 }finally{clean(dir);}
});
