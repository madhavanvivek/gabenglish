import { describe, expect, it } from "vitest";
import { vocabularyCueLabels } from "./vocabulary-cues";

describe("vocabularyCueLabels", () => {
  it("labels Malayalam-to-English recall clearly", () => {
    expect(vocabularyCueLabels("ml_to_en")).toEqual({ source: "MALAYALAM CUE", target: "ENGLISH MEANING" });
  });
  it("labels English-to-Malayalam recall clearly", () => {
    expect(vocabularyCueLabels("en_to_ml")).toEqual({ source: "ENGLISH CUE", target: "MALAYALAM MEANING" });
  });
});
