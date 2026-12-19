/**
 * Build a deterministic, read-only report of lesson IDs reused across
 * authoring-only Stage 1 enrichment batches. This never chooses a winner.
 */
export function summarizeEnrichmentOverlaps(documents) {
  const occurrences = new Map();
  const invalidEntries = [];

  for (const document of [...documents].sort((a, b) => a.fileName.localeCompare(b.fileName))) {
    if (!Array.isArray(document.lessons)) {
      invalidEntries.push({ fileName: document.fileName, reason: "lessons must be an array" });
      continue;
    }

    document.lessons.forEach((lesson, index) => {
      const lessonId = lesson?.lesson_id;
      if (typeof lessonId !== "string" || !lessonId.trim()) {
        invalidEntries.push({
          fileName: document.fileName,
          entryIndex: index,
          reason: "lesson_id must be a non-empty string",
        });
        return;
      }

      const entries = occurrences.get(lessonId) ?? [];
      entries.push({\n        fileName: document.fileName,\n        entryIndex: index,\n        taskType: lesson.independent_practice?.task_type ?? null,\n        learnerInstruction: lesson.independent_practice?.learner_instruction_en ?? null,\n        spacedContext: lesson.spaced_review?.context ?? null,\n      });
      occurrences.set(lessonId, entries);
    });
  }

  const overlaps = [...occurrences.entries()]
    .filter(([, entries]) => entries.length > 1)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([lessonId, entries]) => ({
      lessonId,
      occurrenceCount: entries.length,
      batchCount: new Set(entries.map(entry => entry.fileName)).size,
      entries,
      resolution: "editorial_decision_required",
    }));

  return {
    batchCount: documents.length,
    entryCount: [...occurrences.values()].reduce((total, entries) => total + entries.length, 0),
    uniqueLessonCount: occurrences.size,
    overlapLessonCount: overlaps.length,
    invalidEntryCount: invalidEntries.length,
    overlaps,
    invalidEntries,
    policy: "Report only. Do not merge, overwrite, import, or select a preferred entry automatically.",
  };
}
