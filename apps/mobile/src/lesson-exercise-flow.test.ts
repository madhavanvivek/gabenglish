import {describe,expect,it} from "vitest";
import {getLessonExerciseSequence,getSafeExerciseAttempts} from "./lesson-exercise-flow.js";

describe("lesson exercise sequence",()=>{
 it("starts with the first exercise",()=>{
  expect(getLessonExerciseSequence(["one","two"],{},{})).toEqual({completedIds:[],activeId:"one"});
 });
 it("does not unlock the next exercise after an incorrect attempt",()=>{
  expect(getLessonExerciseSequence(["one","two"],{one:[{response:"Try again",is_correct:false,feedback:null,attempted_at:"2026-12-01T10:00:00Z"}]},{})).toEqual({completedIds:[],activeId:"one"});
 });
 it("unlocks the next exercise after a correct server attempt",()=>{
  expect(getLessonExerciseSequence(["one","two"],{one:[{response:"Try again",is_correct:false,feedback:null,attempted_at:"2026-12-01T10:00:00Z"},{response:"I am ready.",is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00Z"}]},{})).toEqual({completedIds:["one"],activeId:"two"});
 });
 it("advances immediately after a correct current-session result",()=>{
  expect(getLessonExerciseSequence(["one","two"],{}, {one:{correct:true}})).toEqual({completedIds:["one"],activeId:"two"});
 });
 it("keeps a previously completed exercise complete when a later revision attempt is incorrect",()=>{
  expect(getLessonExerciseSequence(["one","two"],{one:[{response:"I am ready.",is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00Z"},{response:"Try again",is_correct:false,feedback:null,attempted_at:"2026-12-01T10:00:00Z"}]},{one:{correct:false}})).toEqual({completedIds:["one"],activeId:"two"});
 });
 it("returns no active exercise when all exercises are complete",()=>{
  expect(getLessonExerciseSequence(["one","two"],{one:[{response:"I am ready.",is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00Z"}]},{two:{correct:true}})).toEqual({completedIds:["one","two"],activeId:null});
 });
 it("does not treat malformed truthy completion flags as correct attempts",()=>{
  const malformed={one:[{is_correct:"true"}]} as unknown as Record<string,Array<{is_correct:boolean}>>;
  expect(getLessonExerciseSequence(["one","two"],malformed,{})).toEqual({completedIds:[],activeId:"one"});
 });
 it("requires a literal true flag even when the server returns a non-boolean value",()=>{
  const malformed={one:[{is_correct:1}]} as unknown as Record<string,Array<{is_correct:boolean}>>;
  expect(getLessonExerciseSequence(["one","two"],malformed,{})).toEqual({completedIds:[],activeId:"one"});
 });
 it("ignores malformed attempt-history containers and null entries",()=>{
  const malformed={one:null,two:{response:"I am ready.",is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00Z"},three:[null,{is_correct:"true"},{is_correct:1}]} as unknown as Record<string,Array<{is_correct:boolean}>>;
  expect(getLessonExerciseSequence(["one","two","three","four"],malformed,{})).toEqual({completedIds:[],activeId:"one"});
 });
 it("does not unlock from malformed local completion records",()=>{
  const malformed={one:null,two:"complete",three:{correct:"true"},four:{correct:1}} as unknown as Record<string,{correct:boolean}>;
  expect(getLessonExerciseSequence(["one","two","three","four","five"],{},malformed)).toEqual({completedIds:[],activeId:"one"});
 });
 it("still recognizes a verified attempt alongside malformed historical entries",()=>{
  const mixed={one:[null,{response:"Try again",is_correct:false,feedback:null,attempted_at:"2026-12-01T10:00:00Z"},{response:"I am ready.",is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00Z"}]} as unknown as Record<string,Array<{is_correct:boolean}>>;
  expect(getLessonExerciseSequence(["one","two"],mixed,{})).toEqual({completedIds:["one"],activeId:"two"});
 });
 it("keeps progression stable when progress maps are missing at runtime",()=>{
  expect(getLessonExerciseSequence(["one","two"],null as unknown as Record<string,Array<{is_correct:boolean}>>,{})).toEqual({completedIds:[],activeId:"one"});
  expect(getLessonExerciseSequence(["one","two"],{},undefined as unknown as Record<string,{correct:boolean}>)).toEqual({completedIds:[],activeId:"one"});
  expect(getLessonExerciseSequence(["one","two"],null as unknown as Record<string,Array<{is_correct:boolean}>>,null as unknown as Record<string,{correct:boolean}>)).toEqual({completedIds:[],activeId:"one"});
 });
 it("does not unlock from a partial record that contains only a correct flag",()=>{
  const incomplete={one:[{is_correct:true}]} as unknown as Record<string,Array<{is_correct:boolean}>>;
  expect(getLessonExerciseSequence(["one","two"],incomplete,{})).toEqual({completedIds:[],activeId:"one"});
 });
});

describe("safe exercise attempt history",()=>{
 it("filters malformed records before they reach lesson history UI",()=>{
  const value=[
   {response:"I am ready.",is_correct:true,feedback:"Good",feedback_category:"grammar",attempted_at:"2026-12-01T10:00:00Z"},
   {response:"I am ready.",is_correct:true,feedback:"Good",feedback_category:"unknown",attempted_at:"2026-12-01T10:00:00Z"},
   null,{response:42,is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00Z"},
   {response:"hello",is_correct:"true",feedback:null,attempted_at:"2026-12-01T10:00:00Z"},
   {response:"hello",is_correct:false,feedback:null,attempted_at:"not-a-date"},
   {response:"hello",is_correct:false,feedback:7,attempted_at:"2026-12-01T10:00:00Z"}
  ];
  expect(getSafeExerciseAttempts(value)).toEqual([value[0]]);
 });
 it("rejects impossible calendar dates and timestamps without an explicit timezone",()=>{
  const invalid=["2026-02-30T12:00:00Z","2025-02-29T12:00:00Z","2024-04-31T12:00:00Z","2026-12-14T12:00:00","2026-12-14","2026-12-14T24:00:00Z","2026-12-14T12:00:00+14:01"];
  for(const attempted_at of invalid)expect(getSafeExerciseAttempts([{response:"hello",is_correct:true,feedback:null,attempted_at}])).toEqual([]);
 });
 it("accepts valid leap-day timestamps with UTC and numeric offsets",()=>{
  for(const attempted_at of ["2024-02-29T12:00:00Z","2024-02-29T12:00:00.123+05:30"])expect(getSafeExerciseAttempts([{response:"hello",is_correct:true,feedback:null,attempted_at}])).toHaveLength(1);
 });
 it("returns an empty list for absent or malformed history containers",()=>{
  expect(getSafeExerciseAttempts(null)).toEqual([]);
  expect(getSafeExerciseAttempts({response:"not-an-array"})).toEqual([]);
 });
});

describe("exercise progress ownership guards",()=>{
 it("does not unlock from inherited history or local result properties",()=>{
  const validAttempt={response:"I am ready.",is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00Z"};
  const inheritedHistory=Object.create({one:[validAttempt]}) as Record<string,unknown>;
  const inheritedLocalResults=Object.create({one:{correct:true}}) as Record<string,{correct:boolean}>;
  expect(getLessonExerciseSequence(["one","two"],inheritedHistory,inheritedLocalResults)).toEqual({completedIds:[],activeId:"one"});
 });
 it("does not unlock from array-shaped progress containers",()=>{
  const history=[] as unknown as Record<string,unknown>;
  const localResults=[] as unknown as Record<string,{correct:boolean}>;
  (history as unknown as {one:unknown[]}).one=[{response:"I am ready.",is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00Z"}];
  (localResults as unknown as {one:{correct:boolean}}).one={correct:true};
  expect(getLessonExerciseSequence(["one","two"],history,localResults)).toEqual({completedIds:[],activeId:"one"});
 });
 it("still accepts valid own progress properties",()=>{
  const history={one:[{response:"I am ready.",is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00Z"}]};
  const localResults={two:{correct:true}};
  expect(getLessonExerciseSequence(["one","two","three"],history,localResults)).toEqual({completedIds:["one","two"],activeId:"three"});
 });
});

describe("exercise sequence identifier validation",()=>{
 it("ignores blank, non-string and duplicate exercise identifiers",()=>{
  const ids=["one","", "  ","one",null,42,"two"] as unknown as string[];
  expect(getLessonExerciseSequence(ids,{},{})).toEqual({completedIds:[],activeId:"one"});
 });
 it("returns no active exercise for a malformed identifier list",()=>{
  expect(getLessonExerciseSequence(null as unknown as string[],{},{})).toEqual({completedIds:[],activeId:null});
 });
 it("preserves valid exercise order while removing duplicate identifiers",()=>{
  expect(getLessonExerciseSequence(["two","one","two"],{one:[{response:"Ready",is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00Z"}]},{})).toEqual({completedIds:["one"],activeId:"two"});
 });
 it("trims identifier whitespace before deduplication and progress lookup",()=>{
  const attempts=[{response:"Ready",is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00Z"}];
  expect(getLessonExerciseSequence([" one ","one"," two "],{one:attempts},{})).toEqual({completedIds:["one"],activeId:"two"});
 });
 it("does not let whitespace variants create separate completion entries",()=>{
  expect(getLessonExerciseSequence(["one"," one ","one  "],{one:[{response:"Ready",is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00Z"}]},{})).toEqual({completedIds:["one"],activeId:null});
 });
});

describe("safe exercise attempt ordering",()=>{
 it("sorts valid attempts newest first by actual time across timezone offsets",()=>{
  const attempts=[
   {response:"Older",is_correct:false,feedback:null,attempted_at:"2026-12-01T10:00:00Z"},
   {response:"Newest",is_correct:true,feedback:null,attempted_at:"2026-12-01T17:00:00+05:30"},
   {response:"Middle",is_correct:false,feedback:null,attempted_at:"2026-12-01T11:00:00Z"}
  ];
  expect(getSafeExerciseAttempts(attempts).map(item=>item.response)).toEqual(["Newest","Middle","Older"]);
 });
 it("orders sub-millisecond timestamps without collapsing them to JavaScript millisecond precision",()=>{
  const attempts=[
   {response:"Earlier",is_correct:false,feedback:null,attempted_at:"2026-12-01T10:00:00.000100Z"},
   {response:"Later",is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00.000200Z"}
  ];
  expect(getSafeExerciseAttempts(attempts).map(item=>item.response)).toEqual(["Later","Earlier"]);
 });
 it("leaves equal-time attempts stable",()=>{
  const attempts=[
   {response:"First",is_correct:false,feedback:null,attempted_at:"2026-12-01T10:00:00Z"},
   {response:"Second",is_correct:true,feedback:null,attempted_at:"2026-12-01T15:30:00+05:30"}
  ];
  expect(getSafeExerciseAttempts(attempts).map(item=>item.response)).toEqual(["First","Second"]);
 });
});
