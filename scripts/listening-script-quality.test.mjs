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
  assert.match(validateListeningScriptQuality(script).join("\\n"),/at least two distinct speakers/);
});

test("listening quality rejects duplicate labels after whitespace and case normalization",()=>{
  const script=validScript();
  script.checks[0].choices[2].label="  a   TICKET ";
  assert.match(validateListeningScriptQuality(script).join("\\n"),/answer choice labels must be distinct/);
});

test("listening quality rejects an answer key that does not reference an option",()=>{
  const script=validScript();
  script.checks[0].correct_option_id="missing";
  assert.match(validateListeningScriptQuality(script).join("\\n"),/correct_option_id must reference an existing choice/);
});

test("listening quality detects visually equivalent full-width answer labels",()=>{
  const script=validScript();
  script.checks[0].choices[2].label="Ａ　ＴＩＣＫＥＴ";
  assert.match(validateListeningScriptQuality(script).join("\\n"),/answer choice labels must be distinct/);
});
