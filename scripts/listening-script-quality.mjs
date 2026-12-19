/**
 * Content-quality guards for Stage 1 listening scripts.
 * These checks validate structure and answer-key consistency, not editorial quality.
 */
function normalizedLabel(value) {
  return value.normalize("NFKC").trim().replace(/\\s+/g, " ").toLocaleLowerCase("en");
}

export function validateListeningScriptQuality(asset, label = "listening script") {
  const errors = [];
  if (!Array.isArray(asset?.turns)) return errors;

  const speakers = new Set(
    asset.turns
      .map(turn => typeof turn?.speaker === "string" ? normalizedLabel(turn.speaker) : "")
      .filter(Boolean),
  );
  if (speakers.size < 2) {
    errors.push(`${label}: dialogue must contain at least two distinct speakers`);
  }

  if (!Array.isArray(asset?.checks)) return errors;
  for (const [index, check] of asset.checks.entries()) {
    const checkLabel = `${label} checks[${index}]`;
    if (!Array.isArray(check?.choices)) continue;

    const seenLabels = new Set();
    const seenIds = new Set();
    for (const [choiceIndex, choice] of check.choices.entries()) {
      const choiceLabel = `${checkLabel} choices[${choiceIndex}]`;
      const id = typeof choice?.id === "string" ? choice.id.trim() : "";
      if (!id) {
        errors.push(`${choiceLabel}: choice id must be a non-empty string`);
      } else if (seenIds.has(id)) {
        errors.push(`${checkLabel}: answer choice IDs must be distinct`);
      }
      if (id) seenIds.add(id);

      const rawLabel = typeof choice?.label === "string" ? choice.label : "";
      const normalized = normalizedLabel(rawLabel);
      if (!normalized) {
        errors.push(`${choiceLabel}: answer choice label must be a non-empty string`);
      } else if (seenLabels.has(normalized)) {
        errors.push(`${checkLabel}: answer choice labels must be distinct`);
      }
      if (normalized) seenLabels.add(normalized);
    }

    if (typeof check.correct_option_id !== "string" || !seenIds.has(check.correct_option_id)) {
      errors.push(`${checkLabel}: correct_option_id must reference an existing choice`);
    }
  }
  return errors;
}
