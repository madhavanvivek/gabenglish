# Stage 1 structured lesson-content contract

**Schema ID:** `gabenglish.lesson-content.v1`  
**Current pack:** `ml-en-stage1-starter-001`  
**Status:** Draft content contract; educator review required.

## Purpose

This JSON format is an editorial interchange format for Stage 1 Malayalam-to-English lessons. It makes the lesson pack machine-readable without claiming that it is already wired into the mobile app or backend. Runtime ingestion must map this format to the canonical API/database model and validate it server-side.

## Required top-level fields

- `schemaVersion`: format identifier.
- `contentId`, `version`, `stage`: stable identity and versioning.
- `supportLanguage`, `targetLanguage`: BCP-47 language tags.
- `status`: draft or reviewed publication state.
- `reviewRequired`: outstanding editorial gates.
- `correctionPolicy`: dimensions and learner-safe evaluation rules.
- `lessons`: ordered lesson records.

## Lesson record

Each lesson has a stable `id`, bilingual `title`, `objective`, Malayalam `gabrooOpening`, `teachingPoints`, `exercises`, `speakingTask` and `quickCheck`.

Teaching points and exercises keep a single expected answer separate from accepted alternatives. Optional `acceptanceNote` can explain when an alternative is valid only in a particular context. A future evaluator must consider meaning and context rather than relying on exact string matching.

## Exercise types

The current pack uses `translation`. Future types should be introduced only with explicit input/output contracts and tested scoring rules.

## Publication gates

1. Kerala Malayalam educator reviews every prompt, hint and explanation.
2. English editor reviews targets, alternatives, register and naturalness.
3. Audio QA checks pronunciation, clarity and speed before audio assets are linked.
4. Automated structural validation checks IDs, required fields, unique exercise IDs and non-empty expected answers.
5. An authorised educator records approval before the content status can become published.

## Runtime integration boundary

This format is not a database migration, API endpoint, or mobile feature. Do not mark lessons available to learners until the backend has an approved import path, the admin console can review/version them, and learner progress references an immutable published lesson version.
