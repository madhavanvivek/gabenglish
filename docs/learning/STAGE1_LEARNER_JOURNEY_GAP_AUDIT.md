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

## Cross-check against existing spaced-repetition implementation

A follow-up repository inspection found that spaced repetition is **not wholly absent**:

- `apps/api/src/spaced-repetition.ts` implements deterministic Again/Hard/Good/Easy scheduling, including a 10-minute retry for Again and progressively spaced successful recall.
- `apps/api/src/vocabulary-review-schedule.ts` maps vocabulary ratings into that shared scheduler.
- `docs/learning/SPACED_REPETITION.md` documents persisted vocabulary review endpoints, transactional review history and due-item retrieval.
- The same design document explicitly identifies the Android learner experience (due queue, reveal/answer interaction, rating controls, progress feedback and Gabroo coaching) as remaining integration work.
- `apps/mobile/src/vocabulary-review-feedback.ts` formats next-review timing, but this helper alone is not a complete learner-facing review queue.

Therefore the gap is more precise: the 39 lesson seed records do not declare lesson-specific review prompts or links to reviewable concepts, and the documented Android due-review experience remains to be integrated and device-tested. The API scheduling/persistence foundation already exists.

## Interpretation

1. Existing `quick_check` items provide immediate retrieval checkpoints; it would be inaccurate to call independent practice wholly missing. This audit does not establish whether each quick check is sufficiently varied or whether lesson-specific quick-check concepts are connected to the saved vocabulary review system.
2. Guided-practice feedback exists in every lesson, but no dedicated common-error inventory or misconception-specific response field was found. Generic answer feedback is not equivalent to explaining a likely learner error and how to repair it.
3. The scheduler and API review persistence exist, but the seed has no dedicated lesson review metadata and the documented Android review queue remains a product integration gap.
4. These are structural findings only. They do not imply that content has passed Malayalam, English, learning-design or audio review.

## Recommended next implementation

- Define a small, versioned common-error schema: observable learner response, intended meaning, likely misconception, supportive Malayalam explanation and short retry prompt.
- Define lesson-to-vocabulary/concept review links separately from the immediate quick check. Reuse the existing scheduler rather than inventing a competing schedule.
- Verify the due-review API contract, then implement the Android due queue, reveal/answer flow, Again/Hard/Good/Easy rating controls and accessible progress feedback.
- Add validator tests for missing/empty/malformed error guidance and review links once the schema is agreed.
- Pilot the content schema on introductions, daily routine and simple questions before applying it to all 39 lessons.
- Keep every lesson draft and review-pending until qualified Kerala Malayalam and English educators approve the content and learning design. Device acceptance must also be completed before release.

## Release boundary

This audit makes no seed-content changes, does not publish lessons, does not generate audio and does not change production learner behaviour. The 39-lesson inventory remains draft pending editorial approval.
