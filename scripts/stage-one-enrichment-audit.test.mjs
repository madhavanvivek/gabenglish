import test from "node:test";
import assert from "node:assert/strict";
import { summarizeEnrichmentOverlaps } from "./stage-one-enrichment-audit.mjs";

test("reports repeated lesson entries across batches without choosing a winner", () => {
  const report = summarizeEnrichmentOverlaps([
    { fileName: "batch-02.json", lessons: [{ lesson_id: "lesson-b" }, { lesson_id: "lesson-a", independent_practice: { task_type: "roleplay", learner_instruction_en: "Ask three questions." }, spaced_review: { context: "At a shop." } }] },
    { fileName: "batch-01.json", lessons: [{ lesson_id: "lesson-a", independent_practice: { task_type: "question_drill", learner_instruction_en: "Ask two questions." }, spaced_review: { context: "At a café." } }] },
  ]);

  assert.equal(report.batchCount, 2);
  assert.equal(report.entryCount, 3);
  assert.equal(report.uniqueLessonCount, 2);
  assert.equal(report.overlapLessonCount, 1);
  assert.deepEqual(report.overlaps[0], {
    lessonId: "lesson-a",
    occurrenceCount: 2,
    batchCount: 2,
    entries: [
      { fileName: "batch-01.json", entryIndex: 0, taskType: "question_drill", learnerInstruction: "Ask two questions.", spacedContext: "At a café." },
      { fileName: "batch-02.json", entryIndex: 1, taskType: "roleplay", learnerInstruction: "Ask three questions.", spacedContext: "At a shop." },
    ],
    resolution: "editorial_decision_required",
  });
  assert.match(report.policy, /Do not merge, overwrite, import, or select/);
});

test("reports repeated entries within one batch rather than silently deduplicating", () => {
  const report = summarizeEnrichmentOverlaps([
    { fileName: "batch-01.json", lessons: [{ lesson_id: "lesson-a" }, { lesson_id: "lesson-a" }] },
  ]);

  assert.equal(report.overlapLessonCount, 1);
  assert.equal(report.overlaps[0].batchCount, 1);
  assert.equal(report.overlaps[0].occurrenceCount, 2);
});

test("reports malformed enrichment entries separately", () => {
  const report = summarizeEnrichmentOverlaps([
    { fileName: "batch-01.json", lessons: [{ lesson_id: "lesson-a" }, null, {}, { lesson_id: " " }] },
    { fileName: "batch-02.json", lessons: null },
  ]);

  assert.equal(report.invalidEntryCount, 4);
  assert.equal(report.invalidEntries[0].entryIndex, 1);
  assert.match(report.invalidEntries[3].reason, /array/);
});

test("reports malformed batch documents and missing filenames without throwing", () => {
  const report = summarizeEnrichmentOverlaps([
    null,
    { lessons: [{ lesson_id: "lesson-a" }] },
    { fileName: "batch-03.json", lessons: [{ lesson_id: "lesson-a" }] },
  ]);

  assert.equal(report.batchCount, 3);
  assert.equal(report.entryCount, 2);
  assert.equal(report.uniqueLessonCount, 1);
  assert.equal(report.overlapLessonCount, 1);
  assert.equal(report.invalidEntryCount, 2);
  assert.equal(report.invalidEntries[0].reason, "document must be an object");
  assert.equal(report.invalidEntries[1].reason, "fileName must be a non-empty string");
  assert.equal(report.overlaps[0].batchCount, 2);
});

test("produces the same ordered overlap report when named batches arrive in a different order", () => {
  const batches = [
    { fileName: "batch-02.json", lessons: [{ lesson_id: "lesson-z" }, { lesson_id: "lesson-a" }] },
    { fileName: "batch-01.json", lessons: [{ lesson_id: "lesson-a" }] },
  ];

  assert.deepEqual(
    summarizeEnrichmentOverlaps(batches),
    summarizeEnrichmentOverlaps([...batches].reverse()),
  );
});

test("treats a non-array document collection as an empty report", () => {
  const report = summarizeEnrichmentOverlaps(null);

  assert.equal(report.batchCount, 0);
  assert.equal(report.entryCount, 0);
  assert.equal(report.uniqueLessonCount, 0);
  assert.equal(report.overlapLessonCount, 0);
  assert.equal(report.invalidEntryCount, 0);
  assert.deepEqual(report.overlaps, []);
  assert.deepEqual(report.invalidEntries, []);
});

test("preserves a malformed JSON diagnostic from the audit CLI", () => {
  const report = summarizeEnrichmentOverlaps([
    {
      fileName: "stage-one-enrichment-batch-07.json",
      lessons: null,
      parseError: "Unexpected end of JSON input",
    },
  ]);

  assert.equal(report.invalidEntryCount, 1);
  assert.deepEqual(report.invalidEntries, [{
    fileName: "stage-one-enrichment-batch-07.json",
    reason: "invalid JSON: Unexpected end of JSON input",
  }]);
});
