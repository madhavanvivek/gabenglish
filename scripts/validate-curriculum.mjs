#!/usr/bin/env node
/**
 * Validate the authored Gabenglish seed curriculum before it is imported.
 * Draft content is checked for structural integrity, not editorial approval.
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { containsMalayalamScript, validateVocabularyEntry } from "./curriculum-validation.mjs";
import { isIsoTimestamp } from "./iso-timestamp.mjs";

const root = process.cwd();
const seedDirectory = join(root, "content", "seed");
const errors = [];
const warnings = [];
const lessons = [];
const listeningAssets = [];
const speakingPromptOwners = new Map();

function isLatinScriptText(value) {
  return /\p{Script=Latin}/u.test(value)
    && !/[^\p{Script=Latin}\p{M}\p{N}\p{P}\p{Zs}]/u.test(value);
}

function normalizeAcceptedAnswer(answer) {
  return answer.normalize("NFKC")
    .replace(/[’‘‛＇]/gu, "'")
    .replace(/[‐-‒–—―]/gu, "-")
    .trim()
    .replace(/\s+/gu, " ")
    .toLocaleLowerCase("en");
}

function normalizeLearnerResponseForComparison(answer) {
  return normalizeAcceptedAnswer(answer).replace(/[.!?。！？]+$/u, "");
}
const files = (await readdir(seedDirectory)).filter((name) => name.endsWith(".json")).sort();

if (files.length === 0) {
  console.error("No curriculum JSON files found in content/seed.");
  process.exit(1);
}

for (const file of files) {
  let document;
  try {
    document = JSON.parse(await readFile(join(seedDirectory, file), "utf8"));
  } catch (error) {
    errors.push(`${file}: invalid JSON (${error.message})`);
    continue;
  }

  if (!Array.isArray(document.items)) {
    errors.push(`${file}: expected an items array`);
    continue;
  }

  for (const [index, lesson] of document.items.entries()) {
    const label = `${file} items[${index}]`;
    if (!lesson || typeof lesson !== "object" || Array.isArray(lesson)) {
      errors.push(`${label}: expected a lesson object`);
      continue;
    }
    const requiredStrings = ["id", "version", "title", "summary", "difficulty", "status"];
    for (const key of requiredStrings) {
      if (typeof lesson[key] !== "string" || !lesson[key].trim()) {
        errors.push(`${label}: missing non-empty ${key}`);
      }
    }
    if (lesson.type !== "lesson") errors.push(`${label}: type must be lesson`);
    if (!Number.isInteger(lesson.stage) || lesson.stage < 1 || lesson.stage > 5) {
      errors.push(`${label}: stage must be an integer from 1 to 5`);
    }
    if (!Array.isArray(lesson.learning_objectives) || lesson.learning_objectives.length === 0) {
      errors.push(`${label}: at least one learning objective is required`);
    }
    if (!Array.isArray(lesson.prerequisites)) errors.push(`${label}: prerequisites must be an array`);
    if (!Array.isArray(lesson.skills) || lesson.skills.length === 0) errors.push(`${label}: at least one skill is required`);
    if (!lesson.body || typeof lesson.body !== "object") errors.push(`${label}: body is required`);
    if (!lesson.editorial || typeof lesson.editorial.review_status !== "string") {
      errors.push(`${label}: editorial.review_status is required`);
    }
    if (lesson.status === "draft" && lesson.editorial?.review_status !== "pending") {
      errors.push(`${label}: draft lessons must have pending editorial review`);
    }
    if (lesson.status === "published" && lesson.editorial?.review_status !== "approved") {
      errors.push(`${label}: published lessons must be educator-approved`);
    }
    if (!lesson.body?.explanation_ml && !lesson.body?.teaching_note_ml) {
      warnings.push(`${lesson.id || label}: no Malayalam explanation/teaching note`);
    }
    // Vocabulary lists, sound targets and authored practice sequences are valid
    // instructional examples even when a lesson is not dialogue-led.
    const examples = lesson.body?.examples
      ?? lesson.body?.dialogue
      ?? lesson.body?.listening_scripts
      ?? lesson.body?.vocabulary
      ?? lesson.body?.useful_verbs
      ?? lesson.body?.sound_targets
      ?? lesson.body?.stress_targets
      ?? lesson.body?.practice_sequence
      ?? lesson.body?.guided_speaking_sequence
      ?? lesson.body?.audio_recording_script?.items;
    if (!Array.isArray(examples) || examples.length === 0) {
      warnings.push(`${lesson.id || label}: no example, vocabulary, sound target or practice sequence`);
    }
    const vocabularyEntries = [
      ...(Array.isArray(lesson.body?.vocabulary) ? lesson.body.vocabulary : []),
      ...(Array.isArray(lesson.body?.useful_verbs) ? lesson.body.useful_verbs : []),
    ];
    for (const [wordIndex, word] of vocabularyEntries.entries()) {
      const wordLabel = (lesson.id || label) + " vocabulary[" + wordIndex + "]";
      for (const message of validateVocabularyEntry(word)) {
        errors.push(wordLabel + ": " + message);
      }
    }
    const exercises = lesson.body?.guided_practice;
    if (exercises !== undefined && !Array.isArray(exercises)) {
      errors.push(`${label}: guided_practice must be an array when supplied`);
    } else {
      for (const [exerciseIndex, exercise] of (exercises ?? []).entries()) {
        const exerciseLabel = `${lesson.id || label} guided_practice[${exerciseIndex}]`;
        if (!exercise || typeof exercise !== "object") {
          errors.push(`${exerciseLabel}: expected an object`);
          continue;
        }
        const prompt = exercise.prompt ?? exercise.prompt_en;
        const answers = exercise.answers ?? exercise.accepted_answers;
        if (typeof prompt !== "string" || !prompt.trim()) errors.push(`${exerciseLabel}: prompt is required`);
        if (!Array.isArray(answers) || answers.length === 0 || answers.some((answer) => typeof answer !== "string" || !answer.trim())) {
          errors.push(`${exerciseLabel}: one or more accepted answers are required`);
        }
        if (exercise.accepted_answers !== undefined) {
          if (!Array.isArray(exercise.accepted_answers)
            || exercise.accepted_answers.some((answer) => typeof answer !== "string" || !answer.trim())) {
            errors.push(`${exerciseLabel}: accepted_answers must contain only non-empty strings`);
          } else if (Array.isArray(answers)) {
            const normalizedAnswers = [...(Array.isArray(exercise.answers) ? exercise.answers : []), ...exercise.accepted_answers]
              .map((answer) => normalizeAcceptedAnswer(answer));
            if (new Set(normalizedAnswers).size !== normalizedAnswers.length) {
              errors.push(`${exerciseLabel}: accepted_answers must not duplicate a primary or alternate answer`);
            }
          }
        }
      }
    }
    // Enforce the learner-facing completeness contract for the dedicated
    // Malayalam-to-English Stage 1 pack, without constraining other seed packs.
    if (file === "ml-en-stage1-starter-pack.json" && lesson.stage === 1) {
      const objectives = lesson.learning_objectives;
      if (!Array.isArray(objectives) || objectives.length === 0) {
        errors.push(label + ": Stage 1 requires at least one learning objective");
      } else {
        const objectiveSet = new Set();
        for (const [objectiveIndex, objective] of objectives.entries()) {
          const objectiveLabel = label + " learning_objectives[" + objectiveIndex + "]";
          if (typeof objective !== "string" || !objective.trim() || objective.length > 200) {
            errors.push(objectiveLabel + ": objective must be non-empty text of at most 200 characters");
            continue;
          }
          const normalizedObjective = objective.normalize("NFKC").trim().replace(/\s+/gu, " ").toLocaleLowerCase("en");
          if (objectiveSet.has(normalizedObjective)) {
            errors.push(objectiveLabel + ": duplicate learning objective");
          }
          objectiveSet.add(normalizedObjective);
        }
      }
      const stageOneVocabulary = lesson.body?.vocabulary;
      if (!Array.isArray(stageOneVocabulary) || stageOneVocabulary.length < 3) {
        errors.push(label + ": Stage 1 requires at least three bilingual vocabulary entries");
      }
      const stageOneExamples = lesson.body?.examples;
      if (!Array.isArray(stageOneExamples) || stageOneExamples.length < 3) {
        errors.push(label + ": Stage 1 requires at least three bilingual examples");
      } else {
        for (const [exampleIndex, example] of stageOneExamples.entries()) {
          if (typeof example?.en !== "string" || !example.en.trim() || !containsMalayalamScript(example?.ml)) {
            errors.push(label + " examples[" + exampleIndex + "]: English and Malayalam example text are required");
          }
        }
      }
      if (!containsMalayalamScript(lesson.body?.explanation_ml)) {
        errors.push(label + ": Stage 1 requires a Malayalam-script explanation");
      }
      if (!Array.isArray(exercises) || exercises.length < 3) {
        errors.push(label + ": Stage 1 requires at least three guided practice turns");
      } else {
        for (const [exerciseIndex, exercise] of exercises.entries()) {
          const exerciseLabel = label + " guided_practice[" + exerciseIndex + "]";
          const prompt = exercise?.prompt ?? exercise?.prompt_en;
          if (!containsMalayalamScript(prompt)) {
            errors.push(exerciseLabel + ": prompt must include Malayalam-script learner input");
          }
          const answers = [
            ...(Array.isArray(exercise?.answers) ? exercise.answers : []),
            ...(Array.isArray(exercise?.accepted_answers) ? exercise.accepted_answers : [])
          ];
          if (answers.some((answer) => typeof answer === "string" && containsMalayalamScript(answer))) {
            errors.push(exerciseLabel + ": accepted answers must use target-language English, not Malayalam-script support text");
          }
        }
      }
      const teachingPoints = lesson.body?.teaching_points;
      if (!Array.isArray(teachingPoints) || teachingPoints.length < 2) {
        errors.push(label + ": Stage 1 requires at least two bilingual teaching points");
      } else {
        for (const [pointIndex, point] of teachingPoints.entries()) {
          const pointLabel = label + " teaching_points[" + pointIndex + "]";
          if (!containsMalayalamScript(point?.prompt_ml)) {
            errors.push(pointLabel + ": prompt_ml must contain Malayalam-script text");
          }
          if (typeof point?.target_en !== "string" || !point.target_en.trim()) {
            errors.push(pointLabel + ": target_en must contain English teaching text");
          }
          if (!containsMalayalamScript(point?.note_ml)) {
            errors.push(pointLabel + ": note_ml must contain a Malayalam-script teaching note");
          }
          if (point?.accepted_alternatives !== undefined
            && (!Array.isArray(point.accepted_alternatives)
              || point.accepted_alternatives.some((answer) => typeof answer !== "string" || !answer.trim()))) {
            errors.push(pointLabel + ": accepted_alternatives must contain only non-empty strings");
          }
          if (typeof point?.target_en === "string" && Array.isArray(point?.accepted_alternatives)
            && point.accepted_alternatives.every((answer) => typeof answer === "string" && answer.trim())) {
            const normalizedAnswers = [point.target_en, ...point.accepted_alternatives]
              .map((answer) => normalizeAcceptedAnswer(answer));
            if (new Set(normalizedAnswers).size !== normalizedAnswers.length) {
              errors.push(pointLabel + ": accepted_alternatives must not duplicate the target or each other");
            }
          }
        }
      }
      if (typeof lesson.body?.speaking_prompt !== "string" || !lesson.body.speaking_prompt.trim()) {
        errors.push(label + ": Stage 1 requires a speaking prompt for the Gabroo handoff");
      } else {
        if (lesson.body.speaking_prompt.length > 500) {
          errors.push(label + ": speaking_prompt must be at most 500 characters");
        }
        if (containsMalayalamScript(lesson.body.speaking_prompt)) {
          errors.push(label + ": speaking_prompt must contain English task text, not Malayalam-script learner guidance");
        }
        const normalizedSpeakingPrompt = lesson.body.speaking_prompt.normalize("NFKC").trim().toLocaleLowerCase("en").replace(/\s+/gu, " ");
        const previousSpeakingPromptLesson = speakingPromptOwners.get(normalizedSpeakingPrompt);
        if (previousSpeakingPromptLesson) {
          errors.push(label + ": speaking_prompt duplicates the task already used by " + previousSpeakingPromptLesson);
        } else {
          speakingPromptOwners.set(normalizedSpeakingPrompt, lesson.id || label);
        }
      }
      if (typeof lesson.body?.speaking_prompt_ml !== "string"
        || !lesson.body.speaking_prompt_ml.trim()
        || lesson.body.speaking_prompt_ml.length > 500) {
        errors.push(label + ": speaking_prompt_ml must be non-empty text of at most 500 characters");
      } else if (!containsMalayalamScript(lesson.body.speaking_prompt_ml)) {
        errors.push(label + ": speaking_prompt_ml must contain Malayalam-script learner instructions");
      }
      if (typeof lesson.body?.speaking_sentence_frame !== "string" || !lesson.body.speaking_sentence_frame.trim()) {
        errors.push(label + ": Stage 1 requires a speaking sentence frame");
      } else {
        const sentenceFrame = lesson.body.speaking_sentence_frame;
        if (sentenceFrame.length > 500) {
          errors.push(label + ": speaking_sentence_frame must be at most 500 characters");
        }
        if (containsMalayalamScript(sentenceFrame)) {
          errors.push(label + ": speaking_sentence_frame must contain English learner-facing text, not Malayalam-script instructions");
        }
        if (!/_{2,}/u.test(sentenceFrame)) {
          errors.push(label + ": speaking_sentence_frame must include at least one fill-in placeholder");
        }
      }
      const objectiveCount = Array.isArray(lesson.learning_objectives) ? lesson.learning_objectives.length : 0;
      const evidenceCount = Array.isArray(lesson.body?.speaking_completion_evidence)
        ? lesson.body.speaking_completion_evidence.length
        : 0;
      if (objectiveCount > 0 && evidenceCount < objectiveCount) {
        errors.push(label + ": speaking completion evidence must provide at least one evidence tag per learning objective");
      }
      const speakingEvidence = lesson.body?.speaking_completion_evidence;
      if (!Array.isArray(speakingEvidence) || speakingEvidence.length < 1 || speakingEvidence.length > 8) {
        errors.push(label + ": Stage 1 requires 1–8 speaking completion evidence tags");
      } else {
        const evidenceSet = new Set();
        for (const [evidenceIndex, tag] of speakingEvidence.entries()) {
          const evidenceLabel = label + " speaking_completion_evidence[" + evidenceIndex + "]";
          if (typeof tag !== "string" || !/^[a-z][a-z0-9_]{2,63}$/.test(tag)) {
            errors.push(evidenceLabel + ": evidence tags must be lowercase machine-readable identifiers");
          } else if (evidenceSet.has(tag)) {
            errors.push(evidenceLabel + ": duplicate speaking completion evidence tag " + tag);
          }
          evidenceSet.add(tag);
        }
      }
      if (typeof lesson.body?.quick_check?.prompt !== "string" || !lesson.body.quick_check.prompt.trim()
        || typeof lesson.body?.quick_check?.reference_answer !== "string" || !lesson.body.quick_check.reference_answer.trim()) {
        errors.push(label + ": Stage 1 requires a quick-check prompt and authoring reference answer");
      } else {
        const quickCheck = lesson.body.quick_check;
        if (!containsMalayalamScript(quickCheck.prompt)) {
          errors.push(label + ": quick-check prompt must contain Malayalam-script learner input");
        }
        if (containsMalayalamScript(quickCheck.reference_answer)) {
          errors.push(label + ": quick-check reference_answer must be target-language English");
        }
        if (quickCheck.accepted_answers !== undefined) {
          if (!Array.isArray(quickCheck.accepted_answers)
            || quickCheck.accepted_answers.some((answer) => typeof answer !== "string" || !answer.trim())) {
            errors.push(label + ": quick-check accepted_answers must contain only non-empty English strings");
          } else {
            if (quickCheck.accepted_answers.some((answer) => containsMalayalamScript(answer))) {
              errors.push(label + ": quick-check accepted_answers must use target-language English");
            }
            const normalizedAnswers = [quickCheck.reference_answer, ...quickCheck.accepted_answers]
              .map((answer) => normalizeAcceptedAnswer(answer));
            if (new Set(normalizedAnswers).size !== normalizedAnswers.length) {
              errors.push(label + ": quick-check accepted_answers must not duplicate the reference answer or each other");
            }
          }
        }
      }
    }
    // Optional, authoring-only misconception guidance. Keep it out of learner
    // runtime projections until reviewed and deliberately mapped into feedback.
    if (file === "ml-en-stage1-starter-pack.json" && lesson.stage === 1
      && lesson.body?.common_error_guidance !== undefined) {
      const guidance = lesson.body.common_error_guidance;
      const guidanceLabel = (lesson.id || label) + " common_error_guidance";
      if (!Array.isArray(guidance) || guidance.length < 1 || guidance.length > 5) {
        errors.push(guidanceLabel + ": must contain 1–5 guidance entries when supplied");
      } else {
        const guidanceIds = new Set();
        for (const [guidanceIndex, entry] of guidance.entries()) {
          const entryLabel = guidanceLabel + "[" + guidanceIndex + "]";
          if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
            errors.push(entryLabel + ": expected an object");
            continue;
          }
          const allowedGuidanceKeys = new Set(["id", "learner_response_pattern", "likely_issue", "explanation_ml", "retry_prompt_ml", "accepted_repairs"]);
          for (const key of Object.keys(entry)) {
            if (!allowedGuidanceKeys.has(key)) errors.push(entryLabel + ": unsupported field " + key);
          }
          if (typeof entry.id !== "string" || !/^[a-z][a-z0-9_]{2,63}$/.test(entry.id)) {
            errors.push(entryLabel + ": id must be a lowercase machine-readable identifier");
          } else if (guidanceIds.has(entry.id)) {
            errors.push(entryLabel + ": duplicate common-error guidance id " + entry.id);
          } else {
            guidanceIds.add(entry.id);
          }
          for (const [field, maxLength] of [["learner_response_pattern", 240], ["likely_issue", 240]]) {
            if (typeof entry[field] !== "string" || !entry[field].trim() || entry[field].length > maxLength) {
              errors.push(entryLabel + ": " + field + " must be non-empty text of at most " + maxLength + " characters");
            }
          }
          for (const field of ["explanation_ml", "retry_prompt_ml"]) {
            if (typeof entry[field] !== "string" || !entry[field].trim() || entry[field].length > 500
              || !containsMalayalamScript(entry[field])) {
              errors.push(entryLabel + ": " + field + " must contain Malayalam-script text of at most 500 characters");
            }
          }
          if (!Array.isArray(entry.accepted_repairs) || entry.accepted_repairs.length < 1 || entry.accepted_repairs.length > 5
            || entry.accepted_repairs.some(answer => typeof answer !== "string" || !answer.trim() || answer.length > 240 || !isLatinScriptText(answer))) {
            errors.push(entryLabel + ": accepted_repairs must contain 1–5 non-empty English examples of at most 240 characters");
          } else {
            const normalizedRepairs = entry.accepted_repairs.map(normalizeAcceptedAnswer);
            if (new Set(normalizedRepairs).size !== normalizedRepairs.length) {
              errors.push(entryLabel + ": accepted_repairs must not contain duplicate examples");
            }
            if (typeof entry.learner_response_pattern === "string"
              && entry.accepted_repairs.some(repair =>
                normalizeLearnerResponseForComparison(repair)
                  === normalizeLearnerResponseForComparison(entry.learner_response_pattern))) {
              errors.push(entryLabel + ": accepted_repairs must correct the learner_response_pattern, not repeat it");
            }
          }
        }
      }
    }
    lessons.push({ ...lesson, _source: file });
  }

  if (document.audio_assets !== undefined) {
    if (file !== "stage-one-listening-script-pack.json") {
      errors.push(`${file}: audio_assets are only allowed in the dedicated listening script pack`);
    }
    if (!Array.isArray(document.audio_assets) || document.audio_assets.length === 0) {
      errors.push(`${file}: audio_assets must be a non-empty array`);
    } else {
      for (const [assetIndex, asset] of document.audio_assets.entries()) {
        const label = `${file} audio_assets[${assetIndex}]`;
        if (!asset || typeof asset !== "object" || Array.isArray(asset)) {
          errors.push(`${label}: expected an audio asset object`);
          continue;
        }
        for (const key of ["id", "lesson_id", "title", "purpose", "speaker_notes"]) {
          if (typeof asset[key] !== "string" || !asset[key].trim()) errors.push(`${label}: ${key} is required`);
        }
        if (asset.audio_status !== "script_only") errors.push(`${label}: assets must remain script_only until recording QA`);
        if (asset.transcript_policy !== "hide_until_first_attempt") errors.push(`${label}: transcript must stay hidden until the first listening attempt`);
        if (!Array.isArray(asset.playback_profiles) || !asset.playback_profiles.includes("slow_clear") || !asset.playback_profiles.includes("natural_paced")) {
          errors.push(`${label}: slow_clear and natural_paced playback profiles are required`);
        }
        if (!Array.isArray(asset.turns) || asset.turns.length < 4 || asset.turns.length > 12) {
          errors.push(`${label}: listening script requires 4–12 dialogue turns`);
        } else {
          for (const [turnIndex, turn] of asset.turns.entries()) {
            if (!turn || typeof turn.speaker !== "string" || !turn.speaker.trim() || typeof turn.text !== "string" || !turn.text.trim()) {
              errors.push(`${label} turns[${turnIndex}]: speaker and spoken text are required`);
            }
          }
        }
        if (!Array.isArray(asset.checks) || asset.checks.length < 2 || asset.checks.length > 5) {
          errors.push(`${label}: 2–5 listening comprehension checks are required`);
        } else {
          const checkIds = new Set();
          for (const [checkIndex, check] of asset.checks.entries()) {
            const checkLabel = `${label} checks[${checkIndex}]`;
            if (!check || typeof check.id !== "string" || !/^[a-z0-9-]{1,40}$/.test(check.id) || checkIds.has(check.id)) {
              errors.push(`${checkLabel}: a unique machine-readable check id is required`);
            }
            checkIds.add(check?.id);
            if (!containsMalayalamScript(check?.prompt_ml)) errors.push(`${checkLabel}: prompt_ml must contain Malayalam-script text`);
            if (!Array.isArray(check?.choices) || check.choices.length < 2 || check.choices.length > 4) {
              errors.push(`${checkLabel}: 2–4 answer choices are required`);
            } else {
              const choiceIds = new Set();
              for (const [choiceIndex, choice] of check.choices.entries()) {
                const choiceLabel = `${checkLabel} choices[${choiceIndex}]`;
                if (typeof choice?.id !== "string" || !/^[a-z0-9_-]{1,40}$/.test(choice.id)) {
                  errors.push(`${choiceLabel}: id must be a lowercase machine-readable identifier`);
                } else if (choiceIds.has(choice.id)) {
                  errors.push(`${choiceLabel}: duplicate choice id ${choice.id}`);
                } else {
                  choiceIds.add(choice.id);
                }
                if (typeof choice?.label !== "string" || !choice.label.trim()) {
                  errors.push(`${choiceLabel}: non-empty answer label is required`);
                }
              }
              if (typeof check.correct_option_id !== "string" || !choiceIds.has(check.correct_option_id)) {
                errors.push(`${checkLabel}: correct_option_id must reference an existing valid choice`);
              }
            }
            if (typeof check?.evidence_tag !== "string" || !/^[a-z][a-z0-9_]{2,63}$/.test(check.evidence_tag)) {
              errors.push(`${checkLabel}: a valid listening evidence tag is required`);
            }
          }
        }
        if (!Array.isArray(asset.production_notes) || asset.production_notes.length < 1 || asset.production_notes.some(note => typeof note !== "string" || !note.trim())) {
          errors.push(`${label}: audio production notes are required`);
        }
        listeningAssets.push({ ...asset, _source: file });
      }
    }
  }
}

const byId = new Map();
for (const lesson of lessons) {
  if (byId.has(lesson.id)) errors.push(`${lesson._source}: duplicate lesson id ${lesson.id}`);
  else byId.set(lesson.id, lesson);
}

const listeningIds = new Set();
for (const asset of listeningAssets) {
  if (listeningIds.has(asset.id)) errors.push(`${asset._source}: duplicate listening asset id ${asset.id}`);
  listeningIds.add(asset.id);
  if (!byId.has(asset.lesson_id)) errors.push(`${asset.id}: unresolved lesson_id ${asset.lesson_id}`);
}

// The dedicated Malayalam-to-English Stage 1 curriculum must have at least one
// listening script per lesson. Extra scripts are allowed for complementary skills.
const stageOneLessons = lessons.filter(
  lesson => lesson._source === "ml-en-stage1-starter-pack.json" && lesson.stage === 1,
);
for (const lesson of stageOneLessons) {
  if (!listeningAssets.some(asset => asset.lesson_id === lesson.id)) {
    errors.push(`${lesson.id}: Stage 1 requires at least one listening script`);
  }
}

for (const lesson of lessons) {
  for (const prerequisite of lesson.prerequisites ?? []) {
    if (!byId.has(prerequisite)) {
      errors.push(`${lesson.id}: unresolved prerequisite ${prerequisite}`);
    } else if (byId.get(prerequisite).stage > lesson.stage) {
      errors.push(`${lesson.id}: prerequisite ${prerequisite} belongs to a later stage`);
    }
  }
}

// Detect prerequisite cycles so learners cannot be trapped in an impossible path.
const visiting = new Set();
const visited = new Set();
function visit(id, trail = []) {
  if (visiting.has(id)) {
    errors.push(`prerequisite cycle: ${[...trail, id].join(" -> ")}`);
    return;
  }
  if (visited.has(id)) return;
  visiting.add(id);
  const lesson = byId.get(id);
  for (const prerequisite of lesson?.prerequisites ?? []) {
    if (byId.has(prerequisite)) visit(prerequisite, [...trail, id]);
  }
  visiting.delete(id);
  visited.add(id);
}
for (const id of byId.keys()) visit(id);

// Validate every authoring-only enrichment batch without importing it into learner content.
const enrichmentDirectory = join(root, "content", "editorial");
const enrichedLessonIds = new Set();
const enrichmentContentIds = new Set();
const enrichmentErrorPatterns = new Map();
const enrichmentReviewIds = [];
const enrichmentFiles = (await readdir(enrichmentDirectory))
  .filter(name => /^stage-one-enrichment-batch-\d{2}\.json$/.test(name))
  .sort();
if (enrichmentFiles.length === 0) {
  errors.push("No Stage 1 editorial enrichment batches were found.");
}
for (const enrichmentFile of enrichmentFiles) {
  const enrichmentPath = join(seedDirectory, "..", "editorial", enrichmentFile);
  try {
    const enrichment = JSON.parse(await readFile(enrichmentPath, "utf8"));
    const prefix = enrichmentFile + ":";
    if (enrichment.schema_version !== "1.0") errors.push(prefix + " unsupported schema_version");
    const expectedContentId = "ml-en-stage1-enrichment-batch-" + enrichmentFile.match(/(\d{2})\.json$/)?.[1];
    if (typeof enrichment.content_id !== "string" || !/^ml-en-stage1-enrichment-batch-\d{2}$/.test(enrichment.content_id)) {
      errors.push(prefix + " content_id must be a unique Stage 1 enrichment identifier");
    } else if (enrichment.content_id !== expectedContentId) {
      errors.push(prefix + " content_id must match the batch filename (" + expectedContentId + ")");
    } else if (enrichmentContentIds.has(enrichment.content_id)) {
      errors.push(prefix + " duplicate content_id " + enrichment.content_id);
    } else {
      enrichmentContentIds.add(enrichment.content_id);
    }
    if (typeof enrichment.version !== "string" || !/^\d+\.\d+\.\d+$/.test(enrichment.version)) {
      errors.push(prefix + " version must be a semantic version");
    }
    if (enrichment.locale !== "ml-IN" || !Array.isArray(enrichment.language_pair)
      || enrichment.language_pair.length !== 2 || enrichment.language_pair[0] !== "ml" || enrichment.language_pair[1] !== "en"
      || enrichment.direction !== "ml_to_en" || enrichment.stage !== 1) {
      errors.push(prefix + " language pair, locale, direction and stage must match Malayalam-to-English Stage 1");
    }
    if (typeof enrichment.purpose !== "string" || !enrichment.purpose.trim()) {
      errors.push(prefix + " purpose must explain the editorial supplement");
    }
    if (enrichment.status !== "draft") errors.push(prefix + " enrichment must remain draft");
    if (enrichment.import_policy !== "do_not_import_until_editorial_approval_and_schema_integration") {
      errors.push(prefix + " learner import must remain blocked pending editorial approval and schema integration");
    }
    if (enrichment.editorial?.review_status !== "pending") {
      errors.push(prefix + " editorial review must remain pending");
    }
    const requiredReviewerRoles = ["English educator", "Fluent Kerala Malayalam editor", "Learning designer"];
    if (!Array.isArray(enrichment.editorial?.reviewer_roles)
      || requiredReviewerRoles.some(role => !enrichment.editorial.reviewer_roles.includes(role))
      || typeof enrichment.editorial?.review_note !== "string" || !enrichment.editorial.review_note.trim()) {
      errors.push(prefix + " editorial metadata must name all required reviewer roles and include a review note");
    }
    if (!Array.isArray(enrichment.lessons) || enrichment.lessons.length === 0) {
      errors.push(prefix + " lessons must be a non-empty array");
      continue;
    }
    const enrichmentIds = new Set();
    for (const [index, item] of enrichment.lessons.entries()) {
      const label = enrichmentFile + " lessons[" + index + "]";
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        errors.push(label + ": expected an enrichment object");
        continue;
      }
      if (typeof item.lesson_id !== "string" || !byId.has(item.lesson_id)) {
        errors.push(label + ": lesson_id must reference a lesson in the validated seed");
      } else {
        enrichedLessonIds.add(item.lesson_id);
      }
      if (typeof item.lesson_id === "string" && typeof enrichment.content_id === "string") {
        enrichmentReviewIds.push(enrichment.content_id + "::" + item.lesson_id);
      }
      if (typeof item.lesson_id === "string" && byId.has(item.lesson_id) && enrichmentIds.has(item.lesson_id)) {
        errors.push(label + ": duplicate enrichment for " + item.lesson_id + " within this batch");
      }
      enrichmentIds.add(item.lesson_id);
      const independent = item.independent_practice;
      if (!independent || typeof independent !== "object" || Array.isArray(independent)) {
        errors.push(label + ": independent_practice must be an object");
      } else {
        if (typeof independent.task_type !== "string" || !/^[a-z][a-z0-9_]{2,63}$/.test(independent.task_type)) {
          errors.push(label + ": independent_practice.task_type must be a machine-readable identifier");
        }
        if (!containsMalayalamScript(independent.prompt_ml)) {
          errors.push(label + ": independent_practice.prompt_ml must contain Malayalam-script text");
        }
        if (typeof independent.learner_instruction_en !== "string" || !independent.learner_instruction_en.trim()) {
          errors.push(label + ": independent_practice.learner_instruction_en is required");
        }
        if (!Array.isArray(independent.constraints) || independent.constraints.length < 2
          || independent.constraints.some(value => typeof value !== "string" || !value.trim())) {
          errors.push(label + ": independent_practice.constraints must contain at least two non-empty instructions");
        }
        if (!Array.isArray(independent.expected_evidence) || independent.expected_evidence.length < 1
          || independent.expected_evidence.length > 8
          || independent.expected_evidence.some(tag => typeof tag !== "string" || !/^[a-z][a-z0-9_]{2,63}$/.test(tag))
          || new Set(independent.expected_evidence).size !== independent.expected_evidence.length) {
          errors.push(label + ": independent_practice.expected_evidence must contain 1–8 unique machine-readable tags");
        }
        if (typeof independent.feedback_policy !== "string" || !independent.feedback_policy.trim()) {
          errors.push(label + ": independent_practice.feedback_policy is required");
        }
      }
      if (!Array.isArray(item.common_errors) || item.common_errors.length < 2 || item.common_errors.length > 4) {
        errors.push(label + ": common_errors must contain 2–4 lesson-specific entries");
      } else {
        for (const [errorIndex, error] of item.common_errors.entries()) {
          const errorLabel = label + " common_errors[" + errorIndex + "]";
          if (typeof error?.learner_pattern === "string" && error.learner_pattern.trim()) {
            const normalizedPattern = error.learner_pattern.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
            const patternKey = item.lesson_id + "::" + normalizedPattern;
            const previous = enrichmentErrorPatterns.get(patternKey);
            if (previous) {
              warnings.push(errorLabel + ": repeated learner error pattern also appears in " + previous);
            } else {
              enrichmentErrorPatterns.set(patternKey, errorLabel);
            }
          }
          if (typeof error?.learner_pattern !== "string" || !error.learner_pattern.trim()
            || typeof error?.correction_en !== "string" || !error.correction_en.trim()
            || !containsMalayalamScript(error?.explanation_ml)
            || !containsMalayalamScript(error?.retry_prompt_ml)) {
            errors.push(errorLabel + ": learner pattern, English correction, Malayalam explanation and Malayalam retry prompt are required");
          }
        }
      }
      const review = item.spaced_review;
      if (!review || !containsMalayalamScript(review.prompt_ml)
        || typeof review.context !== "string" || !review.context.trim()
        || !Array.isArray(review.success_criteria) || review.success_criteria.length < 2
        || review.success_criteria.some(criterion => typeof criterion !== "string" || !criterion.trim())) {
        errors.push(label + ": spaced_review requires a Malayalam prompt, fresh context and at least two non-empty success criteria");
      }
    }
  } catch (error) {
    errors.push(enrichmentFile + ": unable to validate editorial supplement (" + error.message + ")");
  }
}

for (const lesson of stageOneLessons) {
  if (!enrichedLessonIds.has(lesson.id)) {
    errors.push("Stage 1 editorial enrichment is missing lesson " + lesson.id);
  }
}
console.log(`Stage 1 editorial enrichment coverage: ${enrichedLessonIds.size}/${stageOneLessons.length} lessons across ${enrichmentFiles.length} batches`);

// Validate the editorial review register as a coverage and approval-integrity record.
// This does not require draft content to be approved; it prevents missing review rows
// and prevents an item from claiming approval before every required reviewer signs off.
const reviewRegisterPath = join(root, "content", "review", "stage-one-review-register.json");
try {
  const register = JSON.parse(await readFile(reviewRegisterPath, "utf8"));
  if (register.schema_version !== "gabenglish.editorial-review-register.v1") {
    errors.push("stage-one-review-register.json: unsupported schema_version");
  }
  const expectedLessons = stageOneLessons.map(lesson => lesson.id).sort();
  const expectedListening = listeningAssets.map(asset => asset.id).sort();
  const expectedEnrichment = [...enrichmentReviewIds].sort();
  const reviewSets = [
    {
      name: "lesson_reviews",
      expected: expectedLessons,
      actual: register.lesson_reviews,
      roles: ["kerala_malayalam_editor", "english_language_editor", "learning_designer"],
    },
    {
      name: "listening_reviews",
      expected: expectedListening,
      actual: register.listening_reviews,
      roles: ["kerala_malayalam_editor", "english_language_editor", "listening_assessment_designer", "audio_qa"],
    },
    {
      name: "enrichment_reviews",
      expected: expectedEnrichment,
      actual: register.enrichment_reviews,
      roles: ["kerala_malayalam_editor", "english_language_editor", "learning_designer"],
    },
  ];
  const validRoleStatuses = new Set(["pending", "in_review", "changes_requested", "approved", "not_applicable"]);
  const validItemStatuses = new Set(["pending_review", "in_review", "changes_requested", "approved", "blocked"]);
  for (const set of reviewSets) {
    if (!Array.isArray(set.actual)) {
      errors.push("stage-one-review-register.json: " + set.name + " must be an array");
      continue;
    }
    const actualIds = set.actual.map(item => item?.id).filter(id => typeof id === "string");
    const actualSet = new Set(actualIds);
    if (actualSet.size !== actualIds.length) {
      errors.push("stage-one-review-register.json: " + set.name + " contains duplicate ids");
    }
    for (const id of set.expected) {
      if (!actualSet.has(id)) errors.push("stage-one-review-register.json: " + set.name + " is missing " + id);
    }
    for (const id of actualSet) {
      if (!set.expected.includes(id)) errors.push("stage-one-review-register.json: " + set.name + " has unknown id " + id);
    }
    for (const item of set.actual) {
      if (!item || typeof item !== "object") continue;
      if (!validItemStatuses.has(item.status)) {
        errors.push("stage-one-review-register.json " + item.id + ": invalid item status");
      }
      const reviewerMap = item.reviewers;
      if (!reviewerMap || typeof reviewerMap !== "object" || Array.isArray(reviewerMap)) {
        errors.push("stage-one-review-register.json " + item.id + ": reviewers must be an object");
        continue;
      }
      for (const role of set.roles) {
        const review = reviewerMap[role];
        if (!review || typeof review !== "object") {
          errors.push("stage-one-review-register.json " + item.id + ": missing reviewer role " + role);
          continue;
        }
        if (!validRoleStatuses.has(review.status)) {
          errors.push("stage-one-review-register.json " + item.id + ": invalid status for " + role);
        }
        if (review.status === "approved") {
          if (typeof review.reviewer !== "string" || !review.reviewer.trim()) {
            errors.push("stage-one-review-register.json " + item.id + ": approved " + role + " requires reviewer identity");
          }
          if (!isIsoTimestamp(review.reviewed_at)) {
            errors.push("stage-one-review-register.json " + item.id + ": approved " + role + " requires a real ISO-8601 reviewed_at timestamp with an explicit timezone");
          }
        }
      }
      const allRequiredApproved = set.roles.every(role => reviewerMap[role]?.status === "approved");
      if (item.status === "approved" && !allRequiredApproved) {
        errors.push("stage-one-review-register.json " + item.id + ": item cannot be approved before every required reviewer signs off");
      }
      if (item.status === "approved" && item.decision !== "approved") {
        errors.push("stage-one-review-register.json " + item.id + ": approved item requires decision=approved");
      }
      if (item.decision === "approved" && item.status !== "approved") {
        errors.push("stage-one-review-register.json " + item.id + ": approved decision requires item status=approved");
      }
    }
  }
  const expectedLessonCount = expectedLessons.length;
  const expectedListeningCount = expectedListening.length;
  const approvedEnrichmentCount = Array.isArray(register.enrichment_reviews)
    ? register.enrichment_reviews.filter(item => item?.status === "approved").length
    : 0;
  if (register.summary?.approved_enrichment_entries !== approvedEnrichmentCount) {
    errors.push("stage-one-review-register.json: approved_enrichment_entries summary does not match enrichment review decisions");
  }
  if (register.summary?.lesson_count !== expectedLessonCount
    || register.summary?.listening_script_count !== expectedListeningCount
    || register.summary?.enrichment_entry_count !== expectedEnrichment.length) {
    errors.push("stage-one-review-register.json: summary counts do not match validated Stage 1 content");
  }
} catch (error) {
  errors.push("stage-one-review-register.json: unable to validate editorial review register (" + error.message + ")");
}

// Keep the recording plan complete and explicitly non-playable until human gates pass.
const recordingManifestPath = join(root, "content", "review", "stage-one-listening-recording-manifest.json");
try {
  const manifest = JSON.parse(await readFile(recordingManifestPath, "utf8"));
  if (manifest.schema_version !== "gabenglish.listening-recording-manifest.v1") {
    errors.push("stage-one-listening-recording-manifest.json: unsupported schema_version");
  }
  if (manifest.status !== "planning_only") {
    errors.push("stage-one-listening-recording-manifest.json: initial status must remain planning_only");
  }
  if (manifest.release_policy?.no_recording_before_script_editorial_approval !== true
    || manifest.release_policy?.no_learner_playback_before_audio_qa_approval !== true
    || manifest.release_policy?.no_provider_or_paid_generation_authorized !== true) {
    errors.push("stage-one-listening-recording-manifest.json: recording and playback safety gates must remain enabled");
  }
  const expectedSlots = listeningAssets.flatMap(asset => ["slow_clear", "natural_paced"].map(profile => asset.id + "." + profile));
  if (!Array.isArray(manifest.assets)) {
    errors.push("stage-one-listening-recording-manifest.json: assets must be an array");
  } else {
    const ids = manifest.assets.map(asset => asset?.id).filter(id => typeof id === "string");
    const idSet = new Set(ids);
    if (idSet.size !== ids.length) errors.push("stage-one-listening-recording-manifest.json: duplicate recording slot ids");
    for (const id of expectedSlots) {
      if (!idSet.has(id)) errors.push("stage-one-listening-recording-manifest.json: missing recording slot " + id);
    }
    for (const id of idSet) {
      if (!expectedSlots.includes(id)) errors.push("stage-one-listening-recording-manifest.json: unknown recording slot " + id);
    }
    for (const slot of manifest.assets) {
      if (!slot || typeof slot !== "object") continue;
      const slotLabel = "stage-one-listening-recording-manifest.json " + slot.id;
      const expectedProfile = typeof slot.id === "string" ? slot.id.slice(slot.id.lastIndexOf(".") + 1) : "";
      const sourceAsset = listeningAssets.find(asset => asset.id === slot.listening_script_id);
      if (!["slow_clear", "natural_paced"].includes(slot.profile)) {
        errors.push(slotLabel + ": invalid playback profile");
      } else if (slot.profile !== expectedProfile) {
        errors.push(slotLabel + ": profile must match the recording slot id suffix");
      }
      if (!sourceAsset) {
        errors.push(slotLabel + ": listening_script_id must reference a validated Stage 1 listening script");
      } else if (slot.lesson_id !== sourceAsset.lesson_id) {
        errors.push(slotLabel + ": lesson_id must match the referenced listening script");
      }
      if (slot.status !== "blocked_pending_script_approval" || slot.qa_status !== "not_started") {
        errors.push("stage-one-listening-recording-manifest.json " + slot.id + ": initial recording and QA statuses must remain blocked/not_started");
      }
      for (const field of ["audio_file", "checksum_sha256", "duration_ms", "recorded_by", "recorded_at", "qa_reviewer", "qa_reviewed_at"]) {
        if (slot[field] !== null) errors.push(slotLabel + ": " + field + " must remain null before recording");
      }
      const requiredChecks = [
        "script_approved",
        "speaker_assignment_confirmed",
        "wording_matches_approved_script",
        "pronunciation_checked",
        "intelligibility_phone_speaker",
        "intelligibility_headphones",
        "no_clipping_or_distortion",
        "noise_floor_acceptable",
        "leading_trailing_silence_checked",
        "loudness_consistent",
        "playback_profile_verified",
        "transcript_timing_verified"
      ];
      if (!slot.checks || typeof slot.checks !== "object" || Array.isArray(slot.checks)) {
        errors.push(slotLabel + ": checks must be an object containing every audio QA gate");
      } else {
        for (const check of requiredChecks) {
          if (slot.checks[check] !== "pending") {
            errors.push(slotLabel + ": " + check + " must remain pending before recording and QA");
          }
        }
        for (const check of Object.keys(slot.checks)) {
          if (!requiredChecks.includes(check)) {
            errors.push(slotLabel + ": unknown audio QA check " + check);
          }
        }
      }
      if (!Array.isArray(slot.notes)) {
        errors.push(slotLabel + ": notes must be an array");
      }
    }
  }
  if (manifest.assets?.length !== expectedSlots.length) {
    errors.push("stage-one-listening-recording-manifest.json: expected exactly two planned profile slots per listening script");
  }
} catch (error) {
  errors.push("stage-one-listening-recording-manifest.json: unable to validate recording manifest (" + error.message + ")");
}

console.log(`Curriculum validation: ${lessons.length} lessons and ${listeningAssets.length} listening scripts across ${files.length} files`);
console.log(`Errors: ${errors.length} · Warnings: ${warnings.length}`);
for (const warning of warnings) console.warn(`WARN  ${warning}`);
for (const error of errors) console.error(`ERROR ${error}`);
if (errors.length) process.exit(1);
console.log("Curriculum structure and prerequisite graph are valid. Editorial review is still required.");
