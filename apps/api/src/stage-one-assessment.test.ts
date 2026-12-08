import { describe, expect, it } from "vitest";
import {
  evaluateStageOneAssessment,
  stageOneAssessmentDomains,
  type ReviewedDomainEvidence,
} from "./stage-one-assessment.js";

const completeEvidence: ReviewedDomainEvidence[] = stageOneAssessmentDomains.flatMap((domain) => [
  { domain, sampleId: domain + "-sample-1", sessionId: domain + "-session-1", score: 3, educatorReviewed: true, ...(domain === "guided_conversation" ? { transcriptOnly: false } : {}) },
  { domain, sampleId: domain + "-sample-2", sessionId: domain + "-session-2", score: 3, educatorReviewed: true, ...(domain === "guided_conversation" ? { transcriptOnly: false } : {}) },
]);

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

  it("requires distinct reviewed samples across distinct sessions", () => {
    const evidence = completeEvidence.filter((item) =>
      item.domain !== "functional_vocabulary" || item.sampleId.endsWith("sample-1"),
    ).concat(
      completeEvidence.filter((item) => item.domain === "functional_vocabulary" && item.sampleId.endsWith("sample-1")),
    );
    const result = evaluateStageOneAssessment({ evidence, learnerConfidenceConfirmed: true });
    expect(result.status).toBe("insufficient_evidence");
    expect(result.domainResults.find((item) => item.domain === "functional_vocabulary"))
      .toMatchObject({ status: "needs_more_evidence", reviewedSamples: 1, sessionCount: 1 });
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

  it("ignores unreviewed, invalid, and empty-ID evidence", () => {
    const evidence = completeEvidence.map((item) =>
      item.domain === "guided_conversation"
        ? { ...item, educatorReviewed: false }
        : item,
    );
    evidence.push(
      { domain: "guided_conversation", sampleId: "", sessionId: "s3", score: 4, educatorReviewed: true },
      { domain: "guided_conversation", sampleId: "bad-score", sessionId: "s4", score: 5, educatorReviewed: true },
    );
    const result = evaluateStageOneAssessment({ evidence, learnerConfidenceConfirmed: true });
    expect(result.status).toBe("insufficient_evidence");
    expect(result.missingDomains).toContain("guided_conversation");
  });

  it("does not count transcript-only text as spoken conversation evidence", () => {
    const evidence = completeEvidence.map((item) =>
      item.domain === "guided_conversation" ? { ...item, transcriptOnly: true } : item,
    );
    const result = evaluateStageOneAssessment({ evidence, learnerConfidenceConfirmed: true });
    expect(result.status).toBe("insufficient_evidence");
    expect(result.domainResults.find((item) => item.domain === "guided_conversation"))
      .toMatchObject({ status: "missing", reviewedSamples: 0, sessionCount: 0 });
    expect(result.progressionDecision).toBe("not_made");
  });

  it("fails closed when spoken evidence has no provenance declaration", () => {
    const evidence = completeEvidence.map((item) => {
      if (item.domain !== "guided_conversation") return item;
      const { transcriptOnly: _transcriptOnly, ...withoutProvenance } = item;
      return withoutProvenance;
    });
    const result = evaluateStageOneAssessment({ evidence, learnerConfidenceConfirmed: true });
    expect(result.status).toBe("insufficient_evidence");
    expect(result.domainResults.find((item) => item.domain === "guided_conversation"))
      .toMatchObject({ status: "missing", reviewedSamples: 0, sessionCount: 0 });
  });

  it("does not count needs-revision or rejected evidence toward completion", () => {
    const evidence = completeEvidence.map((item) =>
      item.domain === "functional_vocabulary"
        ? { ...item, reviewStatus: "needs_revision" as const }
        : item.domain === "grammar_and_patterns"
          ? { ...item, reviewStatus: "rejected" as const }
          : { ...item, reviewStatus: "approved" as const },
    );
    const result = evaluateStageOneAssessment({ evidence, learnerConfidenceConfirmed: true });
    expect(result.status).toBe("insufficient_evidence");
    expect(result.domainResults.find((item) => item.domain === "functional_vocabulary"))
      .toMatchObject({ status: "missing", reviewedSamples: 0, sessionCount: 0 });
    expect(result.domainResults.find((item) => item.domain === "grammar_and_patterns"))
      .toMatchObject({ status: "missing", reviewedSamples: 0, sessionCount: 0 });
    expect(result.progressionDecision).toBe("not_made");
  });

  it("ignores fractional rubric scores because the rubric is an integer 0–4 scale", () => {
    const evidence = completeEvidence.map((item) =>
      item.domain === "functional_vocabulary" ? { ...item, score: 3.5 } : item,
    );
    const result = evaluateStageOneAssessment({ evidence, learnerConfidenceConfirmed: true });
    expect(result.domainResults.find((item) => item.domain === "functional_vocabulary"))
      .toMatchObject({ status: "missing", reviewedSamples: 0, sessionCount: 0 });
    expect(result.progressionDecision).toBe("not_made");
  });

  it("does not count two samples from the same session as independent session evidence", () => {
    const evidence = completeEvidence.map((item) =>
      item.domain === "functional_vocabulary"
        ? { ...item, sessionId: "same-session" }
        : item,
    );
    const result = evaluateStageOneAssessment({ evidence, learnerConfidenceConfirmed: true });
    expect(result.domainResults.find((item) => item.domain === "functional_vocabulary"))
      .toMatchObject({ status: "needs_more_evidence", reviewedSamples: 2, sessionCount: 1 });
  });
});
