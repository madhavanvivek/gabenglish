import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from "node:fs";

test("review recorder rejects impossible calendar timestamps and invalid timezone offsets",()=>{
  const script=resolve("scripts/record-stage-one-review.mjs");
  for(const reviewedAt of [
    "2026-02-30T12:00:00Z",
    "2026-12-11T12:00:00+14:01",
    "2026-12-11T12:00:00+15:00"
  ]){
    const result=spawnSync(process.execPath,[script,
      "--kind","lesson",
      "--id","ml-en.stage1.introductions",
      "--role","english_language_editor",
      "--status","in_review",
      "--reviewer","Test reviewer",
      "--reviewed-at",reviewedAt,
      "--dry-run"
    ],{encoding:"utf8"});
    assert.notEqual(result.status,0,reviewedAt);
    assert.match(result.stderr,/real ISO-8601 calendar timestamp/);
  }
});

test("a single reviewer approval remains pending and dry-run never changes the register",()=>{
  const registerPath=resolve("content/review/stage-one-review-register.json");
  const before=readFileSync(registerPath,"utf8");
  const result=spawnSync(process.execPath,[resolve("scripts/record-stage-one-review.mjs"),
    "--kind","lesson",
    "--id","ml-en.stage1.introductions",
    "--role","english_language_editor",
    "--status","approved",
    "--reviewer","Test reviewer",
    "--reviewed-at","2026-12-11T12:00:00+14:00",
    "--dry-run"
  ],{encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
  const register=JSON.parse(result.stdout);
  const lesson=register.lesson_reviews.find(item=>item.id==="ml-en.stage1.introductions");
  assert.equal(lesson.reviewers.english_language_editor.status,"approved");
  assert.equal(lesson.reviewers.english_language_editor.reviewer,"Test reviewer");
  assert.equal(lesson.reviewers.english_language_editor.reviewed_at,"2026-12-11T12:00:00+14:00");
  assert.equal(lesson.status,"pending_review");
  assert.equal(lesson.decision,null);
  assert.equal(readFileSync(registerPath,"utf8"),before,"dry-run must not write to the review register");
});

test("review recorder requires notes for a changes-requested decision",()=>{
  const result=spawnSync(process.execPath,[resolve("scripts/record-stage-one-review.mjs"),
    "--kind","lesson",
    "--id","ml-en.stage1.introductions",
    "--role","english_language_editor",
    "--status","changes_requested",
    "--reviewer","Test reviewer",
    "--dry-run"
  ],{encoding:"utf8"});
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/Provide --notes when requesting changes/);
});

test("review recorder rejects reviewer metadata when resetting to pending",()=>{
  for(const extra of [
    ["--reviewer","Test reviewer"],
    ["--reviewed-at","2026-12-11T12:00:00Z"]
  ]){
    const result=spawnSync(process.execPath,[resolve("scripts/record-stage-one-review.mjs"),
      "--kind","lesson",
      "--id","ml-en.stage1.introductions",
      "--role","english_language_editor",
      "--status","pending",
      ...extra,
      "--dry-run"
    ],{encoding:"utf8"});
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/Do not provide --reviewer or --reviewed-at/);
  }
});

test("review recorder rejects active decisions without a reviewer identity",()=>{
  const result=spawnSync(process.execPath,[resolve("scripts/record-stage-one-review.mjs"),
    "--kind","lesson",
    "--id","ml-en.stage1.introductions",
    "--role","english_language_editor",
    "--status","approved",
    "--dry-run"
  ],{encoding:"utf8"});
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/Provide --reviewer/);
});

test("review recorder rejects unknown reviewer roles without modifying the register",()=>{
  const result=spawnSync(process.execPath,[resolve("scripts/record-stage-one-review.mjs"),
    "--kind","lesson",
    "--id","ml-en.stage1.introductions",
    "--role","audio_qa",
    "--status","approved",
    "--reviewer","Test reviewer",
    "--dry-run"
  ],{encoding:"utf8"});
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/not an editorial sign-off role/);
});

test("changes-requested decisions preserve reviewer and item-level audit notes in dry-run output",()=>{
  const registerPath=resolve("content/review/stage-one-review-register.json");
  const before=readFileSync(registerPath,"utf8");
  const result=spawnSync(process.execPath,[resolve("scripts/record-stage-one-review.mjs"),
    "--kind","lesson",
    "--id","ml-en.stage1.introductions",
    "--role","english_language_editor",
    "--status","changes_requested",
    "--reviewer","Test reviewer",
    "--notes","Clarify the distinction between am and is.",
    "--reviewed-at","2026-12-11T12:00:00Z",
    "--dry-run"
  ],{encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
  const register=JSON.parse(result.stdout);
  const lesson=register.lesson_reviews.find(item=>item.id==="ml-en.stage1.introductions");
  const review=lesson.reviewers.english_language_editor;
  assert.equal(review.status,"changes_requested");
  assert.deepEqual(review.notes.at(-1),{
    text:"Clarify the distinction between am and is.",
    reviewer:"Test reviewer",
    reviewed_at:"2026-12-11T12:00:00Z"
  });
  assert.deepEqual(lesson.decision_notes.at(-1),{
    text:"Clarify the distinction between am and is.",
    role:"english_language_editor",
    reviewer:"Test reviewer",
    reviewed_at:"2026-12-11T12:00:00Z"
  });
  assert.equal(lesson.status,"changes_requested");
  assert.equal(lesson.decision,"changes_requested");
  assert.equal(readFileSync(registerPath,"utf8"),before,"dry-run must not write reviewer notes");
});


test("enrichment review recorder supports named editorial sign-off in dry-run mode",()=>{
  const registerPath=resolve("content/review/stage-one-review-register.json");
  const before=readFileSync(registerPath,"utf8");
  const result=spawnSync(process.execPath,[resolve("scripts/record-stage-one-review.mjs"),
    "--kind","enrichment",
    "--id","ml-en-stage1-enrichment-batch-01::ml-en.stage1.introductions",
    "--role","english_language_editor",
    "--status","approved",
    "--reviewer","Test reviewer",
    "--reviewed-at","2026-12-18T09:00:00Z",
    "--dry-run"
  ],{encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
  const register=JSON.parse(result.stdout);
  const entry=register.enrichment_reviews.find(item=>item.id==="ml-en-stage1-enrichment-batch-01::ml-en.stage1.introductions");
  assert.equal(entry.reviewers.english_language_editor.status,"approved");
  assert.equal(entry.status,"pending_review");
  assert.equal(entry.decision,null);
  assert.equal(register.summary.approved_enrichment_entries,0);
  assert.equal(readFileSync(registerPath,"utf8"),before,"dry-run must not write enrichment reviewer decisions");
});

test("speaking-alignment recorder records one named reviewer without approving the finding or writing in dry-run mode",()=>{
  const registerPath=resolve("content/review/stage-one-speaking-alignment-register.json");
  const before=readFileSync(registerPath,"utf8");
  const result=spawnSync(process.execPath,[resolve("scripts/record-stage-one-review.mjs"),
    "--kind","speaking_alignment",
    "--id","task-mismatch-describing-people",
    "--role","english_language_editor",
    "--status","approved",
    "--reviewer","Test reviewer",
    "--reviewed-at","2026-12-19T10:00:00Z",
    "--dry-run"
  ],{encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
  const register=JSON.parse(result.stdout);
  const finding=register.findings.find(item=>item.id==="task-mismatch-describing-people");
  assert.equal(finding.reviewers.english_language_editor.status,"approved");
  assert.equal(finding.reviewers.english_language_editor.reviewer,"Test reviewer");
  assert.equal(finding.status,"pending_review");
  assert.equal(finding.decision,null);
  assert.equal(register.summary.approved_findings,0);
  assert.equal(result.stderr,"");
  assert.equal(readFileSync(registerPath,"utf8"),before,"dry-run must not write alignment decisions");
});

test("speaking-alignment recorder requires a reviewer note for changes requested",()=>{
  const result=spawnSync(process.execPath,[resolve("scripts/record-stage-one-review.mjs"),
    "--kind","speaking_alignment",
    "--id","task-mismatch-describing-people",
    "--role","learning_designer",
    "--status","changes_requested",
    "--reviewer","Test reviewer",
    "--dry-run"
  ],{encoding:"utf8"});
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/Provide --notes when requesting changes/);
});

test("speaking-alignment recorder records reviewer notes and leaves the finding pending until all roles approve",()=>{
  const registerPath=resolve("content/review/stage-one-speaking-alignment-register.json");
  const before=readFileSync(registerPath,"utf8");
  const result=spawnSync(process.execPath,[resolve("scripts/record-stage-one-review.mjs"),
    "--kind","speaking_alignment",
    "--id","task-mismatch-describing-people",
    "--role","learning_designer",
    "--status","changes_requested",
    "--reviewer","Learning reviewer",
    "--notes","Confirm the intended task outcome before changing either prompt.",
    "--reviewed-at","2026-12-19T10:00:00Z",
    "--dry-run"
  ],{encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
  const register=JSON.parse(result.stdout);
  const finding=register.findings.find(item=>item.id==="task-mismatch-describing-people");
  assert.equal(finding.status,"changes_requested");
  assert.equal(finding.decision,"changes_requested");
  assert.deepEqual(finding.reviewers.learning_designer.notes.at(-1),{
    text:"Confirm the intended task outcome before changing either prompt.",
    reviewer:"Learning reviewer",
    reviewed_at:"2026-12-19T10:00:00Z"
  });
  assert.equal(register.summary.approved_findings,0);
  assert.equal(readFileSync(registerPath,"utf8"),before,"dry-run must not write alignment decisions");
});


test("speaking-alignment recorder approves only after all three roles sign off and resets the gate when a role returns to pending",()=>{
  const root=mkdtempSync(join(tmpdir(),"gabenglish-alignment-review-"));
  try{
    mkdirSync(join(root,"scripts"),{recursive:true});
    mkdirSync(join(root,"content/review"),{recursive:true});
    writeFileSync(join(root,"scripts/record-stage-one-review.mjs"),readFileSync(resolve("scripts/record-stage-one-review.mjs")));
    writeFileSync(join(root,"scripts/iso-timestamp.mjs"),readFileSync(resolve("scripts/iso-timestamp.mjs")));
    const registerPath=join(root,"content/review/stage-one-speaking-alignment-register.json");
    writeFileSync(registerPath,readFileSync(resolve("content/review/stage-one-speaking-alignment-register.json")));
    const script=join(root,"scripts/record-stage-one-review.mjs");
    const run=(role,status,reviewer)=>spawnSync(process.execPath,[script,
      "--kind","speaking_alignment",
      "--id","task-mismatch-describing-people",
      "--role",role,
      "--status",status,
      ...(status==="pending"?[]:["--reviewer",reviewer,"--reviewed-at","2026-12-19T10:00:00Z"])
    ],{cwd:root,encoding:"utf8"});
    const roles=[
      ["kerala_malayalam_editor","Malayalam reviewer"],
      ["english_language_editor","English reviewer"],
      ["learning_designer","Learning reviewer"]
    ];
    for(let index=0;index<roles.length;index++){
      const [role,reviewer]=roles[index];
      const result=run(role,"approved",reviewer);
      assert.equal(result.status,0,result.stderr);
      const register=JSON.parse(readFileSync(registerPath,"utf8"));
      const finding=register.findings.find(item=>item.id==="task-mismatch-describing-people");
      assert.equal(finding.status,index===roles.length-1?"approved":"pending_review");
      assert.equal(finding.decision,index===roles.length-1?"approved":null);
      assert.equal(register.summary.approved_findings,index===roles.length-1?1:0);
    }
    const reset=run("english_language_editor","pending","");
    assert.equal(reset.status,0,reset.stderr);
    const register=JSON.parse(readFileSync(registerPath,"utf8"));
    const finding=register.findings.find(item=>item.id==="task-mismatch-describing-people");
    assert.equal(finding.status,"pending_review");
    assert.equal(finding.decision,null);
    assert.equal(finding.reviewers.english_language_editor.status,"pending");
    assert.equal(register.summary.approved_findings,0);
  }finally{
    rmSync(root,{recursive:true,force:true});
  }
});

