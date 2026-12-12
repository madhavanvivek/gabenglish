import test from "node:test";
import assert from "node:assert/strict";
import {cpSync,mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";

const root=resolve(".");
function makeFixture(){
 const directory=mkdtempSync(join(tmpdir(),"gabenglish-curriculum-validator-"));
 for(const name of ["seed","editorial","review"]){
  cpSync(join(root,"content",name),join(directory,"content",name),{recursive:true});
 }
 mkdirSync(join(directory,"scripts"),{recursive:true});
 for(const name of ["validate-curriculum.mjs","curriculum-validation.mjs"]){
  cpSync(join(root,"scripts",name),join(directory,"scripts",name));
 }
 return directory;
}
function runValidator(directory){
 return spawnSync(process.execPath,[join(directory,"scripts/validate-curriculum.mjs")],{
  cwd:directory,encoding:"utf8"
 });
}

test("curriculum validator accepts distinct supplements for the same lesson across batches",()=>{
 const directory=makeFixture();
 try{
  const result=runValidator(directory);
  assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/Stage 1 editorial enrichment coverage: 32\/32 lessons/);
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects an identical enrichment duplicated across batches",()=>{
 const directory=makeFixture();
 try{
  const firstPath=join(directory,"content/editorial/stage-one-enrichment-batch-01.json");
  const secondPath=join(directory,"content/editorial/stage-one-enrichment-batch-02.json");
  const first=JSON.parse(readFileSync(firstPath,"utf8"));
  const second=JSON.parse(readFileSync(secondPath,"utf8"));
  const duplicate=first.lessons.find(item=>item.lesson_id===second.lessons[0].lesson_id);
  assert.ok(duplicate,"fixture must contain a shared lesson ID");
  second.lessons[0]=duplicate;
  writeFileSync(secondPath,JSON.stringify(second,null,2)+"\n");
  const result=runValidator(directory);
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/identical duplicate enrichment for ml-en\.stage1\.simple-questions also appears in stage-one-enrichment-batch-01\.json/);
 }finally{rmSync(directory,{recursive:true,force:true});}
});
