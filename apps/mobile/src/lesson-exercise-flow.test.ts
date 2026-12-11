import {describe,expect,it} from "vitest";
import {getLessonExerciseSequence} from "./lesson-exercise-flow.js";

describe("lesson exercise sequence",()=>{
 it("starts with the first exercise",()=>{
  expect(getLessonExerciseSequence(["one","two"],{},{})).toEqual({completedIds:[],activeId:"one"});
 });
 it("does not unlock the next exercise after an incorrect attempt",()=>{
  expect(getLessonExerciseSequence(["one","two"],{one:[{is_correct:false}]},{})).toEqual({completedIds:[],activeId:"one"});
 });
 it("unlocks the next exercise after a correct server attempt",()=>{
  expect(getLessonExerciseSequence(["one","two"],{one:[{is_correct:false},{is_correct:true}]},{})).toEqual({completedIds:["one"],activeId:"two"});
 });
 it("advances immediately after a correct current-session result",()=>{
  expect(getLessonExerciseSequence(["one","two"],{}, {one:{correct:true}})).toEqual({completedIds:["one"],activeId:"two"});
 });
 it("keeps a previously completed exercise complete when a later revision attempt is incorrect",()=>{
  expect(getLessonExerciseSequence(["one","two"],{one:[{is_correct:true},{is_correct:false}]},{one:{correct:false}})).toEqual({completedIds:["one"],activeId:"two"});
 });
 it("returns no active exercise when all exercises are complete",()=>{
  expect(getLessonExerciseSequence(["one","two"],{one:[{is_correct:true}]},{two:{correct:true}})).toEqual({completedIds:["one","two"],activeId:null});
 });
 it("does not treat malformed truthy completion flags as correct attempts",()=>{
  const malformed={one:[{is_correct:"true"}]} as unknown as Record<string,Array<{is_correct:boolean}>>;
  expect(getLessonExerciseSequence(["one","two"],malformed,{})).toEqual({completedIds:[],activeId:"one"});
 });
 it("requires a literal true flag even when the server returns a non-boolean value",()=>{
  const malformed={one:[{is_correct:1}]} as unknown as Record<string,Array<{is_correct:boolean}>>;
  expect(getLessonExerciseSequence(["one","two"],malformed,{})).toEqual({completedIds:[],activeId:"one"});
 });

});
