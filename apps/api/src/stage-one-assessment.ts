/**
 * Malayalam-to-English Stage 1 assessment evidence model.
 *
 * This is a review-gated decision aid, not an automated proficiency test.
 * Scores must come from educator-reviewed tasks. Audio/listening and spoken
 * performance cannot be inferred from text or transcript-only submissions.
 */
export const stageOneAssessmentDomains = [
  "functional_vocabulary",
  "grammar_and_patterns",
  "listening_comprehension",
  "sentence_construction",
  "guided_conversation",
] as const;

export type StageOneAssessmentDomain = typeof stageOneAssessmentDomains[number];

export type ReviewedDomainEvidence = {
  domain: StageOneAssessmentDomain;
  /** Educator rubric score: 0 (not demonstrated) through 4 (independent). */
  score: number;
  /** Number of distinct reviewed task responses supporting this score. */
  reviewedSamples: number;
  /** Number of distinct learning sessions represented by those samples. */
  sessionCount: number;
  /** Explicit confirmation that the task and answer rubric were reviewed. */
  educatorReviewed: boolean;
};

export type StageOneAssessmentInput = {
  evidence: ReviewedDomainEvidence[];
  learnerConfidenceConfirmed: boolean;
};

export type StageOneAssessmentResult = {
  status: "insufficient_evidence" | "more_practice_recommended" | "ready_for_educator_review";
  domainResults: Array<{
    domain: StageOneAssessmentDomain;
    status: "missing" | "needs_more_evidence" | "below_target" | "meets_target";
    averageScore: number | null;
    reviewedSamples: number;
    sessionCount: number;
  }>;
  missingDomains: StageOneAssessmentDomain[];
  reasons: string[];
  progressionDecision: "not_made";
};

const MIN_REVIEWED_SAMPLES = 2;
const MIN_SESSIONS = 2;
const TARGET_SCORE = 3;

/**
 * Requires evidence across every Stage 1 domain, multiple samples and sessions,
 * and learner confidence confirmation. Passing only recommends educator review;
 * it never advances a learner automatically.
 */
export function evaluateStageOneAssessment(
  input: StageOneAssessmentInput,
): StageOneAssessmentResult {
  const grouped = new Map<StageOneAssessmentDomain, ReviewedDomainEvidence[]>();
  for (const item of input.evidence) {
    if (!stageOneAssessmentDomains.includes(item.domain)) continue;
    const list = grouped.get(item.domain) ?? [];
    list.push(item);
    grouped.set(item.domain, list);
  }

  const domainResults = stageOneAssessmentDomains.map((domain) => {
    const entries = (grouped.get(domain) ?? []).filter((item) =>
      item.educatorReviewed &&
      Number.isFinite(item.score) &&
      item.score >= 0 &&
      item.score <= 4 &&
      Number.isInteger(item.reviewedSamples) &&
      item.reviewedSamples >= 0 &&
      Number.isInteger(item.sessionCount) &&
      item.sessionCount >= 0
    );
    const samples = entries.reduce((sum, item) => sum + item.reviewedSamples, 0);
    const sessions = entries.reduce((sum, item) => sum + item.sessionCount, 0);
    const weightedScore = entries.reduce(
      (sum, item) => sum + item.score * item.reviewedSamples,
      0,
    );
    const averageScore = samples > 0 ? Number((weightedScore / samples).toFixed(2)) : null;

    let status: "missing" | "needs_more_evidence" | "below_target" | "meets_target";
    if (entries.length === 0 || samples === 0) status = "missing";
    else if (samples < MIN_REVIEWED_SAMPLES || sessions < MIN_SESSIONS) status = "needs_more_evidence";
    else if (averageScore === null || averageScore < TARGET_SCORE) status = "below_target";
    else status = "meets_target";

    return { domain, status, averageScore, reviewedSamples: samples, sessionCount: sessions };
  });

  const missingDomains = domainResults
    .filter((item) => item.status === "missing" || item.status === "needs_more_evidence")
    .map((item) => item.domain);
  const belowTarget = domainResults.filter((item) => item.status === "below_target");
  const reasons: string[] = [];
  if (missingDomains.length) reasons.push("Collect at least two educator-reviewed samples across two sessions for every missing domain.");
  if (belowTarget.length) reasons.push("Provide targeted practice and reassess domains below the Stage 1 target.");
  if (!input.learnerConfidenceConfirmed) reasons.push("Ask the learner to confirm confidence and identify any area where they still need support.");

  const allDomainsMeetTarget = domainResults.every((item) => item.status === "meets_target");
  const status = missingDomains.length
    ? "insufficient_evidence"
    : !allDomainsMeetTarget || !input.learnerConfidenceConfirmed
      ? "more_practice_recommended"
      : "ready_for_educator_review";

  if (status === "ready_for_educator_review") {
    reasons.push("Evidence meets the draft rubric; a qualified educator must make the progression decision.");
  }

  return {
    status,
    domainResults,
    missingDomains,
    reasons,
    progressionDecision: "not_made",
  };
}
