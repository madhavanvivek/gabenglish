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
  /** Stable identifier for one distinct reviewed task response. */
  sampleId: string;
  /** Stable identifier for the learning session in which the sample was collected. */
  sessionId: string;
  /** Educator rubric score: 0 (not demonstrated) through 4 (independent). */
  score: number;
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
 * Requires distinct reviewed samples across distinct sessions for every domain,
 * and learner confidence confirmation. Passing only recommends educator review;
 * it never advances a learner automatically. Duplicate sample IDs are counted once.
 */
export function evaluateStageOneAssessment(
  input: StageOneAssessmentInput,
): StageOneAssessmentResult {
  // Treat malformed runtime payloads as missing evidence rather than throwing
  // or accidentally accepting a non-boolean learner confirmation.
  const evidence = input && Array.isArray(input.evidence) ? input.evidence : [];
  const learnerConfidenceConfirmed = input?.learnerConfidenceConfirmed === true;
  const domainResults = stageOneAssessmentDomains.map((domain) => {
    const unique = new Map<string, ReviewedDomainEvidence>();
    for (const item of evidence) {
      // Runtime inputs can be malformed even when callers use the typed API.
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      if (item.domain !== domain || item.educatorReviewed !== true) continue;
      if (typeof item.sampleId !== "string" || !item.sampleId.trim() ||
          typeof item.sessionId !== "string" || !item.sessionId.trim()) continue;
      if (!Number.isInteger(item.score) || item.score < 0 || item.score > 4) continue;
      // IDs are opaque, but surrounding whitespace must not create a second
      // sample or session and inflate the educator-review evidence threshold.
      const sampleId = item.sampleId.trim();
      const sessionId = item.sessionId.trim();
      if (!unique.has(sampleId)) unique.set(sampleId, { ...item, sampleId, sessionId });
    }
    const entries = [...unique.values()];
    const samples = entries.length;
    const sessions = new Set(entries.map((item) => item.sessionId)).size;
    const averageScore = samples
      ? Number((entries.reduce((sum, item) => sum + item.score, 0) / samples).toFixed(2))
      : null;

    let status: "missing" | "needs_more_evidence" | "below_target" | "meets_target";
    if (samples === 0) status = "missing";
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
  if (missingDomains.length) reasons.push("Collect at least two distinct educator-reviewed samples across two distinct sessions for every missing domain.");
  if (belowTarget.length) reasons.push("Provide targeted practice and reassess domains below the Stage 1 target.");
  if (!learnerConfidenceConfirmed) reasons.push("Ask the learner to confirm confidence and identify any area where they still need support.");

  const allDomainsMeetTarget = domainResults.every((item) => item.status === "meets_target");
  const status = missingDomains.length
    ? "insufficient_evidence"
    : !allDomainsMeetTarget || !learnerConfidenceConfirmed
      ? "more_practice_recommended"
      : "ready_for_educator_review";

  if (status === "ready_for_educator_review") {
    reasons.push("Evidence meets the draft rubric; a qualified educator must make the progression decision.");
  }

  return { status, domainResults, missingDomains, reasons, progressionDecision: "not_made" };
}
