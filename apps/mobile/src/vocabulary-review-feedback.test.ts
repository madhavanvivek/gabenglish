import { describe, expect, it } from "vitest";
import { formatVocabularyNextReview } from "./vocabulary-review-feedback";

describe("formatVocabularyNextReview", () => {
  const now = new Date("2026-12-04T10:00:00.000Z");
  it("shows short relearning intervals in minutes", () => {
    expect(formatVocabularyNextReview("2026-12-04T10:10:00.000Z", now)).toBe("in about 10 minutes");
  });
  it("describes a review less than a minute away accurately", () => {
    expect(formatVocabularyNextReview("2026-12-04T10:00:30.000Z", now)).toBe("in less than a minute");
  });
  it("rounds partial minutes and hours up", () => {
    expect(formatVocabularyNextReview("2026-12-04T10:01:01.000Z", now)).toBe("in about 2 minutes");
    expect(formatVocabularyNextReview("2026-12-04T11:01:00.000Z", now)).toBe("in about 2 hours");
  });
  it("shows longer intervals in days", () => {
    expect(formatVocabularyNextReview("2026-12-06T10:00:00.000Z", now)).toBe("in about 2 days");
  });
  it("handles invalid timestamps safely", () => {
    expect(formatVocabularyNextReview("not-a-date", now)).toBe("at the next scheduled review");
  });
  it("labels a review due at the current instant", () => {
    expect(formatVocabularyNextReview("2026-12-04T10:00:00.000Z", now)).toBe("due now");
  });
  it("describes a review that has just become overdue without rounding it to a minute", () => {
    expect(formatVocabularyNextReview("2026-12-04T09:59:30.000Z", now)).toBe("just overdue");
  });
  it("describes overdue reviews in minutes", () => {
    expect(formatVocabularyNextReview("2026-12-04T09:50:00.000Z", now)).toBe("overdue by about 10 minutes");
  });
  it("describes overdue reviews in hours and days", () => {
    expect(formatVocabularyNextReview("2026-12-04T07:00:00.000Z", now)).toBe("overdue by about 3 hours");
    expect(formatVocabularyNextReview("2026-12-02T10:00:00.000Z", now)).toBe("overdue by about 2 days");
  });
});
