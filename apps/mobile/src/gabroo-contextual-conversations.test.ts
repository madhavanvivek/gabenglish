import { describe, expect, it } from "vitest";
import {
  buildGabrooContextualConversationPrompt,
  getGabrooContextualConversations,
} from "./gabroo-contextual-conversations";

describe("Gabroo contextual conversation role-plays", () => {
  it("provides five practical Malayalam-first English situations", () => {
    const items = getGabrooContextualConversations("ml_to_en");
    expect(items).toHaveLength(5);
    expect(items.map((item) => item.setting)).toEqual([
      "workplace", "shopping", "travel", "family", "everyday",
    ]);
    expect(items.every((item) => item.optionalPhrase.trim().length > 5)).toBe(true);
    expect(items.every((item) => item.editorialStatus === "draft_pending_editorial_review")).toBe(true);
  });

  it("provides matching English-supported Malayalam situations", () => {
    const items = getGabrooContextualConversations("en_to_ml");
    expect(items).toHaveLength(5);
    expect(items[0].optionalPhrase).toContain("എന്റെ");
    expect(items[1].optionalPhrase).toContain("രൂപ");
    expect(items.every((item) => item.coachPrompt.includes("English"))).toBe(true);
  });

  it("sets distinct learner and tutor roles, goal, and realistic context", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      for (const item of getGabrooContextualConversations(direction)) {
        expect(item.situation.length).toBeGreaterThan(20);
        expect(item.learnerRole.length).toBeGreaterThan(10);
        expect(item.gabrooRole.length).toBeGreaterThan(10);
        expect(item.goal.length).toBeGreaterThan(10);
      }
    }
  });

  it("starts with one turn and waits for the learner rather than giving the answer", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      for (const item of getGabrooContextualConversations(direction)) {
        const prompt = buildGabrooContextualConversationPrompt(item);
        expect(prompt).toContain("Start with one short opening line and wait for my reply");
        expect(prompt).toContain("do not show it before I try");
        expect(prompt).toContain("not an assessment or approved curriculum");
        expect(prompt).toContain("Situation:");
        expect(prompt).toContain("My role:");
        expect(prompt).toContain("Your role:");
        expect(prompt).toContain("Goal:");
      }
    }
  });

  it("prevents invented achievements and unsupported outcomes", () => {
    const workplace = getGabrooContextualConversations("ml_to_en")[0];
    const everyday = getGabrooContextualConversations("ml_to_en")[4];
    expect(workplace.coachPrompt).toContain("do not invent work, deadlines, or achievements");
    expect(everyday.coachPrompt).toContain("Do not assume the favour or its outcome");
  });

  it("returns fresh objects for callers", () => {
    const first = getGabrooContextualConversations("ml_to_en");
    first[0].title = "mutated";
    expect(getGabrooContextualConversations("ml_to_en")[0].title).toBe("At work: give an update");
  });

  it("adapts role-play turns to the learner's latest response without profiling them", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      const prompt = buildGabrooContextualConversationPrompt(getGabrooContextualConversations(direction)[0]);
      expect(prompt).toContain("ADAPT EACH NEXT TURN TO THE LEARNER'S ACTUAL RESPONSE");
      expect(prompt).toContain("one slightly more open follow-up");
      expect(prompt).toContain("offer a small optional");
      expect(prompt).toContain("provide that support first");
      expect(prompt).toContain("gently reconnect it to the current situation");
      expect(prompt).toContain("Never infer a score, CEFR level, mastery");
      expect(prompt).toContain("Ask no more than one question at a time");
    }
  });
});
