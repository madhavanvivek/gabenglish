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
  writeFileSync(path,JSON.stringify(register,null,2));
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

test("review validator rejects a recording slot with an incomplete audio QA checklist",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{delete slot.checks.pronunciation_checked;});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/missing one or more required audio QA checks/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects a recording slot linked to a different lesson",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{slot.lesson_id="ml-en.stage1.introductions";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/linked to the wrong lesson/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects duplicate recording slot identities",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(path,"utf8"));
    manifest.assets[1].id=manifest.assets[0].id;
    writeFileSync(path,JSON.stringify(manifest,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/contains duplicate ID/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator reports malformed JSON documents without crashing",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-review-register.json");
    writeFileSync(path,"{ invalid json");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/unable to read valid JSON/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator reports non-array review collections and malformed entries",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(path,"utf8"));
    register.lesson_reviews=[null,...register.lesson_reviews.slice(1)];
    register.listening_reviews={};
    writeFileSync(path,JSON.stringify(register,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/Review register lesson_reviews\[0\] must be an object/);
    assert.match(result.stderr,/Review register listening_reviews must be an array/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator reports malformed seed roots without crashing",()=>{
  const directory=makeFixture();
  try{
    writeFileSync(join(directory,"content/seed/ml-en-stage1-starter-pack.json"),"[]");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/expected a JSON object at the document root/);
    assert.match(result.stderr,/Stage 1 seed items must be an array/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects duplicate lesson and listening review IDs",()=>{
  for(const collection of ["lesson_reviews","listening_reviews"]){
    const directory=makeFixture();
    try{
      const path=join(directory,"content/review/stage-one-review-register.json");
      const register=JSON.parse(readFileSync(path,"utf8"));
      register[collection][1].id=register[collection][0].id;
      writeFileSync(path,JSON.stringify(register,null,2)+"\n");
      const result=runValidator(directory);
      assert.notEqual(result.status,0);
      assert.match(result.stderr,/contains duplicate ID/);
    }finally{rmSync(directory,{recursive:true,force:true});}
  }
});

test("review validator rejects disabling the learner-import release gate",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(path,"utf8"));
    register.policy.learner_import_blocked_until_all_required_reviews_approved=false;
    writeFileSync(path,JSON.stringify(register,null,2)+"\\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/Learner import must remain blocked until all required reviews are approved/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects an approval without reviewer identity and timestamp",()=>{
  const directory=makeFixture();
  try{
    editFirstLesson(directory,item=>{
      item.reviewers.kerala_malayalam_editor.status="approved";
      item.reviewers.kerala_malayalam_editor.reviewer="Kerala editor";
      item.reviewers.kerala_malayalam_editor.reviewed_at=null;
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/active review without reviewer identity and ISO-8601 timestamp/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects stale approved-lesson summary counts",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(path,"utf8"));
    register.summary.approved_lessons=1;
    writeFileSync(path,JSON.stringify(register,null,2)+"\\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/approved_lessons summary is stale/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});
