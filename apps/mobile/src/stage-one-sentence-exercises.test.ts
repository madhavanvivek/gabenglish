import { describe, expect, it } from "vitest";
import { getStageOneSentenceBuildingExercises } from "./stage-one-sentence-exercises";

describe("Stage 1 sentence-building practice starters", () => {
  it("provides a six-step Malayalam-first English practice set", () => {
    const exercises = getStageOneSentenceBuildingExercises("ml_to_en");
    expect(exercises).toHaveLength(6);
    expect(exercises.map((exercise) => exercise.focus)).toEqual([
      "identity",
      "routine",
      "preference",
      "past_event",
      "future_plan",
      "polite_request",
    ]);
    expect(exercises[0].learnerPrompt).toContain("ഇംഗ്ലീഷ്");
    expect(exercises[0].sentenceFrame).toContain("My name is");
    expect(exercises.every((exercise) => exercise.editorialStatus === "draft_pending_editorial_review")).toBe(true);
  });

  it("provides matching English-supported Malayalam practice starters", () => {
    const exercises = getStageOneSentenceBuildingExercises("en_to_ml");
    expect(exercises).toHaveLength(6);
    expect(exercises[0].learnerPrompt).toContain("Malayalam");
    expect(exercises[0].sentenceFrame).toContain("എന്റെ പേര്");
    expect(exercises.every((exercise) => exercise.coachMessage.includes("English"))).toBe(true);
  });

  it("keeps identifiers unique and every prompt and optional frame usable", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      const exercises = getStageOneSentenceBuildingExercises(direction);
      expect(new Set(exercises.map((exercise) => exercise.id)).size).toBe(exercises.length);
      for (const exercise of exercises) {
        expect(exercise.learnerPrompt.trim().length).toBeGreaterThan(10);
        expect(exercise.sentenceFrame.trim().length).toBeGreaterThan(5);
        expect(exercise.coachMessage).toContain(direction === "ml_to_en" ? "Do not give me a completed English sentence before I try" : "Do not give me a completed Malayalam sentence before I try");
        expect(exercise.coachMessage).toContain("Wait for my attempt");
        expect(exercise.coachMessage).toContain("optional hint");
      }
    }
  });

  it("returns fresh objects so callers cannot mutate the shared starter library", () => {
    const firstRead = getStageOneSentenceBuildingExercises("ml_to_en");
    firstRead[0].title = "Changed by caller";
    const secondRead = getStageOneSentenceBuildingExercises("ml_to_en");
    expect(secondRead[0].title).toBe("പരിചയപ്പെടാം");
  });

  it("adapts feedback to the learner's actual sentence without scoring or profiling", () => {
    for (const direction of ["ml_to_en", "en_to_ml"] as const) {
      const exercises = getStageOneSentenceBuildingExercises(direction);
      for (const exercise of exercises) {
        expect(exercise.coachMessage).toContain("Adapt your next response to my actual sentence");
        expect(exercise.coachMessage).toContain("If my meaning is clear");
        expect(exercise.coachMessage).toContain("If my meaning is unclear");
        expect(exercise.coachMessage).toContain("provide that support and let me try again");
        expect(exercise.coachMessage).toContain(direction === "ml_to_en" ? "explaining it in Malayalam" : "explaining it in English");
        expect(exercise.coachMessage).toContain("Never infer a score, CEFR level, mastery");
      }
    }
  });
});
