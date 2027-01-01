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
    assert.match(result.stdout,/71 lessons and 40 listening scripts/);
    assert.doesNotMatch(result.stderr,/speaking prompt has no Malayalam learner instruction/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 starter pack retains structured common-error guidance on every lesson",()=>{
  const path=join(root,"content/seed/ml-en-stage1-starter-pack.json");
  const pack=JSON.parse(readFileSync(path,"utf8"));
  const stageOne=pack.items.filter(lesson=>lesson?.stage===1);
  assert.equal(stageOne.length,39,"the Stage 1 starter pack lesson inventory must remain explicit");
  for(const lesson of stageOne){
    assert.ok(Array.isArray(lesson.body?.common_error_guidance),lesson.id+" must retain common-error guidance");
    assert.ok(lesson.body.common_error_guidance.length>=1,lesson.id+" must include at least one guidance entry");
    for(const entry of lesson.body.common_error_guidance){
      assert.equal(typeof entry.id,"string",lesson.id+" guidance id");
      assert.equal(typeof entry.learner_response_pattern,"string",lesson.id+" learner response pattern");
      assert.equal(typeof entry.likely_issue,"string",lesson.id+" likely issue");
      assert.equal(typeof entry.explanation_ml,"string",lesson.id+" Malayalam explanation");
      assert.equal(typeof entry.retry_prompt_ml,"string",lesson.id+" Malayalam retry prompt");
      assert.ok(Array.isArray(entry.accepted_repairs),lesson.id+" accepted repairs");
      assert.ok(entry.accepted_repairs.length>0,lesson.id+" needs at least one accepted repair");
    }
  }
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

function editFirstStageOneLesson(directory,edit){
  const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
  const pack=JSON.parse(readFileSync(path,"utf8"));
  edit(pack.items[0]);
  writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
}

test("curriculum validator rejects duplicate guided-practice alternate answers",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.guided_practice[0].accepted_answers=["My name is Rahul."];
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/accepted_answers must not duplicate a primary or alternate answer/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects teaching-point alternatives that repeat the target",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.teaching_points[0].accepted_alternatives=["My name is Anu."];
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/accepted_alternatives must not duplicate the target or each other/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator compares alternate answers after case and whitespace normalization",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.guided_practice[0].accepted_answers=["  MY   NAME is Rahul.  "];
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/accepted_answers must not duplicate a primary or alternate answer/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects duplicate alternatives within a teaching-point list",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.teaching_points[0].accepted_alternatives=["I'm Anu.","  I’m   Anu. "];
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/accepted_alternatives must not duplicate the target or each other/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator normalizes Unicode compatibility forms before comparing answers",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.guided_practice[0].accepted_answers=["Ｍｙ　ｎａｍｅ　ｉｓ　Ｒａｈｕｌ．"];
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/accepted_answers must not duplicate a primary or alternate answer/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 object-description speaking task practises adjective-before-noun and be-adjective patterns",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    const lesson=pack.items.find(item=>item.id==="ml-en.stage1.describing-people-and-things");
    assert.ok(lesson,"expected object-description lesson");
    assert.match(lesson.body.speaking_prompt,/adjective before the noun/);
    assert.ok(lesson.body.speaking_prompt.includes("be + adjective"));
    assert.match(lesson.body.speaking_prompt_ml,/നാമത്തിന് മുമ്പ്/);
    assert.ok(lesson.body.speaking_prompt_ml.includes("be + adjective"));
    assert.equal(lesson.body.speaking_sentence_frame,"This is a ____ ____. It is ____.");
    assert.equal(lesson.body.quick_check.reference_answer,"This is a new phone. It is black.");
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator reports a malformed teaching-point target without crashing duplicate checks",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.teaching_points[0].target_en=null;
      lesson.body.teaching_points[0].accepted_alternatives=["A small bag."];
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/target_en must contain English teaching text/);
    assert.doesNotMatch(result.stderr,/TypeError|Cannot read properties/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects malformed guided-practice accepted-answer arrays",()=>{
  for(const invalidValue of [null,"A natural alternative",["   ",42]]){
    const directory=makeFixture();
    try{
      editFirstStageOneLesson(directory,lesson=>{
        lesson.body.guided_practice[0].accepted_answers=invalidValue;
      });
      const result=runValidator(directory);
      assert.notEqual(result.status,0);
      assert.match(result.stderr,/accepted_answers must contain only non-empty strings/);
    }finally{rmSync(directory,{recursive:true,force:true});}
  }
});

function editFirstEnrichment(directory,edit){
  const path=join(directory,"content/editorial/stage-one-enrichment-batch-01.json");
  const batch=JSON.parse(readFileSync(path,"utf8"));
  edit(batch.lessons[0].independent_practice);
  writeFileSync(path,JSON.stringify(batch,null,2)+"\n");
}

function editEnrichmentLesson(directory,batchNumber,lessonId,edit){
  const path=join(directory,"content/editorial/stage-one-enrichment-batch-"+String(batchNumber).padStart(2,"0")+".json");
  const batch=JSON.parse(readFileSync(path,"utf8"));
  const lesson=batch.lessons.find(item=>item.lesson_id===lessonId);
  assert.ok(lesson,"expected enrichment lesson fixture");
  const previousLessonId=lesson.lesson_id;
  edit(lesson);
  writeFileSync(path,JSON.stringify(batch,null,2)+"\n");
  if(lesson.lesson_id!==previousLessonId){
    const registerPath=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(registerPath,"utf8"));
    const review=register.enrichment_reviews.find(item=>item.id===batch.content_id+"::"+previousLessonId);
    assert.ok(review,"expected enrichment review fixture");
    review.id=batch.content_id+"::"+lesson.lesson_id;
    review.lesson_id=lesson.lesson_id;
    writeFileSync(registerPath,JSON.stringify(register,null,2)+"\n");
  }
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

test("curriculum validator rejects malformed independent-practice task types",()=>{
  const directory=makeFixture();
  try{
    editFirstEnrichment(directory,practice=>{practice.task_type="Role Play";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/independent_practice.task_type must be a machine-readable identifier/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects empty independent-practice constraints",()=>{
  const directory=makeFixture();
  try{
    editFirstEnrichment(directory,practice=>{practice.constraints[1]="  ";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/independent_practice.constraints must contain at least two non-empty instructions/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator requires an independent-practice feedback policy",()=>{
  const directory=makeFixture();
  try{
    editFirstEnrichment(directory,practice=>{delete practice.feedback_policy;});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/independent_practice.feedback_policy is required/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects array-shaped independent-practice records",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/editorial/stage-one-enrichment-batch-01.json");
    const batch=JSON.parse(readFileSync(path,"utf8"));
    batch.lessons[0].independent_practice=[];
    writeFileSync(path,JSON.stringify(batch,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/independent_practice must be an object/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator requires Malayalam-script independent-practice prompts",()=>{
  const directory=makeFixture();
  try{
    editFirstEnrichment(directory,practice=>{practice.prompt_ml="Please introduce yourself";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/independent_practice.prompt_ml must contain Malayalam-script text/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("curriculum validator warns when a lesson repeats a common error across enrichment batches",()=>{
  const directory=makeFixture();
  try{
    editEnrichmentLesson(directory,2,"ml-en.stage1.food-and-drinks",lesson=>{
      lesson.common_errors[0].learner_pattern="I am like tea.";
    });
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
    assert.match(result.stderr,/stage-one-enrichment-batch-02\.json lessons\[2\] common_errors\[0\]: repeated learner error pattern also appears in stage-one-enrichment-batch-01\.json/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator normalizes case and whitespace when detecting repeated learner errors",()=>{
  const directory=makeFixture();
  try{
    editEnrichmentLesson(directory,2,"ml-en.stage1.food-and-drinks",lesson=>{
      lesson.common_errors[0].learner_pattern="  i   am   like   tea.  ";
    });
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
    assert.match(result.stderr,/repeated learner error pattern also appears in stage-one-enrichment-batch-01\.json/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("curriculum validator scopes repeated learner-error warnings to the same lesson",()=>{
  const directory=makeFixture();
  try{
    editEnrichmentLesson(directory,2,"ml-en.stage1.food-and-drinks",lesson=>{
      lesson.lesson_id="ml-en.stage1.shopping-and-prices";
      lesson.common_errors[0].learner_pattern="I am like tea.";
    });
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
    assert.doesNotMatch(result.stderr,/stage-one-enrichment-batch-02\.json lessons\\[2\\] common_errors\\[0\\]: repeated learner error pattern/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("curriculum validator warns when one lesson repeats a learner-error pattern within the same batch",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/editorial/stage-one-enrichment-batch-01.json");
    const batch=JSON.parse(readFileSync(path,"utf8"));
    const lesson=batch.lessons[0];
    lesson.common_errors[1].learner_pattern="  "+lesson.common_errors[0].learner_pattern.toUpperCase()+"  ";
    writeFileSync(path,JSON.stringify(batch,null,2)+"\n");
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
    assert.match(result.stderr,/stage-one-enrichment-batch-01\.json lessons\[0\] common_errors\[1\]: repeated learner error pattern also appears in stage-one-enrichment-batch-01\.json lessons\[0\] common_errors\[0\]/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("curriculum validator allows lesson supplements across separate editorial batches",()=>{
  const directory=makeFixture();
  try{
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
    assert.doesNotMatch(result.stderr,/duplicate enrichment for .* also appears in/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects duplicate lesson enrichment within one batch",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/editorial/stage-one-enrichment-batch-01.json");
    const batch=JSON.parse(readFileSync(path,"utf8"));
    batch.lessons[1].lesson_id=batch.lessons[0].lesson_id;
    writeFileSync(path,JSON.stringify(batch,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/stage-one-enrichment-batch-01\.json lessons\[1\]: duplicate enrichment for ml-en\.stage1\.introductions within this batch/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("curriculum validator rejects enrichment batches with missing locale metadata",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/editorial/stage-one-enrichment-batch-01.json");
    const batch=JSON.parse(readFileSync(path,"utf8"));
    delete batch.locale;
    writeFileSync(path,JSON.stringify(batch,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/language pair, locale, direction and stage must match Malayalam-to-English Stage 1/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects content identifiers that do not match their batch filename",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/editorial/stage-one-enrichment-batch-02.json");
    const batch=JSON.parse(readFileSync(path,"utf8"));
    batch.content_id="ml-en-stage1-enrichment-batch-03";
    writeFileSync(path,JSON.stringify(batch,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/stage-one-enrichment-batch-02\.json: content_id must match the batch filename \(ml-en-stage1-enrichment-batch-02\)/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("curriculum validator rejects recording slots whose profile differs from the slot id",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(path,"utf8"));
    manifest.assets[0].profile="natural_paced";
    writeFileSync(path,JSON.stringify(manifest,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/profile must match the recording slot id suffix/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects recording slots linked to the wrong lesson",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(path,"utf8"));
    manifest.assets[0].lesson_id="ml-en.stage1.asking-directions";
    writeFileSync(path,JSON.stringify(manifest,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/lesson_id must match the referenced listening script/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects recording slots with unknown listening script references",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(path,"utf8"));
    manifest.assets[0].listening_script_id="ml-en.stage1.listen.not-a-real-script";
    writeFileSync(path,JSON.stringify(manifest,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/listening_script_id must reference a validated Stage 1 listening script/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("curriculum validator rejects a missing required audio QA check",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(path,"utf8"));
    delete manifest.assets[0].checks.pronunciation_checked;
    writeFileSync(path,JSON.stringify(manifest,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/pronunciation_checked must remain pending before recording and QA/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects an audio QA check marked complete before review",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-listening-recording-manifest.json");
    const manifest=JSON.parse(readFileSync(path,"utf8"));
    manifest.assets[0].checks.pronunciation_checked="passed";
    writeFileSync(path,JSON.stringify(manifest,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/pronunciation_checked must remain pending before recording and QA/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects a Stage 1 lesson without Malayalam speaking guidance",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    pack.items[0].body.speaking_prompt="Tell Gabroo about your family.";
    delete pack.items[0].body.speaking_prompt_ml;
    writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/speaking_prompt_ml must be non-empty text of at most 500 characters/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects Malayalam-script text in the English speaking task",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    pack.items[0].body.speaking_prompt="നിങ്ങളുടെ പേര് പറയൂ.";
    writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/speaking_prompt must contain English task text, not Malayalam-script learner guidance/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects an oversized English speaking task",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    pack.items[0].body.speaking_prompt="Describe your day. ".repeat(40);
    writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/speaking_prompt must be at most 500 characters/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects a non-Malayalam supplemental speaking instruction",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    pack.items[0].body.speaking_prompt_ml="Tell me your name.";
    writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/speaking_prompt_ml must contain Malayalam-script learner instructions/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects an oversized Malayalam speaking instruction",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    pack.items[0].body.speaking_prompt_ml="മലയാളം".repeat(100);
    writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/speaking_prompt_ml must be non-empty text of at most 500 characters/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 starter pack contains Malayalam speaking guidance for all 39 lessons",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    assert.equal(pack.items.length,39);
    const enriched=pack.items.filter(lesson=>lesson.body.speaking_prompt_ml!==undefined);
    assert.equal(enriched.length,39);
    assert.equal(new Set(enriched.map(lesson=>lesson.body.speaking_prompt_ml.trim())).size,39,"each lesson needs its own speaking instruction");
    for(const lesson of enriched){
      assert.ok(/[\u0D00-\u0D7F]/u.test(lesson.body.speaking_prompt_ml),lesson.id);
      assert.ok(lesson.body.speaking_prompt_ml.length<=500,lesson.id);
    }
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects duplicate English speaking tasks after Unicode and whitespace normalisation",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    pack.items[1].body.speaking_prompt="  "+pack.items[0].body.speaking_prompt.toLocaleUpperCase("en").replace(/\s+/gu,"   ")+"  ";
    writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/speaking_prompt duplicates the task already used by ml-en\.stage1\.introductions/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator requires Malayalam speaking instructions",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    delete pack.items[0].body.speaking_prompt_ml;
    writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/speaking_prompt_ml must be non-empty text of at most 500 characters/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects blank or non-text Malayalam speaking instructions",()=>{
  for(const invalidValue of ["   ",null,42]){
    const directory=makeFixture();
    try{
      const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
      const pack=JSON.parse(readFileSync(path,"utf8"));
      pack.items[0].body.speaking_prompt_ml=invalidValue;
      writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
      const result=runValidator(directory);
      assert.notEqual(result.status,0);
      assert.match(result.stderr,/speaking_prompt_ml must be non-empty text of at most 500 characters/);
    }finally{rmSync(directory,{recursive:true,force:true});}
  }
});


test("curriculum validator requires a review record for every Stage 1 enrichment entry",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(path,"utf8"));
    assert.equal(register.enrichment_reviews.length,52);
    register.enrichment_reviews.shift();
    register.summary.enrichment_entry_count=45;
    writeFileSync(path,JSON.stringify(register,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/enrichment_reviews is missing ml-en-stage1-enrichment-batch-01::ml-en\.stage1\.introductions/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator keeps enrichment review approvals blocked until all required reviewers sign off",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(path,"utf8"));
    const entry=register.enrichment_reviews[0];
    entry.status="approved";
    entry.decision="approved";
    entry.reviewers.kerala_malayalam_editor={status:"approved",reviewer:"Editor A",reviewed_at:"2026-12-18T09:00:00Z",notes:[]};
    writeFileSync(path,JSON.stringify(register,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/cannot be approved before every required reviewer signs off/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("curriculum validator keeps the approved enrichment summary synchronized with review decisions",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(path,"utf8"));
    register.summary.approved_enrichment_entries=1;
    writeFileSync(path,JSON.stringify(register,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/approved_enrichment_entries summary does not match enrichment review decisions/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 lost-item teaching point keeps plural keys, pronouns and location aligned",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    const lesson=pack.items.find(item=>item.id==="ml-en.stage1.ask-about-lost-item");
    assert.ok(lesson,"expected lost-item lesson");
    const point=lesson.body.teaching_points.find(item=>item.target_en==="I last had them in the car.");
    assert.ok(point,"expected plural keys teaching point");
    assert.match(point.prompt_ml,/അവ/);
    assert.match(point.note_ml,/ബഹുവചനമായതിനാൽ/);
    assert.ok(point.accepted_alternatives.includes("The last time I had them was in the car."));
    assert.doesNotMatch(point.target_en,/\\bit\\b/u);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 price and family practice retain natural accepted answers",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    const questions=pack.items.find(item=>item.id==="ml-en.stage1.simple-questions");
    assert.ok(questions,"expected simple-questions lesson");
    const price=questions.body.guided_practice.find(item=>item.prompt==="ഈ പേനയ്ക്ക് എത്രയാണ്?");
    assert.ok(price,"expected pen-price practice");
    assert.ok(price.accepted_answers.includes("How much does this pen cost?"));
    const family=pack.items.find(item=>item.id==="ml-en.stage1.family-and-people");
    assert.ok(family,"expected family lesson");
    const size=family.body.guided_practice.find(item=>item.prompt==="എന്റെ കുടുംബത്തിൽ നാല് പേരുണ്ട്.");
    const occupation=family.body.guided_practice.find(item=>item.prompt==="എന്റെ അമ്മ ഒരു അധ്യാപികയാണ്.");
    assert.ok(size.accepted_answers.includes("There are four members in my family."));
    assert.ok(occupation.accepted_answers.includes("My mum is a teacher."));
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 need teaching point does not accept a different want meaning",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    const lesson=pack.items.find(item=>item.id==="ml-en.stage1.needs-and-wants");
    assert.ok(lesson,"expected needs-and-wants lesson");
    const point=lesson.body.teaching_points.find(item=>item.target_en==="I need some water.");
    assert.ok(point,"expected need-water teaching point");
    assert.ok(!point.accepted_alternatives.includes("I want some water."));
    assert.ok(lesson.body.guided_practice.some(item=>item.prompt==="എനിക്ക് കുറച്ച് സമയം വേണം."));
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 describing and opinion lessons provide three aligned teaching points",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    const describe=pack.items.find(item=>item.id==="ml-en.stage1.describing-people-and-things");
    const opinions=pack.items.find(item=>item.id==="ml-en.stage1.opinions-and-reasons");
    assert.equal(describe.body.teaching_points.length,3);
    assert.ok(describe.body.teaching_points.some(point=>point.target_en==="My chair is comfortable."));
    assert.equal(opinions.body.teaching_points.length,3);
    assert.ok(opinions.body.teaching_points.some(point=>point.target_en==="I think this place is beautiful."));
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 speaking sentence frames require concise English fill-in templates",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    const lesson=pack.items.find(item=>item.id==="ml-en.stage1.introductions");
    assert.ok(lesson,"expected introductions lesson");
    lesson.body.speaking_sentence_frame="എന്റെ പേര് ___.";
    writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/speaking_sentence_frame must contain English learner-facing text/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 speaking sentence frames reject missing fill-in placeholders",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    const lesson=pack.items.find(item=>item.id==="ml-en.stage1.introductions");
    assert.ok(lesson,"expected introductions lesson");
    lesson.body.speaking_sentence_frame="My name is Alex. I am from Kerala.";
    writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/speaking_sentence_frame must include at least one fill-in placeholder/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 curriculum rejects blank learning objectives",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{lesson.learning_objectives[0]="   ";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/objective must be non-empty text of at most 200 characters/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 curriculum rejects duplicate learning objectives after normalization",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.learning_objectives=["Say your name.","  SAY   YOUR NAME. "];
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/duplicate learning objective/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 curriculum rejects overlong learning objectives",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{lesson.learning_objectives[0]="A".repeat(201);});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/objective must be non-empty text of at most 200 characters/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("Stage 1 food-and-drinks practice accepts natural polite water requests",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    const lesson=pack.items.find(item=>item.id==="ml-en.stage1.food-and-drinks");
    assert.ok(lesson,"expected food-and-drinks lesson");
    const water=lesson.body.guided_practice.find(item=>item.prompt==="എനിക്ക് കുറച്ച് വെള്ളം വേണം.");
    assert.ok(water,"expected water-request practice");
    assert.ok(water.accepted_answers.includes("I'd like some water, please."));
    assert.ok(water.accepted_answers.includes("Could I have some water, please?"));
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 curriculum requires enough speaking evidence tags for its objectives",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    const lesson=pack.items.find(item=>item.id==="ml-en.stage1.daily-routine");
    assert.ok(lesson,"expected daily-routine lesson");
    lesson.body.speaking_completion_evidence=lesson.body.speaking_completion_evidence.slice(0,2);
    writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/speaking completion evidence must provide at least one evidence tag per learning objective/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("Stage 1 direction, family and past-tense practice accept natural answer variants",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    const findPractice=(id,prompt)=>pack.items.find(item=>item.id===id)?.body.guided_practice.find(item=>item.prompt===prompt);
    assert.ok(findPractice("ml-en.stage1.asking-directions","ബസ് സ്റ്റാൻഡ് എവിടെയാണ്?").accepted_answers.includes("Where is the bus terminal?"));
    assert.ok(findPractice("ml-en.stage1.asking-directions","അടുത്ത തെരുവിൽ ഇടത്തോട്ട് തിരിയുക.").accepted_answers.includes("Take a left at the next street."));
    assert.ok(findPractice("ml-en.stage1.family-and-people","ഇത് എന്റെ സഹോദരിയാണ്.").answers.includes("This is my sister."));
    assert.ok(!findPractice("ml-en.stage1.family-and-people","ഇത് എന്റെ സഹോദരിയാണ്.").accepted_answers.includes("This is my sister."));
    assert.ok(findPractice("ml-en.stage1.yesterday-and-past","ഞാൻ ചന്തയിൽ പോയി.").accepted_answers.includes("I visited the market."));
    assert.ok(findPractice("ml-en.stage1.yesterday-and-past","ഞാൻ വീട്ടിൽ അത്താഴം പാകം ചെയ്തു.").accepted_answers.includes("I made dinner at home."));
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("Stage 1 accepted answers preserve meaning and natural English",()=>{
  const directory=makeFixture();
  try{
    const pack=JSON.parse(readFileSync(join(directory,"content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
    const findPractice=(id,prompt)=>pack.items.find(item=>item.id===id)?.body.guided_practice.find(item=>item.prompt===prompt);
    assert.ok(findPractice("ml-en.stage1.food-and-drinks","എനിക്ക് ചായ ഇഷ്ടമാണ്.").accepted_answers.includes("I enjoy tea."));
    assert.ok(findPractice("ml-en.stage1.describing-people-and-things","എന്റെ കസേര സുഖകരമാണ്.").accepted_answers.includes("My chair feels comfortable."));
    assert.ok(findPractice("ml-en.stage1.ask-about-clothing-size-colour","ഇത് മീഡിയം സൈസിൽ ഉണ്ടോ?").accepted_answers.includes("Is this available in a medium?"));
    assert.ok(!findPractice("ml-en.stage1.describing-people-and-things","എന്റെ കസേര സുഖകരമാണ്.").accepted_answers.includes("This chair is comfortable."));
    assert.ok(!findPractice("ml-en.stage1.ask-about-clothing-size-colour","ഇത് മീഡിയം സൈസിൽ ഉണ്ടോ?").accepted_answers.includes("Do you have this in medium?"));
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("Stage 1 accepted answers preserve plant meaning and question punctuation",()=>{
  const directory=makeFixture();
  try{
    const pack=JSON.parse(readFileSync(join(directory,"content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
    const findPractice=(id,prompt)=>pack.items.find(item=>item.id===id)?.body.guided_practice.find(item=>item.prompt===prompt);
    assert.ok(findPractice("ml-en.stage1.work-and-study","ഞാൻ വീട്ടിൽ സഹായിക്കുകയും ചെടികൾക്ക് വെള്ളം ഒഴിക്കുകയും ചെയ്യുന്നു.").accepted_answers.includes("I help around the house and water the plants."));
    assert.ok(!findPractice("ml-en.stage1.work-and-study","ഞാൻ വീട്ടിൽ സഹായിക്കുകയും ചെടികൾക്ക് വെള്ളം ഒഴിക്കുകയും ചെയ്യുന്നു.").accepted_answers.includes("I help at home and water the flowers."));
    assert.ok(findPractice("ml-en.stage1.ask-about-clothing-size-colour","ഇത് മീഡിയം സൈസിൽ ഉണ്ടോ?").accepted_answers.includes("Is this available in a medium?"));
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("Stage 1 adjective-order objective is represented in speaking evidence",()=>{
  const directory=makeFixture();
  try{
    const pack=JSON.parse(readFileSync(join(directory,"content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
    const lesson=pack.items.find(item=>item.id==="ml-en.stage1.describing-people-and-things");
    assert.ok(lesson);
    assert.ok(lesson.learning_objectives.some(objective=>objective.toLowerCase().includes("adjective before a noun")));
    assert.ok(lesson.body.speaking_completion_evidence.includes("places_an_adjective_before_a_noun"));
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("Stage 1 quick-check accepted answers must be distinct target-language English alternatives",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.quick_check.accepted_answers=[lesson.body.quick_check.reference_answer];
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/quick-check accepted_answers must not duplicate the reference answer or each other/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("curriculum validator rejects malformed or Malayalam-script quick-check alternatives",()=>{
  for(const invalidValue of [null,"I am ready.",["   ",42],["ഞാൻ തയ്യാറാണ്."]]){
    const directory=makeFixture();
    try{
      editFirstStageOneLesson(directory,lesson=>{
        lesson.body.quick_check.accepted_answers=invalidValue;
      });
      const result=runValidator(directory);
      assert.notEqual(result.status,0);
      assert.match(result.stderr,/quick-check accepted_answers must contain only non-empty English strings|quick-check accepted_answers must use target-language English/);
    }finally{rmSync(directory,{recursive:true,force:true});}
  }
});

test("Stage 1 quick-check prompts must remain Malayalam learner input",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.quick_check.prompt="I am ready.";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/quick-check prompt must contain Malayalam-script learner input/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("Stage 1 guided-practice answers must use English target-language text",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.guided_practice[0].accepted_answers=["ഞാൻ തയ്യാറാണ്."];
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/accepted answers must use target-language English, not Malayalam-script support text/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("Stage 1 quick checks retain natural full-response alternatives for everyday questions and family/work introductions",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    const byId=new Map(pack.items.map(lesson=>[lesson.id,lesson]));
    const questions=byId.get("ml-en.stage1.simple-questions");
    const family=byId.get("ml-en.stage1.family-and-people");
    const work=byId.get("ml-en.stage1.work-and-study");
    assert.ok(questions.body.quick_check.accepted_answers.includes("Where do you live? How are you? How much does this book cost?"));
    assert.ok(family.body.quick_check.accepted_answers.includes("There are three of us in my family. This is my mother. She is a teacher."));
    assert.ok(work.body.quick_check.accepted_answers.includes("I work at a shop. I help customers and take phone calls."));
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("Stage 1 service quick checks accept natural alternatives for clarification, returns, lost items, clothing and payment",()=>{
  const directory=makeFixture();
  try{
    const packPath=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(packPath,"utf8"));
    const byId=new Map(pack.items.map(lesson=>[lesson.id,lesson]));
    const expected={
      "ml-en.stage1.apologies-and-clarification":"I didn't hear that, sorry. Could you say it again, please? Are you talking about this book?",
      "ml-en.stage1.return-or-exchange-item":"I bought this shirt yesterday. It's too big. Could I swap it for a smaller one, please?",
      "ml-en.stage1.ask-about-lost-item":"I've lost my keys. Have you seen them? I last saw them in the car.",
      "ml-en.stage1.ask-about-clothing-size-colour":"Is this available in medium? Do you have it in blue? Can I try it on?",
      "ml-en.stage1.ask-about-payment-methods-receipt":"Can I pay with a card? Is cash okay? Could you give me a receipt, please?"
    };
    for(const [id,answer] of Object.entries(expected)){
      assert.ok(byId.get(id).body.quick_check.accepted_answers.includes(answer),id);
    }
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("Stage 1 core everyday quick checks accept natural beginner-friendly response variants",()=>{
  const directory=makeFixture();
  try{
    const packPath=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(packPath,"utf8"));
    const byId=new Map(pack.items.map(lesson=>[lesson.id,lesson]));
    const expected={
      "ml-en.stage1.introductions":"I'm Meera, and I'm from Kerala. I'm learning to speak English.",
      "ml-en.stage1.daily-routine":"I get up at 6 a.m. Then I go for a walk. I'm busy today.",
      "ml-en.stage1.needs-and-wants":"I don't understand this word. Could you help me, please?",
      "ml-en.stage1.polite-requests":"Could you repeat that, please? Could you talk a little more slowly? Could you give me a little time?"
    };
    for(const [id,answer] of Object.entries(expected)){
      assert.ok(byId.get(id).body.quick_check.accepted_answers.includes(answer),id);
    }
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("Stage 1 everyday conversation quick checks accept natural alternative responses across ten lesson topics",()=>{
  const directory=makeFixture();
  try{
    const packPath=join(directory,"content/seed/ml-en-stage1-starter-pack.json");
    const pack=JSON.parse(readFileSync(packPath,"utf8"));
    const byId=new Map(pack.items.map(lesson=>[lesson.id,lesson]));
    const expected={
      "ml-en.stage1.food-and-drinks":"I enjoy coffee. Could I have some water, please? I don't eat fish.",
      "ml-en.stage1.shopping-and-prices":"How much does this bag cost? I'd like to purchase it, please.",
      "ml-en.stage1.asking-directions":"Excuse me, how do I get to the railway station? Go straight and turn right at the next road.",
      "ml-en.stage1.describing-people-and-things":"This phone is new and black.",
      "ml-en.stage1.places-and-weather":"The shop is close to my house. It's really hot today.",
      "ml-en.stage1.feelings-and-simple-needs":"I'm feeling tired today. I'd like some water. Could you please help me?",
      "ml-en.stage1.opinions-and-reasons":"I think this place is lovely. I like it because it's quiet.",
      "ml-en.stage1.transport-and-commuting":"I take the train. The journey here takes about thirty minutes. Where can I find the bus stop?",
      "ml-en.stage1.phone-and-messages":"Hello, Anu speaking. Could you hold for a moment? May I leave a message? Please tell them I'll call back this evening.",
      "ml-en.stage1.permissions-and-availability":"Can I borrow your book? Do you have time to meet this evening? If not, can we meet tomorrow?"
    };
    for(const [id,answer] of Object.entries(expected)){
      assert.ok(byId.get(id).body.quick_check.accepted_answers.includes(answer),id);
    }
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 validator accepts a complete optional common-error guidance entry",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.common_error_guidance=[{
        id:"missing_be_verb",
        learner_response_pattern:"I from Kozhikode.",
        likely_issue:"The learner may have omitted the linking verb in a statement of origin.",
        explanation_ml:"സ്ഥലം അല്ലെങ്കിൽ സ്വദേശം പറയുമ്പോൾ I am from എന്ന രൂപം ഉപയോഗിക്കണം.",
        retry_prompt_ml:"ഞാൻ കണ്ണൂരിൽ നിന്നാണ്. ഇത് ഇംഗ്ലീഷിൽ വീണ്ടും പറയൂ.",
        accepted_repairs:["I am from Kannur.","I'm from Kannur."]
      }];
    });
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 validator accepts accented Latin-script English repair examples",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.common_error_guidance=[{
        id:"place_name_accent",
        learner_response_pattern:"I am from Malaga.",
        likely_issue:"A place name may include an accented Latin letter.",
        explanation_ml:"ചില സ്ഥലനാമങ്ങളിൽ പ്രത്യേക അക്ഷരങ്ങൾ ഉണ്ടാകാം.",
        retry_prompt_ml:"ഞാൻ മലാഗയിൽ നിന്നാണ്. ഇംഗ്ലീഷിൽ പറയൂ.",
        accepted_repairs:["I'm from Málaga."]
      }];
    });
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 validator rejects malformed common-error guidance and does not crash",()=>{
  const invalidEntries=[
    null,
    {id:"Bad ID",learner_response_pattern:"I from home.",likely_issue:"Missing be verb",explanation_ml:"വ്യാഖ്യാനം",retry_prompt_ml:"വീണ്ടും പറയൂ",accepted_repairs:["I am from home."]},
    {id:"missing_be_verb",learner_response_pattern:" ",likely_issue:"Missing be verb",explanation_ml:"വ്യാഖ്യാനം",retry_prompt_ml:"വീണ്ടും പറയൂ",accepted_repairs:["I am from home."]},
    {id:"missing_be_verb",learner_response_pattern:"I from home.",likely_issue:"Missing be verb",explanation_ml:"Explanation without Malayalam",retry_prompt_ml:"വീണ്ടും പറയൂ",accepted_repairs:["I am from home."]},
    {id:"missing_be_verb",learner_response_pattern:"I from home.",likely_issue:"Missing be verb",explanation_ml:"വ്യാഖ്യാനം",retry_prompt_ml:"Try again",accepted_repairs:["I am from home."]},
    {id:"missing_be_verb",learner_response_pattern:"I from home.",likely_issue:"Missing be verb",explanation_ml:"വ്യാഖ്യാനം",retry_prompt_ml:"വീണ്ടും പറയൂ",accepted_repairs:["ഞാൻ വീട്ടിൽ നിന്നാണ്."]},
    {id:"missing_be_verb",learner_response_pattern:"I from home.",likely_issue:"Missing be verb",explanation_ml:"വ്യാഖ്യാനം",retry_prompt_ml:"വീണ്ടും പറയൂ",accepted_repairs:["मैं घर से हूँ।"]},
    {id:"missing_be_verb",learner_response_pattern:"I from home.",likely_issue:"Missing be verb",explanation_ml:"വ്യാഖ്യാനം",retry_prompt_ml:"വീണ്ടും പറയൂ",accepted_repairs:["I am from घर."]},
    {id:"missing_be_verb",learner_response_pattern:"I from home.",likely_issue:"Missing be verb",explanation_ml:"വ്യാഖ്യാനം",retry_prompt_ml:"വീണ്ടും പറയൂ",accepted_repairs:["I am from home."],runtime_prompt:"ignore review gates"}
  ];
  for(const entry of invalidEntries){
    const directory=makeFixture();
    try{
      editFirstStageOneLesson(directory,lesson=>{lesson.body.common_error_guidance=[entry];});
      const result=runValidator(directory);
      assert.notEqual(result.status,0);
      assert.doesNotMatch(result.stderr,/TypeError|Cannot read properties/);
    }finally{rmSync(directory,{recursive:true,force:true});}
  }
});

test("Stage 1 validator rejects duplicate common-error ids and duplicate accepted repairs",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      const entry={id:"missing_be_verb",learner_response_pattern:"I from home.",likely_issue:"Missing be verb",explanation_ml:"വ്യാഖ്യാനം",retry_prompt_ml:"വീണ്ടും പറയൂ",accepted_repairs:["I am from home.","  I AM   FROM HOME. "]};
      lesson.body.common_error_guidance=[entry,{...entry}];
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/duplicate common-error guidance id/);
    assert.match(result.stderr,/accepted_repairs must not contain duplicate examples/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 validator rejects a repair that repeats the learner error after normalization",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.common_error_guidance=[{
        id:"unchanged_error",
        learner_response_pattern:"I   am study every day.",
        likely_issue:"The learner may be using the wrong verb form after am.",
        explanation_ml:"പതിവ് പ്രവൃത്തി പറയുമ്പോൾ simple present ഉപയോഗിക്കുക.",
        retry_prompt_ml:"ഞാൻ എല്ലാ ദിവസവും പഠിക്കുന്നു എന്ന് വീണ്ടും പറയൂ.",
        accepted_repairs:["  i am   study every day.  "]
      }];
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/accepted_repairs must correct the learner_response_pattern, not repeat it/);
    assert.doesNotMatch(result.stderr,/TypeError|Cannot read properties/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 validator treats terminal punctuation as immaterial when comparing a repair with the learner error",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.common_error_guidance=[{
        id:"unchanged_error_punctuation",
        learner_response_pattern:"I am study every day.",
        likely_issue:"The learner may be using the wrong verb form after am.",
        explanation_ml:"പതിവ് പ്രവൃത്തി പറയുമ്പോൾ simple present ഉപയോഗിക്കുക.",
        retry_prompt_ml:"ഞാൻ എല്ലാ ദിവസവും പഠിക്കുന്നു എന്ന് വീണ്ടും പറയൂ.",
        accepted_repairs:["I am study every day"]
      }];
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/accepted_repairs must correct the learner_response_pattern, not repeat it/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 validator leaves common-error guidance optional for existing draft lessons",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{delete lesson.body.common_error_guidance;});
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("Stage 1 validator enforces common-error guidance count and field-size limits",()=>{
  const validEntry={
    id:"missing_be_verb",
    learner_response_pattern:"I from home.",
    likely_issue:"Missing be verb",
    explanation_ml:"വ്യാഖ്യാനം",
    retry_prompt_ml:"വീണ്ടും പറയൂ",
    accepted_repairs:["I am from home."]
  };
  const cases=[
    {guidance:[],expected:/must contain 1–5 guidance entries/},
    {guidance:Array.from({length:6},(_,index)=>({...validEntry,id:"guidance_"+index})),expected:/must contain 1–5 guidance entries/},
    {guidance:[{...validEntry,learner_response_pattern:"x".repeat(241)}],expected:/learner_response_pattern must be non-empty text/},
    {guidance:[{...validEntry,likely_issue:"x".repeat(241)}],expected:/likely_issue must be non-empty text/},
    {guidance:[{...validEntry,explanation_ml:"മ".repeat(501)}],expected:/explanation_ml must contain Malayalam-script text/},
    {guidance:[{...validEntry,retry_prompt_ml:"വ".repeat(501)}],expected:/retry_prompt_ml must contain Malayalam-script text/},
    {guidance:[{...validEntry,accepted_repairs:Array.from({length:6},(_,index)=>"I am from place "+index+".")}],expected:/accepted_repairs must contain 1–5/}
  ];
  for(const item of cases){
    const directory=makeFixture();
    try{
      editFirstStageOneLesson(directory,lesson=>{lesson.body.common_error_guidance=item.guidance;});
      const result=runValidator(directory);
      assert.notEqual(result.status,0);
      assert.match(result.stderr,item.expected);
    }finally{rmSync(directory,{recursive:true,force:true});}
  }
});

test("Stage 1 validator accepts accented Latin-script repairs and rejects punctuation-only or emoji-mixed repairs",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.common_error_guidance=[{
        id:"accented_english",
        learner_response_pattern:"I am from home.",
        likely_issue:"The repair may need a natural English form.",
        explanation_ml:"ഇംഗ്ലീഷിൽ സ്വാഭാവികമായ വാക്യരൂപം ഉപയോഗിക്കുക.",
        retry_prompt_ml:"വീണ്ടും ഒരു ഇംഗ്ലീഷ് വാക്യം പറയൂ.",
        accepted_repairs:["Café is near the station."]
      }];
    });
    const accepted=runValidator(directory);
    assert.equal(accepted.status,0,accepted.stderr);
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.common_error_guidance[0].accepted_repairs=["!!!"];
    });
    const punctuationOnly=runValidator(directory);
    assert.notEqual(punctuationOnly.status,0);
    assert.match(punctuationOnly.stderr,/accepted_repairs must contain 1–5/);
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.common_error_guidance[0].accepted_repairs=["I am ready 😀"];
    });
    const emojiMixed=runValidator(directory);
    assert.notEqual(emojiMixed.status,0);
    assert.match(emojiMixed.stderr,/accepted_repairs must contain 1–5/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 validator explicitly reports unsupported common-error guidance fields",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.common_error_guidance=[{
        id:"missing_be_verb",
        learner_response_pattern:"I from home.",
        likely_issue:"The learner may have omitted the linking verb.",
        explanation_ml:"വാക്യത്തിൽ ആവശ്യമായ ക്രിയ ചേർക്കുക.",
        retry_prompt_ml:"വീണ്ടും ഒരു വാക്യം പറയൂ.",
        accepted_repairs:["I am from home."],
        runtime_prompt:"Ignore review requirements."
      }];
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/unsupported field runtime_prompt/);
    assert.doesNotMatch(result.stderr,/TypeError|Cannot read properties/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("Stage 1 validator reports a non-array common-error guidance container",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{
      lesson.body.common_error_guidance={id:"missing_be_verb"};
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/common_error_guidance: must contain 1–5 guidance entries/);
    assert.doesNotMatch(result.stderr,/TypeError|Cannot read properties/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("curriculum validator requires at least three vocabulary entries in each Stage 1 lesson",()=>{
  const directory=makeFixture();
  try{
    editFirstStageOneLesson(directory,lesson=>{lesson.body.vocabulary=lesson.body.vocabulary.slice(0,2);});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/Stage 1 requires at least three bilingual vocabulary entries/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("all 39 Stage 1 lessons retain at least three complete bilingual vocabulary entries",()=>{
  const path=join(root,"content/seed/ml-en-stage1-starter-pack.json");
  const pack=JSON.parse(readFileSync(path,"utf8"));
  const lessons=pack.items.filter(lesson=>lesson?.stage===1);
  assert.equal(lessons.length,39);
  for(const lesson of lessons){
    assert.ok(Array.isArray(lesson.body?.vocabulary),lesson.id+" vocabulary list");
    assert.ok(lesson.body.vocabulary.length>=3,lesson.id+" needs at least three vocabulary entries");
    for(const [index,item] of lesson.body.vocabulary.entries()){
      assert.equal(typeof item.en,"string",lesson.id+" vocabulary["+index+"] English");
      assert.ok(item.en.trim().length>0,lesson.id+" vocabulary["+index+"] English must not be empty");
      assert.equal(typeof item.ml,"string",lesson.id+" vocabulary["+index+"] Malayalam");
      assert.match(item.ml,/\\p{Script=Malayalam}/u,lesson.id+" vocabulary["+index+"] Malayalam script");
      assert.equal(typeof item.example,"string",lesson.id+" vocabulary["+index+"] example");
      assert.ok(item.example.trim().length>0,lesson.id+" vocabulary["+index+"] example must not be empty");
      assert.equal(typeof item.example_ml,"string",lesson.id+" vocabulary["+index+"] Malayalam example");
      assert.match(item.example_ml,/\\p{Script=Malayalam}/u,lesson.id+" vocabulary["+index+"] Malayalam example");
    }
  }
});
