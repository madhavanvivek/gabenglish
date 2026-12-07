#!/usr/bin/env node
/**
 * Validate the authored Gabenglish seed curriculum before it is imported.
 * Draft content is checked for structural integrity, not editorial approval.
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const seedDirectory = join(root, "content", "seed");
const errors = [];
const warnings = [];
const lessons = [];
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

  if (file === "ml-en-stage1-listening-dialogues.json" || Array.isArray(document.dialogues)) {
    const hasMalayalam = (value) => typeof value === "string" && /[\\u0D00-\\u0D7F]/u.test(value);
    if (document.status !== "draft" || !Array.isArray(document.dialogues) || document.dialogues.length === 0) {
      errors.push(`${file}: expected a draft document with a non-empty dialogues array`);
      continue;
    }
    const ids = new Set();
    for (const [index, dialogue] of document.dialogues.entries()) {
      const label = `${file} dialogues[${index}]`;
      for (const key of ["id", "title", "level", "progression"]) {
        if (typeof dialogue?.[key] !== "string" || !dialogue[key].trim()) errors.push(`${label}: missing non-empty ${key}`);
      }
      if (ids.has(dialogue.id)) errors.push(`${label}: duplicate dialogue id ${dialogue.id}`);
      ids.add(dialogue.id);
      if (!Array.isArray(dialogue.learning_objectives) || dialogue.learning_objectives.length === 0) errors.push(`${label}: learning objectives are required`);
      if (!Array.isArray(dialogue.turns) || dialogue.turns.length < 2) errors.push(`${label}: at least two turns are required`);
      for (const [turnIndex, turn] of (dialogue.turns ?? []).entries()) {
        const turnLabel = `${label} turns[${turnIndex}]`;
        if (typeof turn?.speaker !== "string" || !turn.speaker.trim()) errors.push(`${turnLabel}: speaker is required`);
        if (typeof turn?.en !== "string" || !/[A-Za-z]/u.test(turn.en)) errors.push(`${turnLabel}: English text is required`);
        if (turn?.ml !== undefined && !hasMalayalam(turn.ml)) errors.push(`${turnLabel}: supplied Malayalam support must contain Malayalam-script text`);
      }
      if (!Array.isArray(dialogue.comprehension) || dialogue.comprehension.length === 0) errors.push(`${label}: comprehension questions are required`);
      for (const [qIndex, question] of (dialogue.comprehension ?? []).entries()) {
        const qLabel = `${label} comprehension[${qIndex}]`;
        if (typeof question?.prompt_en !== "string" || !question.prompt_en.trim()) errors.push(`${qLabel}: English prompt is required`);
        if (!hasMalayalam(question?.prompt_ml)) errors.push(`${qLabel}: Malayalam prompt is required`);
        if (!Array.isArray(question?.accepted_meanings) || question.accepted_meanings.length === 0) errors.push(`${qLabel}: accepted meanings are required`);
      }
      if (typeof dialogue.speak_back?.prompt_en !== "string" || !dialogue.speak_back.prompt_en.trim()) errors.push(`${label}: spoken response prompt is required`);
      if (dialogue.speak_back?.prompt_ml !== undefined && !hasMalayalam(dialogue.speak_back.prompt_ml)) errors.push(`${label}: supplied Malayalam spoken response prompt must contain Malayalam-script text`);
      if (typeof dialogue.speak_back?.sentence_frame !== "string" || !dialogue.speak_back.sentence_frame.trim()) errors.push(`${label}: spoken response sentence frame is required`);
      if (!Array.isArray(dialogue.speak_back?.model_responses) || dialogue.speak_back.model_responses.length === 0) errors.push(`${label}: model response examples are required`);
    }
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
    const hasMalayalam = (value) => typeof value === "string" && /[\u0D00-\u0D7F]/u.test(value);
    const vocabularyEntries = [
      ...(Array.isArray(lesson.body?.vocabulary) ? lesson.body.vocabulary : []),
      ...(Array.isArray(lesson.body?.useful_verbs) ? lesson.body.useful_verbs : []),
    ];
    for (const [wordIndex, word] of vocabularyEntries.entries()) {
      const wordLabel = `${lesson.id || label} vocabulary[${wordIndex}]`;
      // Accept the Stage 1 seed's learner-facing term/meaning/example shape
      // as well as the legacy en/ml/example/example_ml interchange shape.
      if (typeof word.term === "string" || typeof word.meaning === "string") {
        if (typeof word.term !== "string" || !/[A-Za-z]/u.test(word.term)) {
          errors.push(`${wordLabel}: term must contain English text`);
        }
        if (!hasMalayalam(word.meaning)) {
          errors.push(`${wordLabel}: meaning must contain Malayalam-script text`);
        }
        if (typeof word.example !== "string" || !/[A-Za-z]/u.test(word.example)) {
          errors.push(`${wordLabel}: example must contain English text`);
        }
      } else {
        for (const key of ["en", "ml", "example", "example_ml"]) {
          if (typeof word[key] !== "string" || !word[key].trim()) {
            errors.push(`${wordLabel}: missing bilingual field ${key}`);
          }
        }
        if (typeof word.en !== "string" || !/[A-Za-z]/u.test(word.en)) {
          errors.push(`${wordLabel}: en must contain English text`);
        }
        if (!hasMalayalam(word.ml)) errors.push(`${wordLabel}: ml must contain Malayalam-script text`);
        if (typeof word.example !== "string" || !/[A-Za-z]/u.test(word.example)) {
          errors.push(`${wordLabel}: example must contain English text`);
        }
        if (!hasMalayalam(word.example_ml)) {
          errors.push(`${wordLabel}: example_ml must contain Malayalam-script text`);
        }
      }
    }
    const listening = lesson.body?.listening_activity;
    if (listening !== undefined) {
      const listeningLabel = `${lesson.id || label} listening_activity`;
      if (!listening || typeof listening !== "object" || Array.isArray(listening)) {
        errors.push(`${listeningLabel}: expected a listening activity object`);
      } else {
        for (const key of ["id", "title", "instruction", "speaking_prompt", "speaking_sentence_frame"]) {
          if (typeof listening[key] !== "string" || !listening[key].trim()) errors.push(`${listeningLabel}: ${key} is required`);
        }
        if (!Array.isArray(listening.turns) || listening.turns.length < 2) errors.push(`${listeningLabel}: at least two turns are required`);
        for (const [turnIndex, turn] of (listening.turns ?? []).entries()) {
          if (typeof turn?.speaker !== "string" || !turn.speaker.trim()) errors.push(`${listeningLabel} turns[${turnIndex}]: speaker is required`);
          if (typeof turn?.target !== "string" || !/[A-Za-z]/u.test(turn.target)) errors.push(`${listeningLabel} turns[${turnIndex}]: English target is required`);
          if (turn?.support !== undefined && !hasMalayalam(turn.support)) errors.push(`${listeningLabel} turns[${turnIndex}]: support must contain Malayalam text`);
        }
        if (!Array.isArray(listening.comprehension) || listening.comprehension.length === 0) errors.push(`${listeningLabel}: comprehension questions are required`);
        for (const [questionIndex, question] of (listening.comprehension ?? []).entries()) {
          if (typeof question?.id !== "string" || !question.id.trim()) errors.push(`${listeningLabel} comprehension[${questionIndex}]: id is required`);
          if (typeof question?.prompt !== "string" || !question.prompt.trim()) errors.push(`${listeningLabel} comprehension[${questionIndex}]: prompt is required`);
          if (!Array.isArray(question?.accepted_meanings) || question.accepted_meanings.length === 0) errors.push(`${listeningLabel} comprehension[${questionIndex}]: accepted meanings are required`);
        }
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
      }
    }
    // Enforce the learner-facing completeness contract for the dedicated
    // Malayalam-to-English Stage 1 pack, without constraining other seed packs.
    if (file === "ml-en-stage1-starter-pack.json" && lesson.stage === 1) {
      const stageOneExamples = lesson.body?.examples;
      if (!Array.isArray(stageOneExamples) || stageOneExamples.length < 3) {
        errors.push(label + ": Stage 1 requires at least three bilingual examples");
      } else {
        for (const [exampleIndex, example] of stageOneExamples.entries()) {
          if (typeof example?.en !== "string" || !example.en.trim() || !hasMalayalam(example?.ml)) {
            errors.push(label + " examples[" + exampleIndex + "]: English and Malayalam example text are required");
          }
        }
      }
      if (vocabularyEntries.length < 3) {
        errors.push(label + ": Stage 1 requires at least three bilingual vocabulary entries");
      }
      if (!hasMalayalam(lesson.body?.explanation_ml)) {
        errors.push(label + ": Stage 1 requires a Malayalam-script explanation");
      }
      if (!Array.isArray(exercises) || exercises.length < 3) {
        errors.push(label + ": Stage 1 requires at least three guided practice turns");
      } else {
        for (const [exerciseIndex, exercise] of exercises.entries()) {
          const prompt = exercise?.prompt ?? exercise?.prompt_en;
          if (!hasMalayalam(prompt)) {
            errors.push(label + " guided_practice[" + exerciseIndex + "]: prompt must include Malayalam-script learner input");
          }
        }
      }
      const teachingPoints = lesson.body?.teaching_points;
      if (!Array.isArray(teachingPoints) || teachingPoints.length < 2) {
        errors.push(label + ": Stage 1 requires at least two bilingual teaching points");
      } else {
        for (const [pointIndex, point] of teachingPoints.entries()) {
          const pointLabel = label + " teaching_points[" + pointIndex + "]";
          if (!hasMalayalam(point?.prompt_ml)) {
            errors.push(pointLabel + ": prompt_ml must contain Malayalam-script text");
          }
          if (typeof point?.target_en !== "string" || !point.target_en.trim()) {
            errors.push(pointLabel + ": target_en must contain English teaching text");
          }
          if (!hasMalayalam(point?.note_ml)) {
            errors.push(pointLabel + ": note_ml must contain a Malayalam-script teaching note");
          }
          if (point?.accepted_alternatives !== undefined
            && (!Array.isArray(point.accepted_alternatives)
              || point.accepted_alternatives.some((answer) => typeof answer !== "string" || !answer.trim()))) {
            errors.push(pointLabel + ": accepted_alternatives must contain only non-empty strings");
          }
        }
      }
      if (typeof lesson.body?.speaking_prompt !== "string" || !lesson.body.speaking_prompt.trim()) {
        errors.push(label + ": Stage 1 requires a speaking prompt for the Gabroo handoff");
      }
      if (typeof lesson.body?.speaking_sentence_frame !== "string" || !lesson.body.speaking_sentence_frame.trim()) {
        errors.push(label + ": Stage 1 requires a speaking sentence frame");
      }
      if (typeof lesson.body?.quick_check?.prompt !== "string" || !lesson.body.quick_check.prompt.trim()
        || typeof lesson.body?.quick_check?.reference_answer !== "string" || !lesson.body.quick_check.reference_answer.trim()) {
        errors.push(label + ": Stage 1 requires a quick-check prompt and authoring reference answer");
      }
    }
    lessons.push({ ...lesson, _source: file });
  }
}

const byId = new Map();
for (const lesson of lessons) {
  if (byId.has(lesson.id)) errors.push(`${lesson._source}: duplicate lesson id ${lesson.id}`);
  else byId.set(lesson.id, lesson);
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

console.log(`Curriculum validation: ${lessons.length} lessons across ${files.length} files`);
console.log(`Errors: ${errors.length} · Warnings: ${warnings.length}`);
for (const warning of warnings) console.warn(`WARN  ${warning}`);
for (const error of errors) console.error(`ERROR ${error}`);
if (errors.length) process.exit(1);
console.log("Curriculum structure and prerequisite graph are valid. Editorial review is still required.");
