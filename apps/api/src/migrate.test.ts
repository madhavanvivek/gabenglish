import {describe,expect,it} from "vitest";
import {assertUniqueMigrationSequences} from "./migrate.js";

describe("database migration filename ordering",()=>{
 it("accepts distinct numeric migration sequences",()=>{
  expect(()=>assertUniqueMigrationSequences([
   "0001_initial.sql",
   "0002_auth.sql",
   "0030_activity.sql",
   "0031_assessment.sql",
   "0032_vocabulary.sql"
  ])).not.toThrow();
 });
 it("rejects duplicate sequence numbers even when filenames differ",()=>{
  expect(()=>assertUniqueMigrationSequences([
   "0030_activity.sql",
   "0030_vocabulary.sql"
  ])).toThrow(/Duplicate migration sequence 0030/);
 });
 it("rejects filenames without a numeric sequence prefix",()=>{
  expect(()=>assertUniqueMigrationSequences(["activity.sql"])).toThrow(/numeric sequence/);
 });
});
