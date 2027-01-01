import test from "node:test";
import assert from "node:assert/strict";
import {copyFileSync,cpSync,mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";

const root=resolve(".");
function makeFixture(){
  const directory=mkdtempSync(join(tmpdir(),"gabenglish-review-validator-"));
  for(const path of [
    "scripts/validate-stage-one-review.mjs",
    "scripts/iso-timestamp.mjs",
    "content/review/stage-one-review-register.json",
    "content/review/stage-one-listening-recording-manifest.json",
    "content/seed/ml-en-stage1-starter-pack.json",
    "content/seed/stage-one-listening-script-pack.json",
    "content/editorial"
  ]){
    const destination=join(directory,path);
    mkdirSync(join(destination,".."),{recursive:true});
    if(path==="content/editorial")cpSync(join(root,path),destination,{recursive:true});
    else copyFileSync(join(root,path),destination);
  }
  return directory;
}
function runValidator(directory){
  return spawnSync(process.execPath,[join(directory,"scripts/validate-stage-one-review.mjs")],{
    cwd:directory,encoding:"utf8"
  });
}
function editFirstLesson(directory,edit){
  const path=join(directory,"content/review/stage-one-review-register.json");
  const register=JSON.parse(readFileSync(path,"utf8"));
  edit(register.lesson_reviews[0]);
  writeFileSync(path,JSON.stringify(register,null,2)+"\n");
}

function editFirstListeningAsset(directory,edit){
  const path=join(directory,"content/seed/stage-one-listening-script-pack.json");
  const pack=JSON.parse(readFileSync(path,"utf8"));
  edit(pack.audio_assets[0]);
  writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
}

test("review validator rejects a Stage 1 lesson without listening coverage",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/stage-one-listening-script-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    const removed=pack.audio_assets.pop();
    writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/must contain 40 scripts/);
    assert.match(result.stderr,new RegExp(`has no listening script`));
    assert.ok(removed.lesson_id);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects playable audio references in script-only content",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningAsset(directory,asset=>{asset.audio_url="https://example.invalid/audio.mp3";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/must not contain a playable audio reference/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects a listening script with only one speaker",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningAsset(directory,asset=>{asset.turns.forEach(turn=>{turn.speaker="Narrator";});});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/must contain at least two distinct speakers/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects a listening comprehension prompt without Malayalam text",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningAsset(directory,asset=>{asset.checks[0].prompt_ml="What does the customer want?";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/prompt must contain Malayalam text/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects Malayalam text in an English listening dialogue",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningAsset(directory,asset=>{asset.turns[0].text="നമസ്കാരം. Can I help you?";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/must contain English dialogue text only/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects duplicate listening answer labels",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningAsset(directory,asset=>{asset.checks[0].choices[1].label=asset.checks[0].choices[0].label.toUpperCase();});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/contains duplicate choice labels/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects blank listening check IDs",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningAsset(directory,asset=>{asset.checks[0].id="   ";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/comprehension check with a missing or invalid ID/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects blank listening choice IDs",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningAsset(directory,asset=>{asset.checks[0].choices[0].id="   ";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/contains a missing or invalid choice ID/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects a listening script without speaker guidance",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningAsset(directory,asset=>{asset.speaker_notes="   ";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/is missing speaker guidance/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects listening scripts without production notes",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningAsset(directory,asset=>{asset.production_notes=[];});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/must include non-empty production notes/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("review validator rejects a listening check whose correct option is missing",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningAsset(directory,asset=>{asset.checks[0].correct_option_id="missing";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/references a correct option that does not exist/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects a listening script linked to an unknown lesson",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningAsset(directory,asset=>{asset.lesson_id="ml-en.stage1.unknown-lesson";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/references unknown lesson/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects duplicate listening script IDs",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/seed/stage-one-listening-script-pack.json");
    const pack=JSON.parse(readFileSync(path,"utf8"));
    pack.audio_assets[1].id=pack.audio_assets[0].id;
    writeFileSync(path,JSON.stringify(pack,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/Listening script pack contains duplicate ID/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects a listening check with duplicate choice IDs",()=>{
  const directory=makeFixture();
  try{
    editFirstListeningAsset(directory,asset=>{asset.checks[0].choices[1].id=asset.checks[0].choices[0].id;});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/choices contains duplicate ID/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator accepts the current draft register and recording plan",()=>{
  const directory=makeFixture();
  try{
    const result=runValidator(directory);
    assert.equal(result.status,0,result.stderr);
    assert.match(result.stdout,/39 lessons, 40 listening scripts, 52 enrichment entries, 80 recording slots/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects changes-requested decision without a requesting reviewer",()=>{
  const directory=makeFixture();
  try{
    editFirstLesson(directory,item=>{
      item.status="changes_requested";
      item.decision="changes_requested";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/changes-requested decision without a reviewer requesting changes/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects changes-requested item status without matching decision",()=>{
  const directory=makeFixture();
  try{
    editFirstLesson(directory,item=>{item.status="changes_requested";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/changes_requested status without a matching editorial decision/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

function editFirstRecordingSlot(directory,edit){
  const path=join(directory,"content/review/stage-one-listening-recording-manifest.json");
  const manifest=JSON.parse(readFileSync(path,"utf8"));
  edit(manifest.assets[0]);
  writeFileSync(path,JSON.stringify(manifest,null,2)+"\n");
}

test("review validator keeps recording blocked until every listening reviewer approves the script",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{slot.status="ready_to_record";});
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/must remain blocked until its script is approved/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("review validator requires every recording release-policy safeguard to remain enabled",()=>{
  const safeguards=[
    "no_recording_before_script_editorial_approval",
    "no_learner_playback_before_audio_qa_approval",
    "no_provider_or_paid_generation_authorized",
    "preserve_exact_approved_script_wording"
  ];
  for(const safeguard of safeguards){
    const directory=makeFixture();
    try{
      const path=join(directory,"content/review/stage-one-listening-recording-manifest.json");
      const manifest=JSON.parse(readFileSync(path,"utf8"));
      manifest.release_policy[safeguard]=false;
      writeFileSync(path,JSON.stringify(manifest,null,2)+"\n");
      const result=runValidator(directory);
      assert.notEqual(result.status,0,`validator accepted disabled safeguard ${safeguard}`);
      assert.match(result.stderr,new RegExp(`release policy ${safeguard} must remain enabled`));
    }finally{rmSync(directory,{recursive:true,force:true});}
  }
});

test("review validator rejects completed QA checks on a slot blocked before script approval",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.checks.pronunciation_checked="passed";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/must keep every audio QA check pending until script approval/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects QA reviewer metadata on a slot blocked before script approval",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.qa_reviewer="test reviewer";
      slot.qa_reviewed_at="2026-12-29T10:00:00Z";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/must not contain recording or QA evidence before script approval/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects QA outcomes before QA starts",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.checks.pronunciation_checked="passed";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/must keep all QA checks pending until QA starts/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects requested QA changes without matching recording status",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.status="recorded_pending_qa";
      slot.audio_file="recordings/test.wav";
      slot.checksum_sha256="c".repeat(64);
      slot.duration_ms=1100;
      slot.recorded_by="test operator";
      slot.recorded_at="2026-12-29T10:00:00Z";
      slot.qa_status="changes_requested";
      slot.qa_reviewer="test reviewer";
      slot.qa_reviewed_at="2026-12-29T10:05:00Z";
      slot.checks.pronunciation_checked="failed";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/cannot record requested QA changes while its recording status is recorded_pending_qa/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects recording provenance without an audio file",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.checksum_sha256="b".repeat(64);
      slot.duration_ms=950;
      slot.recorded_by="test operator";
      slot.recorded_at="2026-12-29T10:00:00Z";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/contains recording provenance without an audio file/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects QA reviewer metadata before QA starts",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.qa_reviewer="test reviewer";
      slot.qa_reviewed_at="2026-12-29T10:00:00Z";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/must not contain QA reviewer metadata before QA starts/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects recording provenance on a slot blocked before script approval",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.audio_file="recordings/premature.wav";
      slot.checksum_sha256="a".repeat(64);
      slot.duration_ms=1200;
      slot.recorded_by="test operator";
      slot.recorded_at="2026-12-29T10:00:00Z";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/must not contain recording or QA evidence before script approval/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator rejects an audio QA approval without real recording and reviewer evidence",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.status="qa_approved";
      slot.qa_status="approved";
      for(const key of Object.keys(slot.checks))slot.checks[key]="passed";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/missing real recording or QA evidence/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("review validator reports malformed recording provenance instead of crashing",()=>{
  const directory=makeFixture();
  try{
    editFirstRecordingSlot(directory,slot=>{
      slot.status="recorded_pending_qa";
      slot.audio_file="recordings/stage-one.wav";
      slot.checksum_sha256="a".repeat(64);
      slot.duration_ms=1200;
      slot.recorded_by=42;
      slot.recorded_at="2027-01-01T00:00:00.000Z";
    });
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/missing recording provenance/);
    assert.doesNotMatch(result.stderr,/TypeError/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});

test("review validator requires a review record for every enrichment entry",()=>{
  const directory=makeFixture();
  try{
    const path=join(directory,"content/review/stage-one-review-register.json");
    const register=JSON.parse(readFileSync(path,"utf8"));
    assert.equal(register.enrichment_reviews.length,52);
    register.enrichment_reviews.pop();
    register.summary.enrichment_entry_count=45;
    writeFileSync(path,JSON.stringify(register,null,2)+"\n");
    const result=runValidator(directory);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/Enrichment review count 51 does not match enrichment entry count 52/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});
