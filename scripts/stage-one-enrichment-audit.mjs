/**
 * Build a deterministic, read-only report of lesson IDs reused across
 * authoring-only Stage 1 enrichment batches. This never chooses a winner.
 */
export function summarizeEnrichmentOverlaps(documents) {
  const sourceDocuments = Array.isArray(documents) ? documents : [];
  const occurrences = new Map();
  const invalidEntries = [];

  const orderedDocuments = sourceDocuments
    .map((document, documentIndex) => ({ document, documentIndex }))
    .sort((a, b) => {
      const aName = typeof a.document?.fileName === "string" ? a.document.fileName : "";
      const bName = typeof b.document?.fileName === "string" ? b.document.fileName : "";
      return aName.localeCompare(bName) || a.documentIndex - b.documentIndex;
    });

  for (const { document, documentIndex } of orderedDocuments) {
    const fileName = typeof document?.fileName === "string" && document.fileName.trim()
      ? document.fileName
      : `<document:${documentIndex}>`;

    if (!document || typeof document !== "object" || Array.isArray(document)) {
      invalidEntries.push({ fileName, reason: "document must be an object" });
      continue;
    }
    if (typeof document.fileName !== "string" || !document.fileName.trim()) {
      invalidEntries.push({ fileName, reason: "fileName must be a non-empty string" });
    }
    if (typeof document.parseError === "string" && document.parseError.trim()) {
      invalidEntries.push({ fileName, reason: `invalid JSON: ${document.parseError}` });
      continue;
    }
    if (!Array.isArray(document.lessons)) {
      invalidEntries.push({ fileName, reason: "lessons must be an array" });
      continue;
    }

    document.lessons.forEach((lesson, index) => {
      const lessonId = lesson?.lesson_id;
      if (typeof lessonId !== "string" || !lessonId.trim()) {
        invalidEntries.push({
          fileName,
          entryIndex: index,
          reason: "lesson_id must be a non-empty string",
        });
        return;
      }

      const entries = occurrences.get(lessonId) ?? [];
      entries.push({
        fileName,
        entryIndex: index,
        taskType: lesson?.independent_practice?.task_type ?? null,
        learnerInstruction: lesson?.independent_practice?.learner_instruction_en ?? null,
        spacedContext: lesson?.spaced_review?.context ?? null,
      });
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
    batchCount: sourceDocuments.length,
    entryCount: [...occurrences.values()].reduce((total, entries) => total + entries.length, 0),
    uniqueLessonCount: occurrences.size,
    overlapLessonCount: overlaps.length,
    invalidEntryCount: invalidEntries.length,
    overlaps,
    invalidEntries,
    policy: "Report only. Do not merge, overwrite, import, or select a preferred entry automatically.",
  };
}
