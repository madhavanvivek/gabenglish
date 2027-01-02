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
 it("does not advance after an incorrect current-session result",()=>{
  expect(getLessonExerciseSequence(["one","two"],{}, {one:{correct:false}})).toEqual({completedIds:[],activeId:"one"});
 });
 it("handles a lesson with no exercises",()=>{
  expect(getLessonExerciseSequence([],{},{})).toEqual({completedIds:[],activeId:null});
 });
 it("returns no active exercise when all exercises are complete",()=>{
  expect(getLessonExerciseSequence(["one","two"],{one:[{is_correct:true}]},{two:{correct:true}})).toEqual({completedIds:["one","two"],activeId:null});
 });
});
