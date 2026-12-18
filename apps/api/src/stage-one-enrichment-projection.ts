export const STAGE_ONE_ENRICHMENT_REVIEW_ROLES = [
  "kerala_malayalam_editor",
  "english_language_editor",
  "learning_designer"
] as const;

type ReviewerRole = typeof STAGE_ONE_ENRICHMENT_REVIEW_ROLES[number];
type ReviewDecision = {
  status?: unknown;
  reviewer?: unknown;
  reviewed_at?: unknown;
};
type EnrichmentReviewRecord = {
  id?: unknown;
  kind?: unknown;
  source?: unknown;
  lesson_id?: unknown;
  status?: unknown;
  decision?: unknown;
  reviewers?: Partial<Record<ReviewerRole, ReviewDecision>>;
};
type EnrichmentReviewRegister = {
  enrichment_reviews?: EnrichmentReviewRecord[];
};
type EnrichmentCommonError = {
  learner_pattern: string;
  correction_en: string;
  explanation_ml: string;
  retry_prompt_ml: string;
};
type EnrichmentLesson = {
  lesson_id: string;
  independent_practice: {
    prompt_ml: string;
    learner_instruction_en: string;
    constraints: string[];
  };
  common_errors: EnrichmentCommonError[];
  spaced_review: {
    prompt_ml: string;
    context: string;
    success_criteria: string[];
  };
};
type EnrichmentBatch = {
  content_id: string;
  status: string;
  lessons: EnrichmentLesson[];
};
export type StageOneEnrichmentSource = {
  sourcePath: string;
  batch: EnrichmentBatch;
};
export type ApprovedStageOneEnrichment = {
  lesson_id: string;
  source_id: string;
  pre_attempt: {
    prompt_ml: string;
    learner_instruction_en: string;
    constraints: string[];
  };
  post_attempt_feedback: EnrichmentCommonError[];
  spaced_review: {
    prompt_ml: string;
    context: string;
    success_criteria: string[];
  };
};

function hasValidReviewerSignoff(reviewers: EnrichmentReviewRecord["reviewers"]): boolean {
  if (!reviewers) return false;
  return STAGE_ONE_ENRICHMENT_REVIEW_ROLES.every(role => {
    const reviewer = reviewers[role];
    return reviewer?.status === "approved" &&
      typeof reviewer.reviewer === "string" && reviewer.reviewer.trim().length > 0 &&
      typeof reviewer.reviewed_at === "string" &&
      Number.isFinite(Date.parse(reviewer.reviewed_at));
  });
}

/**
 * Fail-closed learner projection. Review metadata and authoring-only fields are
 * never copied into the learner payload. Corrections are isolated from the
 * pre-attempt prompt so Gabroo cannot reveal model answers before a response.
 */
export function projectApprovedStageOneEnrichment(
  sources: readonly StageOneEnrichmentSource[],
  register: EnrichmentReviewRegister
): ApprovedStageOneEnrichment[] {
  const reviews = new Map<string, EnrichmentReviewRecord>();
  for (const record of register.enrichment_reviews ?? []) {
    if (typeof record.id === "string") reviews.set(record.id, record);
  }

  const projected: ApprovedStageOneEnrichment[] = [];
  const seenLessons = new Set<string>();
  for (const {sourcePath, batch} of sources) {
    if (!Array.isArray(batch.lessons) || typeof batch.content_id !== "string") continue;
    for (const lesson of batch.lessons) {
      const lessonId = lesson.lesson_id;
      if (typeof lessonId !== "string" || !lessonId || seenLessons.has(lessonId)) continue;
      const sourceId = `${batch.content_id}::${lessonId}`;
      const review = reviews.get(sourceId);
      if (!review || review.kind !== "enrichment" ||
          review.source !== sourcePath || review.lesson_id !== lessonId ||
          review.status !== "approved" || review.decision !== "approved" ||
          !hasValidReviewerSignoff(review.reviewers)) continue;

      const practice = lesson.independent_practice;
      const spaced = lesson.spaced_review;
      if (!practice || !spaced ||
          typeof practice.prompt_ml !== "string" ||
          typeof practice.learner_instruction_en !== "string" ||
          !Array.isArray(practice.constraints) ||
          typeof spaced.prompt_ml !== "string" ||
          typeof spaced.context !== "string" ||
          !Array.isArray(spaced.success_criteria) ||
          !Array.isArray(lesson.common_errors)) continue;

      projected.push({
        lesson_id: lessonId,
        source_id: sourceId,
        pre_attempt: {
          prompt_ml: practice.prompt_ml,
          learner_instruction_en: practice.learner_instruction_en,
          constraints: [...practice.constraints]
        },
        post_attempt_feedback: lesson.common_errors.map(error => ({
          learner_pattern: error.learner_pattern,
          correction_en: error.correction_en,
          explanation_ml: error.explanation_ml,
          retry_prompt_ml: error.retry_prompt_ml
        })),
        spaced_review: {
          prompt_ml: spaced.prompt_ml,
          context: spaced.context,
          success_criteria: [...spaced.success_criteria]
        }
      });
      seenLessons.add(lessonId);
    }
  }
  return projected;
}
