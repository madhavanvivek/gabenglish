import { describe, expect, it } from "vitest";
import {
  evaluateStageOneAssessment,
  stageOneAssessmentDomains,
  type ReviewedDomainEvidence,
} from "./stage-one-assessment.js";

const completeEvidence: ReviewedDomainEvidence[] = stageOneAssessmentDomains.map((domain) => ({
  domain,
  score: 3,
  reviewedSamples: 2,
  sessionCount: 2,
  educatorReviewed: true,
}));

describe("Malayalam-to-English Stage 1 assessment evidence", () => {
  it("requires all five learning domains", () => {
    const result = evaluateStageOneAssessment({
      evidence: completeEvidence.filter((item) => item.domain !== "listening_comprehension"),
      learnerConfidenceConfirmed: true,
    });
    expect(result.status).toBe("insufficient_evidence");
    expect(result.missingDomains).toContain("listening_comprehension");
    expect(result.progressionDecision).toBe("not_made");
  });

  it("requires multiple reviewed samples across multiple sessions", () => {
    const evidence = completeEvidence.map((item) =>
      item.domain === "functional_vocabulary"
        ? { ...item, reviewedSamples: 1, sessionCount: 1 }
        : item,
    );
    const result = evaluateStageOneAssessment({ evidence, learnerConfidenceConfirmed: true });
    expect(result.status).toBe("insufficient_evidence");
    expect(result.domainResults.find((item) => item.domain === "functional_vocabulary")?.status)
      .toBe("needs_more_evidence");
  });

  it("recommends targeted practice when a domain is below target", () => {
    const evidence = completeEvidence.map((item) =>
      item.domain === "grammar_and_patterns" ? { ...item, score: 2 } : item,
    );
    const result = evaluateStageOneAssessment({ evidence, learnerConfidenceConfirmed: true });
    expect(result.status).toBe("more_practice_recommended");
    expect(result.domainResults.find((item) => item.domain === "grammar_and_patterns")?.status)
      .toBe("below_target");
  });

  it("requires learner confidence before educator review", () => {
    const result = evaluateStageOneAssessment({
      evidence: completeEvidence,
      learnerConfidenceConfirmed: false,
    });
    expect(result.status).toBe("more_practice_recommended");
    expect(result.reasons.some((reason) => reason.includes("confidence"))).toBe(true);
  });

  it("only signals educator review readiness and never advances automatically", () => {
    const result = evaluateStageOneAssessment({
      evidence: completeEvidence,
      learnerConfidenceConfirmed: true,
    });
    expect(result.status).toBe("ready_for_educator_review");
    expect(result.progressionDecision).toBe("not_made");
  });

  it("ignores unreviewed or invalid rubric evidence", () => {
    const evidence = completeEvidence.map((item) =>
      item.domain === "guided_conversation"
        ? { ...item, educatorReviewed: false }
        : item,
    );
    const result = evaluateStageOneAssessment({ evidence, learnerConfidenceConfirmed: true });
    expect(result.status).toBe("insufficient_evidence");
    expect(result.missingDomains).toContain("guided_conversation");
  });
});
