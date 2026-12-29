# Stage 1 learner-journey audit: independent retrieval, error guidance and review

## Scope
- Source: `content/seed/ml-en-stage1-starter-pack.json`
- Source ref: `content/stage1-change-train-ticket`
- Seed version: `1.3.0`
- Inventory checked: 39 Stage 1 `ml_to_en` lesson records
- This is a structural field-presence audit, not an educator review or a judgement that individual Malayalam/English examples are correct.

## Findings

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

## Interpretation

1. The existing `quick_check` gives each lesson a retrieval checkpoint. It should not be described as wholly missing independent practice. The audit did not establish whether quick-check attempts are scheduled for later retrieval or whether each check provides sufficient distractor/feedback coverage.
2. Guided-practice feedback exists in every lesson, but no dedicated common-error inventory or misconception-specific response field was found. Generic answer feedback is not equivalent to explaining a likely learner error and how to repair it.
3. No lesson carries a dedicated spaced-review prompt or review metadata. This means the seed itself does not specify what should be revisited or when. Any scheduling handled elsewhere should be audited separately before concluding that the product has no spaced-repetition capability.
4. All findings are based on field presence and do not imply that the authored content has passed Malayalam, English, learning-design or audio review.

## Recommended next implementation

- Define a small, versioned schema for common learner errors: observable learner response, intended meaning, likely misconception, supportive explanation in Malayalam, and a short retry prompt.
- Define review metadata separately from the immediate quick check: target concept/vocabulary, a short retrieval prompt, acceptable answer guidance, and a review interval or scheduling policy owned by the application.
- Add validator tests for missing/empty/malformed error guidance and review metadata once the schema is agreed.
- Pilot the schema on a small set of foundational lessons (introductions, daily routine, simple questions) before applying it to all 39.
- Keep every lesson in draft and review-pending status until qualified Kerala Malayalam and English educators approve the content and learning design.

## Release boundary

This audit makes no seed-content changes, does not publish lessons, does not generate audio, and does not change production learner behaviour. The 39-lesson inventory remains draft pending editorial approval.
