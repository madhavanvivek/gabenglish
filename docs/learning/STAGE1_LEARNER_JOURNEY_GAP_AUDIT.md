# Stage 1 learner-journey audit: independent retrieval, error guidance and review

## Scope
- Source: `content/seed/ml-en-stage1-starter-pack.json`
- Source ref: `content/stage1-change-train-ticket`
- Seed version: `1.3.0`
- Inventory checked: 39 Stage 1 `ml_to_en` lesson records
- Structural field-presence audit only; this is not educator review or proof that individual Malayalam/English examples are correct.

## Lesson-seed findings

| Check | Result |
|---|---:|
| Lessons with a learning objective | 39/39 |
| Lessons with a prerequisite array | 39/39 |
| Lessons with guided practice | 39/39 |
| Lessons with a quick check | 39/39 |
| Lessons with completion evidence | 39/39 |
| Lessons with at least one feedback-bearing guided-practice item | 39/39 |
| Lessons with a dedicated common-error field (`common_errors`, `common_mistakes`, or `error_patterns`) | 0/39 |
| Lessons with a dedicated review field (`review_prompt`, `spaced_review`, or `review`) | 0/39 |

## Cross-check against existing review implementation

A repository cross-check confirms that the vocabulary spaced-review foundation and learner-facing mobile flow already exist:

- `apps/api/src/spaced-repetition.ts` implements deterministic Again/Hard/Good/Easy scheduling, including a 10-minute retry for Again and progressively spaced successful recall.
- `apps/api/src/vocabulary-review-schedule.ts` maps vocabulary ratings into the shared scheduler.
- `docs/learning/SPACED_REPETITION.md` documents persisted vocabulary review endpoints, transactional review history and due-item retrieval.
- `apps/mobile/app/vocabulary.tsx` implements a Due now / Saved view, meaning reveal, example hints, Again/Hard/Good/Easy controls, progress feedback, audio playback, review history, priority guidance and Gabroo adaptive practice.
- `apps/mobile/app/revision.tsx` provides a published-lesson revision library with saved exercise attempts and retry links.

Therefore it would be inaccurate to say that Android spaced repetition is not integrated. The remaining gap identified here is narrower: lesson seed records do not carry dedicated lesson-specific common-error guidance or explicit links from lesson concepts/quick checks into the saved vocabulary review collection. Lesson vocabulary is saved only when the learner taps Save word; it is not automatically added to the review collection. This audit does not establish whether each quick check is appropriately represented in the due-review queue.


## Verified lesson-to-vocabulary save path

A focused trace of the current learner and API flow resolves the open question above:

- Lesson vocabulary is **not automatically added** to the learner's review collection. Each vocabulary item presents an explicit **Save word** action in `apps/mobile/app/lesson/[id].tsx`; the action calls `saveLearnerVocabulary` with the source term, target meaning, optional example and lesson ID.
- `apps/mobile/src/auth-api.ts` sends that request to `POST /api/v1/vocabulary`.
- `apps/api/src/vocabulary.ts` authenticates the learner, checks the active subscription and learning direction, validates the submitted fields, and—when a lesson ID is supplied—checks that the lesson is published for that direction. It stores the lesson and published lesson-version references with the vocabulary item.
- A duplicate saved item is reported as `VOCABULARY_ALREADY_SAVED` (HTTP 409); the mobile handler displays the error rather than treating a failed save as success.
- The due-review endpoint returns active saved items whose `due_at` has arrived. Thus a learner must deliberately save a term before it can enter the existing vocabulary review system.

This is a clear, consent-based interaction rather than an implementation defect by itself. The product decision still needs to be explicit: retain manual saving as the learner's deliberate selection, or introduce a separate opt-in action to save all lesson vocabulary. Do not silently auto-save every term or change the current learner behaviour as part of a curriculum-only schema pilot.

## Interpretation

1. Existing `quick_check` items provide immediate retrieval checkpoints; independent practice is not wholly missing.
2. Guided-practice feedback exists in every lesson, but no dedicated common-error inventory or misconception-specific response field was found. Generic answer feedback is not equivalent to explaining a likely learner error and how to repair it.
3. Vocabulary review scheduling, API persistence and mobile due-review interaction already exist. The seed-level opportunity is to connect reviewed lesson concepts to that existing system without creating a second scheduler.
4. These are structural findings only. They do not imply that content has passed Malayalam, English, learning-design or audio review.

## Recommended next implementation

- Define a small, versioned common-error schema: observable learner response, intended meaning, likely misconception, supportive Malayalam explanation and short retry prompt.
- Audit whether the lesson-save flow reliably creates vocabulary review items for each intended lesson term. Add explicit lesson-to-vocabulary/concept links only where that mapping is currently absent.
- Reuse the existing vocabulary scheduler and mobile review flow; do not create a parallel lesson review schedule.
- Add validator tests for missing/empty/malformed error guidance and lesson-to-review links once the schema is agreed.
- Pilot the content schema on introductions, daily routine and simple questions before applying it to all 39 lessons.
- Keep every lesson draft and review-pending until qualified Kerala Malayalam and English educators approve the content and learning design. Device acceptance remains a separate release gate.

## Release boundary

This audit makes no seed-content changes, does not publish lessons, does not generate audio and does not change production learner behaviour. The 39-lesson inventory remains draft pending editorial approval.
