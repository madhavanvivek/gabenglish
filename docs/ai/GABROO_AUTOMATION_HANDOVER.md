# Gabenglish automated development handover

Last updated: 2026-12-02 (daily automation run)

## Current verified state

- The learner lesson API already has published-content retrieval, learner-safe projection, progress saving, exercise answer submission and learner-owned attempt history.
- Exercise answer evaluation is provider-independent. The API checks the authored answer key on the server and returns only correctness plus feedback; the lesson response omits answer keys.
- The initial Gabroo beginner teaching pack remains draft with educator review pending. It must not be published or surfaced as approved curriculum until a fluent Kerala Malayalam editor, English educator and learning designer have reviewed it.
- Conversation curriculum retrieval is restricted to the current published version, matching learning direction, published course/lesson/version and educator-approved content. Draft content has no fallback path.
- Provider selection, paid model calls and voice approval remain explicit user decisions. No provider credentials or paid calls are assumed.

## Recent work

- PR #138 adds learner-trust evaluation cases for a learner challenging a correction and a learner expressing frustration. CI run 46702898037 passed API and mobile jobs.
- PR #139 hardens evaluation scoring against malformed payloads, unknown dimensions, invalid policy flags and duplicate case IDs. Latest CI run 46705653403 passed API and mobile jobs.
- PR #134 expands accepted alternatives and common-error guidance in the draft beginner teaching pack.
- On the PR #134 branch, exercise text matching now tolerates harmless sentence-final punctuation and rejects non-string runtime responses; regression tests cover both behaviours. The first test run exposed an incomplete fixture missing required lesson fields; the fixture was corrected.
- Added an API integration test covering a correct and incorrect learner answer, server-side grading, learner-scoped persistence and the absence of answer-key data in the response.
- Lesson completion is now guarded server-side: marking a published lesson 100% requires at least one correct attempt for every authored exercise in that exact lesson version and learning direction. Incomplete exercise sets return `LESSON_EXERCISES_INCOMPLETE` without writing completion progress.
- Course progress now recomputes from the current published lesson-version set instead of preserving a stale `completed` flag forever. If a newly published version makes the course incomplete again, stored status and percentage can move back to `in_progress`, and `completed_at` is cleared. The progress response's `total_started_lessons` now counts lessons actually started or completed, not every published lesson.
- Added an API regression test for blocked completion before correct attempts and successful completion after all exercises are passed. Commit: `461bd5e9377e979c4eb3faa4e6d68e0dfdaaa307`; CI run `46710982166` is in progress for this exact head.

## Latest verified UI work

- The latest PR #134 head `86d4e996c4f04fa1ccd2d8a821536dbad002d83a` passed both GitHub Actions jobs in run `46712095041`, including API/contracts checks, mobile typecheck/unit tests and Android bundle export.
- The learner progress screen now loads the free diagnostic snapshot and subscription-gated course/vocabulary progress independently. A missing or slow free snapshot no longer blocks course progress from rendering; course-progress failures have their own retry state.

## Sequential learner exercise flow

- The learner lesson player now presents authored exercises sequentially: only the first exercise without a correct attempt is active, and later exercises remain locked until the current one is answered correctly. Previously passed exercises are shown as completed; a correct answer in the current session advances immediately, while server attempt history restores the sequence after reopening the lesson.
- Added unit tests for first-exercise selection, incorrect-attempt lock behavior, server-history unlocks, current-session advancement and the all-complete state. The player also disables the lesson-completion control until every exercise is passed, matching the API's server-side completion gate.
- Commits: c2676d9 (sequential player), 1b33a43 / 9764bd8 (flow helper and tests), f9a1b8b (wire tested helper), 4b6f833 (completion UI gate). Latest-head CI is required before treating these changes as validated.

## Exercise history recovery hardening

- The lesson player now treats attempt-history restoration as a required part of opening an exercise sequence. While history is loading or a history request fails, answer controls and lesson completion are disabled; the learner can retry instead of unknowingly repeating or skipping previously completed exercises.
- Switching lesson IDs clears lesson-local answers, results and history. A request-generation guard ignores late history responses from an earlier lesson or an older retry.
- An intermediate commit exposed a JSX typecheck failure in the new recovery message; the conditional was corrected in the follow-up commit. The previously verified CI run 46713200415 passed on SHA 45461303f6ae5a8210e2f1922322f0a9190a5849. CI for the history-recovery changes is still pending against the latest branch head and must be checked before marking this work validated.
- Commits: b46f19f (history gating), 62d4d6d (recovery UI correction), aa81084 (lesson state reset), 6c92c79 (stale-response guard).

## Latest server-side exercise sequencing hardening

- PR #134 now enforces the sequential exercise order at the API boundary, not only in the mobile UI. Before grading a later exercise, the API checks that every earlier exercise has a correct attempt for the authenticated learner, the same lesson, the exact current published lesson version and learning direction.
- A later exercise submitted too early returns HTTP 409 with `PREVIOUS_EXERCISE_INCOMPLETE`; no attempt is written. Malformed learner-safe lesson content and duplicate exercise IDs fail closed rather than creating ambiguous ordering.
- Added an API route regression test proving a later exercise is blocked before the earlier answer is correct and becomes available after a prior correct attempt is recorded.
- Commits: `740a54a273199df0eb92e08a5c997d787daefaf2` (API guard), `24af7903d7c10f1952eca3388a42d7bec38a3ad2` (regression test).
- PR #134 exact current head: `24af7903d7c10f1952eca3388a42d7bec38a3ad2`. API and mobile checks are running against this exact SHA; do not mark this change validated until both conclude successfully.

## Next implementation priorities

1. After PR #134 CI completes on the exact head above, add a Postgres-backed integration test for sequential answer enforcement and exact published-version/learner scoping across answer submission, attempt history and exercise-gated completion; then run the learner lesson flow on an Android device/emulator.
2. Keep the exercise player one-response-at-a-time and confirm no answer keys or editorial metadata reach the client.
3. Connect reviewed beginner content to the lesson schema/import path only after English educator, fluent Kerala Malayalam editor and learning-design approval; keep all pending content draft and learner-invisible.
4. Validate lesson progress aggregation and course completion against current published lesson versions; prevent stale-version attempts or client-supplied owner IDs from inflating progress.
5. Keep course progress aggregation aligned with the current published lesson-version set, including correct started counts and reset semantics after curriculum updates.
6. Continue Gabroo conversation integration only with approved curriculum context; keep provider adapter replaceable until a provider and credentials are explicitly approved.
7. Add device/browser acceptance checks for Malayalam script shaping, audio controls and the beginner lesson flow.

## Approval and safety gates

- Do not merge PRs, deploy production, change production data, select a voice/provider or incur paid service usage without explicit user approval.
- Do not infer educator approval from authored draft content or passing CI.
- Report the exact CI run/head SHA. A successful earlier commit does not validate a later branch head.
- Prefer extending a coherent existing PR over creating another stacked PR. Keep PRs focused and draft until review gates are satisfied.
