import { describe, expect, it } from "vitest";
import {
  evaluateStageOneAssessment,
  stageOneAssessmentDomains,
  type ReviewedDomainEvidence,
} from "./stage-one-assessment.js";

const completeEvidence: ReviewedDomainEvidence[] = stageOneAssessmentDomains.flatMap((domain) => [
  { domain, sampleId: domain + "-sample-1", sessionId: domain + "-session-1", score: 3, educatorReviewed: true },
  { domain, sampleId: domain + "-sample-2", sessionId: domain + "-session-2", score: 3, educatorReviewed: true },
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

  it("does not let one sample ID count twice when it is replayed in another session", () => {
    const evidence = completeEvidence.filter((item) => item.domain !== "functional_vocabulary").concat([
      { domain: "functional_vocabulary", sampleId: "reused-sample", sessionId: "session-original", score: 4, educatorReviewed: true },
      { domain: "functional_vocabulary", sampleId: "reused-sample", sessionId: "session-replayed", score: 4, educatorReviewed: true },
    ]);
    const result = evaluateStageOneAssessment({ evidence, learnerConfidenceConfirmed: true });
    expect(result.domainResults.find((item) => item.domain === "functional_vocabulary"))
      .toMatchObject({ status: "needs_more_evidence", reviewedSamples: 1, sessionCount: 1 });
    expect(result.progressionDecision).toBe("not_made");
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
  it("normalizes evidence IDs so whitespace cannot inflate independent samples or sessions", () => {
    const evidence = completeEvidence.filter((item) => item.domain !== "functional_vocabulary").concat([
      { domain: "functional_vocabulary", sampleId: " sample-1 ", sessionId: " session-1 ", score: 4, educatorReviewed: true },
      { domain: "functional_vocabulary", sampleId: "sample-1", sessionId: "session-2", score: 4, educatorReviewed: true },
      { domain: "functional_vocabulary", sampleId: "sample-2", sessionId: "session-1", score: 4, educatorReviewed: true },
    ]);
    const result = evaluateStageOneAssessment({ evidence, learnerConfidenceConfirmed: true });
    expect(result.domainResults.find((item) => item.domain === "functional_vocabulary"))
      .toMatchObject({ status: "needs_more_evidence", reviewedSamples: 2, sessionCount: 1 });
    expect(result.progressionDecision).toBe("not_made");
  });

  it("ignores malformed evidence records and requires an explicit review boolean", () => {
    const evidence = completeEvidence.filter((item) => item.domain !== "functional_vocabulary");
    const malformed = [
      null,
      [],
      { domain: "functional_vocabulary", sampleId: "not-reviewed", sessionId: "session-a", score: 4, educatorReviewed: "true" },
      { domain: "functional_vocabulary", sampleId: "also-not-reviewed", sessionId: "session-b", score: 4, educatorReviewed: 1 },
    ];
    const result = evaluateStageOneAssessment({
      evidence: [...evidence, ...malformed] as unknown as ReviewedDomainEvidence[],
      learnerConfidenceConfirmed: true,
    });
    expect(result.domainResults.find((item) => item.domain === "functional_vocabulary"))
      .toMatchObject({ status: "missing", reviewedSamples: 0, sessionCount: 0 });
    expect(result.progressionDecision).toBe("not_made");
  });

  it("treats missing or malformed evidence arrays as insufficient evidence", () => {
    for (const malformed of [
      undefined,
      null,
      {},
      { evidence: null, learnerConfidenceConfirmed: true },
      { evidence: "not-an-array", learnerConfidenceConfirmed: true },
    ]) {
      const result = evaluateStageOneAssessment(malformed as unknown as Parameters<typeof evaluateStageOneAssessment>[0]);
      expect(result.status).toBe("insufficient_evidence");
      expect(result.missingDomains).toHaveLength(stageOneAssessmentDomains.length);
      expect(result.progressionDecision).toBe("not_made");
    }
  });

  it("requires learner confidence to be the literal boolean true", () => {
    const result = evaluateStageOneAssessment({
      evidence: completeEvidence,
      learnerConfidenceConfirmed: "true" as unknown as boolean,
    });
    expect(result.status).toBe("more_practice_recommended");
    expect(result.reasons.some((reason) => reason.includes("confidence"))).toBe(true);
    expect(result.progressionDecision).toBe("not_made");
  });



  it("rejects whitespace-only evidence identifiers and non-finite rubric scores", () => {
    const evidence = completeEvidence.filter((item) => item.domain !== "functional_vocabulary").concat([
      { domain: "functional_vocabulary", sampleId: "   ", sessionId: "session-a", score: 4, educatorReviewed: true },
      { domain: "functional_vocabulary", sampleId: "sample-a", sessionId: "   ", score: 4, educatorReviewed: true },
      { domain: "functional_vocabulary", sampleId: "sample-b", sessionId: "session-b", score: Number.NaN, educatorReviewed: true },
      { domain: "functional_vocabulary", sampleId: "sample-c", sessionId: "session-c", score: Number.POSITIVE_INFINITY, educatorReviewed: true },
    ]);
    const result = evaluateStageOneAssessment({ evidence, learnerConfidenceConfirmed: true });
    expect(result.domainResults.find((item) => item.domain === "functional_vocabulary"))
      .toMatchObject({ status: "missing", reviewedSamples: 0, sessionCount: 0 });
    expect(result.progressionDecision).toBe("not_made");
  });

});
