import {describe,expect,it} from "vitest";
import {parseExerciseAttemptHistoryQuery} from "./exercise-attempt-history.js";

describe("exercise attempt history query",()=>{
 it("uses a bounded default query",()=>{
  expect(parseExerciseAttemptHistoryQuery({})).toEqual({ok:true,value:{limit:20,exerciseId:null}});
 });
 it("accepts a valid limit and exercise filter",()=>{
  expect(parseExerciseAttemptHistoryQuery({limit:"50",exercise_id:"unit_2-question-4"})).toEqual({
   ok:true,value:{limit:50,exerciseId:"unit_2-question-4"},
  });
 });
 it("rejects limits outside the supported range",()=>{
  for(const limit of ["0","51","-1","1.5","1e2","abc"]){
   expect(parseExerciseAttemptHistoryQuery({limit}).ok).toBe(false);
  }
 });
 it("rejects repeated or non-string query values",()=>{
  expect(parseExerciseAttemptHistoryQuery({limit:["10","20"]}).ok).toBe(false);
  expect(parseExerciseAttemptHistoryQuery({exercise_id:["one","two"]}).ok).toBe(false);
 });
 it("rejects unknown filters and malformed exercise IDs",()=>{
  expect(parseExerciseAttemptHistoryQuery({offset:"10"}).ok).toBe(false);
  expect(parseExerciseAttemptHistoryQuery({exercise_id:"bad id"}).ok).toBe(false);
  expect(parseExerciseAttemptHistoryQuery(null).ok).toBe(false);
 });
});
