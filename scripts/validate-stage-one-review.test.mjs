import test from "node:test";
import assert from "node:assert/strict";
import {cpSync,mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from "node:fs";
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
    "content/seed/stage-one-listening-script-pack.json"
  ]){
    const destination=join(directory,path);
    mkdirSync(join(destination,".."),{recursive:true});
    cpSync(join(root,path),destination);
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
    assert.match(result.stdout,/32 lessons, 33 listening scripts, 66 recording slots/);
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
function editFirstListeningReview(directory,edit){
  const path=join(directory,"content/review/stage-one-review-register.json");
  const register=JSON.parse(readFileSync(path,"utf8"));
  edit(register.listening_reviews[0]);
  writeFileSync(path,JSON.stringify(register,null,2)+"\n");
}

test("review validator validates the separate audio QA reviewer role",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningReview(directory,item=>{item.reviewers.audio_qa.status="invalid";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/invalid audio_qa status/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


function prepareApprovedScriptWithRecordingEvidence(directory){
  const registerPath=join(directory,"content/review/stage-one-review-register.json");
  const register=JSON.parse(readFileSync(registerPath,"utf8"));
  const review=register.listening_reviews[0];
  for(const role of ["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"]){
    review.reviewers[role].status="approved";
    review.reviewers[role].reviewer="Editorial reviewer";
    review.reviewers[role].reviewed_at="2026-12-18T12:00:00.000Z";
  }
  review.reviewers.audio_qa.status="approved";
  review.reviewers.audio_qa.reviewer="Audio QA reviewer";
  review.reviewers.audio_qa.reviewed_at="2026-12-18T12:00:00.000Z";
  review.status="approved";
  review.decision="approved";
  review.updated_at="2026-12-18T12:00:00.000Z";
  writeFileSync(registerPath,JSON.stringify(register,null,2)+"\n");
  const manifestPath=join(directory,"content/review/stage-one-listening-recording-manifest.json");
  const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
  const slots=manifest.assets.filter(slot=>slot.listening_script_id===review.id);
  for(const [index,slot] of slots.entries()){
    slot.audio_file=`audio/${slot.id}.wav`;
    slot.checksum_sha256="a".repeat(64);
    slot.duration_ms=42000;
    slot.recorded_by="Audio recorder";
    slot.recorded_at="2026-12-18T12:00:00.000Z";
    if(index===0){
      slot.status="qa_approved";
      slot.qa_status="approved";
      slot.qa_reviewer="Audio QA reviewer";
      slot.qa_reviewed_at="2026-12-18T12:00:00.000Z";
      for(const key of Object.keys(slot.checks))slot.checks[key]="passed";
    }else{
      slot.status="recorded_pending_qa";
      slot.qa_status="in_progress";
      slot.qa_reviewer="Audio QA reviewer";
      slot.qa_reviewed_at="2026-12-18T12:00:00.000Z";
    }
  }
  writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
}
test("review validator requires both recording profiles to pass before audio QA role approval",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningReview(directory,item=>{
      item.reviewers.audio_qa.status="approved";
      item.reviewers.audio_qa.reviewer="Audio QA reviewer";
      item.reviewers.audio_qa.reviewed_at="2026-12-18T12:00:00.000Z";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/cannot record audio_qa approval until both recording profiles pass QA with evidence/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator prevents audio QA review from starting before both recordings exist",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(path,"utf8"));
    const review=register.listening_reviews[0].reviewers.audio_qa;
    review.status="in_review";
    review.reviewer="Audio QA reviewer";
    review.reviewed_at="2026-12-18T12:00:00.000Z";
    writeFileSync(path,JSON.stringify(register,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/cannot enter audio_qa review until both recording profiles have real audio files/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects audio QA approval when only one recording profile passed QA",()=>{
  const directory=makeFixture();
  try{
    prepareApprovedScriptWithRecordingEvidence(directory);
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/cannot record audio_qa approval until both recording profiles pass QA with evidence/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator accepts audio QA approval after both recording profiles pass with evidence",()=>{
  const directory=makeFixture();
  try{
    prepareApprovedScriptWithRecordingEvidence(directory);
    const manifestPath=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
    const second=manifest.assets.find(slot=>slot.listening_script_id==="ml-en.stage1.listen.shop-purchase"&&slot.profile==="natural_paced");
    second.status="qa_approved";
    second.qa_status="approved";
    second.qa_reviewer="Audio QA reviewer";
    second.qa_reviewed_at="2026-12-18T12:00:00.000Z";
    for(const key of Object.keys(second.checks))second.checks[key]="passed";
    writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
    const registerPath=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(registerPath,"utf8"));
    register.summary.approved_listening_scripts=1;
    writeFileSync(registerPath,JSON.stringify(register,null,2)+"\n");
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
    assert.match(result.stdout,/1 scripts approved/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("review validator requires a recording-level QA finding before audio QA requests changes",()=>{
  const directory=makeFixture();
  try{
    const registerPath=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(registerPath,"utf8"));
    const review=register.listening_reviews[0];
    const audioQa=review.reviewers.audio_qa;
    audioQa.status="changes_requested";
    audioQa.reviewer="Audio QA reviewer";
    audioQa.reviewed_at="2026-12-18T12:00:00.000Z";
    writeFileSync(registerPath,JSON.stringify(register,null,2)+"\n");
    const manifestPath=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
    for(const slot of manifest.assets.filter(item=>item.listening_script_id===review.id)){
      slot.audio_file=`audio/${slot.id}.wav`;
      slot.checksum_sha256="a".repeat(64);
      slot.duration_ms=42000;
      slot.recorded_by="Audio recorder";
      slot.recorded_at="2026-12-18T12:00:00.000Z";
      slot.status="recorded_pending_qa";
      slot.qa_status="in_progress";
    }
    writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/cannot record audio_qa changes_requested without a recording profile marked qa_changes_requested/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("review validator requires reviewer provenance while recording QA is in progress",()=>{
  const directory=makeFixture();
  try{
    prepareApprovedScriptWithRecordingEvidence(directory);
    const manifestPath=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
    const pending=manifest.assets.find(slot=>slot.listening_script_id==="ml-en.stage1.listen.shop-purchase"&&slot.profile==="natural_paced");
    pending.qa_reviewer=null;
    pending.qa_reviewed_at=null;
    writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+String.fromCharCode(10));
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/missing QA reviewer identity and ISO-8601 timestamp/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("review validator requires reviewer notes for a recording QA change request",()=>{
  const directory=makeFixture();
  try{
    prepareApprovedScriptWithRecordingEvidence(directory);
    const registerPath=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(registerPath,"utf8"));
    const review=register.listening_reviews[0];
    review.reviewers.audio_qa.status="changes_requested";
    review.reviewers.audio_qa.reviewer="Audio QA reviewer";
    review.reviewers.audio_qa.reviewed_at="2026-12-18T12:00:00.000Z";
    writeFileSync(registerPath,JSON.stringify(register,null,2)+"\n");
    const manifestPath=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
    const second=manifest.assets.find(slot=>slot.listening_script_id===review.id&&slot.profile==="natural_paced");
    second.status="qa_changes_requested";
    second.qa_status="changes_requested";
    second.qa_reviewer="Audio QA reviewer";
    second.qa_reviewed_at="2026-12-18T12:00:00.000Z";
    second.checks.pronunciation_checked="failed";
    writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/must include a reviewer note when QA changes are requested/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("review validator rejects malformed recording checksums and non-positive durations",()=>{
  for(const [label,edit] of [
    ["checksum",slot=>{slot.audio_file="audio/test.wav";slot.checksum_sha256="not-a-sha256";slot.duration_ms=42000;slot.recorded_by="Recorder";slot.recorded_at="2026-12-18T12:00:00.000Z";}],
    ["duration",slot=>{slot.audio_file="audio/test.wav";slot.checksum_sha256="a".repeat(64);slot.duration_ms=0;slot.recorded_by="Recorder";slot.recorded_at="2026-12-18T12:00:00.000Z";}],
    ["fractional duration",slot=>{slot.audio_file="audio/test.wav";slot.checksum_sha256="a".repeat(64);slot.duration_ms=42.5;slot.recorded_by="Recorder";slot.recorded_at="2026-12-18T12:00:00.000Z";}]
  ]){
    const directory=makeFixture();
    try{
      editFirstRecordingSlot(directory,edit);
      const result=runValidator(directory);
      assert.notEqual(result.status,0,label);
      assert.match(result.stderr,/missing valid recording provenance/,label);
    }finally{rmSync(directory,{recursive:true,force:true});}
  }
});

test("review validator accepts a recorded asset with a valid SHA-256 and positive integer duration after editorial approval",()=>{
  const directory=makeFixture();
  try{
    const registerPath=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(registerPath,"utf8"));
    const review=register.listening_reviews[0];
    for(const role of ["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"]){
      review.reviewers[role].status="approved";
      review.reviewers[role].reviewer="Editorial reviewer";
      review.reviewers[role].reviewed_at="2026-12-18T12:00:00.000Z";
    }
    review.status="approved";review.decision="approved";review.updated_at="2026-12-18T12:00:00.000Z";
    register.summary.approved_listening_scripts=1;
    writeFileSync(registerPath,JSON.stringify(register,null,2)+"\\n");
    const manifestPath=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
    const slots=manifest.assets.filter(slot=>slot.listening_script_id===review.id);
    slots[0].status="recorded_pending_qa";
    slots[0].audio_file="https://cdn.example.test/audio/test.wav";
    slots[0].checksum_sha256="a".repeat(64);
    slots[0].duration_ms=42000;
    slots[0].recorded_by="Recorder";
    slots[0].recorded_at="2026-12-18T12:00:00.000Z";
    slots[1].status="ready_to_record";
    writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\\n");
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects a real recording attached before editorial approval",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.audio_file="https://cdn.example.test/audio/test.wav";
      slot.checksum_sha256="a".repeat(64);
      slot.duration_ms=42000;
      slot.recorded_by="Recorder";
      slot.recorded_at="2026-12-18T12:00:00.000Z";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/cannot contain a recording before its script receives all editorial approvals/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});ort test from "node:test";
import assert from "node:assert/strict";
import {cpSync,mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from "node:fs";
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
    "content/seed/stage-one-listening-script-pack.json"
  ]){
    const destination=join(directory,path);
    mkdirSync(join(destination,".."),{recursive:true});
    cpSync(join(root,path),destination);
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
    assert.match(result.stdout,/32 lessons, 33 listening scripts, 66 recording slots/);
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
function editFirstListeningReview(directory,edit){
  const path=join(directory,"content/review/stage-one-review-register.json");
  const register=JSON.parse(readFileSync(path,"utf8"));
  edit(register.listening_reviews[0]);
  writeFileSync(path,JSON.stringify(register,null,2)+"\n");
}

test("review validator validates the separate audio QA reviewer role",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningReview(directory,item=>{item.reviewers.audio_qa.status="invalid";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/invalid audio_qa status/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


function prepareApprovedScriptWithRecordingEvidence(directory){
  const registerPath=join(directory,"content/review/stage-one-review-register.json");
  const register=JSON.parse(readFileSync(registerPath,"utf8"));
  const review=register.listening_reviews[0];
  for(const role of ["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"]){
    review.reviewers[role].status="approved";
    review.reviewers[role].reviewer="Editorial reviewer";
    review.reviewers[role].reviewed_at="2026-12-18T12:00:00.000Z";
  }
  review.reviewers.audio_qa.status="approved";
  review.reviewers.audio_qa.reviewer="Audio QA reviewer";
  review.reviewers.audio_qa.reviewed_at="2026-12-18T12:00:00.000Z";
  review.status="approved";
  review.decision="approved";
  review.updated_at="2026-12-18T12:00:00.000Z";
  writeFileSync(registerPath,JSON.stringify(register,null,2)+"\n");
  const manifestPath=join(directory,"content/review/stage-one-listening-recording-manifest.json");
  const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
  const slots=manifest.assets.filter(slot=>slot.listening_script_id===review.id);
  for(const [index,slot] of slots.entries()){
    slot.audio_file=`audio/${slot.id}.wav`;
    slot.checksum_sha256="a".repeat(64);
    slot.duration_ms=42000;
    slot.recorded_by="Audio recorder";
    slot.recorded_at="2026-12-18T12:00:00.000Z";
    if(index===0){
      slot.status="qa_approved";
      slot.qa_status="approved";
      slot.qa_reviewer="Audio QA reviewer";
      slot.qa_reviewed_at="2026-12-18T12:00:00.000Z";
      for(const key of Object.keys(slot.checks))slot.checks[key]="passed";
    }else{
      slot.status="recorded_pending_qa";
      slot.qa_status="in_progress";
      slot.qa_reviewer="Audio QA reviewer";
      slot.qa_reviewed_at="2026-12-18T12:00:00.000Z";
    }
  }
  writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
}
test("review validator requires both recording profiles to pass before audio QA role approval",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningReview(directory,item=>{
      item.reviewers.audio_qa.status="approved";
      item.reviewers.audio_qa.reviewer="Audio QA reviewer";
      item.reviewers.audio_qa.reviewed_at="2026-12-18T12:00:00.000Z";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/cannot record audio_qa approval until both recording profiles pass QA with evidence/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator prevents audio QA review from starting before both recordings exist",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(path,"utf8"));
    const review=register.listening_reviews[0].reviewers.audio_qa;
    review.status="in_review";
    review.reviewer="Audio QA reviewer";
    review.reviewed_at="2026-12-18T12:00:00.000Z";
    writeFileSync(path,JSON.stringify(register,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/cannot enter audio_qa review until both recording profiles have real audio files/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects audio QA approval when only one recording profile passed QA",()=>{
  const directory=makeFixture();
  try{
    prepareApprovedScriptWithRecordingEvidence(directory);
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/cannot record audio_qa approval until both recording profiles pass QA with evidence/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator accepts audio QA approval after both recording profiles pass with evidence",()=>{
  const directory=makeFixture();
  try{
    prepareApprovedScriptWithRecordingEvidence(directory);
    const manifestPath=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
    const second=manifest.assets.find(slot=>slot.listening_script_id==="ml-en.stage1.listen.shop-purchase"&&slot.profile==="natural_paced");
    second.status="qa_approved";
    second.qa_status="approved";
    second.qa_reviewer="Audio QA reviewer";
    second.qa_reviewed_at="2026-12-18T12:00:00.000Z";
    for(const key of Object.keys(second.checks))second.checks[key]="passed";
    writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
    const registerPath=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(registerPath,"utf8"));
    register.summary.approved_listening_scripts=1;
    writeFileSync(registerPath,JSON.stringify(register,null,2)+"\n");
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
    assert.match(result.stdout,/1 scripts approved/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("review validator requires a recording-level QA finding before audio QA requests changes",()=>{
  const directory=makeFixture();
  try{
    const registerPath=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(registerPath,"utf8"));
    const review=register.listening_reviews[0];
    const audioQa=review.reviewers.audio_qa;
    audioQa.status="changes_requested";
    audioQa.reviewer="Audio QA reviewer";
    audioQa.reviewed_at="2026-12-18T12:00:00.000Z";
    writeFileSync(registerPath,JSON.stringify(register,null,2)+"\n");
    const manifestPath=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
    for(const slot of manifest.assets.filter(item=>item.listening_script_id===review.id)){
      slot.audio_file=`audio/${slot.id}.wav`;
      slot.checksum_sha256="a".repeat(64);
      slot.duration_ms=42000;
      slot.recorded_by="Audio recorder";
      slot.recorded_at="2026-12-18T12:00:00.000Z";
      slot.status="recorded_pending_qa";
      slot.qa_status="in_progress";
    }
    writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/cannot record audio_qa changes_requested without a recording profile marked qa_changes_requested/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("review validator requires reviewer provenance while recording QA is in progress",()=>{
  const directory=makeFixture();
  try{
    prepareApprovedScriptWithRecordingEvidence(directory);
    const manifestPath=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
    const pending=manifest.assets.find(slot=>slot.listening_script_id==="ml-en.stage1.listen.shop-purchase"&&slot.profile==="natural_paced");
    pending.qa_reviewer=null;
    pending.qa_reviewed_at=null;
    writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+String.fromCharCode(10));
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/missing QA reviewer identity and ISO-8601 timestamp/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("review validator requires reviewer notes for a recording QA change request",()=>{
  const directory=makeFixture();
  try{
    prepareApprovedScriptWithRecordingEvidence(directory);
    const registerPath=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(registerPath,"utf8"));
    const review=register.listening_reviews[0];
    review.reviewers.audio_qa.status="changes_requested";
    review.reviewers.audio_qa.reviewer="Audio QA reviewer";
    review.reviewers.audio_qa.reviewed_at="2026-12-18T12:00:00.000Z";
    writeFileSync(registerPath,JSON.stringify(register,null,2)+"\n");
    const manifestPath=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
    const second=manifest.assets.find(slot=>slot.listening_script_id===review.id&&slot.profile==="natural_paced");
    second.status="qa_changes_requested";
    second.qa_status="changes_requested";
    second.qa_reviewer="Audio QA reviewer";
    second.qa_reviewed_at="2026-12-18T12:00:00.000Z";
    second.checks.pronunciation_checked="failed";
    writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/must include a reviewer note when QA changes are requested/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("review validator rejects malformed recording checksums and non-positive durations",()=>{
  for(const [label,edit] of [
    ["checksum",slot=>{slot.audio_file="audio/test.wav";slot.checksum_sha256="not-a-sha256";slot.duration_ms=42000;slot.recorded_by="Recorder";slot.recorded_at="2026-12-18T12:00:00.000Z";}],
    ["duration",slot=>{slot.audio_file="audio/test.wav";slot.checksum_sha256="a".repeat(64);slot.duration_ms=0;slot.recorded_by="Recorder";slot.recorded_at="2026-12-18T12:00:00.000Z";}],
    ["fractional duration",slot=>{slot.audio_file="audio/test.wav";slot.checksum_sha256="a".repeat(64);slot.duration_ms=42.5;slot.recorded_by="Recorder";slot.recorded_at="2026-12-18T12:00:00.000Z";}]
  ]){
    const directory=makeFixture();
    try{
      editFirstRecordingSlot(directory,edit);
      const result=runValidator(directory);
      assert.notEqual(result.status,0,label);
      assert.match(result.stderr,/missing valid recording provenance/,label);
    }finally{rmSync(directory,{recursive:true,force:true});}
  }
});

test("review validator accepts a recorded asset with a valid SHA-256 and positive integer duration",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.audio_file="https://cdn.example.test/audio/test.wav";
      slot.checksum_sha256="a".repeat(64);
      slot.duration_ms=42000;
      slot.recorded_by="Recorder";
      slot.recorded_at="2026-12-18T12:00:00.000Z";
    });
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("review validator rejects temporary, credentialed, or unsupported recording URLs",()=>{
  for(const url of [
    "http://cdn.example.test/audio/test.wav",
    "https://user:secret@cdn.example.test/audio/test.wav",
    "https://cdn.example.test/audio/test.wav?token=temporary",
    "ftp://cdn.example.test/audio/test.wav",
    "https://cdn.example.test/"
  ]){
    const directory=makeFixture();
    try{
      editFirstRecordingSlot(directory,slot=>{
        slot.audio_file=url;
        slot.checksum_sha256="a".repeat(64);
        slot.duration_ms=42000;
        slot.recorded_by="Recorder";
        slot.recorded_at="2026-12-18T12:00:00.000Z";
      });
      const result=runValidator(directory);
      assert.notEqual(result.status,0,url);
      assert.match(result.stderr,/durable HTTPS\/S3\/GS asset reference/,url);
    }finally{rmSync(directory,{recursive:true,force:true});}
  }
});

test("review validator accepts stable object-storage references",()=>{
  for(const url of ["s3://gabenglish-audio/stage1/test.wav","gs://gabenglish-audio/stage1/test.wav"]){
    const directory=makeFixture();
    try{
      editFirstRecordingSlot(directory,slot=>{
        slot.audio_file=url;
        slot.checksum_sha256="a".repeat(64);
        slot.duration_ms=42000;
        slot.recorded_by="Recorder";
        slot.recorded_at="2026-12-18T12:00:00.000Z";
      });
      const result=runValidator(directory);
      assert.equal(result.status,0,result.stderr);
    }finally{rmSync(directory,{recursive:true,force:true});}
  }
});
