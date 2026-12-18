import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {resolve} from "node:path";

const script=resolve("scripts/generate-stage-one-review-packet.mjs");
const run=(...args)=>spawnSync(process.execPath,[script,...args],{encoding:"utf8"});

test("lesson packet includes the bilingual teaching material and role-specific review brief",()=>{
 const result=run("--kind","lesson","--id","ml-en.stage1.introductions","--role","kerala_malayalam_editor");
 assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/പേര് പറയാൻ ഉപയോഗിക്കുന്ന ലളിതമായ വാക്യം/);
 assert.match(result.stdout,/My name is Anu\./);
 assert.match(result.stdout,/Kerala Malayalam editor|Malayalam explanations/);
 assert.match(result.stdout,/Review aid only/);
 assert.match(result.stdout,/does not approve content/i);
});

test("listening packet includes dialogue, Malayalam questions, evidence tags and answer keys",()=>{
 const result=run("--kind","listening_script","--id","ml-en.stage1.listen.shop-purchase","--role","listening_assessment_designer");
 assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/How much is this notebook\?/);
 assert.match(result.stdout,/ഉപഭോക്താവിന് എന്താണ് വേണ്ടത്/);
 assert.match(result.stdout,/identifies_the_requested_item/);
 assert.match(result.stdout,/\*\*Key:\*\* a/);
});

test("packet generator rejects unknown IDs and non-review roles",()=>{
 const unknown=run("--kind","lesson","--id","missing","--role","learning_designer");
 assert.notEqual(unknown.status,0);
 assert.match(unknown.stderr,/Unknown lesson ID/);
 const role=run("--kind","lesson","--id","ml-en.stage1.introductions","--role","audio_qa");
 assert.notEqual(role.status,0);
 assert.match(role.stderr,/not a required review role/);
});

test("packet generator requires a matching review-register entry",()=>{
 const result=run("--kind","lesson","--id","ml-en.stage1.introductions","--role","learning_designer");
 assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/Current item status/);
 assert.match(result.stdout,/Current role status/);
});
