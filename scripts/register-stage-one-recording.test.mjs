import test from "node:test";
import assert from "node:assert/strict";
import {cpSync,mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";

const root=resolve(".");
const scriptId="ml-en.stage1.listen.shop-purchase";
function fixture(){
 const dir=mkdtempSync(join(tmpdir(),"gabenglish-recording-register-"));
 for(const path of ["scripts/register-stage-one-recording.mjs","scripts/iso-timestamp.mjs","scripts/validate-stage-one-review.mjs","content/review/stage-one-review-register.json","content/review/stage-one-listening-recording-manifest.json","content/seed/ml-en-stage1-starter-pack.json","content/seed/stage-one-listening-script-pack.json"]){
  const target=join(dir,path);mkdirSync(join(target,".."),{recursive:true});writeFileSync(target,readFileSync(join(root,path)));
 }
 cpSync(join(root,"content/editorial"),join(dir,"content/editorial"),{recursive:true});
 const registerPath=join(dir,"content/review/stage-one-review-register.json");
 const register=JSON.parse(readFileSync(registerPath,"utf8"));
 const review=register.listening_reviews.find(item=>item.id===scriptId);
 for(const role of ["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"]){
  review.reviewers[role].status="approved";review.reviewers[role].reviewer="Editor";review.reviewers[role].reviewed_at="2026-12-18T12:00:00.000Z";
 }
 review.status="approved";review.decision="approved";review.updated_at="2026-12-18T12:00:00.000Z";register.summary.approved_listening_scripts=1;
 writeFileSync(registerPath,JSON.stringify(register,null,2)+"\n");
 const source=join(dir,"recording.wav");writeFileSync(source,Buffer.from("test-audio-content"));
 return {dir,source};
}
function run(dir,source,overrides=[]){const base=["--script-id",scriptId,"--profile","slow_clear","--audio-file","https://cdn.example.test/gabenglish/slow-clear.wav","--source-file",source,"--duration-ms","42000","--recorded-by","Recorder","--recorded-at","2026-12-18T12:00:00.000Z"];for(let i=0;i<overrides.length;i++){const flag=overrides[i];if(flag.startsWith("--")&&flag!=="--dry-run"){const index=base.indexOf(flag);if(index>=0)base.splice(index,2);if(i+1<overrides.length)i++;}}return spawnSync(process.execPath,[join(dir,"scripts/register-stage-one-recording.mjs"),...base,...overrides],{cwd:dir,encoding:"utf8",timeout:30000});}
function clean(dir){rmSync(dir,{recursive:true,force:true});}

test("recording registration hashes the actual source and stores provenance without starting QA",()=>{
 const {dir,source}=fixture();
 try{
  const result=run(dir,source);assert.equal(result.status,0,result.stderr);
  const manifest=JSON.parse(readFileSync(join(dir,"content/review/stage-one-listening-recording-manifest.json"),"utf8"));
  const slot=manifest.assets.find(item=>item.listening_script_id===scriptId&&item.profile==="slow_clear");
  assert.equal(slot.status,"recorded_pending_qa");assert.equal(slot.audio_file,"https://cdn.example.test/gabenglish/slow-clear.wav");
  assert.equal(slot.checksum_sha256,createHash("sha256").update("test-audio-content").digest("hex"));
  assert.equal(slot.duration_ms,42000);assert.equal(slot.recorded_by,"Recorder");assert.equal(slot.qa_status,"not_started");
  const validation=spawnSync(process.execPath,[join(dir,"scripts/validate-stage-one-review.mjs")],{cwd:dir,encoding:"utf8"});
  // The test fixture intentionally has one approved script and the remaining scripts blocked.
  assert.equal(validation.status,0,validation.stderr);
 }finally{clean(dir);}
});
test("recording registration blocks before all editorial sign-offs",()=>{
 const {dir,source}=fixture();
 try{
  const path=join(dir,"content/review/stage-one-review-register.json"),register=JSON.parse(readFileSync(path,"utf8"));
  register.listening_reviews.find(item=>item.id===scriptId).reviewers.english_language_editor.status="pending";writeFileSync(path,JSON.stringify(register,null,2));
  const result=run(dir,source);assert.notEqual(result.status,0);assert.match(result.stderr,/blocked until the listening script/);
 }finally{clean(dir);}
});
test("recording registration rejects missing or invalid recording evidence",()=>{
 const {dir,source}=fixture();
 try{
  let result=run(dir,source,["--duration-ms","0"]);assert.notEqual(result.status,0);assert.match(result.stderr,/positive integer/);
  result=run(dir,source,["--audio-file","javascript:alert(1)"]);assert.notEqual(result.status,0);assert.match(result.stderr,/durable https/);
  result=run(dir,source,["--audio-file","https://cdn.example.test/"]);assert.notEqual(result.status,0);assert.match(result.stderr,/durable object path/);
  result=run(dir,source,["--audio-file","s3://gabenglish-audio/"]);assert.notEqual(result.status,0);assert.match(result.stderr,/durable object path/);
 }finally{clean(dir);}
});
test("recording registration dry-run leaves manifest unchanged",()=>{
 const {dir,source}=fixture();
 try{
  const path=join(dir,"content/review/stage-one-listening-recording-manifest.json"),before=readFileSync(path);
  const result=run(dir,source,["--dry-run"]);assert.equal(result.status,0,result.stderr);
  assert.deepEqual(readFileSync(path),before);
 }finally{clean(dir);}
});
test("recording registration refuses to overwrite an existing take",()=>{
 const {dir,source}=fixture();
 try{
  run(dir,source);const result=run(dir,source);assert.notEqual(result.status,0);assert.match(result.stderr,/already recorded or has entered QA/);
 }finally{clean(dir);}
});


test("recording registration allows an explicit replacement only after QA requests changes and archives the rejected take",()=>{
 const {dir,source}=fixture();
 try{
  const manifestPath=join(dir,"content/review/stage-one-listening-recording-manifest.json");
  const registerPath=join(dir,"content/review/stage-one-review-register.json");
  const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
  const slot=manifest.assets.find(item=>item.listening_script_id===scriptId&&item.profile==="slow_clear");
  const other=manifest.assets.find(item=>item.listening_script_id===scriptId&&item.profile==="natural_paced");
  slot.status="qa_changes_requested";slot.qa_status="changes_requested";
  slot.audio_file="https://cdn.example.test/gabenglish/slow-clear.wav";slot.checksum_sha256="a".repeat(64);
  slot.duration_ms=42000;slot.recorded_by="Recorder";slot.recorded_at="2026-12-18T12:00:00.000Z";
  slot.qa_reviewer="QA reviewer";slot.qa_reviewed_at="2026-12-18T13:00:00.000Z";
  slot.checks.pronunciation_checked="failed";
  slot.qa_notes=[{text:"Pronunciation needs another take.",reviewer:"QA reviewer",reviewed_at:"2026-12-18T13:00:00.000Z"}];
  other.status="recorded_pending_qa";other.audio_file="https://cdn.example.test/gabenglish/natural-paced.wav";
  other.checksum_sha256="b".repeat(64);other.duration_ms=43000;other.recorded_by="Recorder";
  other.recorded_at="2026-12-18T12:30:00.000Z";other.qa_status="in_progress";
  other.qa_reviewer="QA reviewer";other.qa_reviewed_at="2026-12-18T13:00:00.000Z";
  writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
  const register=JSON.parse(readFileSync(registerPath,"utf8"));
  const qa=register.listening_reviews.find(item=>item.id===scriptId).reviewers.audio_qa;
  qa.status="changes_requested";qa.reviewer="QA reviewer";qa.reviewed_at="2026-12-18T13:00:00.000Z";
  qa.notes=[{text:"Pronunciation needs another take.",reviewer:"QA reviewer",reviewed_at:"2026-12-18T13:00:00.000Z"}];
  writeFileSync(registerPath,JSON.stringify(register,null,2)+"\n");
  writeFileSync(source,Buffer.from("replacement-audio-content"));
  const result=run(dir,source,["--audio-file","https://cdn.example.test/gabenglish/slow-clear-take-2.wav","--replace-after-changes-requested"]);
  assert.equal(result.status,0,result.stderr);
  const updated=JSON.parse(readFileSync(manifestPath,"utf8"));
  const replacement=updated.assets.find(item=>item.listening_script_id===scriptId&&item.profile==="slow_clear");
  assert.equal(replacement.status,"recorded_pending_qa");
  assert.equal(replacement.qa_status,"not_started");
  assert.equal(replacement.audio_file,"https://cdn.example.test/gabenglish/slow-clear-take-2.wav");
  assert.equal(replacement.checksum_sha256,createHash("sha256").update("replacement-audio-content").digest("hex"));
  assert.equal(replacement.recording_history.length,1);
  assert.equal(replacement.recording_history[0].audio_file,"https://cdn.example.test/gabenglish/slow-clear.wav");
  assert.equal(replacement.recording_history[0].qa_status,"changes_requested");
  assert.equal(replacement.checks.pronunciation_checked,"pending");
  assert.equal(replacement.qa_notes[0].text,"Pronunciation needs another take.");
  const updatedRegister=JSON.parse(readFileSync(registerPath,"utf8"));
  const updatedQa=updatedRegister.listening_reviews.find(item=>item.id===scriptId).reviewers.audio_qa;
  assert.equal(updatedQa.status,"pending");
  const validation=spawnSync(process.execPath,[join(dir,"scripts/validate-stage-one-review.mjs")],{cwd:dir,encoding:"utf8"});
  assert.equal(validation.status,0,validation.stderr);
 }finally{clean(dir);}
});

test("recording registration cannot replace a take without an explicit QA change request",()=>{
 const {dir,source}=fixture();
 try{
  run(dir,source);
  const result=run(dir,source,["--replace-after-changes-requested"]);
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/only allowed for a profile explicitly returned for changes/);
 }finally{clean(dir);}
});
