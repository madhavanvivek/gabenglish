import test from "node:test";
import assert from "node:assert/strict";
import {isIsoTimestamp} from "./iso-timestamp.mjs";

test("accepts valid UTC and offset ISO-8601 timestamps",()=>{
 assert.equal(isIsoTimestamp("2026-12-12T12:38:25Z"),true);
 assert.equal(isIsoTimestamp("2024-02-29T23:59:59.123+05:30"),true);
 assert.equal(isIsoTimestamp("2026-01-01T00:00:00-04:00"),true);
 assert.equal(isIsoTimestamp("2026-01-01T00:00:00+14:00"),true);
 assert.equal(isIsoTimestamp("2026-01-01T00:00:00-14:00"),true);
});

test("rejects impossible calendar dates and invalid leap days",()=>{
 assert.equal(isIsoTimestamp("2026-02-30T12:00:00Z"),false);
 assert.equal(isIsoTimestamp("2025-02-29T12:00:00Z"),false);
 assert.equal(isIsoTimestamp("2024-02-29T12:00:00Z"),true);
 assert.equal(isIsoTimestamp("2026-13-01T12:00:00Z"),false);
});

test("rejects loose or incomplete timestamp strings",()=>{
 for(const value of ["2026-12-12","2026-12-12 12:38:25Z","December 12, 2026","2026-12-12T12:38:25","2026-12-12T24:00:00Z","2026-12-12T12:60:00Z","2026-12-12T12:38:60Z","2026-12-12T12:38:25+25:00","2026-12-12T12:38:25+14:01","2026-12-12T12:38:25-15:00"]){
  assert.equal(isIsoTimestamp(value),false,value);
 }
});
