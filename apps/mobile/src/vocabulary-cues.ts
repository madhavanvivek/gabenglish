export type VocabularyLearningDirection = "ml_to_en" | "en_to_ml";

export function vocabularyCueLabels(direction: VocabularyLearningDirection) {
  return direction === "ml_to_en"
    ? { source: "MALAYALAM CUE", target: "ENGLISH MEANING" }
    : { source: "ENGLISH CUE", target: "MALAYALAM MEANING" };
}
