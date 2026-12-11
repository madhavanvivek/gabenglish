import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {resolve} from "node:path";
import {readFileSync} from "node:fs";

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

test("review recorder accepts a valid explicit-offset timestamp in dry-run mode without changing the register or approving the lesson",()=>{
  const registerPath=resolve("content/review/stage-one-review-register.json");
  const before=readFileSync(registerPath,"utf8");
  const result=spawnSync(process.execPath,[resolve("scripts/record-stage-one-review.mjs"),
    "--kind","lesson",
    "--id","ml-en.stage1.introductions",
    "--role","english_language_editor",
    "--status","in_review",
    "--reviewer","Test reviewer",
    "--reviewed-at","2026-12-11T12:00:00+14:00",
    "--dry-run"
  ],{encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
  const register=JSON.parse(result.stdout);
  const lesson=register.lesson_reviews.find(item=>item.id==="ml-en.stage1.introductions");
  assert.equal(lesson.reviewers.english_language_editor.status,"in_review");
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
