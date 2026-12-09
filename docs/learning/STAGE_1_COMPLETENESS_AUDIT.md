# Stage 1 Malayalam-to-English curriculum completeness audit

**Audit date:** 2026-12-08  
**Source:** `content/seed/ml-en-stage1-starter-pack.json` version 1.3.0 and `content/seed/stage-one-listening-script-pack.json` version 0.1.0 on `content/ml-en-stage1-train-ticket-platform`.

## Executive result

The starter pack has a structurally coherent 32-lesson draft inventory, but it is not yet a complete independent-learning or listening curriculum. All 32 lessons remain `draft` with editorial review `pending`. This audit is a coverage check, not an educator approval or release decision.

| Measure | Current inventory |
|---|---:|
| Stage 1 lessons | 32 |
| Guided practice turns | 96 (3 per lesson) |
| Bilingual examples | 96 (3 per lesson) |
| Vocabulary entries | 96 (3 per lesson) |
| Teaching points | 91 (2–3 per lesson) |
| Speaking evidence definitions | 32 (one set per lesson) |
| Prerequisite edges | 53 |
| Root lessons | 1 — introductions |
| Listening scripts | 5 |
| Recorded listening assets | 0 |

The prerequisite graph has one clear entry lesson (introductions) and 53 prerequisite links. The repository curriculum validator checks that references resolve, that prerequisites do not point to a later stage, and that the graph is acyclic.

## Coverage gaps that block a complete learner path

The following are absent from the current Stage 1 lesson bodies:

1. **Independent retrieval practice:** 0/32 lessons provide a distinct independent-practice activity after guided translation. Three guided turns do not demonstrate that a learner can retrieve the pattern without the lesson's immediate scaffolding.
2. **Common-error guidance:** 0/32 lessons provide a dedicated list of likely learner errors and corrective feedback. Exercise-level feedback exists, but it is not a consistent lesson-level error model.
3. **Spaced-review prompt:** 0/32 lessons provide a lesson-level review prompt or retrieval cue for later practice.
4. **Learner listening activity:** 0/32 starter lessons currently contain an imported learner-facing listening block. The separate pack has five scripts, but all five are `script_only`; no recordings are available.
5. **Pronunciation evidence:** vocabulary and speaking practice exist, but there is no reviewed, recorded pronunciation asset in this seed. Approximate Malayalam pronunciation cues must not be treated as final phonetic instruction.

These are genuine content/learning-design gaps, not JSON or prerequisite-graph failures. The current structural validator does not yet enforce the first three fields; adding empty placeholders or generic text simply to satisfy a validator would not close the learning gap.

## What is already consistently present

- Every lesson has three bilingual examples and three guided practice turns.
- Every lesson has Malayalam-script explanation, a speaking prompt, a sentence frame, a quick check, and 1–8 machine-readable speaking evidence tags.
- Each guided turn has an answer key and accepted-answer representation.
- Every lesson has at least two bilingual teaching points.
- All lesson records remain draft and pending editorial review.
- Listening scripts remain separated from learner lesson imports, with transcript reveal and recording QA safeguards documented separately.

## Recommended completion sequence

### 1. Add meaningful independent practice

For each lesson, author one short task that changes the context or personal details from the guided examples. It should require the learner to produce an answer without a displayed model sentence. Keep the expected response and accepted alternatives in private authoring metadata; expose only the prompt to learners. Define a safe fallback for valid answers not listed in the rubric.

### 2. Add lesson-specific common errors

For each lesson, identify two or three plausible beginner errors tied to the target pattern (for example, omitted auxiliaries, incorrect word order, or a literal Malayalam-to-English transfer). Each entry should include:
- the likely incorrect form or error pattern;
- a concise explanation in Malayalam;
- a corrected natural English example;
- one gentle retry cue that does not give away the full answer.

A Kerala Malayalam educator and English educator must review these entries. Avoid claiming that an error is universal or that one regional form is always wrong.

### 3. Add spaced retrieval

Give each lesson a short later-review cue that can be answered from memory in a fresh context. Keep review separate from streaks and penalties. The prompt should revisit the lesson's core outcome rather than simply repeat the original translation exercise.

### 4. Complete listening as a separate release track

Record the five existing scripts only after English, Malayalam and learning-design review. Produce slow-clear and natural-paced versions from the same approved wording. Implement first-attempt transcript hiding, comprehension checks, replay handling and answer-key privacy before importing any listening activity into learner lessons. Test playback on a low-end Android device.

### 5. Validate and review before publication

After authoring, extend `scripts/validate-curriculum.mjs` to require the new fields and validate their shape. Add tests for missing, malformed and duplicate entries. Then run structural validation, educator answer-rubric review, Kerala Malayalam review, learning-design review, and audio QA. Only an explicit approval may move a lesson out of draft.

## Release boundary

This audit does not authorize production import, lesson approval, publication, audio generation, paid provider use, voice selection, merge or deployment. No lesson should be treated as release-ready solely because the structural validator passes.
