import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync,cpSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";

const root=resolve(".");
function makeFixture(){
  const directory=mkdtempSync(join(tmpdir(),"gabenglish-curriculum-validator-"));
  mkdirSync(join(directory,"scripts"),{recursive:true});
  for(const path of ["scripts/validate-curriculum.mjs","scripts/curriculum-validation.mjs","scripts/iso-timestamp.mjs"]){
    cpSync(join(root,path),join(directory,path));
  }
  cpSync(join(root,"content"),join(directory,"content"),{recursive:true});
  return directory;
}
function runValidator(directory){
  return spawnSync(process.execPath,[join(directory,"scripts/validate-curriculum.mjs")],{
    cwd:directory,encoding:"utf8"
  });
}

function duplicateFirstPrerequisite(directory){
  const path=join(directory,"content/seed/gabroo-beginner-teaching-pack.json");
  const pack=JSON.parse(readFileSync(path,"utf8"));
  const prerequisites=pack.items[0].prerequisites;
  assert.ok(prerequisites.length>0,"fixture lesson must have a prerequisite");
  prerequisites.push(prerequisites[0]);
  writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
}

test("curriculum validator rejects duplicate prerequisites in every seed pack",()=>{
  const directory=makeFixture();
  try{
    duplicateFirstPrerequisite(directory);
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/duplicate prerequisite/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});
function editFirstChoice(directory,edit){
  const path=join(directory,"content/seed/stage-one-listening-script-pack.json");
  const pack=JSON.parse(readFileSync(path,"utf8"));
  edit(pack.audio_assets[0].checks[0].choices);
  writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
}

test("curriculum validator accepts the current draft seed and listening pack",()=>{
  const directory=makeFixture();
  try{
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
    assert.match(result.stdout,/64 lessons and 33 listening scripts/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects a listening choice without an identifier",()=>{
  const directory=makeFixture();
  try{
    editFirstChoice(directory,choices=>{delete choices[0].id;});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/id must be a lowercase machine-readable identifier/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects malformed or uppercase listening choice identifiers",()=>{
  const directory=makeFixture();
  try{
    editFirstChoice(directory,choices=>{choices[0].id="Option A";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/id must be a lowercase machine-readable identifier/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects duplicate listening choice identifiers",()=>{
  const directory=makeFixture();
  try{
    editFirstChoice(directory,choices=>{choices[1].id=choices[0].id;});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/duplicate choice id/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

function editFirstEnrichment(directory,edit){
  const path=join(directory,"content/editorial/stage-one-enrichment-batch-01.json");
  const batch=JSON.parse(readFileSync(path,"utf8"));
  edit(batch.lessons[0].independent_practice);
  writeFileSync(path,JSON.stringify(batch,null,2)+"\n");
}

function editFirstApprovedReviewerTimestamp(directory,timestamp){
  const path=join(directory,"content/review/stage-one-review-register.json");
  const register=JSON.parse(readFileSync(path,"utf8"));
  const review=register.lesson_reviews[0].reviewers.kerala_malayalam_editor;
  review.status="approved";
  review.reviewer="Test Reviewer";
  review.reviewed_at=timestamp;
  writeFileSync(path,JSON.stringify(register,null,2)+"\n");
}

test("curriculum validator rejects normalized impossible dates in approved reviewer timestamps",()=>{
  const directory=makeFixture();
  try{
    editFirstApprovedReviewerTimestamp(directory,"2026-02-30T12:00:00Z");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/requires a real ISO-8601 reviewed_at timestamp with an explicit timezone/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects timezone-less approved reviewer timestamps",()=>{
  const directory=makeFixture();
  try{
    editFirstApprovedReviewerTimestamp(directory,"2026-12-14T12:00:00");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/requires a real ISO-8601 reviewed_at timestamp with an explicit timezone/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

function duplicateEnrichmentWithinBatch(directory){
  const path=join(directory,"content/editorial/stage-one-enrichment-batch-01.json");
  const batch=JSON.parse(readFileSync(path,"utf8"));
  batch.lessons.push(JSON.parse(JSON.stringify(batch.lessons[0])));
  writeFileSync(path,JSON.stringify(batch,null,2)+"\n");
}
test("curriculum validator rejects duplicate lesson enrichment within a batch",()=>{
  const directory=makeFixture();
  try{
    duplicateEnrichmentWithinBatch(directory);
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/duplicate enrichment for .* within this batch/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects an independent practice without learner-facing instructions",()=>{
  const directory=makeFixture();
  try{
    editFirstEnrichment(directory,practice=>{delete practice.learner_instruction_en;});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/independent_practice.learner_instruction_en is required/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects duplicate or malformed independent practice evidence tags",()=>{
  const directory=makeFixture();
  try{
    editFirstEnrichment(directory,practice=>{practice.expected_evidence=["produces_a_name","produces_a_name"];});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/expected_evidence must contain 1–8 unique machine-readable tags/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("curriculum validator rejects empty spaced-review success criteria",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/editorial/stage-one-enrichment-batch-01.json");
    const batch=JSON.parse(readFileSync(path,"utf8"));
    batch.lessons[0].spaced_review.success_criteria[0]="  ";
    writeFileSync(path,JSON.stringify(batch,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/spaced_review requires a Malayalam prompt, fresh context and at least two non-empty success criteria/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

function mutateFirstPrerequisite(directory,mutate){
  const path=join(directory,"content/seed/gabroo-beginner-teaching-pack.json");
  const pack=JSON.parse(readFileSync(path,"utf8"));
  assert.ok(pack.items[0].prerequisites.length>0,"fixture lesson must have a prerequisite");
  mutate(pack.items[0].prerequisites);
  writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
}

test("curriculum validator rejects prerequisites duplicated after case normalization",()=>{
  const directory=makeFixture();
  try{
    mutateFirstPrerequisite(directory,prerequisites=>{
      prerequisites.push(prerequisites[0].toUpperCase());
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/duplicate prerequisite .* after case normalization/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects malformed prerequisite identifiers",()=>{
  const directory=makeFixture();
  try{
    mutateFirstPrerequisite(directory,prerequisites=>{
      prerequisites[0]=" invalid prerequisite ";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/prerequisite identifiers must be non-empty, trimmed/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects non-string and overlong prerequisite identifiers",()=>{
  for(const invalidPrerequisite of [42,"a".repeat(101)]){
    const directory=makeFixture();
    try{
      mutateFirstPrerequisite(directory,prerequisites=>{
        prerequisites[0]=invalidPrerequisite;
      });
      const result=runValidator(directory);
      assert.notEqual(result.status,0);
      assert.match(result.stderr,/prerequisite identifiers must be non-empty, trimmed/);
    }finally{rmSync(directory,{recursive:true,force:true});}
  }
});

function editFirstRecordingSlot(directory,edit){
  const path=join(directory,"content/review/stage-one-listening-recording-manifest.json");
  const manifest=JSON.parse(readFileSync(path,"utf8"));
  edit(manifest.assets[0]);
  writeFileSync(path,JSON.stringify(manifest,null,2)+"\n");
}

test("curriculum validator rejects recording slots linked to the wrong lesson",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.lesson_id="ml-en.stage1.introductions";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/lesson_id does not match its listening script/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects recording slots with unknown listening scripts",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.listening_script_id="ml-en.stage1.listen.unknown";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/unresolved listening_script_id/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects recording slot ids inconsistent with their profile",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.profile="natural_paced";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/recording slot id does not match its script and playback profile/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects a recording slot with a missing QA gate",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      delete slot.checks.pronunciation_checked;
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/pronunciation_checked must remain pending/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects a pre-approved recording QA check",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.checks.intelligibility_phone_speaker="approved";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/intelligibility_phone_speaker must remain pending/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects malformed recording notes",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.notes="no notes";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/notes must be an array of strings/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator requires declared review roles to match the review register",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    pack.review_required=pack.review_required.filter(role=>role!=="learning_designer");
    writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/review_required must contain each required reviewer role exactly once/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects duplicate and non-string declared review roles",()=>{
  for(const mutate of [
    roles=>roles.push(roles[0]),
    roles=>{roles[0]=42;},
  ]){
    const directory=makeFixture();
    try{
      const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
      const pack=JSON.parse(readFileSync(path,"utf8"));
      mutate(pack.review_required);
      writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
      const result=runValidator(directory);
      assert.notEqual(result.status,0);
      assert.match(result.stderr,/review_required must contain each required reviewer role exactly once/);
    }finally{rmSync(directory,{recursive:true,force:true});}
  }
});

test("curriculum validator rejects undeclared reviewer roles in the review register",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(path,"utf8"));
    register.lesson_reviews[0].reviewers.unapproved_role={
      status:"pending",reviewer:null,reviewed_at:null,notes:[]
    };
    writeFileSync(path,JSON.stringify(register,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/unknown reviewer role unapproved_role/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects malformed editorial review item identifiers",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(path,"utf8"));
    register.lesson_reviews[0].id=" ";
    writeFileSync(path,JSON.stringify(register,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/entries require a non-empty, trimmed string id/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects malformed reviewer notes and identities",()=>{
  for(const mutate of [
    review=>{review.notes="reviewed";},
    review=>{review.reviewer=42;},
    review=>{review.reviewed_at=42;},
  ]){
    const directory=makeFixture();
    try{
      const path=join(directory,"content/review/stage-one-review-register.json");
      const register=JSON.parse(readFileSync(path,"utf8"));
      mutate(register.lesson_reviews[0].reviewers.kerala_malayalam_editor);
      writeFileSync(path,JSON.stringify(register,null,2)+"\n");
      const result=runValidator(directory);
      assert.notEqual(result.status,0);
      assert.match(result.stderr,/notes for kerala_malayalam_editor must be an array|reviewer for kerala_malayalam_editor must be a string or null|reviewed_at for kerala_malayalam_editor must be a string or null/);
    }finally{rmSync(directory,{recursive:true,force:true});}
  }
});

test("curriculum validator rejects array-shaped reviewer role metadata",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(path,"utf8"));
    register.lesson_reviews[0].reviewers.kerala_malayalam_editor=[];
    writeFileSync(path,JSON.stringify(register,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/reviewer role kerala_malayalam_editor must be an object/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});
