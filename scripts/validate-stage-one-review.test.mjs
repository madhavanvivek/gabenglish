import test from "node:test";
import assert from "node:assert/strict";
import {copyFileSync,cpSync,mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";

const root=resolve(".");
function makeFixture(){
  const directory=mkdtempSync(join(tmpdir(),"gabenglish-review-validator-"));
  for(const path of [
    "scripts/validate-stage-one-review.mjs",
    "scripts/iso-timestamp.mjs",
    "content/review/stage-one-review-register.json",
    "content/review/stage-one-listening-recording-manifest.json",
    "content/seed/ml-en-stage1-starter-pack.json",
    "content/seed/stage-one-listening-script-pack.json",
    "content/editorial"
  ]){
    const destination=join(directory,path);
    mkdirSync(join(destination,".."),{recursive:true});
    if(path==="content/editorial")cpSync(join(root,path),destination,{recursive:true});
    else copyFileSync(join(root,path),destination);
  }
  return directory;
}
function runValidator(directory){
  return spawnSync(process.execPath,[join(directory,"scripts/validate-stage-one-review.mjs")],{
    cwd:directory,encoding:"utf8"
  });
}
function editFirstLesson(directory,edit){
  const path=join(directory,"content/review/stage-one-review-register.json");
  const register=JSON.parse(readFileSync(path,"utf8"));
  edit(register.lesson_reviews[0]);
  writeFileSync(path,JSON.stringify(register,null,2)+"\n");
}

test("review validator accepts the current draft register and recording plan",()=>{
  const directory=makeFixture();
  try{
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
    assert.match(result.stdout,/39 lessons, 40 listening scripts, 52 enrichment entries, 80 recording slots/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects changes-requested decision without a requesting reviewer",()=>{
  const directory=makeFixture();
  try{
    editFirstLesson(directory,item=>{
      item.status="changes_requested";
      item.decision="changes_requested";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/changes-requested decision without a reviewer requesting changes/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects changes-requested item status without matching decision",()=>{
  const directory=makeFixture();
  try{
    editFirstLesson(directory,item=>{item.status="changes_requested";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/changes_requested status without a matching editorial decision/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

function editFirstRecordingSlot(directory,edit){
  const path=join(directory,"content/review/stage-one-listening-recording-manifest.json");
  const manifest=JSON.parse(readFileSync(path,"utf8"));
  edit(manifest.assets[0]);
  writeFileSync(path,JSON.stringify(manifest,null,2)+"\n");
}

test("review validator keeps recording blocked until every listening reviewer approves the script",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{slot.status="ready_to_record";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/must remain blocked until its script is approved/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects an audio QA approval without real recording and reviewer evidence",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.status="qa_approved";
      slot.qa_status="approved";
      for(const key of Object.keys(slot.checks))slot.checks[key]="passed";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/missing real recording or QA evidence/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("review validator reports malformed recording provenance instead of crashing",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.status="recorded_pending_qa";
      slot.audio_file="recordings/stage-one.wav";
      slot.checksum_sha256="a".repeat(64);
      slot.duration_ms=1200;
      slot.recorded_by=42;
      slot.recorded_at="2027-01-01T00:00:00.000Z";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/missing recording provenance/);
    assert.doesNotMatch(result.stderr,/TypeError/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator requires a review record for every enrichment entry",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(path,"utf8"));
    assert.equal(register.enrichment_reviews.length,52);
    register.enrichment_reviews.pop();
    register.summary.enrichment_entry_count=45;
    writeFileSync(path,JSON.stringify(register,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/Enrichment review count 51 does not match enrichment entry count 52/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("review validator rejects a malformed recording checksum",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.status="recorded_pending_qa";
      slot.audio_file="recordings/stage-one.wav";
      slot.checksum_sha256="not-a-sha256";
      slot.duration_ms=1200;
      slot.recorded_by="studio-operator";
      slot.recorded_at="2027-01-01T00:00:00.000Z";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/missing recording provenance/);
    assert.doesNotMatch(result.stderr,/TypeError/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects a non-positive recording duration",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.status="recorded_pending_qa";
      slot.audio_file="recordings/stage-one.wav";
      slot.checksum_sha256="a".repeat(64);
      slot.duration_ms=0;
      slot.recorded_by="studio-operator";
      slot.recorded_at="2027-01-01T00:00:00.000Z";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/missing recording provenance/);
    assert.doesNotMatch(result.stderr,/TypeError/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});
