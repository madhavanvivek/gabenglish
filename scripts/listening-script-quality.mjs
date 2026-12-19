/**
 * Content-quality guards for Stage 1 listening scripts.
 * These checks validate structure and answer-key consistency, not editorial quality.
 */
export function validateListeningScriptQuality(asset, label = "listening script") {
  const errors = [];
  if (!Array.isArray(asset?.turns)) return errors;

  const speakers = new Set(
    asset.turns
      .map(turn => typeof turn?.speaker === "string" ? turn.speaker.trim().toLocaleLowerCase("en") : "")
      .filter(Boolean),
  );
  if (speakers.size < 2) {
    errors.push(`${label}: dialogue must contain at least two distinct speakers`);
  }

  if (!Array.isArray(asset?.checks)) return errors;
  for (const [index, check] of asset.checks.entries()) {
    const checkLabel = `${label} checks[${index}]`;
    if (!Array.isArray(check?.choices)) continue;

    const labels = check.choices
      .map(choice => typeof choice?.label === "string"
        ? choice.label.normalize("NFKC").trim().replace(/\\s+/g, " ").toLocaleLowerCase("en")
        : "");
    const seen = new Set();
    for (const option of labels) {
      if (!option) continue;
      if (seen.has(option)) {
        errors.push(`${checkLabel}: answer choice labels must be distinct`);
        break;
      }
      seen.add(option);
    }

    const choiceIds = new Set(check.choices.map(choice => choice?.id));
    if (!choiceIds.has(check.correct_option_id)) {
      errors.push(`${checkLabel}: correct_option_id must reference an existing choice`);
    }
  }
  return errors;
}
