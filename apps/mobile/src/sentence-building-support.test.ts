import { describe, expect, it } from "vitest";
import { getSentenceBuildingSupportPrompt } from "./sentence-building-support";

describe("learner-controlled sentence-building follow-up", () => {
  it("offers Malayalam hints and easier retries for English learners", () => {
    const hint = getSentenceBuildingSupportPrompt("ml_to_en", "hint");
    const retry = getSentenceBuildingSupportPrompt("ml_to_en", "simpler_retry");
    expect(hint.label).toContain("സൂചന");
    expect(hint.message).toContain("hint in Malayalam");
    expect(hint.message).toContain("Do not give me the full answer");
    expect(retry.message).toContain("explain the instruction in Malayalam");
    expect(retry.message).toContain("Let me try again");
  });

  it("offers English hints and simpler retries for Malayalam learners", () => {
    const hint = getSentenceBuildingSupportPrompt("en_to_ml", "hint");
    const retry = getSentenceBuildingSupportPrompt("en_to_ml", "simpler_retry");
    expect(hint.label).toContain("hint");
    expect(hint.message).toContain("English hint");
    expect(retry.message).toContain("explain the instruction in English");
  });

  it("keeps a next challenge to one small step without assuming correctness", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      const prompt = getSentenceBuildingSupportPrompt(direction, "next_challenge");
      expect(prompt.message).toContain("one slightly more challenging");
      expect(prompt.message).toContain("only one small step");
      expect(prompt.message).toContain("Do not assume my previous sentence was correct");
    }
  });

  it("returns independent prompt objects", () => {
    const first = getSentenceBuildingSupportPrompt("ml_to_en", "hint");
    first.label = "modified";
    expect(getSentenceBuildingSupportPrompt("ml_to_en", "hint").label).not.toBe("modified");
  });
});
