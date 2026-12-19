import test from "node:test";
import assert from "node:assert/strict";
import {validateListeningScriptQuality} from "./listening-script-quality.mjs";

const validScript = () => ({
  turns: [
    {speaker:"Learner",text:"Could you help me?"},
    {speaker:"Staff",text:"Of course. What do you need?"},
  ],
  checks: [{
    id:"request",
    choices:[
      {id:"a",label:"A timetable"},
      {id:"b",label:"A ticket"},
      {id:"c",label:"A map"},
    ],
    correct_option_id:"b",
  }],
});

test("listening quality accepts two-speaker dialogue with distinct choices and a valid key",()=>{
  assert.deepEqual(validateListeningScriptQuality(validScript()),[]);
});

test("listening quality rejects a script with only one distinct speaker",()=>{
  const script=validScript();
  script.turns[1].speaker="Learner";
  assert.match(validateListeningScriptQuality(script).join("\n"),/at least two distinct speakers/);
});

test("listening quality rejects duplicate labels after whitespace and case normalization",()=>{
  const script=validScript();
  script.checks[0].choices[2].label="  a   TICKET ";
  assert.match(validateListeningScriptQuality(script).join("\n"),/answer choice labels must be distinct/);
});

test("listening quality rejects an answer key that does not reference an option",()=>{
  const script=validScript();
  script.checks[0].correct_option_id="missing";
  assert.match(validateListeningScriptQuality(script).join("\n"),/correct_option_id must reference an existing choice/);
});

test("listening quality detects visually equivalent full-width answer labels",()=>{
  const script=validScript();
  script.checks[0].choices[2].label="Ａ　ＴＩＣＫＥＴ";
  assert.match(validateListeningScriptQuality(script).join("\n"),/answer choice labels must be distinct/);
});

test("listening quality rejects duplicate choice IDs even when labels differ",()=>{
  const script=validScript();
  script.checks[0].choices[2].id="b";
  assert.match(validateListeningScriptQuality(script).join("\n"),/answer choice IDs must be distinct/);
});

test("listening quality rejects blank choice IDs and labels",()=>{
  const script=validScript();
  script.checks[0].choices[2].id="  ";
  script.checks[0].choices[2].label="  ";
  const errors=validateListeningScriptQuality(script).join("\n");
  assert.match(errors,/choice id must be a non-empty string/);
  assert.match(errors,/answer choice label must be a non-empty string/);
});

test("listening quality normalizes Unicode speaker labels before counting speakers",()=>{
  const script=validScript();
  script.turns[1].speaker="ＬＥＡＲＮＥＲ";
  assert.match(validateListeningScriptQuality(script).join("\n"),/at least two distinct speakers/);
});

test("listening quality treats case and surrounding whitespace as the same speaker",()=>{
  const script=validScript();
  script.turns[1].speaker="  learner  ";
  assert.match(validateListeningScriptQuality(script).join("\n"),/at least two distinct speakers/);
});

test("listening quality rejects choice IDs that differ only by surrounding whitespace",()=>{
  const script=validScript();
  script.checks[0].choices[2].id=" b ";
  assert.match(validateListeningScriptQuality(script).join("\n"),/answer choice IDs must be distinct/);
});

test("listening quality rejects a correct-option key padded with whitespace",()=>{
  const script=validScript();
  script.checks[0].correct_option_id=" b ";
  assert.match(validateListeningScriptQuality(script).join("\\n"),/correct_option_id must reference an existing choice/);
});

test("listening quality rejects choice IDs that are not lowercase machine-readable identifiers",()=>{
  const script=validScript();
  script.checks[0].choices[2].id="choice C";
  const errors=validateListeningScriptQuality(script).join("\\n");
  assert.match(errors,/choice id must be lowercase machine-readable text/);
});

test("listening quality rejects a single choice ID padded with whitespace",()=>{
  const script=validScript();
  script.checks[0].choices[0].id=" a ";
  const errors=validateListeningScriptQuality(script).join("\\n");
  assert.match(errors,/choice id must not contain surrounding whitespace/);
});
