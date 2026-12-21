# Stage 1 editorial review workflow

## Purpose

This register tracks human review for the Malayalam-to-English Stage 1 lesson pack, its 10 enrichment batches (45 lesson entries), and its listening scripts. It is an editorial control, not a learner-facing content feed.

## Required sign-offs

### Lesson content

- **Kerala Malayalam editor** — validate Malayalam explanations, translations, register, regional naturalness and learner-friendly phrasing.
- **English language editor** — validate grammar, naturalness, usage, examples and acceptable alternative answers.
- **Learning designer** — validate objective-to-activity alignment, progression, cognitive load, practice opportunities and assessment fairness.

### Lesson enrichment entries

Each enrichment entry is reviewed independently, even when multiple batches supplement the same lesson.

- **Kerala Malayalam editor** — validate Malayalam independent-practice and spaced-review prompts, naturalness and learner-friendly phrasing.
- **English language editor** — validate English learner instructions, common-error corrections and acceptable alternatives.
- **Learning designer** — validate task intent, expected evidence, feedback policy, review spacing and alignment with the lesson objective.

### Listening scripts

- **Kerala Malayalam editor** — validate every Malayalam comprehension prompt for clarity and naturalness.
- **English language editor** — validate spoken dialogue, pragmatic intent, pronunciation-sensitive contrasts and level appropriateness.
- **Listening assessment designer** — verify each question is answerable from the audio, evidence tags point to the right turn, distractors are plausible but unambiguous, and answer keys are correct.
- **Audio QA** — after recording only, verify intelligibility, clipping, noise, silence, loudness consistency, timing, and slow-clear/natural-paced profile parity.

## Review sequence

1. Assign a named reviewer to each required role in `content/review/stage-one-review-register.json` for lessons, enrichment entries and listening scripts.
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

### Enrichment entries

- Independent-practice prompt requires transfer to a new or personal context, not copying a model answer.
- Constraints and expected-evidence tags are observable, non-contradictory and appropriate to the lesson.
- Feedback policy responds to meaning first and avoids unsupported scoring or proficiency claims.
- Common-error patterns are lesson-specific, corrections are natural, and Malayalam explanations support a useful retry.
- Spaced-review prompt uses a fresh context and success criteria that can be observed without exposing answer keys.
- Repeated entries across batches are reviewed as supplements or revisions; do not auto-merge them.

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

## Recording a review decision

Use `pnpm stage1:record-review --` with `--kind lesson`, `--kind enrichment`, or `--kind listening_script`, plus the entry `--id`, reviewer `--role`, `--status`, and named `--reviewer`. Add `--notes` for a `changes_requested` decision. Use `--dry-run` to inspect the updated register without writing it. Enrichment IDs combine the batch content ID and lesson ID, for example `ml-en-stage1-enrichment-batch-01::ml-en.stage1.introductions`.

Run `pnpm validate:stage1-review` after recording changes. It checks review coverage and approval integrity for all three content groups as well as the listening recording gates.

## Release gate

The register starts with all 32 lesson reviews, 45 enrichment-entry reviews and 33 listening-script reviews pending. Do not import or expose an item to learners merely because its structure validates or its PR passes CI. Stage 1 content remains non-learner-facing until the required editorial sign-offs, schema integration, any required audio production/QA, and explicit publication approval are complete.

## Scope and safety

- This register does not approve a recording provider, spend, audio generation, learner release or production deployment.
- Do not mark audio QA approved before an actual recording exists and has been checked.
- Keep review evidence and decisions attached to the relevant item.

## Speaking alignment findings

The separate `content/review/stage-one-speaking-alignment-register.json` tracks 27 cross-field findings for Stage 1 speaking tasks. It is a review queue, not a content approval record. Use the same recorder with `--kind speaking_alignment`, the finding `--id`, one of the three required reviewer roles, `--status`, and a named `--reviewer`. Add `--notes` for `changes_requested`; use `--dry-run` before writing. For example:

```sh
pnpm stage1:record-review -- --kind speaking_alignment --id task-mismatch-describing-people --role learning_designer --status in_review --reviewer "Reviewer name" --dry-run
```

A finding remains pending until the Kerala Malayalam editor, English language editor and learning designer have all approved it with named identities and timezone-qualified timestamps. After a recorded change, run `pnpm validate:curriculum`; this checks the finding register's lesson references, reviewer evidence, approval gate and summary counts. Do not use this workflow to approve or rewrite lesson content on behalf of a human editor.
