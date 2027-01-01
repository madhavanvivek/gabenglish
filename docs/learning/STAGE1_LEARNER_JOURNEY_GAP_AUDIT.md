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
| Lessons with a dedicated seed `common_error_guidance` field | 39/39 |
| Lessons with a dedicated review field (`review_prompt`, `spaced_review`, or `review`) | 0/39 |

## Cross-check against existing review implementation

A repository cross-check confirms that the vocabulary spaced-review foundation and learner-facing mobile flow already exist:

- `apps/api/src/spaced-repetition.ts` implements deterministic Again/Hard/Good/Easy scheduling, including a 10-minute retry for Again and progressively spaced successful recall.
- `apps/api/src/vocabulary-review-schedule.ts` maps vocabulary ratings into the shared scheduler.
- `docs/learning/SPACED_REPETITION.md` documents persisted vocabulary review endpoints, transactional review history and due-item retrieval.
- `apps/mobile/app/vocabulary.tsx` implements a Due now / Saved view, meaning reveal, example hints, Again/Hard/Good/Easy controls, progress feedback, audio playback, review history, priority guidance and Gabroo adaptive practice.
- `apps/mobile/app/revision.tsx` provides a published-lesson revision library with saved exercise attempts and retry links.

Therefore it would be inaccurate to say that Android spaced repetition is not integrated. The seed-level common-error gap recorded in the original audit has since been addressed: all 39 Stage 1 lessons now carry one structured `body.common_error_guidance` entry. These entries are still draft authoring material and are deliberately not projected into learner-visible lesson blocks or Gabroo provider context. The separate enrichment pipeline can supply tutor-only correction notes only after its required editorial approvals; the current register has 52 enrichment entries and zero approved, so that pipeline remains blocked. Lesson vocabulary is still saved only when the learner taps Save word; it is not automatically added to the review collection. This audit does not establish whether each quick check is appropriately represented in the due-review queue.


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
2. Guided-practice feedback exists in every lesson. Dedicated common-error authoring guidance is now present in all 39 Stage 1 lessons, but its presence and structural validity do not establish Malayalam/English correctness or educator approval.
3. The seed `common_error_guidance` field and the enrichment pipeline's `common_errors` field are intentionally distinct. Seed guidance remains authoring-only. Tutor-only enrichment coaching is projected separately and only after the complete enrichment review gate passes; no learner-facing answer keys or private review metadata are projected.
4. Vocabulary review scheduling, API persistence and mobile due-review interaction already exist. The remaining product question is whether to retain manual Save word or introduce a separately consented save-all action; do not silently auto-save vocabulary.
5. These are structural and repository-flow findings only. They do not imply that content has passed Malayalam, English, learning-design or audio review.

## Recommended next implementation

- Complete qualified Kerala Malayalam, English-language and learning-design review of the 39 common-error entries; preserve all lessons as draft until sign-off.
- Reconcile seed common-error guidance with enrichment tutor-coaching entries without automatically copying, merging or publishing either source.
- Keep the existing global enrichment gate closed until all 52 enrichment entries have the required reviewer approvals; then verify the server-only coaching projection and learner-facing projection independently.
- Decide explicitly whether manual vocabulary saving remains the intended learner choice or whether an opt-in save-all action is warranted. Reuse the existing scheduler either way.
- Keep audio recording, audio QA, physical Android acceptance and publication as separate gates. Device acceptance remains a separate release gate.

## Release boundary

This audit makes no seed-content changes, does not publish lessons, does not generate audio and does not change production learner behaviour. The 39-lesson inventory remains draft pending editorial approval.
