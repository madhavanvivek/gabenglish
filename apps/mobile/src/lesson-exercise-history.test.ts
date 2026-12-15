import {describe,expect,it} from "vitest";
import {createExerciseHistorySnapshot,createRevisionHistorySnapshot} from "./lesson-exercise-history.js";

describe("createExerciseHistorySnapshot",()=>{
 it("keeps only the exercises fetched successfully in the latest batch",()=>{
  const snapshot=createExerciseHistorySnapshot([
   {exerciseId:"greeting",attempts:[{response:"Hello"}]},
   {exerciseId:"introduction",attempts:null},
   {exerciseId:"farewell",attempts:[]}
  ]);
  expect(snapshot).toEqual({
   greeting:[{response:"Hello"}],
   farewell:[]
  });
  expect(snapshot).not.toHaveProperty("introduction");
 });
 it("returns an empty snapshot when no exercise history is available",()=>{
  expect(createExerciseHistorySnapshot([])).toEqual({});
 });
 it("preserves a successful empty history as an explicit entry",()=>{
  expect(createExerciseHistorySnapshot([{exerciseId:"greeting",attempts:[]}])).toEqual({greeting:[]});
 });
});

describe("createRevisionHistorySnapshot",()=>{
 it("uses the latest successful attempt list",()=>{
  expect(createRevisionHistorySnapshot([{response:"Hello"}])).toEqual([{response:"Hello"}]);
 });
 it("clears the visible snapshot when a refresh fails",()=>{
  expect(createRevisionHistorySnapshot(null)).toEqual([]);
 });
 it("preserves a successfully fetched empty history",()=>{
  expect(createRevisionHistorySnapshot([])).toEqual([]);
 });
});
