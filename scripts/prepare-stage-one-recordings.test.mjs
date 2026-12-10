import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";

const script=resolve(fileURLToPath(new URL(".",import.meta.url)),"prepare-stage-one-recordings.mjs");
const roles=["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"];
const scriptId="ml-en.stage1.listen.test";
const stamp="2026-12-08T10:00:00.000Z";
function fixture({approved=false,badTimestamp=false}={}){
 const reviewers=Object.fromEntries(roles.map(role=>[role,{status:approved?"approved":"pending",reviewer:approved?"reviewer@example.test":null,reviewed_at:approved?(badTimestamp?"not-a-date":stamp):null,notes:[]}]));
 const item={id:scriptId,status:approved?"approved":"pending_review",reviewers,decision:approved?"approved":null,decision_notes:[],updated_at:null};
 const asset=profile=>({id:scriptId+"."+profile,listening_script_id:scriptId,lesson_id:"lesson.test",profile,status:"blocked_pending_script_approval",audio_file:null,checksum_sha256:null,duration_ms:null,recorded_by:null,recorded_at:null,qa_status:"not_started",qa_reviewer:null,qa_reviewed_at:null,checks:{script_approved:"pending"},notes:[]});
 return {register:{listening_reviews:[item]},manifest:{schema_version:"gabenglish.listening-recording-manifest.v1",release_policy:{no_recording_before_script_editorial_approval:true},assets:[asset("slow_clear"),asset("natural_paced")]}};
}
async function runCase(options={},args=[],mutateData=()=>{}){
 const dir=await mkdtemp(join(tmpdir(),"gabenglish-recording-gate-"));
 try{
  const data=fixture(options);
  mutateData(data);
  const registerPath=join(dir,"content/review/stage-one-review-register.json");
  const manifestPath=join(dir,"content/review/stage-one-listening-recording-manifest.json");
  await (await import("node:fs/promises")).mkdir(join(dir,"content/review"),{recursive:true});
  await writeFile(registerPath,JSON.stringify(data.register,null,2)+"\n");
  await writeFile(manifestPath,JSON.stringify(data.manifest,null,2)+"\n");
  const before=await readFile(manifestPath,"utf8");
  const beforeRegister=await readFile(registerPath,"utf8");
  const result=spawnSync(process.execPath,[script,...args],{cwd:dir,encoding:"utf8"});
  const after=await readFile(manifestPath,"utf8");
  return {result,after,before,beforeRegister};
 }finally{await rm(dir,{recursive:true,force:true});}
}
test("pending editorial reviews keep both recording slots blocked",async()=>{
 const {result,after,before}=await runCase();
 assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/0 recording slots are ready; 2 remain blocked/);
 assert.equal(after,before);
});
test("all three authenticated editorial approvals release both slots only with write",async()=>{
 const dry=await runCase({approved:true});
 assert.equal(dry.result.status,0,dry.result.stderr);
 assert.match(dry.result.stdout,/2 recording slots are ready; 0 remain blocked/);
 assert.equal(dry.after,dry.before);
 const written=await runCase({approved:true},["--write"]);
 assert.equal(written.result.status,0,written.result.stderr);
 const manifest=JSON.parse(written.after);
 assert.deepEqual(manifest.assets.map(asset=>asset.status),["ready_to_record","ready_to_record"]);
 assert.ok(written.result.stdout.includes("No audio was created or marked QA-approved"));
});
test("approval without a valid ISO timestamp is rejected",async()=>{
 const {result,after,before}=await runCase({approved:true,badTimestamp:true},["--write"]);
 assert.notEqual(result.status,0);
 assert.match(result.stderr,/Approval lacks reviewer identity or timestamp/);
 assert.equal(after,before);
});
test("approved register cannot bypass a missing reviewer role",async()=>{
 const {result,after,before,beforeRegister}=await runCase({approved:true});
 const parsed=JSON.parse(beforeRegister);
 delete parsed.listening_reviews[0].reviewers.listening_assessment_designer;
 const dir=await mkdtemp(join(tmpdir(),"gabenglish-recording-gate-invalid-"));
 try{
  await (await import("node:fs/promises")).mkdir(join(dir,"content/review"),{recursive:true});
  await writeFile(join(dir,"content/review/stage-one-review-register.json"),JSON.stringify(parsed));
  await writeFile(join(dir,"content/review/stage-one-listening-recording-manifest.json"),before);
  const result=spawnSync(process.execPath,[script],{cwd:dir,encoding:"utf8"});
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/Missing required editorial reviewer/);
 }finally{await rm(dir,{recursive:true,force:true});}
});

test("duplicate recording slot identities are rejected",async()=>{
 const {result}=await runCase({},[],data=>{data.manifest.assets[1].id=data.manifest.assets[0].id;});
 assert.notEqual(result.status,0);
 assert.match(result.stderr,/missing or duplicate slot ID/);
});
test("recording slot IDs must match their script and profile",async()=>{
 const {result}=await runCase({},[],data=>{data.manifest.assets[1].id=scriptId+".unsupported_profile";});
 assert.notEqual(result.status,0);
 assert.match(result.stderr,/ID does not match its script and profile/);
});
