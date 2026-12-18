import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from "node:fs";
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
  result=run(dir,source,["--audio-file","javascript:alert(1)"]);assert.notEqual(result.status,0);assert.match(result.stderr,/durable https/);\n  result=run(dir,source,["--audio-file","https://cdn.example.test/"]);assert.notEqual(result.status,0);assert.match(result.stderr,/durable object path/);\n  result=run(dir,source,["--audio-file","s3://gabenglish-audio/"]);assert.notEqual(result.status,0);assert.match(result.stderr,/durable object path/);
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
