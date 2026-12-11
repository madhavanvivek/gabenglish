import test from "node:test";
import assert from "node:assert/strict";
import {isIsoTimestamp} from "./iso-timestamp.mjs";

test("accepts valid ISO timestamps with UTC and numeric offsets", () => {
  assert.equal(isIsoTimestamp("2026-12-11T12:30:45Z"), true);
  assert.equal(isIsoTimestamp("2024-02-29T23:59:59.123+05:30"), true);
  assert.equal(isIsoTimestamp("2000-01-01T00:00:00-04:00"), true);\n  assert.equal(isIsoTimestamp("2026-12-11T23:59:59+23:59"), true);
  assert.equal(isIsoTimestamp("2026-12-11T12:00:00+14:00"), true);
  assert.equal(isIsoTimestamp("2026-12-11T12:00:00-14:00"), true);
});

test("rejects impossible calendar dates instead of accepting Date.parse normalization", () => {
  assert.equal(isIsoTimestamp("2026-02-30T12:00:00Z"), false);
  assert.equal(isIsoTimestamp("2025-02-29T12:00:00Z"), false);
  assert.equal(isIsoTimestamp("2024-04-31T12:00:00Z"), false);
  assert.equal(isIsoTimestamp("2024-13-01T12:00:00Z"), false);
});

test("rejects invalid clock and timezone components", () => {
  assert.equal(isIsoTimestamp("2026-12-11T24:00:00Z"), false);
  assert.equal(isIsoTimestamp("2026-12-11T12:60:00Z"), false);
  assert.equal(isIsoTimestamp("2026-12-11T12:00:60Z"), false);
  assert.equal(isIsoTimestamp("2026-12-11T12:00:00+01:60"), false);
  assert.equal(isIsoTimestamp("2026-12-11T12:00:00+14:01"), false);
  assert.equal(isIsoTimestamp("2026-12-11T12:00:00+15:00"), false);
  assert.equal(isIsoTimestamp("2026-12-11T12:00:00"), false);
  assert.equal(isIsoTimestamp("not-a-date"), false);
  assert.equal(isIsoTimestamp(null), false);
});
