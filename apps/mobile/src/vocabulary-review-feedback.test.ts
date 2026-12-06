import { describe, expect, it } from "vitest";
import { formatVocabularyNextReview } from "./vocabulary-review-feedback";

describe("formatVocabularyNextReview", () => {
  const now = new Date("2026-12-04T10:00:00.000Z");
  it("shows short relearning intervals in minutes", () => {
    expect(formatVocabularyNextReview("2026-12-04T10:10:00.000Z", now)).toBe("in about 10 minutes");
  });
  it("rounds partial hours up", () => {
    expect(formatVocabularyNextReview("2026-12-04T11:01:00.000Z", now)).toBe("in about 2 hours");
  });
  it("shows longer intervals in days", () => {
    expect(formatVocabularyNextReview("2026-12-06T10:00:00.000Z", now)).toBe("in about 2 days");
  });
  it("handles invalid timestamps safely", () => {
    expect(formatVocabularyNextReview("not-a-date", now)).toBe("at the next scheduled review");
  });
});
