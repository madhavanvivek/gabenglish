# Stage 1 enrichment editorial review register

Status: **authoring audit completed; expert editorial review pending**

Source: ten draft supplements under `content/editorial/stage-one-enrichment-batch-01.json` through `stage-one-enrichment-batch-10.json`, currently represented together on the Stage 1 enrichment stack.

## Verified structural coverage

The ten files were fetched and inspected together on the batch-10 branch.

| Check | Result |
|---|---:|
| Lesson records | 32 |
| Unique lesson IDs | 32 |
| Duplicate lesson IDs | 0 |
| Distinct independent-practice task types | 32 |
| Lessons with three common-error examples | 32 |
| Lessons with Malayalam explanation and retry cues | 32 |
| Lessons with spaced-review context and success criteria | 32 |
| Exact repeated independent-practice instruction or spaced-review context | 0 |
| Lessons still draft / editorial review pending | 32 |

This is a structural and authoring-consistency audit. It is not proof that every Malayalam explanation is idiomatic, every correction is pedagogically ideal, or the difficulty progression is approved.

## Editorial principles for reviewers

1. Correct the learner's intended meaning before correcting form. Accept grammatical alternatives that are natural in context.
2. Do not label a valid sentence as universally wrong when the difference is meaning, register, emphasis or context.
3. Preserve Indian English that is clear and natural; do not force a foreign accent or an artificial “native-only” expression.
4. Explain the pattern in accessible Malayalam, then prompt a new attempt rather than asking the learner to repeat a memorised answer.
5. Check whether each spaced-review task changes the context while still retrieving the original skill.
6. Check cultural neutrality and learner choice. Do not assume family structure, occupation, travel access, finances, religion, or personal circumstances.
7. Check that the task can be completed orally without reading a model answer first, and that the expected evidence measures the intended skill.

## Specific review cases identified during the sample content pass

These are deliberate context-sensitive cases that should be preserved and checked by the English educator:

- **Need vs want** — “I want help” is grammatical. The teaching note correctly distinguishes a requirement (“I need help”) from a desire or preference (“I want help”). Feedback must not mark the original sentence categorically incorrect.
- **Past simple vs past continuous** — “I ate dinner at eight” and “I was eating dinner at eight” can both be correct, depending on whether the learner reports a completed event or an action in progress at that time. Preserve the context distinction.
- **Water** — “some water” and “a bottle of water” are both natural, with different meanings. Do not require one fixed phrase.
- **Where do you live? / Where are you staying?** — These forms can refer to a usual home and a temporary stay. Feedback should explain the meaning difference.
- **Office location** — “in the office” and “at the office” are both possible in context. Avoid rejecting a valid alternative.
- **Payment phrasing** — “in cash” and “by card” are the idiomatic patterns targeted by the correction; ensure the retry cue reinforces the contrast rather than implying both prepositions are interchangeable.

## Reviewer sign-off

| Role | Reviewer | Decision | Date | Notes |
|---|---|---|---|---|
| English language educator | Not assigned | Pending | — | Review all 96 common-error explanations and accepted alternatives |
| Fluent Kerala Malayalam editor | Not assigned | Pending | — | Review all 32 prompts and 96 explanations/retry cues for idiom, clarity and register |
| Learning designer | Not assigned | Pending | — | Review progression, retrieval load, accessibility and repetition |
| Cultural/accessibility reviewer | Not assigned | Pending | — | Check learner-choice framing and avoid personal/cultural assumptions |

## Release gate

All 32 supplements remain `draft`, with `editorial.review_status: pending` and `import_policy: do_not_import_until_editorial_approval_and_schema_integration`. Do not change these states based on the structural audit. Do not import or publish until the three core reviewers have approved the content, the authoring schema and learner-safe projection have been integrated and tested, and the exact target branch has passed fresh CI.
