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
  const malformed={
   one:null,
   two:{response:"I am ready.",is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00Z"},
   three:[null,{is_correct:"true"},{is_correct:1}],
  } as unknown as Record<string,Array<{is_correct:boolean}>>;
  expect(getLessonExerciseSequence(["one","two","three","four"],malformed,{})).toEqual({completedIds:[],activeId:"one"});
 });
 it("does not unlock from malformed local completion records",()=>{
  const malformed={
   one:null,
   two:"complete",
   three:{correct:"true"},
   four:{correct:1},
  } as unknown as Record<string,{correct:boolean}>;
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

 it("does not unlock from a correct flag with an invalid timestamp or feedback category",()=>{
  const malformed={one:[
   {response:"I am ready.",is_correct:true,feedback:null,attempted_at:"not-a-date"},
   {response:"I am ready.",is_correct:true,feedback:null,feedback_category:"unknown",attempted_at:"2026-12-01T10:00:00Z"},
  ]} as unknown as Record<string,Array<{is_correct:boolean}>>;
  expect(getLessonExerciseSequence(["one","two"],malformed,{})).toEqual({completedIds:[],activeId:"one"});
 });

 it("does not unlock from a partial record that contains only a correct flag",()=>{
  const incomplete={one:[{is_correct:true}]} as unknown as Record<string,Array<{is_correct:boolean}>>;
  expect(getLessonExerciseSequence(["one","two"],incomplete,{})).toEqual({completedIds:[],activeId:"one"});
 });
 it("keeps the Stage 1 quick check as the final gate and restores completion from saved history",()=>{
  const exerciseIds=[...Array.from({length:96},(_,index)=>"guided-"+index),...Array.from({length:32},(_,index)=>"lesson-"+index+"-quick-check")];
  expect(exerciseIds).toHaveLength(128);
  const savedHistory=Object.fromEntries(exerciseIds.slice(0,127).map(id=>[id,[{response:"correct answer",is_correct:true,feedback:null,attempted_at:"2026-12-18T10:00:00Z"}]]));
  const quickCheckId=exerciseIds[127];
  expect(quickCheckId).toBe("lesson-31-quick-check");
  expect(getLessonExerciseSequence(exerciseIds,savedHistory,{})).toEqual({completedIds:exerciseIds.slice(0,127),activeId:quickCheckId});
  const afterQuickCheck={...savedHistory,[quickCheckId]:[{response:"correct answer",is_correct:true,feedback:null,attempted_at:"2026-12-18T10:01:00Z"}]};
  expect(getLessonExerciseSequence(exerciseIds,afterQuickCheck,{})).toEqual({completedIds:exerciseIds,activeId:null});
 });


});


describe("safe exercise attempt history",()=>{
 it("filters malformed records before they reach lesson history UI",()=>{
  const value=[
   {response:"I am ready.",is_correct:true,feedback:"Good",feedback_category:"grammar",attempted_at:"2026-12-01T10:00:00Z"},
   {response:"I am ready.",is_correct:true,feedback:"Good",feedback_category:"unknown",attempted_at:"2026-12-01T10:00:00Z"},
   null,
   {response:42,is_correct:true,feedback:null,attempted_at:"2026-12-01T10:00:00Z"},
   {response:"hello",is_correct:"true",feedback:null,attempted_at:"2026-12-01T10:00:00Z"},
   {response:"hello",is_correct:false,feedback:null,attempted_at:"not-a-date"},
   {response:"hello",is_correct:false,feedback:7,attempted_at:"2026-12-01T10:00:00Z"}
  ];
  expect(getSafeExerciseAttempts(value)).toEqual([value[0]]);
 });
 it("rejects impossible calendar dates and timestamps without an explicit timezone",()=>{
  const invalid=[
   "2026-02-30T12:00:00Z",
   "2025-02-29T12:00:00Z",
   "2024-04-31T12:00:00Z",
   "2026-12-14T12:00:00",
   "2026-12-14",
   "2026-12-14T24:00:00Z",
   "2026-12-14T12:00:00+14:01",
  ];
  for(const attempted_at of invalid){
   expect(getSafeExerciseAttempts([{response:"hello",is_correct:true,feedback:null,attempted_at}])).toEqual([]);
  }
 });
 it("accepts valid leap-day timestamps with UTC and numeric offsets",()=>{
  for(const attempted_at of ["2024-02-29T12:00:00Z","2024-02-29T12:00:00.123+05:30","2026-12-14T12:00:00-14:00"]){
   expect(getSafeExerciseAttempts([{response:"hello",is_correct:true,feedback:null,attempted_at}])).toHaveLength(1);
  }
 });
 it("rejects malformed and out-of-range numeric timezone offsets",()=>{
  for(const attempted_at of ["2026-12-14T12:00:00+15:00","2026-12-14T12:00:00-14:01","2026-12-14T12:00:00+05:60"]){
   expect(getSafeExerciseAttempts([{response:"hello",is_correct:true,feedback:null,attempted_at}])).toEqual([]);
  }
 });

 it("rejects blank learner responses even when marked correct",()=>{
  for(const response of ["","   ","\\n\\t"]){
   expect(getSafeExerciseAttempts([{response,is_correct:true,feedback:null,attempted_at:"2026-12-14T12:00:00Z"}])).toEqual([]);
  }
 });
 it("returns an empty list for absent or malformed history containers",()=>{
  expect(getSafeExerciseAttempts(null)).toEqual([]);
  expect(getSafeExerciseAttempts({response:"not-an-array"})).toEqual([]);
 });
});
