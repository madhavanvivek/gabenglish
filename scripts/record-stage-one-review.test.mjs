import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {resolve} from "node:path";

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
