import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {resolve} from "node:path";
import {cpSync,mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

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


function makeBlockedReviewFixture(){
  const directory=mkdtempSync(join(tmpdir(),"gabenglish-blocked-review-"));
  const scripts=join(directory,"scripts");
  const review=join(directory,"content/review");
  mkdirSync(scripts,{recursive:true});
  mkdirSync(review,{recursive:true});
  for(const file of ["record-stage-one-review.mjs","iso-timestamp.mjs"]){
    cpSync(resolve("scripts",file),join(scripts,file));
  }
  const registerPath=join(review,"stage-one-review-register.json");
  cpSync(resolve("content/review/stage-one-review-register.json"),registerPath);
  const register=JSON.parse(readFileSync(registerPath,"utf8"));
  const item=register.lesson_reviews.find(entry=>entry.id==="ml-en.stage1.introductions");
  item.status="blocked";
  item.decision=null;
  writeFileSync(registerPath,JSON.stringify(register,null,2)+"\\n");
  return {directory,registerPath};
}

test("review recorder preserves an explicit block until a separate unblock action",()=>{
  const {directory,registerPath}=makeBlockedReviewFixture();
  try{
    const script=join(directory,"scripts/record-stage-one-review.mjs");
    const roles=["kerala_malayalam_editor","english_language_editor","learning_designer"];
    for(const role of roles){
      const result=spawnSync(process.execPath,[script,
        "--kind","lesson","--id","ml-en.stage1.introductions",
        "--role",role,"--status","approved","--reviewer","Test reviewer"
      ],{cwd:directory,encoding:"utf8"});
      assert.equal(result.status,0,result.stderr);
      const register=JSON.parse(readFileSync(registerPath,"utf8"));
      const item=register.lesson_reviews.find(entry=>entry.id==="ml-en.stage1.introductions");
      assert.equal(item.status,"blocked");
      assert.equal(item.decision,null);
    }
    const dryRun=spawnSync(process.execPath,[script,
      "--kind","lesson","--id","ml-en.stage1.introductions","--unblock","--dry-run"
    ],{cwd:directory,encoding:"utf8"});
    assert.equal(dryRun.status,0,dryRun.stderr);
    const preview=JSON.parse(dryRun.stdout);
    const previewItem=preview.lesson_reviews.find(entry=>entry.id==="ml-en.stage1.introductions");
    assert.equal(previewItem.status,"approved");
    assert.equal(previewItem.decision,"approved");
    assert.equal(preview.summary.approved_lessons,1);
    const persisted=JSON.parse(readFileSync(registerPath,"utf8"));
    assert.equal(persisted.lesson_reviews[0].status,"blocked","dry-run must preserve the block");
    const unblock=spawnSync(process.execPath,[script,
      "--kind","lesson","--id","ml-en.stage1.introductions","--unblock"
    ],{cwd:directory,encoding:"utf8"});
    assert.equal(unblock.status,0,unblock.stderr);
    const finalRegister=JSON.parse(readFileSync(registerPath,"utf8"));
    const finalItem=finalRegister.lesson_reviews.find(entry=>entry.id==="ml-en.stage1.introductions");
    assert.equal(finalItem.status,"approved");
    assert.equal(finalItem.decision,"approved");
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review recorder rejects an unblock action for an item that is not blocked",()=>{
  const {directory}=makeBlockedReviewFixture();
  try{
    const script=join(directory,"scripts/record-stage-one-review.mjs");
    const registerPath=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(registerPath,"utf8"));
    register.lesson_reviews[0].status="pending_review";
    writeFileSync(registerPath,JSON.stringify(register,null,2)+"\\n");
    const result=spawnSync(process.execPath,[script,
      "--kind","lesson","--id","ml-en.stage1.introductions","--unblock","--dry-run"
    ],{cwd:directory,encoding:"utf8"});
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/only valid for blocked items/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});
