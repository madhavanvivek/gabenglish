export function containsMalayalamScript(value) {
  return typeof value === "string" && /[\u0D00-\u0D7F]/u.test(value);
}

export function validateVocabularyEntry(word) {
  const errors = [];
  if (!word || typeof word !== "object" || Array.isArray(word)) {
    return ["expected a vocabulary object"];
  }

  if (typeof word.term === "string" || typeof word.meaning === "string") {
    if (typeof word.term !== "string" || !/[A-Za-z]/u.test(word.term)) {
      errors.push("term must contain English text");
    }
    if (!containsMalayalamScript(word.meaning)) {
      errors.push("meaning must contain Malayalam-script text");
    }
    if (typeof word.example !== "string" || !/[A-Za-z]/u.test(word.example)) {
      errors.push("example must contain English text");
    }
    const translation = word.example_translation ?? word.example_ml;
    if (!containsMalayalamScript(translation)) {
      errors.push("example translation must contain Malayalam-script text");
    }
    return errors;
  }

  const required = ["en", "ml", "example", "example_ml"];
  for (const key of required) {
    if (typeof word[key] !== "string" || !word[key].trim()) {
      errors.push("missing bilingual field " + key);
    }
  }
  if (typeof word.en === "string" && !/[A-Za-z]/u.test(word.en)) {
    errors.push("en must contain English text");
  }
  if (!containsMalayalamScript(word.ml)) {
    errors.push("ml must contain Malayalam-script text");
  }
  if (typeof word.example === "string" && !/[A-Za-z]/u.test(word.example)) {
    errors.push("example must contain English text");
  }
  if (!containsMalayalamScript(word.example_ml)) {
    errors.push("example_ml must contain Malayalam-script text");
  }
  return errors;
}
