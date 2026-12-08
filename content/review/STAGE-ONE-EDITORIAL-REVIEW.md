# Stage 1 editorial review workflow

## Purpose

This register tracks human review for the Malayalam-to-English Stage 1 lesson pack and its listening scripts. It is an editorial control, not a learner-facing content feed.

## Required sign-offs

### Lesson content

- **Kerala Malayalam editor** — validate Malayalam explanations, translations, register, regional naturalness and learner-friendly phrasing.
- **English language editor** — validate grammar, naturalness, usage, examples and acceptable alternative answers.
- **Learning designer** — validate objective-to-activity alignment, progression, cognitive load, practice opportunities and assessment fairness.

### Listening scripts

- **Kerala Malayalam editor** — validate every Malayalam comprehension prompt for clarity and naturalness.
- **English language editor** — validate spoken dialogue, pragmatic intent, pronunciation-sensitive contrasts and level appropriateness.
- **Listening assessment designer** — verify each question is answerable from the audio, evidence tags point to the right turn, distractors are plausible but unambiguous, and answer keys are correct.
- **Audio QA** — after recording only, verify intelligibility, clipping, noise, silence, loudness consistency, timing, and slow-clear/natural-paced profile parity.

## Review sequence

1. Assign a named reviewer to each required role in `content/review/stage-one-review-register.json`.
2. Set that role to `in_review` when review starts.
3. Record actionable findings in the role's `notes` array. Each note should identify the issue, the proposed correction, and severity.
4. If any blocking issue exists, set the role/item to `changes_requested`; do not approve the item.
5. Apply revisions in the source content, then re-review the changed material. Preserve the audit trail in notes.
6. Set a role to `approved` only after its checks pass. Record reviewer identity and an ISO-8601 timestamp.
7. Set the item decision to `approved` only when every required role is approved. Otherwise leave it pending or blocked.

## Review checklist

### Lesson content

- Objective is observable and matches the lesson activity.
- Malayalam explanation is idiomatic, clear and appropriate for the learner.
- English examples are natural, level-appropriate and contextually useful.
- Grammar, meaning, register and intelligibility are assessed separately.
- Valid alternative translations are not rejected merely for differing from the model answer.
- Feedback is concise, constructive and supports a retry.

### Listening scripts

- Dialogue sounds like a plausible everyday interaction, not a grammar exercise.
- Every comprehension prompt is clear Malayalam and tests a specific listening objective.
- Correct answers are supported by an identifiable spoken turn.
- Distractors are plausible and do not create multiple correct answers.
- Numbers, times, directions, names, colours and other contrastive details are distinguishable.
- Production notes specify speaker direction and relevant pronunciation risks.
- Slow-clear and natural-paced versions preserve identical wording and meaning.

### Recorded audio (future gate)

- Both playback profiles are recorded from the approved script.
- No script edits are silently introduced during recording.
- Speech is intelligible on phone speakers and headphones.
- No clipping, abrupt cuts, distracting noise or excessive leading/trailing silence.
- Loudness and pacing are consistent across the pack.
- Audio QA signs off each asset before any learner playback integration.

## Release gate

The register starts with every review pending. Do not import or expose an item to learners merely because its structure validates or its PR passes CI. Stage 1 content remains non-learner-facing until the required editorial sign-offs, schema integration, any required audio production/QA, and explicit publication approval are complete.

## Scope and safety

- This register does not approve a recording provider, spend, audio generation, learner release or production deployment.
- Do not mark audio QA approved before an actual recording exists and has been checked.
- Keep review evidence and decisions attached to the relevant item.
