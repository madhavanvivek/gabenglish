import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,symlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";

const bundleScript=resolve("scripts/generate-stage-one-review-bundle.mjs");
const packetScript=resolve("scripts/generate-stage-one-review-packet.mjs");
const run=(script,args)=>spawnSync(process.execPath,[script,...args],{encoding:"utf8",timeout:30000});
const tempDir=mkdtempSync(join(tmpdir(),"gabenglish-stage1-review-"));
test("audio QA is a supported listening-script review role with recording-specific checks",()=>{
 const result=run(packetScript,["--kind","listening_script","--id","ml-en.stage1.listen.shop-purchase","--role","audio_qa"]);
 assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/slow-clear and natural-paced audio files/);
 assert.match(result.stdout,/exact script version/);
 assert.match(result.stdout,/representative Android devices/);
 assert.match(result.stdout,/Recording assets/);
 assert.match(result.stdout,/slow_clear/);
 assert.match(result.stdout,/natural_paced/);
 assert.match(result.stdout,/Audio asset:\*\* Not registered/);
 assert.match(result.stdout,/does not approve content/i);
 const listeningPack=JSON.parse(readFileSync(resolve("content/seed/stage-one-listening-script-pack.json"),"utf8"));
 const script=listeningPack.audio_assets.find(item=>item.id==="ml-en.stage1.listen.shop-purchase");
 for(const check of script.checks){
  assert.equal(result.stdout.includes(check.prompt_ml),false,"audio QA packet must not expose assessment prompts");
  for(const choice of check.choices)assert.equal(result.stdout.includes(choice.label),false,"audio QA packet must not expose assessment choices");
  assert.equal(result.stdout.includes("**Key:** "+check.correct_option_id),false,"audio QA packet must not expose answer keys");
  assert.equal(result.stdout.includes(check.evidence_tag),false,"audio QA packet must not expose answer evidence tags");
 }
 assert.doesNotMatch(result.stdout,/Listening questions and answer keys/);
 assert.doesNotMatch(result.stdout,/\*\*Key:\*\*/);
});
test("answer keys are restricted to the listening assessment designer packet",()=>{
 const assessment=run(packetScript,["--kind","listening_script","--id","ml-en.stage1.listen.shop-purchase","--role","listening_assessment_designer"]);
 assert.equal(assessment.status,0,assessment.stderr);
 assert.match(assessment.stdout,/\*\*Key:\*\* a/);
 assert.match(assessment.stdout,/\*\*evidence:\*\*/);
 const malayalam=run(packetScript,["--kind","listening_script","--id","ml-en.stage1.listen.shop-purchase","--role","kerala_malayalam_editor"]);
 assert.equal(malayalam.status,0,malayalam.stderr);
 assert.match(malayalam.stdout,/Listening questions and choices/);
 assert.doesNotMatch(malayalam.stdout,/\*\*Key:\*\*/);
 assert.doesNotMatch(malayalam.stdout,/\*\*evidence:\*\*/);
});
test("bundle export includes all 33 listening scripts for audio QA without changing review state",()=>{
 const output=join(tempDir,"listening","audio-qa.md");
 const result=run(bundleScript,["--kind","listening_script","--role","audio_qa","--out",output]);
 assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/Wrote 33 listening_script review packets/);
 const bundle=readFileSync(output,"utf8");
 assert.match(bundle,/\*\*Items included:\*\* 33/);
 assert.match(bundle,/Buying a notebook/);
 assert.match(bundle,/slow-clear and natural-paced audio files/);
 assert.match(bundle,/role: pending/);
 assert.doesNotMatch(bundle,/role: approved/);
 const listeningPack=JSON.parse(readFileSync(resolve("content/seed/stage-one-listening-script-pack.json"),"utf8"));
 assert.equal(listeningPack.audio_assets.length,33);
 for(const item of listeningPack.audio_assets){
  for(const check of item.checks){
   assert.equal(bundle.includes(check.prompt_ml),false,`audio QA bundle must not expose prompt ${item.id}/${check.id}`);
   const renderedChoices=check.choices.map(choice=>`${choice.id}. ${choice.label}`).join(" · ");
   assert.equal(bundle.includes(renderedChoices),false,`audio QA bundle must not expose the choice set ${item.id}/${check.id}`);
   assert.equal(bundle.includes("**Key:** "+check.correct_option_id),false,`audio QA bundle must not expose answer key ${item.id}/${check.id}`);
   assert.equal(bundle.includes(check.evidence_tag),false,`audio QA bundle must not expose evidence tag ${item.id}/${check.id}`);
  }
 }
 assert.doesNotMatch(bundle,/Listening questions and choices/);
 assert.doesNotMatch(bundle,/Listening questions, answer keys and evidence/);
 assert.doesNotMatch(bundle,/\\*\\*Key:\\*\\*/);
});
test("bundle export includes all 32 lessons for a Malayalam editor",()=>{
 const output=join(tempDir,"lessons","malayalam-editor.md");
 const result=run(bundleScript,["--kind","lesson","--role","kerala_malayalam_editor","--out",output]);
 assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/Wrote 32 lesson review packets/);
 const bundle=readFileSync(output,"utf8");
 assert.match(bundle,/\*\*Items included:\*\* 32/);
 assert.match(bundle,/Introduce yourself/);
 assert.match(bundle,/My name is Anu/);
});
test("bundle export requires an output path and rejects unknown review roles",()=>{
 const missing=run(bundleScript,["--kind","lesson","--role","learning_designer"]);
 assert.notEqual(missing.status,0);
 assert.match(missing.stderr,/--out is required/);
 const invalid=run(bundleScript,["--kind","listening_script","--role","unknown","--out",join(tempDir,"bad.md")]);
 assert.notEqual(invalid.status,0);
 assert.match(invalid.stderr,/not a required review role/);
});
test("bundle export refuses every output path inside the repository",()=>{
 const protectedPaths=[
  resolve("content/review/stage-one-review-register.json"),
  resolve("package.json")
 ];
 const before=protectedPaths.map(path=>readFileSync(path));
 for(const protectedPath of protectedPaths){
  const result=run(bundleScript,["--kind","listening_script","--role","audio_qa","--out",protectedPath]);
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/must resolve outside the repository/);
 }
 protectedPaths.forEach((path,index)=>assert.deepEqual(readFileSync(path),before[index]));
});
test("rejected in-repository output does not create directories",()=>{
 const rejectedDirectory=resolve("tmp-stage1-review-output-must-not-exist");
 rmSync(rejectedDirectory,{recursive:true,force:true});
 const result=run(bundleScript,["--kind","lesson","--role","learning_designer","--out",join(rejectedDirectory,"nested","bundle.md")]);
 assert.notEqual(result.status,0);
 assert.match(result.stderr,/must resolve outside the repository/);
 assert.equal(existsSync(rejectedDirectory),false);
});
test("bundle export refuses dangling output symlinks targeting repository files",()=>{
 const target=resolve("tmp-stage1-review-dangling-target.md");
 const link=join(tempDir,"dangling-review-output.md");
 rmSync(target,{force:true});
 symlinkSync(target,link);
 const result=run(bundleScript,["--kind","lesson","--role","learning_designer","--out",link]);
 assert.notEqual(result.status,0);
 assert.match(result.stderr,/must resolve outside the repository/);
 assert.equal(existsSync(target),false);
});
test("bundle export rejects cyclic output symlinks without hanging",()=>{
 const first=join(tempDir,"cycle-first");
 const second=join(tempDir,"cycle-second");
 symlinkSync(second,first);
 symlinkSync(first,second);
 const result=run(bundleScript,["--kind","lesson","--role","learning_designer","--out",join(first,"bundle.md")]);
 assert.notEqual(result.status,0);
 assert.match(result.stderr,/symbolic-link cycle/);
});
test("bundle export permits an output symlink that resolves outside the repository",()=>{
 const externalDirectory=join(tempDir,"external-output-target");
 const linkedDirectory=join(tempDir,"external-output-link");
 mkdirSync(externalDirectory,{recursive:true});
 symlinkSync(externalDirectory,linkedDirectory,"dir");
 const output=join(linkedDirectory,"bundle.md");
 const result=run(bundleScript,["--kind","lesson","--role","learning_designer","--out",output]);
 assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/Wrote 32 lesson review packets/);
 assert.match(readFileSync(join(externalDirectory,"bundle.md"),"utf8"),/Introduce yourself/);
});
test("bundle export refuses output files and parent directories that symlink into the repository",()=>{
 const linkedFile=join(tempDir,"linked-package.json");
 const linkedDirectory=join(tempDir,"linked-scripts");
 symlinkSync(resolve("package.json"),linkedFile);
 symlinkSync(resolve("scripts"),linkedDirectory,"dir");
 const fileResult=run(bundleScript,["--kind","lesson","--role","learning_designer","--out",linkedFile]);
 assert.notEqual(fileResult.status,0);
 assert.match(fileResult.stderr,/including through symlinks/);
 const directoryResult=run(bundleScript,["--kind","lesson","--role","learning_designer","--out",join(linkedDirectory,"bundle.md")]);
 assert.notEqual(directoryResult.status,0);
 assert.match(directoryResult.stderr,/including through symlinks/);
});
test("bundle export does not modify the editorial review register",()=>{
 const registerPath=resolve("content/review/stage-one-review-register.json");
 const before=readFileSync(registerPath);
 const output=join(tempDir,"immutability","audio-qa.md");
 const result=run(bundleScript,["--kind","listening_script","--role","audio_qa","--out",output]);
 assert.equal(result.status,0,result.stderr);
 assert.deepEqual(readFileSync(registerPath),before);
});
test.after(()=>rmSync(tempDir,{recursive:true,force:true}));
