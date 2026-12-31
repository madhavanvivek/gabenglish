# Gabenglish automated development handover

Last updated: 2026-12-02 (night continuation – learner ownership and stale lesson response guards)

## Current verified state

- The learner lesson API already has published-content retrieval, learner-safe projection, progress saving, exercise answer submission and learner-owned attempt history.
- Exercise answer evaluation is provider-independent. The API checks the authored answer key on the server and returns only correctness plus feedback; the lesson response omits answer keys.
- The initial Gabroo beginner teaching pack remains draft with educator review pending. It must not be published or surfaced as approved curriculum until a fluent Kerala Malayalam editor, English educator and learning designer have reviewed it.
- Conversation curriculum retrieval is restricted to the current published version, matching learning direction, published course/lesson/version and educator-approved content. Draft content has no fallback path.
- Provider selection, paid model calls and voice approval remain explicit user decisions. No provider credentials or paid calls are assumed.

## Recent work

- PR #138 adds learner-trust evaluation cases for a learner challenging a correction and a learner expressing frustration. CI run 46702898037 passed API and mobile jobs.
- PR #139 hardens evaluation scoring against malformed payloads, unknown dimensions, invalid policy flags and duplicate case IDs. CI run `46705653403` passed API and mobile jobs.
- PR #140 adds a real PostgreSQL-backed learner lesson integration flow: migration bootstrapping, published lesson projection without answer keys, server-side sequential grading, learner-owned attempt history, exercise-gated completion, and course progress. It also publishes a second lesson version and verifies old attempts do not unlock the new version.
- PR #140 CI run `46829670908` passed both API and mobile jobs on exact head `c08973fdda580cfc5f87f890865d0be9c0ae590c`. The API job passed API typecheck/tests (including the disposable PostgreSQL integration test) and contracts typecheck/tests; the mobile job passed typecheck, unit tests and Android bundle export.
- Follow-up commit `a0ce0abef3d6d4f28eb40a6e0739caf893ddf2aba` extends that same integration scenario: a request cannot supply a `user_id` to write as another learner; a learner with all current-version attempts can complete their own lesson, while that learner's attempts do not complete the first learner's lesson. Its first CI run `46914932649` caught an outdated final fixture count (the new second-learner introduction attempt correctly increased the current-version total from two to three). Commit `06b9bbb41c2a5f7b4d467b92827877dea5f5c46a` corrected the assertion to expect one attempt for the first learner and two for the second. CI run `46915154456` passed on exact code head `06b9bbb41c2a5f7b4d467b92827877dea5f5c46a`; both API and mobile jobs passed, including the PostgreSQL integration test, contracts checks, mobile unit tests and Android export. Run `46915185055` also passed both jobs on exact full-tree head `fbacf7ffc9dec8914490fcc5bf43b19cfa66e553` before this final handover-only update.
- The integration test runs against its own temporary PostgreSQL database, created and dropped by the test, so it cannot interfere with other database integration suites. An initial shared-database run exposed a cross-suite fixture collision; the isolated database resolved it.
- Earlier PR #140 CI run `46811685445` passed on exact head `b0d320a3a6d6a0654b022ff011a6493c32472254`; later privacy and version-scoping refinements are validated by the newer exact-head runs recorded above.
- PR #134 expands accepted alternatives and common-error guidance in the draft beginner teaching pack. Latest exact-head CI run `46810912592` passed API and mobile jobs on `1dc08978996d2edd7226668352a41afa139d0351`.
- On the PR #134 branch, exercise text matching now tolerates harmless sentence-final punctuation and rejects non-string runtime responses; regression tests cover both behaviours. The first test run exposed an incomplete fixture missing required lesson fields; the fixture was corrected.
- Added an API integration test covering a correct and incorrect learner answer, server-side grading, learner-scoped persistence and the absence of answer-key data in the response.
- Lesson completion is now guarded server-side: marking a published lesson 100% requires at least one correct attempt for every authored exercise in that exact lesson version and learning direction. Incomplete exercise sets return `LESSON_EXERCISES_INCOMPLETE` without writing completion progress.
- Course progress now recomputes from the current published lesson-version set instead of preserving a stale `completed` flag forever. If a newly published version makes the course incomplete again, stored status and percentage can move back to `in_progress`, and `completed_at` is cleared. The progress response's `total_started_lessons` now counts lessons actually started or completed, not every published lesson.
- Added an API regression test for blocked completion before correct attempts and successful completion after all exercises are passed. Later exact-head CI for PR #134 passed in run `46810912592` on `1dc08978996d2edd7226668352a41afa139d0351`.

## Latest verified UI work

- PR #134's latest head `1dc08978996d2edd7226668352a41afa139d0351` passed both GitHub Actions jobs in run `46810912592`, including API/contracts checks, mobile typecheck/unit tests and Android bundle export. Earlier run `46712095041` validated an earlier head only.
- The learner progress screen now loads the free diagnostic snapshot and subscription-gated course/vocabulary progress independently. A missing or slow free snapshot no longer blocks course progress from rendering; course-progress failures have their own retry state.

## Sequential learner exercise flow

- The learner lesson player now presents authored exercises sequentially: only the first exercise without a correct attempt is active, and later exercises remain locked until the current one is answered correctly. Previously passed exercises are shown as completed; a correct answer in the current session advances immediately, while server attempt history restores the sequence after reopening the lesson.
- Added unit tests for first-exercise selection, incorrect-attempt lock behavior, server-history unlocks, current-session advancement and the all-complete state. The player also disables the lesson-completion control until every exercise is passed, matching the API's server-side completion gate.
- Commits: c2676d9 (sequential player), 1b33a43 / 9764bd8 (flow helper and tests), f9a1b8b (wire tested helper), 4b6f833 (completion UI gate). PR #134's later exact head `1dc08978996d2edd7226668352a41afa139d0351` passed CI run `46810912592`.

## Exercise history recovery hardening

- The lesson player now treats attempt-history restoration as a required part of opening an exercise sequence. While history is loading or a history request fails, answer controls and lesson completion are disabled; the learner can retry instead of unknowingly repeating or skipping previously completed exercises.
- Switching lesson IDs clears lesson-local answers, results and history. A request-generation guard ignores late history responses from an earlier lesson or an older retry.
- An intermediate commit exposed a JSX typecheck failure in the new recovery message; the conditional was corrected in the follow-up commit. PR #134's latest exact head `1dc08978996d2edd7226668352a41afa139d0351` passed API and mobile CI run `46810912592`, including the history-recovery changes.
- Commits: b46f19f (history gating), 62d4d6d (recovery UI correction), aa81084 (lesson state reset), 6c92c79 (stale-response guard).

## Repository continuity checkpoint

- Default branch `main`: `51fcacb9aa898c1b3a8c2d802ff9328ca200a9e8`; active learner foundation is still developed on `foundation/app-skeleton` (`a9d6f80671ef5ce65643fb39846a2040f9894483`), not directly on `main`.
- Core curriculum stack: PR #130 `feat/gabroo-beginner-teaching-pack` at `0b5520ff6d4687140cc21ef0596d7a6e5357eeef` (base `foundation/app-skeleton`); PR #131 `foundation/gabroo-approved-curriculum-context` at `fef48298ca49cec6c45f9f0f944650bc80fbfa01` (base PR #130); PR #134 `foundation/gabroo-beginner-correction-guidance-v2` builds on PR #131.
- PR #131 API and mobile checks passed on exact head `fef48298ca49cec6c45f9f0f944650bc80fbfa01`. PR #130 is content-only and has no check runs. PR #134 CI run `46810766142` passed both API and mobile jobs on exact head `f417000b7752c42dea3f4342789f6a941c3a614f`. API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests and Android bundle export all completed successfully. This handover status refresh is a subsequent documentation-only commit; re-check the new branch tip before relying on branch-wide CI.
- Provider evaluation stack: PR #135 `aef5d6f34a7dcef9c1e9547311e87efa6da72d9f`, #136 `c6103bd8fc6d38ab8b2182638e410a51fe2a6928`, #137 `1095e5bf29809a330b5ca2c28f65827b282c3282`, #138 `5e47b2c2c185148343ee6e9f9033caf1b0557c43`, #139 `ffc5f44a860e9e90667afa894ec2d2b92fa85f54`; API and mobile checks passed on each listed exact head.
- PRs #130, #131 and #134–#140 remain open drafts pending review; no submitted reviews were found for PRs #130, #131 and #134–#140. PR #140 head is `99258004d2ccd2577f25a80655eed58b19093c3c`, based on PR #134 head `1dc08978996d2edd7226668352a41afa139d0351`; CI run `46915546958` passed both jobs on that exact PR #140 head. PR #140 remains unmerged/undeployed. No merge or deployment was performed. The PR stacks are intentionally left intact pending review rather than merged automatically.
- The separate `foundation/gabroo-automation-handover` branch remains at `9f8c73742062bdfa9593f11a21d122be680ff7be`; its run `46831061285` failed in the contracts `lesson-exercises` test on that older branch snapshot. The current handover is maintained on the active PR #140 branch; do not treat the stale branch's failed run as validation of this stack.

## Latest server-side exercise sequencing hardening

- PR #134 now enforces the sequential exercise order at the API boundary, not only in the mobile UI. Before grading a later exercise, the API checks that every earlier exercise has a correct attempt for the authenticated learner, the same lesson, the exact current published lesson version and learning direction.
- A later exercise submitted too early returns HTTP 409 with `PREVIOUS_EXERCISE_INCOMPLETE`; no attempt is written. Malformed learner-safe lesson content and duplicate exercise IDs fail closed rather than creating ambiguous ordering.
- Added an API route regression test proving a later exercise is blocked before the earlier answer is correct and becomes available after a prior correct attempt is recorded.
- Commits: `740a54a273199df0eb92e08a5c997d787daefaf2` (API guard), `24af7903d7c10f1952eca3388a42d7bec38a3ad2` (regression test), `cb757166075eff0691abba3e5e325f676b768130` (assert authenticated learner, lesson, version and direction scoping in the regression test).
- PR #134 remains draft and has no submitted review. PR #140 adds database-backed coverage for the learner flow and exact lesson-version scoping; its latest exact-head CI result is recorded above.

## Latest mobile lesson-session isolation hardening

- PR #140 now also guards asynchronous exercise submissions against lesson navigation and superseding history loads. A submission captures the active lesson request generation; its result, history refresh, error and busy-state cleanup are ignored if the request is no longer current.
- The current lesson ID is checked synchronously through a ref as well as the request generation, closing the render-to-effect navigation window where a delayed prior-lesson response could otherwise update the newly selected lesson.
- Navigating to a different lesson resets the previous exercise busy state. The request guard is provider-independent and does not affect API payloads or learner data.
- Added unit coverage for current responses, route changes and superseded history requests. Exact-head CI must pass before this work is considered verified.
- Commits: `c44f46c` (submission generation guard), `9d28fac` (guard helper), `8f9de07` (initial tests), `9f06164` (synchronous lesson identity check), `c0c26ee` (route-aware guard), `922971a` (final regression tests).

## Single next implementation step

After exact-head CI passes, run the learner lesson flow on a real Android device or emulator and record acceptance evidence for Malayalam script shaping, sequential exercise interactions, history retry after network failure, and screen/audio lifecycle behaviour. The CI Android bundle export is only a packaging smoke test, not device acceptance. This automation environment has no attached Android device/emulator, so device acceptance remains the current execution blocker; do not infer it from CI.

## Blockers and approvals

- Device-level Malayalam/audio acceptance requires an Android device or emulator session.
- Beginner curriculum remains draft until reviewed by an English educator, fluent Kerala Malayalam editor and learning designer.
- Model provider, voice, paid API usage, merge and production deployment each require explicit user authorization.

## Approval and safety gates

- Do not merge PRs, deploy production, change production data, select a voice/provider or incur paid service usage without explicit user approval.
- Do not infer educator approval from authored draft content or passing CI.
- Report the exact CI run/head SHA. A successful earlier commit does not validate a later branch head.
- Prefer extending a coherent existing PR over creating another stacked PR. Keep PRs focused and draft until review gates are satisfied.


## Automation continuity checkpoint — 2026-12-03 night

### Repository and review state verified
- Default branch `main` is at `51fcacb9aa898c1b3a8c2d802ff9328ca200a9e8` (commit: `test(gabroo): cover segmented speech cancellation`, 2026-11-30).
- The active coherent learner/Gabroo development stack is PR #142, branch `foundation/gabroo-vocabulary-review-guidance`, based on `foundation/gabroo-postgres-learning-integration` at base SHA `e633e7019e6bc58f51673ab979bb3879ed5a9516`.
- PR #142 exact head before this handover refresh: `2fb4fea881158c2612e7f4a1c5cbefef9aed0b7c`. It is open, draft, unmerged, mergeable, with 124 commits / 27 changed files. No submitted PR reviews or requested reviewers were returned.
- Latest verified code CI for that exact head: run [47105824650](https://github.com/madhavanvivek/gabenglish/actions/runs/47105824650), completed successfully. Both jobs passed: API typecheck/tests (including PostgreSQL integration) and contracts typecheck/tests; mobile typecheck, unit tests and Android Expo production-bundle smoke test. This does not constitute physical-device acceptance.
- The same branch's handover file was present and has now been refreshed here. The requested path was absent from default branch `main`; continuity is therefore maintained on the active PR branch, not falsely claimed as a main-branch file.
- The repository contains numerous independent feature branches; the PR #142 head/base and default-branch SHAs above are the exact refs relevant to this active stack. PR #142 is the latest open PR surfaced by updated-time search.

### Verified work represented by PR #142
- Learner home and Gabroo now share a deterministic, learner-local daily speaking prompt that adapts to due vocabulary and in-progress lesson context; prompts are editable and never auto-sent.
- Due vocabulary context is bounded, trimmed, incomplete pairs are excluded, learner terms are treated as untrusted literal data, and at most one due pair is suggested per exchange. Review completion remains owned by the explicit vocabulary-review action.
- Lesson-linked Gabroo sessions receive exercise-specific guidance and verified latest exercise/revision outcomes, while answer keys, accepted answers, educator notes and learner response text remain outside the coaching context.
- PostgreSQL integration coverage exercises a real lesson-linked conversation and checks the provider boundary and prompt-injection handling for lesson content.
- These are changes on the open draft PR branch; do not describe them as merged or deployed.

### Blockers and approvals
- Android physical-device/emulator acceptance remains unverified: Malayalam script shaping, sequential exercise interactions, history retry under network failure, and screen/audio lifecycle behaviour.
- The beginner curriculum pack remains draft pending English educator, fluent Kerala Malayalam editor and learning-design review.
- Provider, voice, credentials/paid usage, PR merge and production deployment remain explicit user-approval gates. No paid services or provider calls were made.

### Single next implementation step
- Perform and record Android device/emulator acceptance of the existing learner-to-Gabroo vertical slice (Malayalam rendering, lesson/exercise handoff, saved attempt/revision flow, and audio/permission interruption recovery). Do not add another feature branch until this acceptance pass identifies a concrete defect; fix any defect in the existing PR stack with a focused regression test.


## Automation continuity checkpoint — 2026-12-04 daytime

### Repository inspection
- Repository: `madhavanvivek/gabenglish`; default branch: `main`.
- Latest repository commit returned by the repository-scoped recent-commit query: `51fcacb9aa898c1b3a8c2d802ff9328ca200a9e8` — `test(gabroo): cover segmented speech cancellation` (2026-11-30). This is the latest observed commit, not a claim that every branch was exhaustively enumerated.
- The branch search returned at least 100 feature/fix branches and a continuation cursor; the branch inventory is therefore not complete.
- PR #142, “Improve Gabroo's spaced vocabulary review guidance”, remains the most recently updated open PR surfaced by the repository-scoped search (updated 2026-12-03 21:30 UTC). It is the active learner-to-Gabroo vertical-slice stack, branch `foundation/gabroo-vocabulary-review-guidance`.
- PR #142 review submissions and inline review threads both returned empty. No review approval was found.
- The handover file is absent from `main`; it exists on the active PR #142 branch and remains maintained there.
- The previously recorded PR #142 head `2fb4fea881158c2612e7f4a1c5cbefef9aed0b7c` is the last exact head recorded in this document. The current connector surface did not expose the PR's live head SHA or branch-tip SHA in this run, so do not treat that recorded SHA as a freshly verified current head. The exact-head workflow lookup returned no runs for that SHA in the queried event scope; this does not invalidate the earlier run #47105824650 recorded above, but it also does not prove current-head CI.
- Recent commit lookup confirms the observed default-branch tip; its push-event workflow lookup returned no runs. No CI status is asserted for the current default branch or PR #142 head.

### Work resumed / code inspection
- Re-read the existing Gabroo policy and its unit tests, the adaptive daily speaking prompt implementation and tests, and the conversation route on the active PR branch.
- The existing vertical slice already covers learner-local daily prompt rotation, due-vocabulary-first adaptation, in-progress-lesson fallback, both learning directions, bounded due-word context, exercise-specific conversation context, and provider-boundary safeguards. The tests include daily determinism, direction alignment, adaptive priority, and fallback.
- The conversation route verifies published, educator-approved lesson context in the learner's saved direction before attaching lesson/exercise context to a conversation.
- No additional code/test change was made in this run: the required Android device/emulator acceptance cannot be executed in this environment, and the available GitHub interface did not provide a verifiable live PR head from which to safely extend and validate the code stack. Avoid adding another speculative branch or claiming tests were run.
- No paid provider calls, provider selection, voice approval, curriculum publication, merge, or deployment occurred.

### Current blockers / approvals
- Physical Android acceptance remains outstanding; CI bundle export is not a substitute.
- PR #142 needs human review; no submitted review is recorded.
- Beginner content still requires English educator, fluent Kerala Malayalam editor, and learning-design review before publication.
- Provider/voice choice and any paid usage require explicit user approval.

### Single next implementation step
- Obtain the current PR #142 head SHA and run the existing learner-to-Gabroo flow on a physical Android device/emulator; record evidence for Malayalam rendering, sequential exercise/revision handoff, offline/history retry, microphone consent, and audio interruption recovery. Fix only a reproduced defect in the existing PR branch with a focused regression test, then verify CI against the exact resulting head SHA.


## Automation continuity checkpoint — 2026-12-04 security regression follow-up

### Exact code and CI state
- Continued on the existing PR #142 branch `foundation/gabroo-vocabulary-review-guidance`; no new branch, merge, or deployment.
- Commit `a69c8a5e4f4abbd8fa1d49591556d00472aaa4e9` explicitly separates server-authored teaching-policy fields from learner- and curriculum-derived context in Gabroo's provider system prompt.
- Commit `2bb4a84c09413f069091047bb5d019d32ccc74fd` adds a provider-prompt regression assertion for the untrusted-context boundary. CI #4351 and #4352 both completed successfully: [#4351](https://github.com/madhavanvivek/gabenglish/actions/runs/47279481653), [#4352](https://github.com/madhavanvivek/gabenglish/actions/runs/47279486417).
- Commit `5182bdeb788509e4c8e40f7976619f3c650cbd1d` adds an adversarial learner-context test covering hostile learner goals, saved-memory text and vocabulary terms.
- Commit `cc82bb2dd10a4e5a1befb0efd3f5bada39231c5e` extends the adversarial test to hostile lesson titles and curriculum excerpt text. The test asserts the system's untrusted-data boundary precedes these values in the serialized system prompt.
- CI #4353 completed successfully for commit `5182bdeb788509e4c8e40f7976619f3c650cbd1d`; CI #4354 completed successfully for exact latest commit `cc82bb2dd10a4e5a1befb0efd3f5bada39231c5e`: [#4353](https://github.com/madhavanvivek/gabenglish/actions/runs/47279629747), [#4354](https://github.com/madhavanvivek/gabenglish/actions/runs/47279674094). Both API and mobile jobs passed.
- The provider boundary test is regression coverage of prompt construction; it does not prove immunity to every possible model-level prompt injection.

### Remaining acceptance gates
- Physical Android device/emulator acceptance is still outstanding. CI's Android production-bundle smoke test does not verify real Malayalam shaping, microphone permissions, audio interruption/recovery, or end-to-end learner interaction.
- PR #142 remains draft and unmerged. No educator approval or curriculum publication is inferred.
- No provider vendor, voice, credentials, paid calls, or production deployment was selected or authorized.

### Next step
- Continue from exact branch head `cc82bb2dd10a4e5a1befb0efd3f5bada39231c5e`. Prioritize Android device acceptance and fix only reproduced defects with focused tests; otherwise obtain human review and the required curriculum/editor approvals before release.

## Automation continuity checkpoint — 2026-12-04 learner-context normalization

### Exact code and CI state
- Continued on the existing PR #142 branch `foundation/gabroo-vocabulary-review-guidance`; no new branch, merge, or deployment.
- Commits `5f5a96d2d354ec4f49d147c794828d04e9b07ff8` and `8b79594f874728432f033f39317438365da611ef` clean, filter, deduplicate and bound saved learner memory, with regression coverage.
- Commit `0f312be4c12aa0579add2e668baebe8bba847a9e` normalizes Unicode memory keys before deduplication; commit `8fd6136760aef6f6c45f4d3a931caeba8fe9f0b4` adds Unicode-equivalent duplicate coverage.
- Commits `00644e0fc9351b60e2ade7ef4610b924c12829aa` and `a7c04a0c9a8d14de5ccbd68b4dbf10d99daba08e` normalize and deduplicate due vocabulary pairs, remove incomplete pairs, and apply the five-word context cap after deduplication.
- CI exposed a whitespace-normalization regression in the initial regex implementation. Commit `274d1a76418fdf8fd3e2592a50ddc53f63fc39d7` corrected it for both saved-memory keys and due vocabulary. The exact resulting head passed CI #4363: [API and mobile workflow](https://github.com/madhavanvivek/gabenglish/actions/runs/47280388904).
- The sanitizer keeps learner-owned context as bounded reference data; it does not promote memory or vocabulary into instruction authority.

### Remaining acceptance gates
- Physical Android device/emulator acceptance remains outstanding. CI's Android production-bundle smoke test does not verify real Malayalam shaping, microphone permissions, audio interruption/recovery, or end-to-end learner interaction.
- PR #142 remains draft and unmerged. No educator approval or curriculum publication is inferred.
- No provider vendor, voice, credentials, paid calls, or production deployment was selected or authorized.

### Next step
- Continue from exact branch head `274d1a76418fdf8fd3e2592a50ddc53f63fc39d7`. Prioritize physical Android acceptance and fix only reproduced defects with focused tests; otherwise obtain human review and required curriculum/editor approvals before release.

## Automation continuity checkpoint — 2026-12-04 due-vocabulary sample completeness

### Exact code and CI state
- Continued on the existing PR #142 branch `foundation/gabroo-vocabulary-review-guidance`; no merge or deployment.
- Commit `666fedce878cf842f912f6239322afbc42cfbd45` increases the bounded due-vocabulary candidate query from five to 25 so duplicate candidates do not consume the entire pre-sanitization sample.
- Commit `02a54112d7cc95db761b00f2532da46b7cc32872` expands the teaching-policy regression test to include multiple repeated pairs before later unique terms. The policy still returns at most five normalized, unique pairs.
- CI #4365 passed for the retrieval-query change: [#4365](https://github.com/madhavanvivek/gabenglish/actions/runs/47280744479). CI #4366 passed for the regression-test change: [#4366](https://github.com/madhavanvivek/gabenglish/actions/runs/47280789696). Both API and mobile jobs passed on each run.
- The candidate query remains bounded at 25 rows; policy normalization, filtering, deduplication and the five-word context cap remain the final guardrails.

### Remaining acceptance gates
- Physical Android device/emulator acceptance remains outstanding. CI's Android production-bundle smoke test does not verify real Malayalam shaping, microphone permissions, audio interruption/recovery, or end-to-end learner interaction.
- PR #142 remains draft and unmerged. No educator approval or curriculum publication is inferred.
- No provider vendor, voice, credentials, paid calls, or production deployment was selected or authorized.

### Next step
- Continue from exact branch head `02a54112d7cc95db761b00f2532da46b7cc32872`. Prioritize physical Android acceptance and fix only reproduced defects with focused tests; otherwise obtain human review and required curriculum/editor approvals before release.

## Automation continuity checkpoint — 2026-12-04 blank due-vocabulary candidate exclusion

### Exact code and CI state
- Continued on the existing PR #142 branch `foundation/gabroo-vocabulary-review-guidance`; no merge or deployment.
- Commit `5bc606209d8d46d45389f49f6d68bdbf81d9566e` excludes due-vocabulary rows with blank source or target terms in the database query before the bounded 25-candidate sample is selected. This prevents invalid rows from consuming the candidate budget before application-level normalization and deduplication.
- CI #4368 passed on exact head `5bc606209d8d46d45389f49f6d68bdbf81d9566e`: [API and mobile workflow](https://github.com/madhavanvivek/gabenglish/actions/runs/47281074130).
- Combined with commits `666fedce878cf842f912f6239322afbc42cfbd45` and `02a54112d7cc95db761b00f2532da46b7cc32872`, the due vocabulary path samples up to 25 nonblank candidates, normalizes and deduplicates them, and supplies at most five unique pairs to Gabroo.

### Remaining acceptance gates
- Physical Android device/emulator acceptance remains outstanding. CI's Android production-bundle smoke test does not verify real Malayalam shaping, microphone permissions, audio interruption/recovery, or end-to-end learner interaction.
- PR #142 remains draft and unmerged. No educator approval or curriculum publication is inferred.
- No provider vendor, voice, credentials, paid calls, or production deployment was selected or authorized.

### Next step
- Continue from exact branch head `5bc606209d8d46d45389f49f6d68bdbf81d9566e`. Prioritize physical Android acceptance and fix only reproduced defects with focused tests; otherwise obtain human review and required curriculum/editor approvals before release.

## Automation continuity checkpoint — 2026-12-04 whitespace-only vocabulary candidate exclusion

### Exact code and CI state
- Continued on the existing PR #142 branch `foundation/gabroo-vocabulary-review-guidance`; no merge or deployment.
- Commit `8234cab0380a0313f09723047b089885a39006ec` replaces the due-vocabulary SQL candidate filter based on `btrim(...)` with PostgreSQL POSIX whitespace checks (`~ '[^[:space:]]'`). This excludes terms consisting only of spaces, tabs, newlines and other POSIX whitespace before the bounded 25-row candidate sample is selected.
- CI #4370 passed on exact code head `8234cab0380a0313f09723047b089885a39006ec`: [API and mobile workflow](https://github.com/madhavanvivek/gabenglish/actions/runs/47281503693).
- Note on query inspection: the active-vocabulary aggregate query already filters `learning_direction=$2`; no change to that correct behavior was needed.

### Remaining acceptance gates
- Physical Android device/emulator acceptance remains outstanding. CI's Android production-bundle smoke test does not verify real Malayalam shaping, microphone permissions, audio interruption/recovery, or end-to-end learner interaction.
- PR #142 remains draft and unmerged. No educator approval or curriculum publication is inferred.
- No provider vendor, voice, credentials, paid calls, or production deployment was selected or authorized.

### Next step
- Continue from exact branch head `8234cab0380a0313f09723047b089885a39006ec`. Prioritize physical Android acceptance and fix only reproduced defects with focused tests; otherwise obtain human review and required curriculum/editor approvals before release.

## Automation continuity checkpoint — 2026-12-04 valid vocabulary statistics

### Exact code and CI state
- Continued on the existing PR #142 branch `foundation/gabroo-vocabulary-review-guidance`; no merge or deployment.
- Commit `cebeffe4e2786c99f35fc2afde255b580a284213` aligns `active_items` and `due_items` aggregate counts with the same non-whitespace source/target term predicate used by Gabroo's due-word candidate query. Invalid whitespace-only vocabulary records no longer inflate the counts while being omitted from the actual practice list.
- CI #4372 passed on exact code head `cebeffe4e2786c99f35fc2afde255b580a284213`: [API and mobile workflow](https://github.com/madhavanvivek/gabenglish/actions/runs/47281823850).
- CI #4371 also passed for the preceding handover checkpoint.

### Remaining acceptance gates
- Physical Android device/emulator acceptance remains outstanding. CI's Android production-bundle smoke test does not verify real Malayalam shaping, microphone permissions, audio interruption/recovery, or end-to-end learner interaction.
- PR #142 remains draft and unmerged. No educator approval or curriculum publication is inferred.
- No provider vendor, voice, credentials, paid calls, or production deployment was selected or authorized.

### Next step
- Continue from exact branch head `cebeffe4e2786c99f35fc2afde255b580a284213`. Prioritize physical Android acceptance and fix only reproduced defects with focused tests; otherwise obtain human review and required curriculum/editor approvals before release.

## Automation checkpoint — 2026-12-04 recording interruption

- Code commit `f6eeb9a5266985ad9d404fce7e9d2d7f00fe67e9` updates `apps/mobile/app/gabroo.tsx`: if transcription capture finishes after the app has gone inactive, the temporary audio is deleted and the learner is asked to record again.
- CI #4374 passed on that exact code head: https://github.com/madhavanvivek/gabenglish/actions/runs/47282225246. API and mobile jobs passed, including mobile typecheck, unit tests and Android bundle smoke test.
- PR #142 remains draft and unmerged. Physical Android acceptance is still outstanding; CI does not replace device checks for microphone permissions, Malayalam speech, or interruption/recovery.
- No production deployment, provider selection, or paid provider configuration was made.
- Continue from code head `f6eeb9a5266985ad9d404fce7e9d2d7f00fe67e9`; validate recording interruption on a physical Android device when available.

## Automation checkpoint — 2026-12-04 local microphone cleanup

- Code commit `fee5ba87b075c30ff22eca445cc25b3750adf16f` updates `apps/mobile/app/gabroo.tsx`: both the explicit local microphone-test discard path and the screen-focus cleanup path now re-read the recording URI after `stopAndUnloadAsync()` completes before deleting the temporary audio. This covers recorders whose final file URI is not available until finalization.
- CI #4376 passed on exact code head `fee5ba87b075c30ff22eca445cc25b3750adf16f`: https://github.com/madhavanvivek/gabenglish/actions/runs/47282526704. Mobile and API jobs passed, including mobile typecheck, unit tests and Android bundle smoke test, plus API and contracts checks.
- PR #142 remains draft and unmerged. Physical Android acceptance remains outstanding; CI does not replace device checks for microphone permissions, Malayalam speech, and audio interruption/recovery.
- No production deployment, provider selection, credentials, or paid provider usage was authorized or performed.
- Continue from code head `fee5ba87b075c30ff22eca445cc25b3750adf16f`; verify actual microphone test and interruption cleanup on physical Android hardware when available.

## Automation checkpoint — 2026-12-04 cancellable transcription upload

- Found that backgrounding Gabroo during the transcription upload invalidated the UI request but did not cancel the native file upload. The recording could be deleted locally while its network transfer continued.
- `apps/mobile/src/auth-api.ts` now uses the SDK 53 `expo-file-system` upload-task API and wires an optional `AbortSignal` to the task's `cancelAsync()`. It checks cancellation before task creation, during upload, and around session renewal; incomplete upload results are rejected.
- `apps/mobile/app/gabroo.tsx` owns an upload `AbortController` and aborts it on app background and screen blur/unmount. A backgrounded upload therefore stops instead of continuing silently.
- `apps/mobile/src/auth-api.test.ts` covers consent headers and transcript validation, prompt native-task cancellation, and already-cancelled requests.
- Final CI #4383 passed on exact code head `4f1a346fa92d289252c5da6bf73bc68696ee34ad`: https://github.com/madhavanvivek/gabenglish/actions/runs/47283040116. Both mobile and API jobs passed, including mobile typecheck, unit tests, Android bundle smoke test, API tests and contracts checks.
- PR #142 remains draft and unmerged. Physical Android acceptance remains outstanding; CI does not replace testing microphone permissions, actual network cancellation on device, Malayalam speech, or interruption/recovery.
- No production deployment, provider selection, credentials, or paid provider usage was authorized or performed.
- Continue from code head `4f1a346fa92d289252c5da6bf73bc68696ee34ad`; next validate the cancellation behavior on a physical Android device when available.

## Follow-up checkpoint — 2026-12-04 upload cancellation preflight

- Tightened the upload cancellation race in `apps/mobile/src/auth-api.ts`: if the AbortSignal fires after the native upload task is created but before upload starts, the task is not started at all. The listener is removed and a cancellation error is returned. This avoids relying on cancellation semantics for an idle native task.
- Added a regression test that aborts from within task creation and asserts `uploadAsync()` and `cancelAsync()` are both never called for the idle task.
- CI #4385 passed on code commit `d277baaddce4c858ec0717dca7dcb49c275f3af2`; CI #4386 passed on exact test/code head `ca962fc3157abd9b53380885233256b4eca7b706`: https://github.com/madhavanvivek/gabenglish/actions/runs/47283236515. Both API and mobile jobs passed, including mobile typecheck, unit tests, Android bundle smoke test, API tests and contracts checks.
- Latest code head: `ca962fc3157abd9b53380885233256b4eca7b706`. PR #142 remains draft and unmerged. Physical Android acceptance remains outstanding; no provider selection, paid usage or production deployment was authorized.

## Follow-up checkpoint — 2026-12-04 interruption cleanup ordering

- A further lifecycle review found a race: background/blur cleanup could delete the local audio file immediately after aborting the native upload, before the upload task had settled. This could race native file reads and could also leave the voice UI busy after returning to the foreground.
- `apps/mobile/app/gabroo.tsx` now retains the active AbortController reference after requesting cancellation. App-background and screen-blur cleanup leave the recording URI in place while the upload is active; the upload rejection path performs the final local discard after the native task has settled. The upload controller is cleared by its own `finally` block.
- The voice UI prevents a second transcription while an old upload is still settling and restores the busy state when the screen is focused again. A cancelled upload's temporary audio is still discarded; it is not silently retained or submitted.
- CI #4392 passed on exact code head `50556f18798eb44b963916282e95fdb1a35000d2`: https://github.com/madhavanvivek/gabenglish/actions/runs/47283661454. Both API and mobile jobs passed, including mobile typecheck, unit tests, Android bundle smoke test, API tests and contracts checks.
- Earlier intermediate CI runs during this iteration failed on a duplicate local variable introduced while wiring cleanup state; the duplicate was removed, and #4392 validates the corrected head.
- Latest verified code head: `50556f18798eb44b963916282e95fdb1a35000d2`. PR #142 remains draft and unmerged. Physical Android acceptance remains outstanding; CI does not validate Android's native cancellation behavior, microphone permission prompts, real Malayalam speech, or device interruption/recovery.
- No production deployment, provider selection, credentials, or paid provider usage was authorized or performed.

## Follow-up checkpoint — 2026-12-04 stale transcription result cleanup

- Found a final upload race: if a native transcription upload completed successfully at the same moment the app was backgrounded or Gabroo lost focus, the request-generation guard correctly prevented showing its transcript, but the early return could bypass deletion of the local recording. Background cleanup intentionally waits for the native task to settle, so this edge needed cleanup in the upload `finally` block.
- `apps/mobile/app/gabroo.tsx` now checks whether the transcription request became stale, the screen blurred, or the app backgrounded in the upload `finally` block. Once the upload task has settled and its controller is cleared, it discards any remaining local recording. This covers both cancellation rejection and a success response that arrives just as interruption occurs.
- CI #4394 passed on exact code head `471b39cb6f602688afe37a16880d5ea2197ce73e`: https://github.com/madhavanvivek/gabenglish/actions/runs/47283962912. Mobile and API jobs passed, including mobile typecheck, unit tests, Android bundle smoke test, API tests and contracts checks.
- Latest verified code head: `471b39cb6f602688afe37a16880d5ea2197ce73e`. PR #142 remains draft and unmerged. Physical Android acceptance remains outstanding; no production deployment, provider selection, credentials, or paid provider usage was authorized or performed.

## Follow-up checkpoint — 2026-12-04 clear stale reviewed transcript on interruption

- Closed a narrow UI race in `apps/mobile/app/gabroo.tsx`: the transcription response can arrive and populate the review editor just before the learner backgrounds the app or navigates away, while the upload cleanup is still awaiting local file deletion. The request then becomes stale, but previously the editor could retain the transcript after the interruption.
- The upload finalizer now clears both the provider transcript and edited review text whenever its request generation is stale, the screen is no longer focused, or the app is inactive. It then completes local audio cleanup after the native upload has settled. A transcript from an interrupted session is therefore not left in the review editor.
- CI #4396 passed on exact code head `b728fdd4e5713389b96fe3f695d4640be4dbd3d0`: https://github.com/madhavanvivek/gabenglish/actions/runs/47284277638. Mobile and API jobs passed, including mobile typecheck, unit tests, Android bundle smoke test, API tests and contracts checks.
- Latest verified code head: `b728fdd4e5713389b96fe3f695d4640be4dbd3d0`. PR #142 remains draft and unmerged. Physical Android acceptance remains outstanding; no production deployment, provider selection, credentials, or paid provider usage was authorized or performed.

## Follow-up checkpoint — 2026-12-04 stop device speech when Gabroo is interrupted

- Fixed the mobile app lifecycle in `apps/mobile/app/gabroo.tsx`: when the app leaves the active state, Gabroo increments the speech run generation, explicitly calls `Speech.stop()`, and clears the speaking-message indicator. This prevents device text-to-speech from continuing after backgrounding and makes any pending segment callbacks stale.
- Returning to the Gabroo screen resets a stale speaking indicator before loading the conversation.
- CI #4398 passed on exact code head `d57c033587ae1dc5d86d44af1adb4d633e4cb111`: https://github.com/madhavanvivek/gabenglish/actions/runs/47284597066. Mobile and API jobs passed, including mobile typecheck, unit tests, Android bundle smoke test, API typecheck/tests and contracts checks.
- Latest verified code head: `d57c033587ae1dc5d86d44af1adb4d633e4cb111`. PR #142 remains draft and unmerged. Physical Android acceptance remains outstanding; no production deployment, provider selection, credentials, or paid provider usage was authorized or performed.

## Follow-up checkpoint — 2026-12-04 recover interrupted Gabroo voice sessions

- Fixed the local microphone-test voice lifecycle in `apps/mobile/app/gabroo.tsx`. Leaving the Gabroo screen or backgrounding the app now moves any active voice state (`requesting_permission`, `ready`, `listening`, `transcribing`, `generating`, or `speaking`) to the explicit `interrupted` state. The state machine's existing `resume` event is now used to restart permission validation rather than attempting an invalid `start` transition from `interrupted`.
- Added an explicit **Resume voice session** action when device microphone permission is already granted but the in-app session was interrupted. Returning to Gabroo clears a stale permission-busy indicator so a permission prompt interrupted by navigation cannot leave the control disabled.
- Async permission and microphone-start results now verify the app is active before changing the voice state. Local capture cleanup avoids invalid `capture_stopped` / `capture_discarded` transitions after interruption; successful foreground local tests still return to `ready`.
- Backgrounding clears the local microphone-test recording indicator immediately while native stop/delete cleanup completes. The temporary local test remains device-only and is not uploaded or transcribed.
- Extended `packages/contracts/src/gabroo-voice-session.test.ts` to verify the complete interrupted → resume → permission granted → ready → listening recovery path.
- CI #4400, #4401, #4402, #4403 and #4404 all passed on their respective code heads. Latest CI #4404 passed on exact code head `8ee6d75c1371bd94cf06c22e139a380bc1bf7fec`: https://github.com/madhavanvivek/gabenglish/actions/runs/47285368677. Mobile and API jobs passed, including mobile typecheck, unit tests, Android bundle smoke test, API typecheck/tests and contracts checks.
- Latest verified code head: `8ee6d75c1371bd94cf06c22e139a380bc1bf7fec`. PR #142 remains draft and unmerged. Physical Android acceptance remains outstanding; no production deployment, provider selection, credentials, or paid provider usage was authorized or performed.

## Follow-up checkpoint — 2026-12-04 prevent microphone startup after interruption

- Fixed a native recording race in `apps/mobile/app/gabroo.tsx`: both the learner voice-transcription recorder and the local-only microphone test now re-check screen focus generation, screen focus, and app active state immediately after switching the native audio mode into recording mode and before creating a native recorder.
- If navigation or backgrounding occurred during the audio-mode transition, recorder creation is skipped and the audio mode is restored to playback-safe settings. This prevents a delayed permission/audio-mode promise from starting a microphone capture after the learner has already left or backgrounded Gabroo.
- CI #4406 passed on exact code head `29c284d4984c63a5e0782d1fa7d1daa890268afc`: https://github.com/madhavanvivek/gabenglish/actions/runs/47285719847. Mobile and API jobs passed, including mobile typecheck, unit tests, Android bundle smoke test, API typecheck/tests and contracts checks.
- Latest verified code head: `29c284d4984c63a5e0782d1fa7d1daa890268afc`. PR #142 remains draft and unmerged. Physical Android acceptance remains outstanding; no production deployment, provider selection, credentials, or paid provider usage was authorized or performed.


## Automation checkpoint — 2026-12-04 learner-timezone daily prompt rotation

- Fixed daily speaking prompt rotation to use the learner's saved account timezone rather than the device's local calendar date. The shared prompt helper resolves the calendar day with Intl.DateTimeFormat and formatToParts, while retaining a safe device-local fallback for invalid or unsupported timezone values and invalid dates.
- The learning home passes learner.user.timezone; the Gabroo screen now retains that timezone from the authenticated learner profile and uses it for the same prompt calculation. Vocabulary-due and in-progress-lesson priorities are unchanged.
- Added regression tests for a UTC instant that falls on different calendar dates in Asia/Kolkata and America/Los_Angeles, same-learner-day stability, and invalid-timezone fallback.
- Commits: 1730e46b16061370af625411c7bb15f0a29378dc (timezone-aware helper), 3bb37db7a666b0ca9b112e4408f1b1b4d12e2b95 (regression tests), 5ac2050feb14cea0a12b7455508877ef64cb1bc6 (learning home), and 0b28735794a60557dddc8d673805d107952e7fd3 (Gabroo screen).
- Exact latest code head: 0b28735794a60557dddc8d673805d107952e7fd3. No workflow runs or commit status checks were returned for this exact SHA at inspection time; do not mark CI as passed until a run is available.
- No merge, deployment, provider selection, credentials, paid provider calls, curriculum publication, or device acceptance was performed.
- Next: verify CI on this exact head, then test timezone rollover on Android and continue with the existing physical-device acceptance checklist.


## Automation checkpoint — 2026-12-04 daylight-saving prompt rotation regression

- Added a regression test for the repeated local hour when daylight saving time ends in America/Los_Angeles. The two distinct UTC instants that both map to local 1:30 AM on November 1 must return the same daily prompt; the next local calendar day must return a different prompt.
- This protects the learner-timezone calendar-day calculation against treating elapsed UTC hours as local day boundaries. No prompt content, rotation order, vocabulary priority, or lesson priority changed.
- Test commit: 9abe5389922b2310e10c794a6374547a7b452689.
- GitHub returned no workflow runs and no combined status checks for this exact commit at inspection time. Validation is pending; do not mark this test as passed until CI reports success.
- No merge, deployment, provider selection, credentials, paid provider calls, curriculum publication, or physical-device acceptance was performed.
- Next: obtain a successful CI run for the timezone helper and its regression suite, then continue the Android acceptance checklist.


## Automation checkpoint — 2026-12-04 malformed learning-counter hardening

- Hardened apps/api/src/gabroo-teaching-policy.ts with a shared finite, non-negative integer normalizer for learner progress counters. Negative, NaN, and infinite values now become zero instead of propagating malformed numbers into Gabroo's teaching context.
- Applied consistently to vocabulary totals and review counts, original exercise attempts, focused revision attempts, and recurring exercise-focus counts. Incorrect-attempt counts remain bounded by their corresponding total; recurring focus remains capped at 50 affected exercises.
- Added regression tests for negative, NaN, positive/negative infinity, and incorrect-attempt totals that exceed attempt totals.
- Commits: c9305aae6bcbb08652c961063e939669261ef988 (API hardening) and d54bc78b36322aad73b17f60bdd322ba5dcaa041 (tests).
- CI for this new head has not yet been verified. Do not mark it green until the API, contracts, and mobile workflow checks complete successfully.
- No merge, deployment, provider selection, credentials, paid provider calls, curriculum publication, or physical-device acceptance was performed.
- Next: verify the complete CI run, then continue learner-facing adaptive conversation improvements and the outstanding Android acceptance checklist.


## Validation update — 2026-12-04

- The daylight-saving-time prompt regression commit `9abe5389922b2310e10c794a6374547a7b452689` passed Gabenglish CI run [#47286452251](https://github.com/madhavanvivek/gabenglish/actions/runs/47286452251).
- API counter hardening commit `c9305aae6bcbb08652c961063e939669261ef988` is validating in CI [#47286578617](https://github.com/madhavanvivek/gabenglish/actions/runs/47286578617); regression-test commit `d54bc78b36322aad73b17f60bdd322ba5dcaa041` is validating in [#47286593939](https://github.com/madhavanvivek/gabenglish/actions/runs/47286593939). Both API and mobile jobs were still in progress at the latest inspection. No green claim is made for these commits yet.


## Automation checkpoint — 2026-12-04 vocabulary review threshold regression

- Added a boundary test for Gabroo's adaptive vocabulary coaching threshold: with at least three reviews in the last seven days, an `Again` rate of exactly 40% triggers gentler vocabulary pacing, while 20% does not. This locks the current policy threshold without changing product behaviour.
- Regression-test commit: `7e8ced6bfff169e0d720a23ce360b27a4a478b46`.
- CI #4416 passed on commit `d54bc78b36322aad73b17f60bdd322ba5dcaa041`; both API and mobile jobs completed successfully. Workflow: https://github.com/madhavanvivek/gabenglish/actions/runs/47286593939.
- CI for the new threshold test commit has not yet appeared in the workflow listing. Do not mark it green until an exact-SHA run completes.
- No merge, deployment, provider selection, credentials, paid provider calls, curriculum publication, or physical-device acceptance was performed.


## Automation checkpoint — 2026-12-04 opt-in recurring practice guidance

- Added a distinct evidence threshold for proactive recurring-theme practice invitations in `apps/api/src/gabroo-teaching-policy.ts`: only a theme spanning at least three distinct current published exercises can generate a tailored optional activity invitation. Two-exercise themes remain contextual only.
- The invitation is category-specific (e.g. sentence order, word choice, spelling) but explicitly avoids inferring the learner's exact mistake, assigning a level, or switching activities without permission. Existing recurring-focus context remains optional and non-diagnostic.
- Added boundary regression coverage for exactly three versus two affected exercises and learner permission before switching.
- Implementation commit: `c28e3d732558c3e76b386ebed50d35d0b70b6e78`; test commit: `e974b240147ada5000e7ac15d1845e1947b194bd`.
- The preceding threshold-test workflow `#47286749372` completed with both API and mobile jobs successful. CI for the new recurring-practice commits has not yet appeared at this checkpoint; do not claim green until exact-SHA validation completes.
- No merge, deployment, provider selection, credentials, paid provider calls, curriculum publication, or physical-device acceptance was performed.


## Automation checkpoint — 2026-12-04 successful-retry transfer practice

- When a focused lesson exercise has a verified successful latest attempt after one or more earlier incorrect checks, Gabroo now acknowledges progress and invites one short transfer attempt in a different everyday context using the same underlying pattern.
- Hints are withheld until requested; the new attempt must be independently checker-verified. The policy explicitly avoids treating a retry or one transfer success as proof of mastery.
- Added regression coverage for this successful-retry path. Implementation: `0e22825cf6f8e5034aa16f0d2d5b4915978d65fd`; test: `b9fcab9cf67f85c9ca8c3495b0faa7fe07e45051`.
- Previous recurring-practice CI workflow `#47286971557` was still running at the start of this iteration; the new test commit's CI status is checked separately and must pass before calling the iteration green.
- No merge, deployment, provider selection, paid provider calls, curriculum publication, or physical-device acceptance was performed.


## Validation update — 2026-12-04 successful-retry transfer practice

- Confirmed workflow `47287085607` for test commit `b9fcab9cf67f85c9ca8c3495b0faa7fe07e45051` completed successfully: API and mobile jobs both passed.
- The preceding recurring-practice implementation/test workflow `47286971557` had not completed at the initial checkpoint; current follow-up should recheck it independently before claiming that earlier iteration is green.


## Automation checkpoint — 2026-12-04 spaced vocabulary recall signal

- Added authenticated `GET /api/v1/vocabulary/retention`, scoped to the learner's active vocabulary and current learning direction. It summarizes each item's review count, latest learner rating, elapsed time since the prior review, and the prior scheduled interval.
- Signals are deliberately conservative: `needs_revisit` for latest `again`; `insufficient_history` without at least two reviews or valid timing evidence; `early_practice` when reviewed before the prior interval; `effortful_recall` for `hard` after the scheduled interval; and `recalled_after_interval` for `good`/`easy` after the scheduled interval.
- The response labels its evidence basis as `learner_self_rating_and_review_timing`; this is not independently verified recall or mastery. No assistant-hint/assisted-answer telemetry is currently stored in this vocabulary review model, so this endpoint does not claim to distinguish assisted from independent recall.
- Added unit tests for classification boundaries and PostgreSQL integration coverage for a successful spaced review and an `again` result.
- Implementation: `669e9fa9c1fb636d4950c3ec93188ce17374901c`; classifier: `f8475361b5829c86c1320088fa14c486ba721c49`; classifier tests: `cedd0a48727967ff662bc9c79441247b3395e134`; route integration test: `4d7151740326e3c7b51e66ac0fdadd6c74258fe6`.
- CI for the route and integration test commit must pass before this iteration is marked green.
- No merge, deployment, provider selection, paid provider calls, curriculum publication, or physical-device acceptance was performed.


## Automation checkpoint — 2026-12-04 retention-aware Gabroo coaching

- Connected the persisted vocabulary review history to the conversation teaching policy. The conversation context now classifies active saved vocabulary from each item's latest rating and the elapsed time since its prior review compared with the prior scheduled interval.
- Gabroo receives bounded counts for `needsRevisit`, `effortfulRecall`, `recalledAfterInterval`, and `insufficientHistory`. Guidance recommends revisiting at most one Again-rated word, keeping Hard-rated delayed recall in light rotation, and offering fresh contexts for Good/Easy delayed recall. It explicitly avoids mastery claims and keeps learner-reported ratings distinct from independently verified recall.
- Added policy tests for all three coaching paths and malformed counters, plus PostgreSQL integration assertions that the conversation provider receives the expected signals.
- Implementation commits: `a1bf40ba66b880906e8d22286cadb40907269b71`, `6dca4f8e2f2b03456e4e9da88ed5c639aa8ed31e`; tests: `4569d58239c9d2fc38b714cba016b211ad0c4c5a`, `cff89bc8c37a49acc3db95ebb13bb81587d3218c`; policy output type fix: `024f66f292d17200e65fdbf2cf9ab221458cc682`.
- The preceding retention endpoint workflow `47287603501` completed successfully for API and mobile. CI for the latest integration commit must pass before this coaching iteration is marked green.
- No merge, deployment, provider selection, paid provider calls, curriculum publication, or physical-device acceptance was performed.


- CI follow-up: workflow `47287850858` exposed one missing required `vocabularyRetentionContext` in the provider unit-test policy fixture (TypeScript TS2741). Updated the fixture with zeroed counters in commit `419ef328aaefbbe871cd853d30132b46c4babed1`. Workflow `47288161886` is validating that correction; mobile typecheck and unit tests passed, while the Android bundle smoke test and API pipeline were still running at the latest check.


## Vocabulary review queue milestone — 2026-12-04

- Added `GET /api/v1/vocabulary/review/priority?limit=20` for authenticated, subscribed learners. It returns due active vocabulary ordered by bounded coaching priority, then due date, and includes the recall signal and recommended action.
- Priority 1: `needs_revisit` → `revisit_with_hint`; priority 2: `effortful_recall` → `practise_with_context`; priority 3: `recalled_after_interval` or `early_practice` → `recall_without_hint`; priority 4: `insufficient_history` → `establish_recall_baseline`.
- The endpoint is additive and does not alter the existing `/api/v1/vocabulary/review` contract. It limits output to 100 requested rows and examines at most 200 due rows before ranking.
- Added unit coverage for all action mappings and PostgreSQL integration assertions for the prioritised queue. Also isolated fixed vocabulary terms in the retention endpoint fixture after CI found a duplicate-key collision with another test fixture.
- Queue commits: `4f0b8775949e0ddbccabe4369560f8707a8861d8`, `6ec645fb2cb6a8d8f35bf0ca685b9790ec18950a`, `79bfcaa4407e4ce6491a1ff9cb48e2e9671f7964`, `c223287c4b591b399606cf70323aa089eaed7758`; fixture correction `a7ade79d1da43c9dc9810a7ed839619537189033`.
- Validation must complete on the newest branch head before this iteration is called green. The previous run exposed a fixture collision and is being corrected; no production deployment or merge has been performed.


## Learner vocabulary priority queue UI — 2026-12-04

- Added the mobile API client for GET /api/v1/vocabulary/review/priority with a typed response covering the recall signal, bounded priority and suggested review action.
- Connected the existing My Vocabulary due list to this queue. Due words are ordered by the server's priority ranking, with the existing due-date list retained as a fallback for any due items outside the endpoint's bounded ranked sample.
- Each due word now shows a concise, signal-specific coaching cue: revisit with a hint for Again, contextual practice for Hard after interval, independent recall for delayed Good/Easy, light practice for early review, or baseline-building when history is insufficient.
- The existing Again / Hard / Good / Easy controls remain the only way to record a review. Opening the queue or reading a coaching cue never submits or completes a review.
- Implementation commits: API client dcad19db7c39634173b9c83cb48134f7830a4863; mobile queue UI 768530dbe0f7d47313687652622ba7a81e7b4b10.
- CI for the mobile integration has not yet appeared in the workflow lookup; do not mark this UI milestone green until the latest branch-head workflow passes.
- No merge, deployment, provider selection, paid calls, curriculum publication, or physical-device acceptance was performed.


## Guided one-word vocabulary review session — 2026-12-04

- The mobile My Vocabulary due view now presents one due word at a time in server-priority order, while the saved collection remains a searchable list.
- Learners first see the source term. The translation is hidden until they tap Reveal meaning. If an example exists, it can be revealed separately as an optional hint.
- Recall ratings remain hidden until the learner reveals the meaning, then the learner chooses Again, Hard, Good or Easy. Successful submissions advance to the next word and update the session progress; failed submissions leave the current word in place for retry.
- The session shows the current word position and a completion state. The session counter is in-memory and resets when the screen reloads; review records and scheduling remain server-backed.
- Added an authenticated API-client test for the priority endpoint. Commits: af6b527 (guided session), 33a23dd (client test), 04d5431 (progress and rating prompt polish).
- This UI work has not yet been validated by a new CI run. Do not call it green until the branch-head mobile/API workflows pass.
- No merge, deployment, provider selection, paid calls, curriculum publication, or physical-device acceptance was performed.


## Guided vocabulary session progress correction — 2026-12-04

- Commit `d092c81f7e4525fdb984382d2daf386cb43c3f16` adds an accessible visual progress indicator to the one-word review session.
- Archiving a saved word that is also in the active due queue now removes it from the session denominator, so the displayed word position and completion state do not count an archived word as a completed review. If the archived word was currently revealed, the reveal state is cleared.
- The visual progress value is based only on learner-submitted review ratings; archiving is not counted as a successful review.
- Validation for this follow-up is pending. Do not mark the change green until the branch-head API/mobile CI completes. PR #142 remains draft and unmerged; no deployment or provider action was performed.

- Follow-up commit `e40e774bf0af0c6ae1456ac376cbe82bf3f142b1` gives the dynamically calculated progress-bar width an explicit percentage type for strict React Native style typing. The newest UI change remains unverified until CI reports success.


## Vocabulary mutation duplicate-submit guard — 2026-12-04

- Commit `e4466fe6988411a2ff76b230c9514843e0449c71` adds a synchronous in-flight ref around vocabulary review and archive mutations.
- This closes the small window before React applies the disabled/busy state: rapid repeated taps can no longer start duplicate review or archive requests from the same screen instance.
- The existing busy UI remains in place; the ref is reset in `finally` on both success and failure so a failed request can be retried.
- Automated validation for this latest follow-up has not yet been observed. No merge, deployment, provider selection or paid call was performed.


## Vocabulary screen request-race hardening — 2026-12-04

- Commit `ae47fb2c3d55230fbd029e296001ead769cbd133` adds a monotonically increasing request generation to vocabulary screen loads.
- A response from an earlier load can no longer overwrite a newer focus/retry load, and a request finishing after the screen loses focus cannot update the visible loading/error/data state. The focus cleanup invalidates in-flight reads; a later retry/focus starts a fresh generation.
- Commit `e4466fe6988411a2ff76b230c9514843e0449c71` separately guards review/archive writes synchronously against rapid duplicate taps.
- Automated validation for these newest mobile changes has not yet been observed. No merge, deployment, provider selection, paid call or curriculum publication was performed.


## Vocabulary mutation lifecycle guard — 2026-12-04

- Commit `7d8736cdce968f55b86582ab0edcac7c7e2939cc` snapshots the current screen-load generation when a review or archive begins.
- If the vocabulary screen loses focus or a newer load supersedes that generation before the mutation resolves, the old mutation response/error and its follow-up statistics request do not overwrite the current screen state. The server mutation itself is not cancelled; a fresh focus load reconciles its persisted result.
- The synchronous mutation lock is still released in `finally`, including when the response is stale, so a subsequent focused session cannot inherit a stuck lock.
- This is a code change only; automated validation for the newest mobile commits has not yet been confirmed.


## Tested request-generation guard — 2026-12-04

- Added `apps/mobile/src/request-generation.ts` with small monotonic-token helpers to begin, validate and invalidate async screen requests.
- Added `apps/mobile/src/request-generation.test.ts` covering overlapping requests, focus-loss invalidation and starting a fresh request after invalidation.
- The vocabulary screen now uses the tested helper for list loads and for ignoring review/archive responses and follow-up statistics that belong to an obsolete screen generation.
- Commits: `4b42bad177b863eb126deed54646eec2116e2c5a` (helper), `5a51d1bb0607bc5ca71c7d317ae392e9da66b73a` (unit tests), `725217167a834ac883217a9dad3f9bb4c02a1f0a` (screen integration).
- Automated CI for these newest changes is still unconfirmed; do not mark green until branch-head mobile/API checks complete.


## Progress screen stale-response protection — 2026-12-04

- Commit `59cb681c1ecb30fd5b89f2e0d3702c623713c2e3` applies the shared request-generation guard to the learner Progress screen.
- The diagnostic report and course-progress data load independently, but both are now scoped to the same screen generation. A retry starts a newer generation; leaving the screen invalidates both tasks.
- Stale success, failure and loading-finally handlers cannot clear newer errors, replace newer report/progress data, or hide a newer loading state.
- Existing request-generation unit tests cover the shared sequencing/invalidation behavior. CI for this screen integration has not yet been confirmed.


## Revision library stale-response protection — 2026-12-04

- Commit `a3ce76ddaf02d3252839d721d3e12d753b932002` applies request-generation guards to the Revision library.
- Published-catalog loading is scoped to the focused screen. Stale success, failure and final loading updates are ignored after a newer refresh or navigation away.
- Expanded-lesson history uses its own generation token. Switching lessons, collapsing an expanded lesson, retrying history, or leaving the screen invalidates prior history requests so old attempts cannot appear under a different lesson.
- Existing request-generation unit tests cover the shared sequencing primitive. CI for this screen integration remains unconfirmed.


## Focused revision practice submission protection — 2026-12-04

- Commits `973ad262f37d45b9dd4e94d4702ded3045f349cb`, `589de5c680ed6c15799aea58cfc93abcf4c47e66`, and `69100a50ce0d7dd7ee5e1290f8fbfd84603a4997` harden the focused-practice screen.
- Lesson and revision-history reads are scoped to the current screen generation; navigating to another lesson/exercise or leaving the screen prevents stale responses from updating visible state.
- Submission uses a synchronous per-lesson/exercise in-flight key so rapid taps cannot create duplicate revision attempts for the same exercise. A different exercise can proceed independently.
- Submission feedback and the follow-up history refresh are ignored if the learner has navigated away or the session has changed. Failed submissions retain the learner's answer for retry; editing an answer clears stale feedback.
- The existing shared request-generation tests cover the sequencing primitive. Automated CI for these latest screen changes is not yet confirmed.


## Lesson attempt/history reconciliation — 2026-12-04

- Commits `ed855bc03a937c59c620941340cbf909479b0915` and `17bde971e1fe4a44b6ea5b90560a0521428c60ca` harden the lesson exercise submission lifecycle.
- A synchronous submission lock now prevents rapid duplicate taps before React has rendered the busy state, and its key includes lesson, exercise and request generation so an obsolete request cannot release a newer session's lock.
- When the answer submission succeeds but its follow-up attempt-history read fails, the lesson now exposes an explicit history-recovery error. Existing retry-history action reloads all lesson exercise histories; the history error blocks further exercise submissions and lesson completion until the saved state is restored.
- The local result may display the immediate answer feedback, but cannot bypass the existing history-error gate for completion. The server remains authoritative for saved attempts.
- Existing lesson sequence and request-generation unit tests cover adjacent pure logic; automated CI for these latest screen changes is not yet confirmed.

## Lesson navigation submission-lock recovery — 2026-12-04

- Reset the lesson exercise's synchronous in-flight submission lock whenever the lesson route/session effect starts. Previously, a submission still pending for a lesson the learner had left could keep the shared lock occupied and temporarily block an exercise in the newly opened lesson.
- The lock reset is safe because each submission's `finally` handler clears the lock only when its captured lesson/exercise/request-generation key still matches. A delayed response from the old lesson therefore cannot release or overwrite a newer session's lock or UI state.
- Existing lesson request-generation checks continue to ignore stale response, error and loading updates after navigation. This is a focused lifecycle correction; no server request is cancelled and no attempt data is discarded.
- Automated validation for this follow-up must be checked against the exact commit SHA before marking it green.

### Focused revision-history recovery — 2026-12-04

- Added an explicit Retry saved history action to the focused-practice screen when a revision attempt was saved successfully but the follow-up history read failed.
- While history is unresolved, the learner cannot submit another revision answer or change the current answer. This avoids layering new attempts onto a stale visible history; the retry reloads the server-backed attempt list without creating another attempt.
- The retry is scoped to both the current route generation and action generation, so navigation or a newer action prevents stale history responses/errors/loading state from updating the screen.
- Automated validation for this change must be checked against the exact implementation commit before calling it verified.


## Automation continuation — 2026-12-04 focused revision navigation lock

- Inspected the active repository state and continued the existing draft PR #142 on `foundation/gabroo-vocabulary-review-guidance`; no new PR, merge, or deployment was created.
- Fixed a focused-practice lifecycle edge case: when a learner navigates away while a revision submission is still in flight, the next route now resets the screen's synchronous submission lock. Each lock key also includes the action-generation token, so a delayed `finally` from an earlier visit to the same lesson/exercise cannot clear a newer visit's lock.
- Implementation commit: `476ea74fde3ff6bd658e05adcc92976722c96b22`.
- The preceding branch head `222cce29520b94cd82a449bb1308ce386de9fc14` had a successful GitHub Actions push workflow `47308010510`. No workflow run was yet returned for the new exact head `476ea74fde3ff6bd658e05adcc92976722c96b22`; this change is **not yet CI-verified**.
- The active PR #142 remains open, draft and unmerged. Physical Android acceptance, educator review of beginner Malayalam content, and explicit provider/voice approval remain outstanding. No paid calls, provider selection, curriculum publication or production changes occurred.

### Single next implementation step
- Check GitHub Actions for exact head `476ea74fde3ff6bd658e05adcc92976722c96b22`; fix any failure and record the exact run. Then continue with the physical Android acceptance gate rather than adding another disconnected feature.


## Automation continuation — 2026-12-04 learner-local vocabulary practice days

- Corrected the learner vocabulary statistics query so distinct practice days are calculated in the learner's saved profile timezone rather than hard-coded UTC. The query resolves the stored timezone through PostgreSQL's `pg_timezone_names` catalogue and safely falls back to UTC if the profile timezone is missing or invalid.
- Added PostgreSQL integration coverage with two reviews on the same Asia/Kolkata calendar day but on different UTC dates. The fixture uses a prior local date to avoid depending on the test runner's wall-clock hour and remain inside the rolling seven-day window.
- Implementation commit: `36c0ef91fe44ecc8f109664a83328e2daecef69d`; integration test commits: `386c972d428fab4fd25d8cbd8ad7427635154020`, `5f4e77d5848ffeab6d316c523d5b6535ba10e06c`, `4cfdd9ffdffc9a46effdde2c17e9c5de3b2bacf2`.
- This is an additive correction to the existing statistics response; review scheduling and learner ratings are unchanged. Exact-head CI must pass before this change is called verified.
- No merge, deployment, paid provider call, curriculum publication or voice/provider approval was performed.

- Test-fixture refinement: the integration assertion now compares the practice-day count before and after adding its two same-local-day reviews, avoiding interference from other review fixtures in the shared isolated learner scenario.


## Automation continuation — 2026-12-04 night

### Repository state freshly inspected
- Default branch `main` recent commit tip: `779dc743f8210dc95793c9494cf07375f5e8a5b8` — “Extract bounded voice receipt retention cleanup” (2026-12-04 11:58:18 UTC). Immediately preceding observed main commits: `d1a7c05814d168cad62f713b745e50ba151237e3` restoring the existing admin console, `8357314bad14d483780fcaa52f4b4b25f7310e28` removing an unintended admin-console file, and `8d36e97bbe4cf84086723c29e1c82f888f1e4d11` adding the educator Stage 1 review console.
- Branch search returned 100 branches and a continuation cursor; branch enumeration remains incomplete.
- PR #142 is open/draft/unmerged at head `0042f558f34cf9731958aaa281b63f6805893a90`, base `foundation/gabroo-postgres-learning-integration` at `e633e7019e6bc58f51673ab979bb3879ed5a9516`. It has 421 commits / 63 changed files. No submitted reviews or requested reviewers.
- PR #143 is open/draft/unmerged at head `722706b8b2ece1d95e19972bb5564c5b5bcdc227`, based on PR #142 at `0042f558f34cf9731958aaa281b63f6805893a90`. It has 392 commits / 72 changed files. No submitted reviews, requested reviewers or inline review threads.
- PR #143 exact-head workflow run `47335573021` completed successfully on `722706b8b2ece1d95e19972bb5564c5b5bcdc227`. Mobile job passed typecheck, unit tests and Android production-bundle export smoke test. API job passed curriculum seed validation, API typecheck/tests, contracts typecheck/tests. This does not constitute device acceptance.
- Main's latest commit `779dc743f8210dc95793c9494cf07375f5e8a5b8` had no workflow run returned by the queried push event. PR #142 head `0042f558f34cf9731958aaa281b63f6805893a90` had no run returned in the queried event scope. Do not infer CI status for either from PR #143's successful run.

### Vertical-slice implementation inspected
- PR #142's existing learner/Gabroo work includes learner-owned vocabulary review, bounded spaced-review context, adaptive daily prompts, lesson/exercise handoff and provider-boundary safeguards. The prior full CI result on `2fb4fea881158c2612e7f4a1c5cbefef9aed0b7c` (run `47105824650`) is an earlier SHA, not the current #142 head.
- PR #143 adds the educator-facing Stage 1 evidence queue and final-decision queue to the existing admin console. Educators land on review; subscription, sessions and audit tabs are hidden unless the account has the superadmin role. Server routes separately authenticate and require educator/superadmin roles.
- Evidence review requires an integer rubric score and records an allow-listed review outcome and optional feedback. Final decision handling locks the assessment row, rejects already-decided assessments, rejects pending evidence, and only permits Stage 1 completion when the assessment evaluator reports readiness. It records a redacted audit event and explicitly returns `stage_progression: not_advanced`; Stage 2 is not unlocked.
- PR #143 changed files include admin console UI, admin API routes, route tests, Stage 1 assessment integration tests, and supporting migrations/contracts. The current exact-head CI run validates this PR branch.
- No new code defect was established by this inspection; do not create a speculative patch or another stacked PR merely to produce activity.

### Durable handover location
- The handover file is present on `feature/stage-one-educator-console` (PR #143 branch), blob SHA before this update: `a3348f874a6cf9131df7ca690dfa485ca93ce837`.
- Fetches from `main` and the vocabulary-review branch returned 404 for this path; maintain continuity on the existing educator-console branch unless the stack is deliberately reorganized after review. This update appends the current repository/PR/CI snapshot without rewriting prior history.

### Blockers / approvals
- Physical Android device/emulator acceptance is still outstanding; CI bundle export is not device acceptance.
- Beginner teaching pack remains draft pending English educator, fluent Kerala Malayalam editor and learning-design review. Do not publish it before approval.
- AI provider, paid API/service usage and voice selection/approval remain explicit user decisions. Provider-independent architecture remains required.
- PR review/merge and production deployment remain explicit authorization gates. No merge/deployment, paid calls, provider selection or voice approval occurred in this run.
- PR #143 is a very large stacked branch based on PR #142. Keep it draft; do not merge either PR automatically or add unrelated scope.

### Single next implementation step
- Run the existing learner-to-Gabroo flow on a real Android device/emulator and capture reproducible acceptance results for Malayalam rendering, lesson/exercise handoff, revision attempt ownership, answer-key secrecy, and audio interruption/network recovery. Fix only a concrete reproducible failure with a focused regression test; do not treat Android bundle export as device acceptance.

## Automation continuation — 2026-12-05 late morning

### Fresh repository and PR inspection
- Repository madhavanvivek/gabenglish; default branch main at 779dc743f8210dc95793c9494cf07375f5e8a5b8 (observed recent commit: “Extract bounded voice receipt retention cleanup”).
- Branch search returned 100 branches on page one and 54 branches on page two, with a further cursor; branch enumeration remains incomplete (at least 154 branches).
- Current open teaching PR stack: #142 foundation/gabroo-vocabulary-review-guidance at 0042f558f34cf9731958aaa281b63f6805893a90; #143 feature/stage-one-educator-console at b2d5df66070e6fb8bdc915acb6072ada404b6262; #145 content/ml-en-stage1-seed-pack at de8768d4564620ec6b87a9472deb62dcc5e2707e; #146 feature/stage1-curriculum-seed-importer advanced during this run (see commits below). PR #144 content/stage-1-malayalam-to-english-starter-pack remains an independent open draft against main.
- PRs #142–#146 are open, draft and unmerged. No submitted reviews or inline review threads were returned for #142–#146. No requested reviewers were present in the fetched PR metadata.
- PR #143 exact head b2d5df66070e6fb8bdc915acb6072ada404b6262 has successful push workflow #47479338912 and pull-request workflow #47479343268. Both API and mobile jobs passed; mobile included typecheck, unit tests and Android Expo bundle export.
- PR #145 exact head de8768d4564620ec6b87a9472deb62dcc5e2707e has successful pull-request workflow #47395351931.
- PR #146 exact pre-follow-up head 66f16f3cd5371381a0d96f97d200751ebc004eec has successful pull-request workflow #47479310650 and push workflow #47479306137. Both jobs in both runs passed: API curriculum seed validation, API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests and Android Expo bundle export. This success validates only that exact pre-follow-up SHA, not later commits.
- PR #141 remains the Android device-acceptance checklist at 451f36f34e7847c93d5fc80f14ac275653f3c2ab; its recorded push workflow #47091109948 is not device acceptance. A real Android device/emulator run and evidence are still unavailable in this automation environment.

### Focused privacy improvement on the existing PR #146 branch
- Inspection of the educator evidence queue found that its SQL selected learner_stage_assessments.user_id and returned the raw row to educator accounts, although the educator console does not use that account identifier. This was unnecessary learner-identifying data in an educator-facing response.
- Removed a.user_id from the evidence-queue SELECT projection. The authenticated assessment/evidence references and review context remain unchanged; learner ownership checks and learner APIs are untouched.
- Added an API route regression test that authenticates an educator, exercises the queue response, and asserts the SQL does not select a.user_id and the returned item has no user_id.
- Implementation commit: 311a34a666ca69f29f85f67d14f779dfdce0b864.
- Regression test commit: d441ec0f682b595daee4cc4a4ef8589426d5760e.
- This is a privacy-minimization correction only; it does not change learner curriculum, answer keys, review decisions, publication state or provider architecture. The new test and code have not yet been run locally in this environment. Exact-head CI must be inspected before marking them validated.

### Current PR #146 state after this run
- Branch: feature/stage1-curriculum-seed-importer.
- Latest code/test head before this handover append: d441ec0f682b595daee4cc4a4ef8589426d5760e.
- PR #146 remains open/draft/unmerged; no review submissions or inline review threads were found.
- The earlier successful CI for 66f16f3cd5371381a0d96f97d200751ebc004eec does not validate the new privacy change. Do not claim current-head CI success until workflows for the new head complete.

### Release blockers and approval gates
- Android physical-device acceptance: pending. Expo bundle export is not a substitute for testing Malayalam rendering, lesson/exercise continuity, answer-key secrecy, audio interruption, consent and accessibility on a real device/emulator.
- Stage 1's 20 lessons and 60 exercises remain draft. A qualified English educator, fluent Kerala Malayalam editor and learning designer must review idiom, accuracy, pedagogy and accepted alternatives before publication; audio QA is also outstanding.
- No provider or voice selected/approved; no paid service/API call made. Keep the conversation architecture provider-independent.
- No PR merged, production deployment, production migration or curriculum publication performed. Keep PRs draft pending human review and explicit release authorization.

### Single next implementation step
- Verify GitHub Actions for the new exact PR #146 head d441ec0f682b595daee4cc4a4ef8589426d5760e; inspect both API and mobile jobs, fix any concrete failure, and record the exact run. Once code CI is green, resume PR #141's physical Android acceptance checklist when a real device/emulator and non-production test account are available.

## Automation continuation — 2026-12-05 early afternoon

### Exact-head CI confirmation
- PR #146 head at the start of this iteration was 3cab93da66daec03086f7163f5011374e6c892be. Its push workflow #47479688210 and pull-request workflow #47479692701 both completed successfully.
- Both workflows ran API and mobile jobs. API passed curriculum validation, API typecheck/tests, contracts typecheck/tests. Mobile passed typecheck, unit tests and Android Expo production-bundle export. This validates the learner-identifier privacy correction and regression test at that exact head.
- PR #146 is still open and draft. GitHub now reports mergeable=true; no merge or deployment was attempted.

### New Stage 1 curriculum completeness guard
- Reviewed all 20 lessons in content/seed/ml-en-stage1-starter-pack.json. Each currently has three guided practice turns, three bilingual examples, Malayalam explanation, Gabroo speaking prompt and sentence frame, and quick-check prompt/reference answer.
- Strengthened scripts/validate-curriculum.mjs so the dedicated Malayalam-to-English Stage 1 pack fails validation if any Stage 1 lesson lacks: at least three bilingual English/Malayalam examples; a Malayalam-script explanation; at least three guided practice turns with Malayalam-script learner prompts; a Gabroo speaking prompt; a speaking sentence frame; or a quick-check prompt and authoring reference answer.
- The stricter checks are scoped to ml-en-stage1-starter-pack.json and Stage 1 only, leaving other seed packs with different instructional formats unaffected.
- Implementation commit: 76fda6f0ed7b4148e5070201c9796126c98c5c5b.
- The new validation rules have not yet been run in CI at this point. Exact-head CI is the next verification gate.

### Release and editorial gates remain unchanged
- The 20-lesson/60-exercise pack remains draft. Structural completeness is not a substitute for Kerala Malayalam, English pedagogy and audio editorial approval.
- Physical Android acceptance is still outstanding; CI bundle export does not prove device behaviour.
- No provider or voice selected, no paid API calls, no production database migration, no curriculum publication, no merge and no production deployment.

### Single next implementation step
- Run and inspect push and pull-request CI for the updated PR #146 head after the validator change; fix any concrete failures. Then continue with a focused learner-to-Gabroo acceptance gate when a real Android device/emulator is available.


## Automation continuation — 2026-12-10 afternoon

### Fresh repository state and exact-head verification
- Repository: `madhavanvivek/gabenglish`; default branch is `main`. The active Gabroo speaking-focus branch is `feature/gabroo-approved-lesson-focus-data`, which is the head branch of open draft PR #215; its base is `feature/gabroo-stage1-lesson-focus-default`. PR #215 was open, draft and mergeable at inspection; no submitted reviews were present.
- Exact branch head at inspection: `c19aa693a662595579c67b2be4c2f5af3b4fd85f` (parent `5651e36856867f4d6307c94d7d56beeaae83696f`). Exact-head workflow run `48355316500` (PR event) completed successfully. This supersedes earlier reports that still named `5651e368` as the current head.
- PR #216 remains open/draft on `feature/stage1-listening-script-review`, based on PR #215. PR #215 and #216 have no submitted review records at this check. The #216 branch has recent successful workflow runs, but its migration/importer still needs provisioned-PostgreSQL integration validation; no claim of database end-to-end validation is made.
- Branch enumeration is incomplete: the first branch search returned 100 entries and a continuation cursor. Open PR search returned the recent active stack, not a full branch-to-PR audit. Do not describe the stack as fully enumerated.

### Focused learner-to-Gabroo correctness fix
- Inspection of `apps/api/src/gabroo-curriculum.ts` found role-play focus phrases normalized then truncated with JavaScript UTF-16 `slice(0, 240)`. If a Malayalam/English phrase contains a supplementary Unicode character at the boundary (for example emoji), truncation can leave an unpaired surrogate in the model context.
- Changed truncation to operate on Unicode code points with `Array.from(...).slice(0, 240).join("")`, preserving the existing normalization, deduplication, deterministic ordering and three-anchor cap.
- Added a regression test using 239 ASCII code points followed by an emoji and trailing text; it asserts exactly 240 code points remain and the emoji is intact.
- Code and test updates are being committed directly to the existing PR #215 branch to avoid an unnecessary stacked PR. No curriculum content, learner state, transcript persistence, answer keys, provider selection or voice configuration changed.
- The regression test has been added to the repository; it has not been run locally in this automation environment. Exact-head GitHub Actions must pass before this change is considered validated.

### Guardrails, blockers and approvals
- PR #215 and #216 remain draft/unmerged; no production deployment or merge was performed.
- Stage 1 Malayalam beginner content and listening scripts remain blocked on human English educator, fluent Kerala Malayalam editor and learning-design review. Audio recording and QA are separate gates.
- No paid services/API calls, provider selection, provider credentials or voice approval occurred. Keep provider-independent architecture.
- Android device/emulator acceptance remains outstanding; CI bundle export is not device acceptance. Preserve learner ownership and answer-key secrecy.

### Single next implementation step
- Verify push and pull-request CI against the final updated PR #215 head (including the Unicode-boundary regression); inspect and fix any concrete failures. Then continue the learner-to-Gabroo vertical slice with a reproducible Android acceptance pass when a device/emulator and non-production test account are available.


## Automation continuation — 2026-12-10 night (CI verification and storage readiness)

### Exact-head CI verification for Unicode-safe Gabroo focus
- Current branch `feature/gabroo-approved-lesson-focus-data` is at `05ce061f082a02fc4c10859c7e97a3388bdc8dc6`; PR #215 remains open and draft, base `feature/gabroo-stage1-lesson-focus-default`, GitHub reports mergeable=true. No submitted reviews were present.
- Exact-head push workflow `48522835197` completed successfully on `05ce061f082a02fc4c10859c7e97a3388bdc8dc6`. Both API and mobile jobs passed. API included curriculum validation, Stage 1 editorial/audio gate validation, reviewer-command smoke test, API typecheck/tests, contracts typecheck/tests. Mobile included typecheck, unit tests and Android Expo bundle export.
- The two preceding commit workflows also completed successfully: `48522820365` for `255bce045ab614cea9890ae478088d8172361530`, and `48522827058` for `a65811f12ace5314145ee0b51d471b4b63e49ce3`. The final handover-only commit is covered by exact-head run `48522835197`.
- No PR merge or deployment performed. This CI is not physical Android device acceptance.

### R2 audio storage readiness — user action still required
- A private development bucket is intended for future audio asset testing, but no Cloudflare account activation, bucket creation, credential generation or upload was performed by automation.
- User must review Cloudflare R2 checkout/allowances and create the private `gabenglish-audio-dev` bucket manually before any audio-storage integration. Pricing and allowance details must be checked in the live dashboard at the time of activation; no spend is authorized by this handover.

### Single next implementation step
- Continue the learner-to-Gabroo vertical slice by inspecting and testing the existing approved-lesson context handoff end-to-end (API-to-conversation request), specifically ensuring only the active learner's direction and approved lesson-safe fields reach model context. Add a focused regression test only for a concrete gap; keep provider calls mocked/provider-independent and do not expose answer keys or draft curriculum.


## Automation continuation — 2026-12-11 morning (provider-boundary direction guard)

### Fresh repository and review snapshot
- Repository: `madhavanvivek/gabenglish`; active learner-to-Gabroo branch is `feature/gabroo-approved-lesson-focus-data`, head at this implementation checkpoint `2da94c14c5309f728b99315b7a2872abb4b31dac`. This is the head branch of open draft PR #215; its base is `feature/gabroo-stage1-lesson-focus-default`. PR #215 had no submitted reviews or inline review threads at inspection.
- PR #216 remains open/draft on `feature/stage1-listening-script-review`, with recorded head `81c3e627244d142462347239b8d83e2bca827052` and base ref `feature/gabroo-approved-lesson-focus-data` at a different recorded base SHA. Treat it as a stale/divergent stacked branch; do not merge, rebase or overwrite it automatically. No review submissions or inline threads were returned.
- The preceding listening-gate branch exact head `a8e400e370dcc975e4fecda3216993e72d7b22de` has push workflow `48484141439` completed successfully: API and mobile jobs both passed, including typechecks, tests, curriculum/editorial/audio validators and Android Expo bundle export. This validates that exact SHA only; it is not a physical-device test.
- Branch enumeration and the full historical PR stack remain incomplete; do not claim a complete repository-wide branch audit.

### Focused API-to-provider vertical-slice hardening
- The existing API route builds curriculum context through `buildGabrooCurriculumContext`, which filters to published, educator-approved lessons in the conversation's saved learning direction and projects learner-facing content. The provider boundary previously serialized every supplied context item without independently checking that its direction and role-play target language matched the active request.
- Hardened `apps/api/src/gabroo-provider.ts`: immediately before serializing model context, retain only excerpts whose `learningDirection` equals the active conversation direction and whose `roleplayFocusLanguage` equals the corresponding target language (`en` for `ml_to_en`, `ml` for `en_to_ml`). This is defense in depth against a future caller accidentally passing cross-direction lesson context; it does not select a provider or make a provider call.
- Added a provider-level regression test with one matching lesson, one reverse-direction lesson, and one mismatched focus-language lesson. The test asserts only the matching excerpt reaches the serialized system context.
- Implementation commit: `4ede3cbd93e04c8f11278de6fb8b8b290cee75ec`; regression test commit and pre-handover code/test head: `2da94c14c5309f728b99315b7a2872abb4b31dac`.
- Push workflow `48713722144` and pull-request workflow `48713725245` were created for that exact head. At the time of this handover update, push API/mobile jobs were in progress and PR API was in progress with mobile queued. No CI pass is claimed yet; poll both runs and verify the final branch head after this documentation commit.

### Guardrails, blockers and approvals
- No curriculum text or answer keys were changed. No learner records, transcripts, consent state or progress were changed. The change filters provider context only; learner ownership and existing answer-key projection remain in place.
- PR #215 and #216 remain draft/unmerged. No deployment, migration, curriculum publication, paid service/API call, provider selection, credential setup, or voice approval occurred.
- Beginner curriculum still requires independent English educator, fluent Kerala Malayalam editor and learning-design review. Audio recording and independent audio QA remain separate release gates.
- Android device/emulator acceptance remains outstanding; CI's Expo bundle export is not device acceptance. Cloudflare R2 bucket/credentials remain inactive and require explicit user action/approval.

### Single next implementation step
- Poll push workflow `48713722144` and PR workflow `48713725245`, then verify CI for the final handover commit's exact branch SHA. Fix any concrete API/mobile failure. After that, continue the learner-to-Gabroo vertical slice with a reproducible non-production Android acceptance pass when a device/emulator is available; do not add another disconnected governance change.


## Automation continuation — 2026-12-11 late morning (provider-boundary answer-key minimization)

### Fresh repository snapshot
- PR #215 remains open, draft and unmerged on `feature/gabroo-approved-lesson-focus-data`, based on `feature/gabroo-stage1-lesson-focus-default`. Before this change its exact head was `b2a10408f167ac943ea170f0d5fead45b272ad0d`; the earlier exact-head push workflow `48713764229` and pull-request workflow `48713774935` completed successfully.
- PR #217 is a separate open draft on `feature/gabroo-speech-usage-counter-guards`, based on PR #215. Its inspected head was `e9601da53b1cbb921538635aeea9f6f660d7d4d4`; the latest push workflow `48721524698` was still running (mobile typecheck/unit tests passed; Android bundle export and API job were in progress). The PR workflow `48720437645` completed successfully on the then-current commit. This is not a pass for any subsequent base or head changes.
- Branch enumeration remains incomplete; no claim of a repository-wide branch audit is made.

### Focused learner-to-Gabroo privacy hardening
- Inspection found that `buildGabrooCurriculumContext` already uses `projectLearnerLessonContent`, whose Zod projection strips authoring-only fields. However, the final provider serializer previously trusted the typed `item.content` object and serialized it wholesale. A future caller bypassing the builder could therefore pass runtime-only fields such as `answer_key`, `accepted_answers` or `educator_notes` through the provider boundary.
- Updated `apps/api/src/gabroo-provider.ts` to re-run `projectLearnerLessonContent` immediately before serialization. A malformed content payload now fails closed for that excerpt; unknown authoring-only keys are stripped. Existing active-direction and target-language checks remain in place.
- Added a provider-level regression test that supplies a structurally valid learner exercise mixed with hidden answer/educator fields at both content and block level. It asserts the learner prompt remains available while all hidden fields are absent from the serialized provider system context.
- Implementation commit: `48ce868f45153730bf5b5fb6ffec7ad7b6c00d1b`.
- Regression test commit / code-test head: `179673301787e747b131fceca750859dc92c9635`.
- These commits are on the existing PR #215 branch; no new PR was created. GitHub Actions for this new exact head must be checked before calling the change validated. No local test execution is claimed.

### Guardrails and release blockers
- No curriculum text, answer keys, learner records, transcripts, progress, scoring, consent, or publication state changed. The test uses synthetic content only.
- PR #215 and #217 remain draft/unmerged. No production deployment, migration, paid API/service call, provider selection, credential setup or voice approval occurred.
- Beginner Stage 1 content still requires independent English educator, fluent Kerala Malayalam editor and learning-design review. Audio recording and QA remain separate gates.
- Android device/emulator acceptance remains outstanding; an Expo bundle export is not device acceptance. Cloudflare R2 remains inactive pending explicit user review/approval.

### Single next implementation step
- Verify API and mobile CI for the final updated PR #215 head, including the new provider-boundary answer-key regression. Inspect and fix any concrete failure. Then continue the same learner-to-Gabroo vertical slice with device acceptance when a real non-production Android device/emulator and test account are available.


## Automation continuation — 2026-12-11 (bounded provider conversation context)

### Verified prior checkpoint
- PR #215 remains open, draft and unmerged. Exact prior head `830c6a15b7e9e67a4dc1636b04e46c06386d24f7` passed push workflow `48721682308` and pull-request workflow `48721688091`; both concluded success.
- The preceding provider-boundary re-projection and answer-key minimization regression are covered by those passing workflows.

### New implementation
- Inspection found the provider accepted up to 20 history messages, but each message could contribute up to 12,000 characters. A long conversation could therefore serialize as much as 240,000 history characters before the system prompt, creating avoidable context growth and cost/latency risk.
- Added bounded history selection in `apps/api/src/gabroo-provider.ts`: at most 20 recent messages, at most 6,000 characters per message, and at most 24,000 characters total. Selection walks backward from the newest message, retains the tail of each selected message, then restores chronological order. This prioritizes the current learner turn and recent context while preserving the existing message role and content contract.
- Added a provider regression test with 25 long synthetic turns. It checks the total and per-message limits and confirms the latest turn remains represented.
- Provider implementation commit: `89f798989938872b682dda6bf5b794330a1b60d9`.
- Regression test commit: `beb791461a6d46fed13c496eda484f364024929d`.
- No provider, credentials, curriculum, learner data, voice settings, billing, database schema, or production deployment changed.

### Validation and next step
- This new exact head still requires both push and pull-request CI. Do not treat the change as validated until the API and mobile jobs complete successfully.
- Next: verify exact-head workflows; fix concrete failures only. Continue with the learner-to-Gabroo integration and Android acceptance path; no production merge/deploy without explicit approval.


## Automation continuation — 2026-12-11 night (approved-context integration checkpoint)

### Fresh repository and exact-head inspection
- Active Gabroo lesson-focus branch: `feature/gabroo-approved-lesson-focus-data`, exact head `729c221afbe7580f5bbc70993879fab1649a6571`; open draft PR #215 targets `feature/gabroo-stage1-lesson-focus-default`. GitHub reports mergeable=true. PR #215 has no submitted reviews.
- Exact-head push workflow `48791367304` and pull-request workflow `48791376415` both completed successfully on `729c221afbe7580f5bbc70993879fab1649a6571`. The latest verified code includes provider-boundary direction/language filtering, re-projection through the learner-safe lesson schema, bounded recent history (20 messages / 6,000 chars per message / 24,000 chars total), Unicode-safe history-tail handling and regression tests.
- PR #216 remains open/draft on `feature/stage1-listening-script-review`, base PR #215's branch; GitHub reported mergeable=false at inspection. Do not rebase, retarget or merge automatically. PR #215/#216 have no submitted review records.
- Additional open draft PRs include #217 (voice usage telemetry guards), #218 (playback telemetry counters) and #221 (ISO timestamp offset validation). #217 and #221 were reported non-mergeable at inspection; #218 mergeable. Keep their work isolated and inspect exact branch heads before relying on any CI. Branch search returned 100 entries and a continuation cursor; repository-wide branch enumeration is incomplete.

### Existing learner-to-Gabroo integration coverage confirmed
- The previously requested API-to-provider vertical-slice test already exists in `apps/api/src/learning.postgres.integration.test.ts` on the active branch. It creates a focused conversation with a published, educator-approved lesson and exercise, sends a learner message through the authenticated conversation route, captures the provider input and asserts the matching lesson context is present.
- That test also checks adversarial lesson title/body text remains data rather than teaching instructions, verifies the structured policy retains its instruction-boundary and answer-key protections, and asserts exercise feedback context starts with zero attempts and no hint escalation. It also confirms answer-key/accepted-answer/educator-only fields are absent from the learner-safe curriculum projection.
- Because this end-to-end slice is already covered and the route also scopes lesson retrieval by the conversation's saved learning direction and current published version, no duplicate test or speculative production-code change was added in this run. Avoid duplicating this coverage; the next code change should be driven by a concrete uncovered scenario, preferably current-lesson prioritization with multiple eligible lessons or a non-production Android journey defect.

### Validation and release gates
- Exact-head API/mobile CI is green for the current branch SHA via runs `48791367304` and `48791376415`. This is CI evidence, not physical Android device acceptance.
- No curriculum, learner record, transcript, consent, progress or answer-key content was modified. No provider call, paid service, credential creation, voice selection, migration, merge or production deployment occurred.
- Stage 1 beginner content still requires an English educator, fluent Kerala Malayalam editor and learning-design review. Listening scripts require their separate editorial sign-offs; recording and audio QA are separate gates.
- Cloudflare R2 setup reminder was already delivered in the preceding scheduled run. Do not repeat it. The private `gabenglish-audio-dev` bucket remains a user-managed setup step; automation did not activate R2, create a bucket or credentials, or incur charges.

### Single next implementation step
- Add one focused PostgreSQL regression test proving that when multiple published, educator-approved lessons are eligible, the conversation's explicitly selected current lesson remains in the first provider curriculum slot and other learners/directions cannot influence its context. Reuse the existing integration fixture, keep provider calls mocked, and run exact-head API/mobile CI. If this scenario is already covered after re-inspection, proceed to non-production Android acceptance instead of duplicating tests.

## Automation continuation — 2026-12-12 (current-lesson context priority regression)

### Fresh repository state
- Active branch: `feature/gabroo-approved-lesson-focus-data`. PR #215 remains open, draft and unmerged, based on `feature/gabroo-stage1-lesson-focus-default`; GitHub reported mergeable=true at inspection. Inspected PR head before this run's implementation: `f1acedcfbd96c72e7e31a88dcf1b4408a0c3349a`.
- Exact-head push workflow `48815212525` and pull-request workflow `48815229388` both completed successfully on `f1acedcfbd96c72e7e31a88dcf1b4408a0c3349a`. Both API and mobile jobs passed.
- Open PRs include #215 and separate draft stacks #216–#218, #221, plus earlier content and feature stacks. PR #215 had no submitted reviews and no inline review threads at inspection. Do not infer approval from passing CI. No merge/deploy performed.
- Branch enumeration returned a large list; this checkpoint does not certify every repository branch or every open PR's mergeability.

### Vertical-slice implementation
- Re-inspected `apps/api/src/gabroo-conversations.ts`: the curriculum query already orders the explicitly selected current lesson first (`CASE WHEN l.id=$3 THEN 0 ELSE 1 END`) before text relevance and course ordering, and filters to published, educator-approved lessons in the conversation's saved learning direction.
- Reused the existing isolated PostgreSQL learner-to-Gabroo integration fixture, which creates multiple eligible published lessons and captures the mocked provider input. Added assertions in `apps/api/src/learning.postgres.integration.test.ts` that the explicitly selected current lesson occupies provider curriculum slot zero and another eligible lesson remains available in the context. This guards against a future relevance/order refactor silently displacing the learner's active lesson.
- Test commit: `0c5cce7801636c52b0b7381ede50db204867c2d8` (`test: assert current lesson leads Gabroo context`). No production logic, curriculum, answer keys, learner data, credentials, provider selection, voice, or database migrations changed.

### Validation and blockers
- Baseline before the new test: push `48815212525` and PR `48815229388` both green on exact prior head `f1acedcfbd96c72e7e31a88dcf1b4408a0c3349a`, with API and mobile jobs successful.
- New test commit `0c5cce7801636c52b0b7381ede50db204867c2d8` requires fresh push and PR workflows; do not call the new assertion validated until those exact-head runs complete.
- Stage 1 beginner curriculum remains unpublished pending English educator, fluent Kerala Malayalam editor and learning-design sign-off. Listening scripts need their own editorial review; recording and independent audio QA remain separate gates. Android device/emulator acceptance remains outstanding.
- No paid API/service use, provider selection, credentials, voice approval, migration, curriculum publication, merge or production deployment occurred.

### Single next implementation step
- Verify push and pull-request CI on the final handover-updated branch SHA; inspect and fix any concrete failure. Then resume the learner-to-Gabroo vertical slice with a real non-production Android device/emulator acceptance run when available, rather than duplicating already-covered API behavior.


## Automation continuation — 2026-12-12 (cross-stream attempt ordering)

### Fresh repository inspection
- Repository: `madhavanvivek/gabenglish`; default branch `main` was at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281` at inspection. The active Gabroo lesson-focus branch is `feature/gabroo-approved-lesson-focus-data`, head PR #215; PR #215 targets `feature/gabroo-stage1-lesson-focus-default`.
- Before this iteration the active branch was `157b5ddcc8c7e11fd44d24e6c2390a6ecab776d1`. Its exact-head push run `48930885773` and pull-request run `48930887993` both completed successfully, with API and mobile jobs green. PR #215 was open/draft/mergeable at the initial check and had no submitted reviews.
- Other inspected open drafts: #216 listening-script review (mergeable=false), #217 voice-usage telemetry (false), #218 playback telemetry (true), #221 ISO timestamp validation (false). These remain separate stacks; no branch retargeting, merging or deployment was performed. Branch search returned 100 names and a continuation cursor, so repository-wide branch enumeration is incomplete.

### Reproducible coaching-order defect and correction
- Re-inspection of `apps/api/src/gabroo-conversations.ts` and `apps/api/src/gabroo-teaching-policy.ts` found that original lesson attempts and focused revision attempts were compared using JavaScript `Date.parse`. PostgreSQL timestamps can differ at microsecond precision while both values collapse to the same JavaScript millisecond. In that case the original lesson attempt incorrectly won the tie, even if a later revision attempt was the most recent learner action. This could make Gabroo praise an old correct lesson attempt instead of responding to a newer incorrect revision.
- The conversation route now selects the latest original/revision attempt together in PostgreSQL, ordering by the full `timestamptz` value, with deterministic source priority for exact timestamp ties. The selected source and correctness are passed explicitly into `buildGabrooTeachingPolicy`, so policy guidance and incorrect-feedback category use the same database-ordered result rather than independently re-comparing truncated timestamps.
- Added a policy unit regression for timestamps `.123400Z` and `.123500Z`, which share a JavaScript millisecond but differ at database precision. It asserts the database-selected revision failure controls the coaching guidance and preserves the relevant feedback category.
- Extended the isolated PostgreSQL learner-to-Gabroo integration scenario with a correct original attempt and an incorrect revision attempt 100 microseconds later. It asserts Gabroo selects the revision failure, offers revision-specific feedback, and does not claim the lesson-checker attempt was most recent. Learner answer text remains private; the test uses synthetic private marker strings and does not add answer text to provider context.
- Code/test commits on this existing PR #215 branch: `fa2ad2649e30241537d05fff20269f7348df2057` (database precision selection), `e423ac470847b726361653695f1b76729a4ea8cc` (policy accepts database-ordered result), `29c3e518c5dba057bad758e789c8eaf444a1be9a` (conversation route handoff), `7e0d2d73988235d91b7b571fecdc7ce2ee019ec8` (policy regression), `92278cc1c3fb0de5baace77626bd74a50027abb1` (PostgreSQL integration regression), `0c420338baf485311f56aedd150084285c3f1a8e` and `2e2aa79df7ebb9456806ba0ce6c947929deacf97` (scope/handoff corrections), and `5bb274d9729e32495a1f5a915d27aa330a0eb881` (outer-scope result state).

### Validation status and release blockers
- Final code/test head at handover preparation: `5bb274d9729e32495a1f5a915d27aa330a0eb881`. Push workflow `48974135190` was queued/in progress when checked; API and mobile jobs had started, but no final result was available. No pull-request-event run had yet appeared for this SHA. Do not claim the new change validated until exact-head API and mobile CI complete. Prior successful CI on `157b5dd` does not validate these new changes.
- Local test execution is unavailable in this run; GitHub Actions is the validation gate. Inspect failed job logs and fix concrete issues before proceeding.
- PR #215 remains open/draft; no submitted reviews. GitHub reported mergeable=false while new commits/CI were in flight. Do not merge or deploy without explicit authorization.
- Stage 1 beginner curriculum remains unpublished pending English educator, fluent Kerala Malayalam editor and learning-design review. Listening scripts require separate editorial sign-offs and audio QA. Android physical-device/emulator acceptance remains outstanding; CI bundle export is not device acceptance.
- No paid API/service calls, AI provider selection, voice approval, credential generation, R2 activation/bucket creation, curriculum publication, migration, merge or production deployment occurred. The Cloudflare R2 setup reminder has already been delivered; do not repeat it.

### Single next implementation step
- Verify API and mobile CI against exact code head `5bb274d9729e32495a1f5a915d27aa330a0eb881`; inspect and repair any concrete failure. Once green, resume non-production Android acceptance with the learner-to-Gabroo flow, especially correct/incorrect revision feedback and answer-key secrecy.

## Automation continuation — 2026-12-12 (reverse sub-millisecond attempt ordering regression)

### Repository and PR checkpoint
- Active branch: `feature/gabroo-approved-lesson-focus-data`; open PR #215 targets `feature/gabroo-stage1-lesson-focus-default`. PR #215 remains open, draft and unmerged. Current head after this test update: `c2bb3a5662761d9958c4c82624da1a5dac57b4e0`; base head observed: `c59f71a09e55026221245662844a566c2e1e8784`. No submitted reviews were returned.
- This handover file exists on the active PR branch; fetches from `main` returned 404. Keep the durable continuity record on the existing active branch unless the PR stack is deliberately reorganized after review.

### Implementation and regression coverage
- The conversation route now selects the latest lesson-checker or revision attempt in PostgreSQL, preserving timestamp precision below JavaScript's millisecond resolution. It passes the selected source and correctness into the teaching policy so the learner receives coaching based on the actual most recent attempt.
- Existing isolated PostgreSQL integration coverage proves a revision attempt 100 microseconds newer than an original lesson attempt takes precedence and that answer text is not sent to the provider.
- Added the reverse-order regression in `apps/api/src/learning.postgres.integration.test.ts`: the original lesson-checker attempt is 100 microseconds newer than a revision failure, while both timestamps still collapse to the same JavaScript millisecond. A second mocked-provider conversation asserts that Gabroo acknowledges the latest correct lesson-checker result rather than incorrectly applying the older revision failure. Synthetic answer strings are also asserted absent from provider context.
- New regression commit: `c2bb3a5662761d9958c4c82624da1a5dac57b4e0` (`test(gabroo): cover sub-millisecond lesson attempt precedence`). No production curriculum, answer keys, learner records, provider credentials, migrations, or provider calls were changed.

### CI and concrete failure repair
- Exact predecessor head `2e2aa79df7ebb9456806ba0ce6c947929deacf97` had push run `48974123931` and PR run `48974127519`; both API jobs failed at API typecheck because the database-selected attempt variables were assigned before being declared in the enclosing message handler. Mobile typecheck, unit tests and Android bundle export passed.
- The scope correction was committed as `5bb274d9729e32495a1f5a915d27aa330a0eb881`. Exact-head push run `48974135190` completed successfully; both API and mobile jobs passed.
- New test head `c2bb3a5662761d9958c4c82624da1a5dac57b4e0` has push run `48974207384` and pull-request run `48974212444`; both were in progress at handover update time. Do not call the new reverse-order integration assertion validated until both exact-head workflows finish successfully.
- Local test execution was unavailable in this run; GitHub Actions disposable-PostgreSQL integration suite is the validation gate.

### Release blockers and approvals
- PR #215 remains draft and unmerged; no merge or deployment.
- Physical Android acceptance remains outstanding; CI Android bundle export is not device acceptance.
- Beginner Stage 1 curriculum remains unpublished pending English educator, fluent Kerala Malayalam editor and learning-design approval. Listening scripts require their own editorial review and separate audio recording/QA gates.
- No AI provider or voice selected, no paid API/service calls, no credentials or provider configuration. Preserve provider-independent architecture.
- Learner ownership and answer-key secrecy remain required; synthetic integration-test answer strings must never enter provider context.

### Single next implementation step
- Inspect push run `48974207384` and PR run `48974212444` against exact head `c2bb3a5662761d9958c4c82624da1a5dac57b4e0`; repair any concrete API integration/typecheck failure and record the final results. If both pass, proceed to non-production Android acceptance of the learner-to-Gabroo flow when a real device/emulator is available.

## Automation continuation — 2026-12-12 (shared timestamp fixture correction)

- The reverse-order regression initially failed because its two SQL inserts independently evaluated `clock_timestamp()`; the second statement's wall-clock delay made the intended 100-microsecond comparison unreliable. The failed assertion stopped test cleanup, causing three later PostgreSQL tests in that same integration file to cascade-fail on leftover fixture state. This was a test-fixture defect, not evidence of a production timestamp-ordering regression.
- Corrected the fixture to capture one PostgreSQL timestamp as a microsecond-preserving formatted text value, then derive both attempt timestamps from that exact shared base (+500 microseconds for the original lesson checker, +400 microseconds for the revision attempt). This guarantees the original attempt is newer while both remain in the same JavaScript millisecond. Both synthetic answer strings remain excluded from provider context.
- Correction commit: `d22b4d2786b234d457eea4d183dbe6e17e5f9a70` (`test(gabroo): use shared precise timestamp parameter`).
- Exact-head push run `48974359579` and pull-request run `48974362840` were queued/in progress at this update. The earlier `c2bb3a5662761d9958c4c82624da1a5dac57b4e0` workflows failed the integration test due to the independent timestamp bases; its mobile jobs passed. Do not claim the corrected regression passes until both new exact-head runs complete successfully.
- Current branch remains `feature/gabroo-approved-lesson-focus-data`, PR #215 remains open/draft/unmerged, and no review submissions were present. The handover remains on this active PR branch, not `main`.
- No provider, voice, paid service/API usage, curriculum publication, merge or production deployment was authorized or performed.

### Single next implementation step
- Verify API and mobile jobs in push run `48974359579` and pull-request run `48974362840` against exact test head `d22b4d2786b234d457eea4d183dbe6e17e5f9a70`. Fix any concrete remaining failure; if both pass, continue with non-production Android acceptance when a real device/emulator is available.

## Validation confirmation — 2026-12-12 (reverse attempt-ordering regression)

- Corrected test/code head `d22b4d2786b234d457eea4d183dbe6e17e5f9a70` passed exact-head push workflow `48974359579` and pull-request workflow `48974362840`. Both runs completed successfully with API and mobile jobs green.
- API checks passed curriculum seed validation, Stage 1 editorial/audio-gate validation, review timestamp validation, reviewer-command dry-run, API typecheck/tests (including the disposable PostgreSQL learner-to-Gabroo integration suite), and shared-contract typecheck/tests. Mobile checks passed typecheck, unit tests and Android bundle export smoke test.
- The reverse-order fixture now uses a single shared PostgreSQL timestamp base, preserving the intended 100-microsecond ordering across separate table inserts. The regression verifies the latest correct original attempt controls coaching over the older revision failure, while both synthetic response strings remain absent from provider input.
- The current PR branch was subsequently advanced by this handover refresh; treat the two green runs as validation of exact code/test SHA `d22b4d2786b234d457eea4d183dbe6e17e5f9a70`, not as physical Android acceptance or automatic approval to merge.
- PR #215 remains draft/unmerged. No production deployment, curriculum publication, provider selection, paid call, credential change or voice approval occurred.

### Single next implementation step
- Confirm CI for the latest handover-only branch head, then move to the outstanding non-production Android acceptance checklist when a real Android device/emulator is available. Do not create another PR or duplicate the already-covered PostgreSQL scenario.



## Automation continuation — 2026-12-12 (reverse-order regression fully green)

- Current code/test head: `7931669d6cd18a61c055793ba921750c6823791d`. The added PostgreSQL assertion directly queries the same two attempt tables and verifies that the original lesson-checker row is selected when it is 100 microseconds newer than the revision row.
- Exact-head push workflow `48974411631` and pull-request workflow `48974418115` both completed successfully at `7931669d6cd18a61c055793ba921750c6823791d`. Both API and mobile jobs passed; this includes API typecheck, unit and disposable-PostgreSQL integration tests, shared contract checks, mobile typecheck/unit tests, and Android bundle export smoke test.
- The earlier failed CI runs are superseded by the green exact-head runs. The failure was isolated to the test fixture's independently evaluated wall-clock timestamps; a shared timestamp parameter fixed the ordering deterministically.
- PR #215 remains open, draft and unmerged; it targets `feature/gabroo-stage1-lesson-focus-default`. No review or merge approval was recorded. No deployment or production action was taken.
- The new test asserts both attempt orderings and confirms that neither synthetic answer string is sent to Gabroo's provider context. No learner data, answer keys, production curriculum, provider credentials, paid API calls, voice choices or database migrations were changed.
- Android CI confirms that the bundle exports; physical Android device/emulator acceptance remains a separate outstanding check.

### Single next implementation step
- Run the non-production Android acceptance flow when a device/emulator is available: open an approved lesson, submit an incorrect attempt, open Gabroo's focused exercise coaching, submit a revision, then verify that the latest checked attempt drives feedback and that no answer key appears. Capture any UI/API defects and fix them on this same PR branch; do not merge or deploy without explicit approval.


## Automation continuation — 2026-12-12 (fresh branch and Android acceptance checkpoint)

### Repository and CI re-verification
- Active branch `feature/gabroo-approved-lesson-focus-data` is at `f9363e71ce2a64678c460e260f56997e40b205a1`. PR #215 remains open, draft, unmerged and mergeable; no submitted reviews were returned. No merge or deployment was performed.
- The exact current branch head has successful push workflow `48974564056` and pull-request workflow `48974567916`. Both workflows completed with API and mobile jobs successful.
- This validates the handover-updated branch head. The previously recorded code/test head `8356ebcaab4344a93d322e819011aae574f73bdd` remains the code/test change beneath the docs-only head; its exact-head push `48974411631` and PR `48974418115` were green.
- Re-inspected the mobile sequential exercise flow, its malformed-history and completion tests, the Gabroo coaching prompt stages, and the API exercise-history route. The API returns the latest 20 attempts ordered by `attempted_at DESC,id DESC`; the mobile safe-history projection rejects malformed records before rendering. No concrete new defect was identified in this source-level pass.

### Acceptance status
- The next required check remains non-production Android device/emulator acceptance: Malayalam script shaping, sequential exercise interaction, retry after history/network failure, and screen/audio lifecycle interruption.
- GitHub CI's Android bundle export is a packaging smoke test only. This automation session has no attached Android device/emulator, so no device acceptance is claimed. Do not mark this gate complete based on CI.
- No curriculum, learner data, answer keys, transcript, provider credentials, paid service calls, voice/provider choice, migration, publication, merge or deployment was changed or authorized.

### Single next implementation step
- When an Android device/emulator session is available, run and record the non-production learner-to-Gabroo acceptance flow. If it exposes a concrete defect, fix it with a focused regression test on this same PR branch; otherwise keep the device/editorial/release gates visible and do not create duplicate feature work.


## Automation continuation — 2026-12-12 (lesson listening audio interruption guard)

### Concrete lifecycle gap and fix
- Re-inspected the lesson listening player in `apps/mobile/app/lesson/[id].tsx`. Audio was unloaded on screen unmount, but there was no explicit foreground/background lifecycle handling while the lesson screen remained mounted.
- Added `apps/mobile/src/listening-audio-lifecycle.ts` with a fail-safe policy: only the `active` app state permits playback; inactive, background, unknown and unexpected future states require pausing.
- The listening player now subscribes to React Native `AppState`, pauses the current Expo AV sound when the app leaves the foreground, and updates the playback control after the pause. It never automatically resumes when the app returns; the learner must press Play.
- If an interruption pause fails, the player attempts to unload the sound and displays a safe-restart message. If playback startup/resume fails, the stale sound is unloaded rather than retained.
- Added unit coverage for active, inactive, background, unknown, extension and unexpected lifecycle states.
- Commits on the existing PR #215 branch: `beb3fde6da2d136785f19a1fc893dfe54ee9ea3c` (lifecycle policy), `c2c40b382749bc24cb4c5b2ee9f6c8b1bf7d1608` (AppState pause handling), `0d51db1ffe8ff2f34920e5d66180ce2acb9bc277` (release audio after failure), and code/test head `18916c8ed08f22ee7a67391acb10b785ed54839c` (lifecycle tests).

### Exact-head validation
- Push workflow `48974926117` and pull-request workflow `48974928377` both completed successfully on exact code/test head `18916c8ed08f22ee7a67391acb10b785ed54839c`.
- Both workflows passed API and mobile jobs. Mobile validation included typecheck, unit tests (including the new lifecycle cases), and Android Expo bundle export. API validation included curriculum/review checks, API typecheck/tests and shared-contract typecheck/tests.
- Android bundle export is still only a packaging smoke test; it does not prove real-device interruption behaviour.

### Review and release status
- PR #215 remains open, draft, unmerged and mergeable; no submitted reviews were recorded. No merge or deployment occurred.
- Non-production Android device/emulator acceptance remains outstanding. Verify pause on app background, no automatic resume on foreground, manual resume, Malayalam script rendering, sequential exercise flow, and history retry after network failure.
- No curriculum, learner data, answer keys, transcript, credentials, provider selection, paid calls, voice selection, migration or production data was changed.

### Single next implementation step
- Run the learner lesson and listening flow on a real Android device/emulator and record the lifecycle acceptance evidence. Fix only concrete defects found there on this same PR branch; keep educator review and explicit release approvals in place.


## Automation continuation — 2026-12-12 (prevent background autoplay during slow audio load)

### Concrete race condition and fix
- Follow-up review found a narrow race in the previous interruption guard: `Audio.Sound.createAsync` used `shouldPlay: true`, so a slow native audio load could begin playback before the post-load AppState check paused it.
- The listening player now creates the native sound with `shouldPlay: false`. It starts playback explicitly only after checking that the app is still active and no interruption occurred during loading. This avoids background autoplay during a delayed load and avoids automatic restart after a foreground transition.
- Extracted `shouldStartListeningAudio(appState, wasInterrupted)` into the lifecycle policy module and added tests for active startup, inactive/background/unknown/future states, and the foreground-after-interruption case.
- Commits: `90fcf459f2363b2be9d63b6ed46dc10b271a158a` (paused native creation), `2bb1b2d1568592b014d7fddc722505bfda340c38` (startup policy), `b29804f84f9e082244d564ee6adb6af0ca913d09` (startup guard tests), and code head `d9b4bf51fb16b9b78bf570a8f601e8a3e17cbd04` (use tested guard in player).

### Validation in progress
- Exact-head push workflow `48975142441` and pull-request workflow `48975146996` have started for `d9b4bf51fb16b9b78bf570a8f601e8a3e17cbd04`.
- At handover update time, mobile typecheck and unit tests had passed in both runs; Android bundle export was still running. API jobs were still in progress. Do not mark this code head green until both full workflows complete successfully.
- The preceding interruption implementation on code/test head `18916c8ed08f22ee7a67391acb10b785ed54839c` passed push `48974926117` and PR `48974928377`.

### Release and acceptance gates
- PR #215 remains open and draft; no merge or deployment.
- Physical Android acceptance remains outstanding. The new race guard still requires device/emulator verification under slow audio loading and app backgrounding, in addition to manual resume, Malayalam rendering, exercise progression and network retry.
- No curriculum, learner records, answer keys, transcript, provider credentials, paid service calls, voice/provider selection, migration or production configuration was changed.

### Single next step
- Verify both exact-head workflows `48975142441` and `48975146996`. Fix any concrete CI failure before continuing. If both pass, proceed to Android device/emulator acceptance; do not claim packaging CI as device acceptance.


## Automation continuation — 2026-12-12 (serialize lifecycle pause requests)

### CI verification of previous fix
- Both exact-head workflows for code/test SHA `d9b4bf51fb16b9b78bf570a8f601e8a3e17cbd04` completed successfully: push `48975142441` and pull request `48975146996`.
- API and mobile jobs passed, including Android bundle export. This is packaging validation, not physical device acceptance.

### Additional lifecycle edge case
- Reviewed iOS lifecycle transitions: the app can emit `inactive` followed by `background` while the first native pause request is still pending. The previous handler could issue overlapping `pauseAsync()` calls.
- Added `shouldBeginListeningPause(appState, pauseInFlight)` and made the AppState handler preserve the interruption flag while declining duplicate pause requests. Added regression tests for inactive/background, already-in-flight, and active cases.
- Commits: `1436424c03499d117672c850a5ce3b40ca75524b` (policy), `413cf5fe21c86443f66da75d45f1da9ee60c7af3` (tests), and code/test head `241d1ab3e40a0de8807f722131cb90df13f13df3` (player integration).

### Validation and release status
- Push workflow `48975323401` has been queued for exact code/test head `241d1ab3e40a0de8807f722131cb90df13f13df3`; its result is pending. No green status is claimed for this new head yet.
- PR #215 remains open and draft. No merge or deployment.
- Real Android device/emulator acceptance remains outstanding; CI cannot validate native pause timing or Malayalam rendering on a physical display.
- No lesson content, learner records, answer keys, transcript, provider selection, credentials, paid calls, migration or production configuration was changed.

### Single next step
- Check exact-head push and PR workflows for `241d1ab3e40a0de8807f722131cb90df13f13df3`; address any CI failure. Then resume Android acceptance when a device/emulator session is available.


## Automation continuation — 2026-12-12 (reconcile interruption during playback start and resume)

### CI verification and concurrent branch update
- Rechecked exact code/test head `241d1ab3e40a0de8807f722131cb90df13f13df3`: push `48975323401` and PR `48975328021` both completed successfully; API and mobile jobs passed.
- A follow-on commit `f226f58ba04178807b56de780e8e1779dd162f4f` added a pause-promise reference and a post-start lifecycle check to close the race where the app backgrounds while native `playAsync()` is still settling. This commit's push `48975442822` and PR `48975447511` were still running during this handover update.
- Reviewed that follow-on implementation and found the same race could also occur when resuming an already-loaded sound after a manual pause. Added the matching post-resume lifecycle reconciliation: wait for an in-flight interruption pause, pause again if the app is no longer active or the interruption flag was set, and leave playback stopped.
- Latest code/test commit: `a7da6ffb6ebeb1e87fa0d71cea718f7d486b311c`.
- Latest exact-head validation started: push `48975481378` and PR `48975488669`; both were still running/queued at handover time. Do not claim the latest head is green until these exact-head runs complete.

### Scope and release gates
- All changes are confined to listening audio lifecycle handling in the mobile lesson screen and the existing lifecycle policy/tests. No lesson curriculum, learner data, answer keys, transcript, credentials, provider choice, paid service, migration or production configuration was changed.
- PR #215 remains open and draft. No merge or deployment.
- Physical Android acceptance remains outstanding; CI bundle export is not device acceptance.

### Single next step
- Verify the exact-head workflows `48975481378` and `48975488669`, and inspect any failures. Then resume non-production Android device/emulator acceptance of start, background interruption, foreground return and manual resume. Keep merge/deploy and editorial release gates unchanged.


## Automation continuation — 2026-12-12 (serialize manual pause with app interruption)

### CI verification
- Both exact-head workflows for `f226f58ba04178807b56de780e8e1779dd162f4f` completed successfully: push `48975442822` and PR `48975447511`.
- Both exact-head workflows for `a7da6ffb6ebeb1e87fa0d71cea718f7d486b311c` completed successfully: push `48975481378` and PR `48975488669`. API and mobile jobs passed.

### Additional pause serialization fix
- Re-reviewed the learner's manual Pause action alongside iOS AppState events. A manual `pauseAsync()` was not marked in-flight, so a background transition arriving during that request could still trigger a second native pause.
- Manual pause now shares the existing in-flight flag and promise with lifecycle pause handling. This serializes user-requested and automatic pauses, and ensures an interruption observed during manual pause remains recorded so foreground return does not auto-resume.
- Code/test head: `273babb0638cf08ce978353234742e396b55e491`.
- Exact-head push workflow `48975754028` is queued; no result yet. Check PR workflow and both exact-head results before treating this change as validated.

### Release status
- PR #215 remains open and draft; no merge or deployment.
- Real Android device/emulator acceptance remains outstanding, including manual pause racing with app backgrounding. CI Android export is packaging validation only.
- No curriculum, learner records, answer keys, transcript, provider credentials, paid calls, voice/provider selection, migration or production configuration changed.

### Single next step
- Verify exact-head CI for `273babb0638cf08ce978353234742e396b55e491`. Then resume the non-production Android acceptance checklist; do not merge, deploy or publish curriculum without explicit approval and educator review.


## Automation continuation — 2026-12-12 (manual pause serialization CI verification)

- Exact code/test head `273babb0638cf08ce978353234742e396b55e491` passed both CI workflows: push `48975754028` and pull request `48975758846`. API and mobile jobs completed successfully.
- Branch head after this handover documentation update is expected to be recorded by the subsequent commit; code/test SHA remains `273babb0638cf08ce978353234742e396b55e491`.
- PR #215 remains open and draft. No merge or deployment.
- Device/emulator acceptance remains unperformed; CI Android bundle export is not evidence of real-device playback, background audio behaviour, or Malayalam glyph rendering.
- Code review also confirmed exercise-history restoration keeps completion gated while any history request fails, exposes a retry action, and uses request IDs to ignore stale results after lesson navigation. No change was needed in that flow during this pass.
- No learner data, curriculum, answer keys, credentials, provider selection, paid service, migration or production configuration changed.

### Single next step
- Obtain a non-production Android device/emulator session and execute the documented lesson acceptance checklist: Malayalam rendering; listening start, manual pause, app inactive/background, foreground return and manual resume; completion callback; incorrect exercise and Gabroo coaching; answer-key secrecy; exercise-history retry and sequential progression. Keep educator review, merge and deployment as explicit release gates.


## Automation continuation — 2026-12-12 (listening pause pending-state feedback)

- Reviewed the listening player's manual and AppState-triggered pause paths. The Play/Pause control previously looked enabled while pauseAsync() was still pending, although the handler correctly ignored additional taps. This gave learners no visible indication that the pause was being processed.
- Added a pausing UI state in apps/mobile/app/lesson/[id].tsx. Both manual and lifecycle pauses set it; their shared completion path clears it only while the component remains mounted.
- The playback control now exposes an accessible “Pausing listening audio” label, displays “Pausing audio…”, and is disabled during the pause operation. The existing in-flight ref/promise continues to serialize native pause requests.
- Code commit: 0df7dd6e34da441c5e7767a5cb7d99857c072dd8.
- Exact-head push workflow 48975991117 and PR workflow 48975996600 were still running at handover time. Mobile typecheck and unit tests had progressed without reported failures; Android bundle export and API checks were still running. Do not claim this commit green until both workflows complete.
- PR #215 remains open and draft; no merge or deployment. Physical Android acceptance remains outstanding.
- No curriculum, learner records, answer keys, transcript, provider credentials, paid service, provider/voice choice, migration or production configuration changed.

### Single next step
- Verify both exact-head workflows for 0df7dd6e34da441c5e7767a5cb7d99857c072dd8. If green, continue the source-level learner UX review and retain real-device Android playback acceptance as an explicit release gate. Do not merge or deploy.


## Automation continuation — 2026-12-12 (guard speed controls during native transitions)

- Reviewed a remaining listening-control race: a learner could change Natural/Slow pace while audio was loading or pausing. During load, the selected speed could change after the native create call had already captured the previous value; during pause, a native rate change could overlap pause.
- Added the pure policy shouldDisableListeningControls(loading, pausing) and regression tests for loading, pausing and idle states.
- Both speed controls now use that shared busy-state policy for disabled and accessibility state. Play/Pause continues to use the same loading/pausing gate.
- Code/test head: 02b39d1526e83abfbd5f9093daddebf34f25c3fb.
- Exact-head push workflow 48976387807 and PR workflow 48976393571 both completed successfully; API and mobile jobs passed, including mobile typecheck, unit tests and Android bundle export smoke test.
- Intermediate commits 83cb3d0 and 0d11715 produced mobile typecheck failures because playbackRequestIdRef was referenced before its declaration landed in the branch sequence. Inspected the logs and verified the current code head contains the ref declaration; both exact-head workflows above passed. The earlier failures are not being hidden or counted as green.
- Current branch head before this handover note: 02b39d1526e83abfbd5f9093daddebf34f25c3fb. PR #215 remains open/draft/unmerged. No deployment.
- Physical Android acceptance remains outstanding. CI export is not native-device playback or Malayalam-font acceptance.
- No curriculum, learner data, answer keys, transcript, credentials, provider/voice choice, paid call, migration or production configuration changed.

### Single next step
- Continue reviewing the lesson's native audio control transitions and exercise UX on this same PR branch; obtain Android device/emulator acceptance for Malayalam rendering, playback, interruption and resume before release. Do not merge or deploy.


## Automation continuation — 2026-12-12 (playback speed transition guard)

- Reviewed native listening-speed changes against manual pause and AppState interruptions.
- Playback speed selection now updates learner-visible state only after native setRateAsync succeeds. Speed changes are serialized with pause operations; background/manual pause waits for any in-flight rate change before calling native pause.
- Added a changing-speed busy state. Both pace controls and the main Play/Pause control now disable while a native rate change is pending, and the main control announces/displays the pending state. The handler also rejects overlapping play/pause requests during a rate transition.
- Pure lifecycle helper now includes the speed-change state in the shared controls-disabled policy; regression tests cover that state.
- Code/test commit: e2d48ccdcffb79d8db1242850c58574204066ca4. Exact-head push workflow 48976660838 and PR workflow 48976665296 both completed successfully; API and mobile jobs passed, including mobile typecheck, unit tests and Android bundle export smoke test.
- Follow-up UI consistency fix: main Play/Pause control now uses the same shared busy-state policy for its disabled and accessibility state, so it cannot look available while the native speed change is in progress. Follow-up commit: 4e2156c6e1744f004bcefc53517458a8b3fb3b7c. Exact-head CI for this follow-up is pending at the time of this handover update; do not count it as validated until push and PR workflows pass.
- PR #215 remains open and draft; no merge or deployment. Physical Android device/emulator acceptance remains outstanding. CI Android export is packaging validation only, not evidence of native playback, background interruption/resume, or Malayalam glyph rendering.
- No curriculum, learner data, answer keys, transcript, provider credentials, paid calls, provider/voice choice, migration or production configuration changed.

### Single next step
- Verify exact-head push and PR CI for 4e2156c6e1744f004bcefc53517458a8b3fb3b7c, then continue source-level learner UX review and retain the Android device acceptance checklist as a release gate. Do not merge, deploy or publish curriculum without explicit authorization and educator review.


## Automation continuation — 2026-12-12 (serialize playback startup and resume)

- Source review found a double-start race: while a native play/resume promise was pending, the UI still represented playback as paused, so a rapid second tap could issue another play request.
- Added an explicit starting state/ref/promise for both initial playback and replay/resume. The play/pause and speed controls now share the busy-state policy and are disabled while startup is pending.
- AppState interruption handling now waits for an in-flight start/resume operation before issuing its pause. If the app becomes inactive during startup, the start path checks the interruption and avoids a competing pause when the lifecycle pause already owns the operation; it also performs a guarded pause if the state changed before the lifecycle callback acquired it.
- Added regression coverage for the startup busy state.
- Code/test head: ce93ad764bb65fd55cf6c913fb95fa5e4bbb6ad2. Exact-head push workflow 48976895113 and PR workflow 48976899698 are queued at handover time; preceding component commits also have queued/in-progress workflows. Do not treat this change as validated until exact-head push and PR workflows complete successfully.
- PR #215 remains open/draft/unmerged. No deployment. Physical Android device/emulator acceptance remains outstanding; CI Android bundle export is not device acceptance.
- No curriculum, learner data, answer keys, transcript, provider credentials, paid calls, provider/voice choice, migration or production configuration changed.

### Single next step
- Verify exact-head CI for ce93ad764bb65fd55cf6c913fb95fa5e4bbb6ad2; if green, continue source-level learner UX review and retain the device acceptance checklist as a release gate. Do not merge, deploy or publish curriculum without explicit authorization and educator review.


## Automation continuation — 2026-12-12 (lesson audio control clarity)

- Verified exact-head workflows for playback-start serialization commit ce93ad764bb65fd55cf6c913fb95fa5e4bbb6ad2: push 48976924618 and PR 48976929424 both completed successfully; API and mobile jobs passed.
- Source review found the lesson header control said “Stop lesson audio” / “Stop audio” while its handler only cancels Expo Speech spoken examples. The separate native listening activity has its own Play/Pause control. Renamed the header action to “Stop spoken examples” and updated its accessibility label so the action accurately describes its scope; no playback behavior changed.
- UI clarification commit: 0497adfd4f9745f207d15bc04a2caac51bdac0bb. Exact-head workflow runs for this commit were not yet visible in the latest workflow listing; validate its push and PR CI before counting this final UI clarification as green.
- PR #215 remains open and draft, not merged. No production deployment. Physical Android device/emulator acceptance remains outstanding.
- No curriculum, learner data, answer keys, transcript, provider credentials, paid calls, provider/voice choice, migration or production configuration changed.

### Single next step
- Verify exact-head push and PR CI for 0497adfd4f9745f207d15bc04a2caac51bdac0bb, then continue the source-level lesson and listening UX review. Keep device acceptance, educator review, merge and deployment as explicit gates.


## Automation continuation — 2026-12-12 (listening transcript request guard)

- Verified the previous spoken-example control clarification commit 0497adfd4f9745f207d15bc04a2caac51bdac0bb: push workflow 48977041873 and PR workflow 48977045067 both completed successfully; API and mobile jobs passed.
- Continued listening UX review and found the transcript button's React state guard could allow duplicate GET requests if tapped repeatedly before the loading-state render committed.
- Added a synchronous in-flight ref guard and a pure policy helper. The transcript fetch now starts only when unlocked, not already loaded, and no request is in flight; the in-flight ref resets in finally, so a failed fetch can be retried. Added unit coverage for locked, already-loaded, in-flight and available states.
- Code/test head: 93501b3827d4a927a5a175d629f056999ad645c0. Component commits: helper 403edf2e0e0aad67d59c37656340af16f900463a; tests 0ebf2328621dcd2f17281c08cbb45023093c0a0c; screen 93501b3827d4a927a5a175d629f056999ad645c0.
- Exact-head CI was still queued/running at handover: push workflow 48977147004 for the test commit was queued/in progress; push workflow 48977143330 for helper commit was in progress. The exact-head push/PR workflows for 93501b3827d4a927a5a175d629f056999ad645c0 were not yet visible in the workflow list. Do not treat this change as validated until exact-head push and PR workflows complete successfully.
- PR #215 remains open and draft; no merge or deployment. Physical Android device/emulator acceptance remains outstanding. CI Android bundle export is not real-device playback or Malayalam glyph acceptance.
- No curriculum, learner data, answer keys, transcript content, provider credentials, paid calls, provider/voice choice, migration or production configuration changed.

### Single next step
- Verify exact-head push and PR CI for 93501b3827d4a927a5a175d629f056999ad645c0; then continue lesson learner-flow review. Keep educator review, Android device acceptance, merge and deployment as explicit gates.


## Automation continuation — 2026-12-12 (lesson speech cleanup verification)

- Verified exact-head CI for the lesson-navigation speech cleanup commit `b5c6d21ef63b27b54c31fba40ed90484dcd86a3e`: push workflow `48977495643` and PR workflow `48977500546` both completed successfully. Both API and mobile jobs passed.
- The cleanup effect now depends on the lesson ID, so leaving or switching a lesson invokes speech cancellation. The existing lesson-speech tests cover cancellation of a pending phrase when the lesson screen exits.
- Rechecked Gabroo message recovery: the client persists a pending message and stable request ID before sending; after an interrupted screen lifecycle it preserves the pending item for safe retry. No issue requiring a code change was identified in this review.
- PR #215 remains open, draft, unmerged and not deployed. Latest observed PR head at this check is `b5c6d21ef63b27b54c31fba40ed90484dcd86a3e`.
- Physical Android device/emulator acceptance remains outstanding. CI Android bundle export is packaging validation only, not device playback or Malayalam glyph acceptance.
- No curriculum, learner data, answer keys, provider credentials, paid calls, provider/voice choice, migration or production configuration changed.

### Single next step
- Continue source-level review of Gabroo voice-session interruption and recording cleanup, then verify exact-head CI for any resulting fix. Retain educator review, physical Android acceptance, merge and deployment as explicit release gates.


## Automation continuation — 2026-12-12 (voice consent cancellation)

- Verified the prior handover documentation commit `9fcbadc3b51579575df1887cc11917f8dcca89c8`: push workflow `48977709731` and PR workflow `48977713962` both passed.
- Source review found that the learner could clear in-app voice consent while a transcription upload was in progress. The reset cleared local audio and UI consent but did not invalidate the in-flight request, so a late provider response could still be accepted into the screen.
- Fixed in `apps/mobile/app/gabroo.tsx`: clearing consent now increments the transcription request generation and aborts the active upload controller before discarding local transcription state. Existing request-generation checks prevent a late result from being accepted.
- Code commit: `4e8d4a1c8020822af1c1e9c2bd6f14c6d147ba0a`. Exact-head push workflow `48977876495` is running; PR workflow `48977880612` is queued at handover time. Do not mark this fix validated until both finish successfully.
- PR #215 remains open, draft, unmerged and not deployed. No curriculum, learner data, answer keys, provider credentials, paid calls, provider/voice choice, migration or production configuration changed.
- Physical Android acceptance remains outstanding; CI Android bundle export is not device acceptance.

### Single next step
- Verify both exact-head workflows for `4e8d4a1`; then continue voice-session cancellation/recovery review and the Malayalam-to-English lesson library work, preserving educator review and device acceptance as release gates.


## Automation continuation — 2026-12-12 (permission prompt cancellation)

- Follow-up source review found a second consent race: the native microphone permission prompt could be outstanding when the learner cleared in-app consent. The permission result was guarded by screen focus but not by consent-generation ownership, so a late OS result could restore a granted UI state after consent had been cleared.
- Fixed in `apps/mobile/app/gabroo.tsx` with a dedicated permission-request generation ref. Clearing consent now invalidates the pending permission result and clears the busy state; the request's success, error and finally paths update state only while their generation remains current.
- This complements the preceding fix: consent reset invalidates transcription request generation and aborts the active provider upload before local audio is discarded.
- Latest code commit: `d9eb1b130e7055ba829226472dc06cea2cb66d44`. Exact-head CI must be checked before considering either consent fix validated. Earlier workflows for the preceding code commit `4e8d4a1c8020822af1c1e9c2bd6f14c6d147ba0a` were still in progress at the time of this handover update (push `48977876495`, PR `48977880612`).
- PR #215 remains open, draft and unmerged; no deployment. No curriculum, learner data, answer keys, provider credentials, paid calls, provider/voice choice, migrations or production configuration changed.
- Physical Android acceptance remains outstanding; CI Android bundle export is packaging validation only.

### Single next step
- Verify exact-head CI for `d9eb1b1`, then continue source-level voice consent/recovery review and Malayalam-to-English lesson library work. Preserve educator review, physical Android acceptance, merge and deployment as release gates.

## Automation continuation — 2026-12-13 (single-lesson role-play context isolation)

### Repository state verified
- Repository: `madhavanvivek/gabenglish`; default branch: `main`.
- Active role-play stack at inspection: PR #240 `feature/gabroo-roleplay-directional-scene-guidance` head `9a046d0e492227c7dc6be74895102171d37ea2a6`; PR #242 `fix/gabroo-roleplay-single-lesson-focus` head `7477e3d4aa0c515806160ca531712c9ee7f066dd` before this run's changes. PR #242 is based on PR #240. PR #241 is a separate target-script refinement against `feature/gabroo-approved-lesson-focus-data`, not the base of #242.
- PR #242 remains open and draft; its current base SHA is `9a046d0e492227c7dc6be74895102171d37ea2a6`. No merge or deployment was performed.
- The repository has many parallel draft branches and stacks. This run did not attempt broad branch consolidation or destructive cleanup.
- The historical PR #215/#216 handover entries above are not the current top of repository activity; use the exact refs and PR state in this checkpoint for the role-play work.

### Verified implementation in this run
- Found that role-play prompt construction cleared the focus phrases from secondary approved lesson contexts, but still serialized those secondary lessons and their learner-facing content into the provider prompt. That left unrelated lesson material available to compete with the selected lesson's scene.
- Updated `apps/api/src/gabroo-provider.ts`: in `role_play` mode the provider now includes only the first eligible approved lesson context; other conversation modes retain their existing multi-lesson context behaviour.
- Updated `apps/api/src/gabroo-provider.test.ts`: the regression now asserts that a related second lesson and its phrase are absent from the role-play system prompt, rather than merely asserting its focus array is empty.
- Code commit: `fa63ff9646d6d70cbd54f0a16efcfdd76faa29de`.
- Regression-test commit and current PR #242 head: `4f358fba535710fc8bd0fcae1ae393f369f3453f`. Both commits were pushed by fast-forward ref updates with expected-head checks.

### CI and review state
- Exact-head push workflow for `4f358fba535710fc8bd0fcae1ae393f369f3453f`: run [49067220650](https://github.com/madhavanvivek/gabenglish/actions/runs/49067220650), queued when checked. No pass/fail claim is made yet. Recheck this exact run and the PR workflow before treating the change as validated.
- Prior exact-head CI for PR #242 head `7477e3d4aa0c515806160ca531712c9ee7f066dd`: run [48993535691](https://github.com/madhavanvivek/gabenglish/actions/runs/48993535691), both API and mobile jobs passed. This validates only the prior head, not the new commits.
- PR #242 remains draft and unmerged. No review approval was assumed.

### Release and safety blockers
- This code change only narrows provider prompt context; it does not select/configure a provider, make a paid API call, approve a voice, publish curriculum, or expose answer keys.
- Stage 1 beginner curriculum remains unapproved until educator review, including a fluent Kerala Malayalam editor.
- Physical Android acceptance remains outstanding; Expo Android bundle export is not device-level Malayalam rendering, microphone/audio interruption, or learner-flow acceptance.
- Merge and production deployment remain explicit user-authorization gates.

### Single next implementation step
- Verify push and pull-request CI for exact head `4f358fba535710fc8bd0fcae1ae393f369f3453f`; if green, continue the learner-to-Gabroo role-play integration review by checking that the selected lesson identity is preserved end-to-end from the learner's lesson action through API context ordering to provider prompt construction. Add a focused integration regression only if a concrete gap is found.


## Automation continuation — 2026-12-14 (fail-closed selected lesson binding)

### Repository and CI checkpoint
- Inspected the latest repository refs, open pull requests and recent Actions runs. The repository has a large set of parallel draft branches and more than 100 open PRs; no branch cleanup, merge or deployment was attempted.
- PR #242 remains open and draft: `fix/gabroo-roleplay-single-lesson-focus`, head before this run `0bb2c531f006337ab87a2a583fd136180fbbaa76`, base `feature/gabroo-roleplay-directional-scene-guidance` at `9a046d0e492227c7dc6be74895102171d37ea2a6`.
- Both push and pull-request CI runs for exact prior head `0bb2c531f006337ab87a2a583fd136180fbbaa76` completed successfully: [49067244455](https://github.com/madhavanvivek/gabenglish/actions/runs/49067244455) and [49067248141](https://github.com/madhavanvivek/gabenglish/actions/runs/49067248141); API and mobile jobs passed in both.
- Earlier failed runs at `fa63ff9` were superseded by the regression-test commit and successful exact-head runs; they are not the current result.

### Implementation in this run
- End-to-end review found a fail-open edge: the conversation query correctly ranks the explicitly selected lesson first, but the safe curriculum projection can discard it if its content fails schema projection. A different approved lesson could then become the first context and be used by role-play, despite not being the learner's selected lesson.
- Added `selectGabrooRoleplayCurriculumContext` in `apps/api/src/gabroo-curriculum.ts`. When a role-play conversation has an explicit current lesson ID, the helper returns only that exact lesson or an empty context; it never substitutes a related lesson. Lesson-free role-play keeps one ranked context. Other modes retain all their existing context.
- Wired the selector into `apps/api/src/gabroo-conversations.ts` and added unit coverage for selected lesson preservation, unavailable selected lesson fail-closed behaviour, and lesson-free role-play.
- The provider boundary still independently caps role-play curriculum to one item, providing defence in depth.
- No learner message, answer key, educator-only content, or private memory was added to prompts by this change.

### Current commits and verification
- Implementation commit: `b36ca91dcd075270488828a8bd5083e91db283f6` (four files: curriculum selector, selector tests, conversation-route wiring, handover).
- Branch update used a non-force fast-forward with expected parent `0bb2c531f006337ab87a2a583fd136180fbbaa76`.
- Exact-head push run [49212568615](https://github.com/madhavanvivek/gabenglish/actions/runs/49212568615) and PR run [49212573140](https://github.com/madhavanvivek/gabenglish/actions/runs/49212573140) were queued and then observed in progress (API and mobile jobs); no pass/fail claim is made. Recheck these runs against this implementation SHA.
- Paid provider calls, voice approval, curriculum publication, merge and production deployment were not performed.

### Blockers and approvals
- Beginner curriculum publication still requires educator review, especially fluent Kerala Malayalam review.
- Physical Android acceptance remains outstanding; CI bundle export is not device acceptance.
- Provider and voice selection remain unapproved.
- PR merge and production deployment require explicit user authorization.

### Single next implementation step
- Verify CI against the updated PR #242 head, then continue the learner-to-Gabroo lesson-transfer flow review for stale/current lesson identity across conversation creation and reuse.


## Automation continuation — 2026-12-14 (lesson-transfer conversation reuse isolation)

### Finding and implementation
- Continued the learner-to-Gabroo lesson-transfer review on PR #242.
- Found that opening conversation history from a lesson-transfer route accepted any conversation. The mode was locked to role-play, but a conversation linked to a different lesson (or no lesson) could still be reopened from the current lesson, weakening the selected-lesson guarantee.
- Added `canOpenGabrooConversationForLessonTransfer` in `apps/mobile/src/gabroo-initial-mode.ts`. Lesson-transfer sessions now reopen only conversations whose `current_lesson_id` exactly matches the selected lesson. Missing or different lesson IDs fail closed. Ordinary conversation history remains unrestricted.
- Wired the guard into `apps/mobile/app/gabroo.tsx` before the conversation fetch; rejected attempts show a clear message and leave the active conversation unchanged.
- Added unit tests for same-lesson acceptance, different/missing lesson rejection, missing selected lesson rejection, and unchanged ordinary history behaviour.
- This is a mobile-side navigation guard; the API still independently binds every conversation to its persisted lesson ID and only supplies approved/published curriculum to the provider.

### Commits and verification
- Helper commit: `4a811aec36be48afbdd9a47c75990345fdf007bc`.
- Regression tests: `634e47ca70249a5ac8d72a97447d39a6b5d98ef3`.
- Mobile integration: `93669e676003083d0268c9483baba85870047a9b`.
- Handover update: pending this commit.
- Exact-head push and pull-request CI must be checked for the final resulting head before calling this validated. No local test runner or physical Android device was available through this GitHub-only workflow.

### Release gates unchanged
- PR #242 remains draft and unmerged. No merge, deployment, provider activation, paid provider call, migration, or curriculum publication was performed.
- Stage 1 lessons and listening scripts still require genuine human editorial review; no approval state was changed.
- Physical Android acceptance remains outstanding, including Malayalam rendering, TTS, microphone permission/consent transitions, playback and background/foreground recovery.
- Merge and production deployment remain explicit authorization gates.

### Next step
- Verify exact-head API and mobile CI for this change. Then continue the Android learner acceptance preparation and Stage 1 Malayalam-to-English lesson readiness work without inventing educator sign-off or device-test results.


## 2026-12-14 continuation checkpoint

- Repository state was re-inspected before continuing. PR #242 is open/draft on branch `fix/gabroo-roleplay-single-lesson-focus`, exact code head `1d623d808953caa3baa313239b2e7e725ec84936`, based on `feature/gabroo-roleplay-directional-scene-guidance`. No submitted review was found. Its latest API and mobile CI jobs passed on this exact head (workflow run `49226333770`); Android bundle export is a CI smoke test only, and physical-device acceptance remains outstanding.
- PR #234 remains open/draft on `feat/gabroo-capture-duration-guard`, exact head `87da781ba513b2452eaa37159395c9aa1b5135da`, based on `feature/gabroo-approved-lesson-focus-data`. Its latest push CI run `49226790380` passed both API and mobile jobs on that exact head, including curriculum/review validation and Android bundle export. GitHub currently reports the PR as not mergeable; do not merge or rebase without reviewing the base/head difference. No submitted review was found.
- PR #241 separately implements target-script filtering for role-play focus phrases (Latin script for Malayalam-to-English, Malayalam script for English-to-Malayalam, excluding mixed-script anchors) and is stacked on #215. Keep this dependency visible when integrating the selected-lesson role-play work from #242; avoid duplicating or silently dropping the target-script guard.
- PR #242's selected-lesson projection is fail-closed: lesson-linked role-play receives only the explicitly selected approved lesson; unavailable selection yields an empty curriculum context rather than substituting a related lesson. Its SQL orders the selected lesson first before the bounded three-row retrieval.
- The latest Stage 1 curriculum refinement on PR #234 carries authored teaching-point alternatives into guided-practice accepted answers when the Malayalam prompt matches after punctuation/spacing normalization. The full-pack regression checks the 32-lesson seed shape and alternative mapping; CI run `49226790380` passed at the exact head above.
- No PR was merged, no production deployment or provider activation occurred, and no curriculum was published. Provider choice and voice approval remain explicit user decisions. Educator review and physical Android acceptance remain release gates.
- **Next implementation step:** integrate the selected-lesson role-play change with the target-script focus filter without losing either behaviour, add a regression covering a selected lesson containing wrong-script/mixed-script anchors, then run API and mobile CI on the exact resulting head. In parallel, resolve PR #234's base/head mergeability only after inspecting the conflict; do not bypass draft/review gates.


## 2026-12-14 continuation — physical Android acceptance and CI correction

- Added `docs/quality/GABROO_ANDROID_ACCEPTANCE.md`, a device-level acceptance checklist covering both learning directions, exact lesson identity, Malayalam rendering, English/Malayalam speech playback, speed changes, Android microphone permission grant/deny/revoke, consent withdrawal, 15-second local capture guard, transcription upload/review/confirmation, background/foreground cleanup, pending-message recovery, and account isolation.
- The checklist is explicitly marked **Not run**. It requires build/device metadata and evidence; CI bundle export is not treated as physical-device acceptance. Provider-dependent transcription checks are conditional on a configured non-production environment and consented test audio.
- Rechecked PR #242 CI on the then-current head. API failed at TypeScript parsing in `apps/api/src/gabroo-curriculum.test.ts` line 41; mobile passed. Root cause was an overly dense nested object literal in the related-lesson fixture. Rewrote it as a separate `relatedContent` object followed by the row construction, avoiding ambiguous nested delimiters.
- CI runs `49227613353` (push) and `49227620226` (pull request) both exposed the same API syntax error; mobile jobs passed. A new exact-head run is required after the correction.
- Latest fix commit: `52709f6ba5c46407d0a3eb0f47c0d16cbdd2c572`. Android checklist commit: `c8b2829cc4904048a7a19c9e595a88af19edad70`.
- No physical device was tested, no editorial approval was recorded, and no merge/deployment/provider activation/curriculum publication occurred.


### Final exact-head verification for this continuation
- Final PR #242 head: `764002c1b214cd6542404f2b6bb4bae0afbf51bd`.
- Push workflow [49227917449](https://github.com/madhavanvivek/gabenglish/actions/runs/49227917449): API and mobile completed successfully.
- Pull-request workflow [49227923895](https://github.com/madhavanvivek/gabenglish/actions/runs/49227923895): API and mobile completed successfully on the same exact head.
- Updated PR #242 description with the selected-lesson, target-script, conversation-reuse guard, Android checklist, exact-head CI results and remaining release gates.
- GitHub currently reports PR #242 as open, draft, and mergeable. Mergeability does not constitute approval; no merge was performed.


## Automation continuation — 2026-12-14 (route-change lesson identity freshness)

- Rechecked PR #242. The previous exact-head CI runs for `764002c1b214cd6542404f2b6bb4bae0afbf51bd` passed both API and mobile in push run `49227917449` and PR run `49227923895`. PR #242 is open/draft and GitHub reports mergeable at the latest inspection; no merge or deployment was performed.
- Source review found a stale-closure risk in `apps/mobile/app/gabroo.tsx`: the `load` callback used an empty dependency array while its pending-message recovery guard reads `currentLessonId` and `isLessonTransfer` from route params. If the mounted screen's lesson route changed before a subsequent focus/load, recovery could compare against the original lesson identity rather than the current route.
- Updated the callback dependencies to `[currentLessonId,isLessonTransfer]`. The focus effect already depends on `load`, so it now reloads with the current lesson identity when those route values change. This preserves the existing fail-closed rule and pending-message storage; it does not clear or reassign a mismatched pending request.
- Fix commit: `27cf15ff311247649131d31c4edfc786bff4fe65`. Exact-head push CI run `49228231188` was queued at checkpoint time. Recheck the matching PR run and both API/mobile jobs before calling this change validated.
- No physical Android device test was performed. The Android acceptance checklist remains Not run. No merge, deployment, provider activation, paid call, voice approval, or curriculum publication occurred.
- Next step: verify exact-head CI, then add/perform route-switch acceptance for Lesson A → Lesson B with a pending Lesson A message, confirming it remains stored and cannot be attached to Lesson B. Keep educator review and physical Android acceptance as release gates.


## Automation continuation — 2026-12-14 (exact active lesson context)

- Verified the previous route-detachment commit `d12e172c64c4a5c080d9e5d83670671063eab761` passed its push workflow `49228598622`; PR workflow for that SHA was still running when checked.
- Tightened the active-screen rule: a mounted Gabroo screen now retains its active conversation only when the conversation's `current_lesson_id` exactly matches the route's `currentLessonId`. This applies in both directions: leaving a lesson-scoped route detaches its conversation, and entering a lesson route detaches a general conversation. Saved conversation history remains available for reopening through the normal guarded selection flow.
- Extracted the exact-context comparison into `isGabrooConversationContextCurrent` and added unit coverage for same lesson, Lesson A → Lesson B, lesson → general chat, general chat → lesson, and general chat → general chat.
- Commits: `36a00cc97980e3414796293d228f5cfb3afbfadb` (exact identity guard), `4954aae67a670117f20f04b46e0021d3b3d733c1` (helper), `d0f3d34fcf06f8ebea462578601edfce36ab2955` (tests), `3b28c17996f76026182dbdee96be3483408114db` (wire helper into screen).
- Exact-head push CI `49228758575` and PR CI `49228767463` were queued/running at checkpoint time. Do not call this latest change validated until both API and mobile jobs complete successfully.
- No physical Android acceptance was performed. PR #242 remains draft; no merge, deployment, paid provider activation, voice approval, or curriculum publication occurred.
- Next: confirm exact-head CI, then validate active-route detachment and pending-message recovery on an Android device. Keep educator review and device acceptance as release gates.


## Automation continuation — 2026-12-14 (microphone setup cancellation on route changes)

- Confirmed the exact handover commit `6c76270b0a032aaffbad38a822e32ff98e74a71f` passed both push CI `49228793611` and PR CI `49228799452`; API and mobile workflows completed successfully.
- Follow-up review of native local microphone capture found a lifecycle race: if a lesson route changed while Expo Audio was still creating a recording, the route cleanup could see an in-flight operation and correctly avoid concurrent native teardown, but the starter needed its own post-create stale-operation check.
- The route-detachment effect now invalidates the screen-operation generation and pending microphone permission request, clears stale busy indicators, and the local capture starter stops/unloads and deletes a recording created after that generation became stale. Audio mode is restored before returning. This complements the existing focus/background and conversation-switch cleanup.
- Commit: `66b3544b1b95b4d6d25329d670d7d04564489873`.
- Exact-head CI for this latest commit was not yet visible at checkpoint time. Do not treat it as validated until both push and PR API/mobile jobs pass.
- PR #242 remains draft. No merge or production deployment. Physical Android microphone/route-switch acceptance remains Not run and must be performed on a device; no real learner audio should be used.


## Automation continuation — 2026-12-14 (voice consent withdrawal during transcript confirmation)

- Confirmed microphone route-cancellation commit `66b3544b1b95b4d6d25329d670d7d04564489873` passed both push CI `49229140499` and PR CI `49229148792`; API and mobile workflows succeeded.
- Follow-up review found a narrow consent race: a learner could withdraw voice consent while the reviewed transcript was being persisted to secure pending-message storage. Without a second generation check, the UI flow could proceed to submit the transcript after consent withdrawal.
- `sendReviewedTranscript` now captures the current transcription/consent generation and checks it after secure persistence but before dispatch. If consent was withdrawn during that await, it clears only the matching just-written pending request, stops the send, and explains that the transcript was not submitted. Existing pending requests with a different ID are not cleared.
- Commit: `b5a30197165d0e971a2a117c4b6cc2e3c892a662`.
- Exact-head CI is pending; verify both push and PR API/mobile jobs before treating this change as validated.
- No merge or deployment. Physical Android consent-withdrawal acceptance remains Not run.


## Automation continuation — 2026-12-14 (saved voice recovery availability)

### Exact-head CI checkpoint before this change
- PR #242 head `3747c5404e0a41b108fd40986242f51268539622` had successful push run [49231178657](https://github.com/madhavanvivek/gabenglish/actions/runs/49231178657) and pull-request run [49231184790](https://github.com/madhavanvivek/gabenglish/actions/runs/49231184790). Both API and mobile jobs passed in both runs.
- PR #242 remained open, draft and mergeable. No merge or deployment was performed.

### Review finding and fix
- Reviewed the restored pending voice-transcript path across both microphone permission states and recognition-provider availability.
- Found a UI gap: when a saved voice transcript was restored and Android microphone permission was already granted, but recognition availability was false or unknown, the normal transcription panel was hidden and the fallback recovery panel was also hidden. The pending message remained safely stored but the learner had no visible retry control.
- Updated `apps/mobile/app/gabroo.tsx` so the standalone saved-message recovery panel is shown whenever the pending transcript cannot be handled by the normal recognition-enabled panel: microphone permission is not granted, or recognition availability is false/unknown.
- The recovery path still requires renewed in-app voice consent, separate consent to share the saved reviewed text, and explicit confirmation. It does not request a new recording or upload audio. Existing pending-message request ID and text integrity checks remain unchanged.
- Implementation commit: `f85a74bb85adc57b9ab473520ea51e6b82158bf4`.

### Verification and next step
- Exact-head CI for `f85a74bb85adc57b9ab473520ea51e6b82158bf4` must be checked before calling this change validated; do not rely on the successful parent commit's runs.
- Next, add focused regression coverage for the recovery-panel visibility decision if it can be isolated without introducing a brittle component test. Then verify the restored transcript retry flow on a physical Android device using a non-production test account.
- Physical Android acceptance, educator review of the Malayalam-to-English curriculum, voice/provider approval, merge and production deployment remain outstanding gates. No paid provider calls were made.


### Follow-up regression isolation
- Extracted the recovery-panel visibility decision into `shouldShowPendingGabrooVoiceRecovery` in `apps/mobile/src/gabroo-pending-message.ts`, and wired the screen to use that helper.
- Added unit coverage for microphone permission denied/granted, recognition available/unavailable/unknown, ordinary pending text, and absent pending message.
- Commits: `d267afd6f5eba4383b5a568dc21e5f68051564c9` (helper), `d5a1ebd6cf46121ae28189f2187eb412d282d14a` (screen wiring), `905244a94440ff70316f43b702d74c168f58e3ea` (tests).
- Current code head after these changes: `905244a94440ff70316f43b702d74c168f58e3ea`. The previous head's queued/in-progress CI does not validate this newer commit; run and inspect exact-head push and PR workflows.


## Automation continuation — 2026-12-14 (exact-head verification and release-gate refresh)

### Repository state verified
- Repository: `madhavanvivek/gabenglish`.
- Current role-play isolation branch: `fix/gabroo-roleplay-single-lesson-focus`, PR #242, exact head `b6954055513e40e7b4e84662d46390ed4fe0aebe`, base `feature/gabroo-roleplay-directional-scene-guidance` at `9a046d0e492227c7dc6be74895102171d37ea2a6`.
- PR #242 remains open and draft. It is currently reported mergeable, but this is not an instruction to merge; the stacked base and human/device acceptance gates remain.
- Exact-head pull-request CI run [49231650193](https://github.com/madhavanvivek/gabenglish/actions/runs/49231650193), workflow run #7829, completed successfully on `b6954055513e40e7b4e84662d46390ed4fe0aebe`. API and mobile jobs both passed. Mobile passed typecheck, unit tests and Android production-bundle export. API passed curriculum/review validation, typecheck, API tests, and contracts typecheck/tests. The workflow's curriculum/review validation steps passed; this run did not exercise the full disposable-PostgreSQL migration/import steps present in the separate PR #216 stack.
- The run is source/CI evidence only. It is not physical Android acceptance, editorial approval, audio recording/QA, provider activation, merge or deployment.

### Role-play context isolation now covered
- Explicitly selected lesson role-play receives only that lesson's approved learner-facing curriculum; unavailable selection fails closed rather than substituting a related lesson.
- Focus phrases are filtered to the target script for both Malayalam-to-English and English-to-Malayalam. Mixed-script phrases and support-language text are excluded from target-language anchors.
- A lesson-transfer route may resume only a conversation attached to the same selected lesson. Ordinary conversation history remains unrestricted.
- Regression tests cover selected lesson order, unavailable lesson selection, target-script filtering, mixed-script exclusions and reverse learning direction.

### Release gates still open
- PR #242 is draft and unmerged. Do not merge the stacked branch automatically.
- Physical Android acceptance checklist at `docs/quality/GABROO_ANDROID_ACCEPTANCE.md` remains **Not run** until a real Android device/build produces evidence for Malayalam rendering, microphone permission/consent, speech playback, interruption/background recovery and lesson-linked role-play.
- Kerala Malayalam editorial review, English editorial review and learning-design review remain human gates. Passing CI does not approve lesson content.
- Stage 1 listening-review staging validation remains tracked in issue #219. It requires a provisioned non-production database and authorized staging access; do not use production data.
- Do not enable a paid model/voice provider, incur provider charges, publish curriculum, merge, or deploy without explicit approval.

### Next implementation focus
- Continue Stage 1 Malayalam-to-English lesson-library quality and learner-flow hardening on the relevant existing stack; inspect existing seed/enrichment branches before adding lessons to avoid duplicate or conflicting content.
- Keep lesson drafts separate from published seed content until the independent editorial gates pass.
- For each code change, require exact-head API/mobile CI and report the run ID and SHA. Keep physical-device and human review evidence distinct from automated checks.


## Automation continuation — 2026-12-14 (truthful consent-withdrawal messaging)

### Verification checkpoint
- Exact head before this follow-up, `b6954055513e40e7b4e84662d46390ed4fe0aebe`, passed both push [49231639569](https://github.com/madhavanvivek/gabenglish/actions/runs/49231639569) and PR [49231650193](https://github.com/madhavanvivek/gabenglish/actions/runs/49231650193) workflows. API and mobile jobs passed in both runs.

### Review finding and fix
- Reviewed the point where a learner can clear in-app voice consent while the reviewed transcript is already being sent to Gabroo.
- The pre-dispatch persistence window is protected by the existing consent-generation guard. After the API request is dispatched, however, the request cannot reliably be recalled. The previous reset message could incorrectly say the saved message was unsent even though dispatch had already happened.
- Added a screen-local dispatch ref set immediately before the API call and cleared in its `finally` block. Consent reset now distinguishes:
  - pre-dispatch pending message: saved and unsent, can be retried only after renewed consent and confirmation;
  - already-dispatched request: clearly says withdrawal cannot recall that request and instructs the learner to wait for the reply before retrying.
- No new audio upload or recording is started by recovery. Existing request ID/idempotency protections remain intact.
- Commit: `04c846513f5a4e171544a9f76844a8976f2e0493`.

### Verification required
- Recheck push and PR workflows for the new exact head. The green parent commit does not validate this follow-up.
- Physical Android acceptance remains required for consent timing, app interruption and recovery UX. Educator review, provider/voice approval, merge and production deployment remain separate release gates.


## Automation continuation — 2026-12-14 (route-bound text and voice action guards verified)

### Exact-head CI
- PR #242 head `84caa652555509097ddd3d2542c0d9dc699f829f` completed pull-request workflow run [49241100567](https://github.com/madhavanvivek/gabenglish/actions/runs/49241100567) successfully.
- API and mobile jobs both completed with success. API curriculum/review validators, typecheck, API tests, contracts typecheck and tests passed. Mobile typecheck, unit tests and Expo Android production-bundle smoke test passed.
- This is exact-head automated CI evidence only; it does not replace physical Android acceptance, human editorial review, or staging validation.

### Route-context write protection
- The latest PR #242 code adds synchronous route-context guards to mode changes, text sends, conversation deletion, voice transcription review/upload, and reviewed-transcript submission. This closes the render-to-effect window where a lesson route could change before stale conversation cleanup runs.
- Added regression coverage for stale lesson route writes in the mobile helper tests.
- PR #242 remains open and draft on the existing stacked base. No merge, production deployment, production database access, or paid provider activation.

### Outstanding gates
- Physical Android acceptance remains Not run; use a non-production test account and non-sensitive test content.
- Stage 1 listening-review staging validation remains blocked on a dedicated non-production database endpoint and authorized credentials (issue #219). CI's disposable PostgreSQL coverage does not satisfy that environment-level acceptance.
- Kerala Malayalam editorial, English editorial and pedagogy sign-offs remain independent human gates. Draft lessons remain unpublished.


## Night automation continuation — 2026-12-17 (verified Gabroo lesson speaking activity)

- Re-inspected live repository branches, recent commits and open pull requests. The open PR stack has advanced through #304. The newest teaching-path work is PR #300 (bilingual Stage 1 speaking-task handoff) → PR #303 (verified Gabroo speaking practice). The current editorial-validation stack is #301 → #302 → #304. These are independent stacked drafts; none was merged or deployed.
- PR #303 exact head: `4913e26617b55891a50e03ccc96abbc56d15b3af`, base head `f026ba3e269e14d68515732f99c8a37862617d3e`. Push run `50021813978` and pull-request run `50021824766` both completed successfully. PR #303 remains open, draft and mergeable; no submitted reviews were returned.
- PR #304 exact head: `7ac1fa7ee7e18abeba631b200a58236dde739e3e`, based on PR #302 head `da3bf0bb870e8c08d39fe83349b41d13326a896b`. Push run `50021708685` and pull-request run `50021717709` both completed successfully. PR #304 remains open and draft. It allows multiple editorial enrichment batches for the same lesson while retaining within-batch duplicate rejection; all such content remains draft and unpublished pending educator review.
- Reviewed PR #303's learner-to-Gabroo speaking activity implementation. A lesson-bound conversation creates a speaking session inside the same transaction; the DB trigger checks learner ownership, published course/lesson/version, exact lesson linkage and learning direction. A learner-confirmed voice turn is persisted only after the one-use, unexpired, learner- and conversation-bound voice receipt is locked. The transcript and Gabroo reply are recorded in the same message-save transaction; receipt consumption and conversation turn-count update commit atomically. The speaking-session row is locked before allocating the next turn sequence. This records practice history only, not assessment evidence or lesson completion.
- The API unit tests cover ownership/activity/status locking, rejection of inactive/missing sessions, and refusal to insert a turn when a sequence cannot be allocated. PostgreSQL integration coverage exercises the exact published lesson context and immutability constraints. CI is green on the exact PR #303 head in both push and pull-request workflows.
- No additional code defect was established by this source review, so no speculative code patch was made. The next valuable check is an integration-level retry/idempotency test for the combined message-request, voice-receipt consumption and speaking-turn persistence path, including a duplicate request and a transaction rollback. Preserve the one-use receipt contract and do not create duplicate speaking turns.
- The repository's main branch does not contain the handover path; it is maintained on active feature branches. This update is appended to PR #303's handover copy. No learner data, answer keys, production DB, paid services, provider selection, voice approval, curriculum publication, merge or deployment was performed.
- Release gates still outstanding: physical Android acceptance; educator review of Kerala Malayalam, English and learning design; listening/audio QA; explicit provider/voice and paid-service authorization. Do not treat successful CI as device or editorial acceptance.

### Single next implementation step
- Add focused transaction-level regression coverage for retry/rollback around the voice-receipt → saved message → speaking-turn atomic write path on PR #303's existing branch, then verify exact-head API and mobile CI.


## Automation continuation — 2026-12-18 (speaking-turn failure propagation)
- Re-inspected repository state. Default-branch recent commit is `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`. Open draft PR #303 remains the active learner-to-Gabroo speaking-history vertical slice at head `332d7d5a6ea1f81dedbaa9970f230b593060dd11`, based on `feat/stage1-malayalam-speaking-handoff` (`f026ba3e269e14d68515732f99c8a37862617d3e`). Its latest exact-head push run [50225465904](https://github.com/madhavanvivek/gabenglish/actions/runs/50225465904) and PR run [50225472375](https://github.com/madhavanvivek/gabenglish/actions/runs/50225472375) both passed API and mobile jobs. No submitted review or requested reviewer was recorded; PR remains draft/unmerged.
- Added a focused failure-path regression in `apps/api/src/gabroo-speaking-activity.test.ts`: if the speaking-turn insert fails after the session lock and sequence allocation, the helper propagates the original database error. This is required for the enclosing conversation-message transaction to roll back instead of reporting success with a partial practice-history write.
- This unit test does not replace a real PostgreSQL transaction rollback/retry integration test. The route already wraps message rows, speaking-turn persistence, receipt consumption, conversation turn count and idempotency completion in one transaction; the remaining verification is a DB-backed failure injection proving all of those writes roll back together and a retry consumes the same receipt only once.
- Also inspected PR #305: its latest head `bfc636e236f681bfd32f29ac6243105aa9f765bc` has failed API timestamp validation (run [50225502733](https://github.com/madhavanvivek/gabenglish/actions/runs/50225502733)); mobile passed. This is a separate curriculum-validation stack and was not changed while prioritizing the learner speaking path.
- The handover remains on the active feature branch; it is absent from default branch `main`. No paid provider calls, provider/voice selection, learner data access, curriculum publication, merge or deployment occurred.
- Release gates remain: real Android acceptance; Kerala Malayalam editor, English educator and learning-design approval; listening/audio QA; explicit provider/voice and paid-service authorization.

### Single next implementation step
- Run a PostgreSQL-backed route integration test that forces the speaking-turn write to fail after the conversation messages have been inserted, assert message rows, receipt consumption, turn count and idempotency reservation all roll back, then retry and verify exactly one persisted speaking turn.


## Full-night automation continuation — 2026-12-28 23:20 IST (Stage 1 learner projection secrecy)

### Repository checkpoint
- Re-inspected the latest open PRs and branches. The most recently updated active content work is PR #357, `content/stage1-english-speaking-task-prompts` → `docs/stage1-speaking-prompt-editorial-audit`. It remains open, draft, unmerged and mergeable at the pre-change checkpoint; no submitted reviews or inline review threads.
- PR #357 pre-change head: `ff041f40d787945ce188cea4f448bc07c7c2e719`. Its changed files are the Stage 1 seed, API seed mapping/tests, curriculum validator/tests and speaking-prompt editorial audit.
- PR #373 remains open/draft/unmerged at `9509c5391346fe2e633c40809e06cdac6623dc3b`; exact-head push run [52326813744](https://github.com/madhavanvivek/gabenglish/actions/runs/52326813744) and PR run [52326825441](https://github.com/madhavanvivek/gabenglish/actions/runs/52326825441) both completed successfully. This is automated CI only, not physical Android acceptance.
- PR #357 pre-change exact-head push workflow [52351568880](https://github.com/madhavanvivek/gabenglish/actions/runs/52351568880) and PR workflow [52351576164](https://github.com/madhavanvivek/gabenglish/actions/runs/52351576164) were queued/in progress at inspection. An earlier API run [52264286102](https://github.com/madhavanvivek/gabenglish/actions/runs/52264286102) failed at API tests after curriculum validation and typecheck passed; mobile passed. That failure preceded the current content head and must not be attributed to the latest head.
- Branch search page 1 returned 100 branches and a continuation cursor; branch inventory is partial. Open PR search returned the 30 most recently updated PRs; it is not exhaustive.

### Implemented regression coverage
- Added `apps/api/src/stage-one-learner-projection.test.ts` on the existing PR #357 branch, commit `e7fe91f29726b6dc38eb8416da3dfb9e4bd23310`.
- The regression iterates all 32 Stage 1 seed lessons, maps each through the authoring representation and learner projection, then asserts:
  - learner content has no top-level `authoring` object;
  - exercise blocks expose neither `accepted_answers` nor the internal `stage_one_domain`;
  - the quick-check text block does not expose `reference_answer`.
- This strengthens answer-key secrecy coverage across the entire seed, rather than relying on the existing first-lesson quick-check assertion. It does not change lesson content, learner records, scoring, or publication state.
- The underlying contract projection uses the learner-facing Zod schema to strip authoring-only/unknown properties and separately removes `stage_one_domain` from learner exercise blocks. Existing tests already cover first-lesson quick-check and exercise answer-key stripping; the new test applies the boundary to every lesson.

### Verification status
- New test commit: `e7fe91f29726b6dc38eb8416da3dfb9e4bd23310`.
- Exact-head push and PR workflow lookups had not yet returned runs for this new SHA at the time of handover update. Do not claim CI passed until both API and mobile jobs finish successfully for this exact commit.
- The PR head became temporarily non-mergeable immediately after the commit; re-fetch PR metadata after GitHub recalculates mergeability. No merge action was taken.

### Editorial and release safeguards
- All 32 Stage 1 lessons remain draft/pending review. Recent prompt, objective, task, sentence-frame and completion-evidence corrections are draft authoring changes only; no educator approval, staging import or publication was performed.
- Kerala Malayalam naturalness/equivalence, English-language quality, Stage 1 pedagogy and objective/task/evidence alignment still require human educator/editor/learning-design review.
- PR #373's bidirectional voice work remains automated-CI green, but physical Android acceptance for both `ml_to_en` and `en_to_ml` remains outstanding.
- No paid provider/API call, provider or voice selection, credential generation, R2 activation, curriculum publication, merge, production migration or deployment occurred.

### Single next implementation step
- Verify the new all-lesson answer-key projection regression on exact head `e7fe91f29726b6dc38eb8416da3dfb9e4bd23310`; fix any demonstrated failure, then continue the Stage 1 objective/task/evidence alignment audit without approving or publishing content.


## Full-night follow-up — 2026-12-28 23:35 IST (curriculum fixture typecheck correction)

- Inspected the failing API job logs for pre-regression head `ff041f40d787945ce188cea4f448bc07c7c2e719` (push run [52351568880](https://github.com/madhavanvivek/gabenglish/actions/runs/52351568880); PR run [52351576164](https://github.com/madhavanvivek/gabenglish/actions/runs/52351576164)). Curriculum validation and API typecheck failed because two `curriculum-admin.test.ts` fixture calls passed a lesson without the newly required `body.speaking_completion_evidence` field. Mobile passed. This is a fixture/schema contract mismatch, not a curriculum content failure.
- Added `speaking_completion_evidence: ["says_one_personal_fact"]` to the shared approval-test fixture in commit `ac6643f546466c71abc3ad6506a331121d253c2c`, preserving the new required evidence contract.
- The all-32-lesson learner-projection secrecy regression remains in `apps/api/src/stage-one-learner-projection.test.ts`, commit `e7fe91f29726b6dc38eb8416da3dfb9e4bd23310`. It verifies no authoring object, accepted answers, internal exercise domain or quick-check reference answer appears in learner-projected content.
- The e7fe test-head workflows were in progress when inspected (push [52351735756](https://github.com/madhavanvivek/gabenglish/actions/runs/52351735756), PR [52351748370](https://github.com/madhavanvivek/gabenglish/actions/runs/52351748370)); docs-head workflows for `c6ead68f9b4381147c8df34563f4edc250712223` were queued (push [52351804871](https://github.com/madhavanvivek/gabenglish/actions/runs/52351804871), PR [52351810700](https://github.com/madhavanvivek/gabenglish/actions/runs/52351810700)). These are superseded by the new fixture correction; no CI result is claimed for the latest commit yet.
- Latest code commit: `ac6643f546466c71abc3ad6506a331121d253c2c`. The new exact-head push and pull-request workflows must complete with API and mobile jobs passing before this branch is marked verified.
- All Stage 1 lessons remain draft/pending. No reviewer state, staging import, publication, provider, voice, paid call, merge or deployment changed.

### Single next implementation step
- Verify exact-head API and mobile CI for `ac6643f546466c71abc3ad6506a331121d253c2c`; inspect and fix any remaining test or typecheck failures, then continue the objective/task/evidence consistency audit with all content still gated for educator review.


## Full-night development continuation — 2026-12-28 23:50 IST (Stage 1 learner projection + private speaking objectives)

### Repository and PR state
- Re-inspected the latest open PRs and the branch. PR #357 remains the most recently updated active content work: `content/stage1-english-speaking-task-prompts` → `docs/stage1-speaking-prompt-editorial-audit`, open/draft/unmerged. No submitted reviews or inline review threads.
- PR #357 head at this checkpoint: `1b51e1b675c19e26d27ea7f4bb7ff0c3112733f5`; current mergeability was true at the last metadata read. Its PR inventory is partial (latest 30 open PRs) and branch inventory page 1 is partial (100 branches with a continuation cursor).
- PR #373 remains open/draft/unmerged at `9509c5391346fe2e633c40809e06cdac6623dc3b`; exact-head push [52326813744](https://github.com/madhavanvivek/gabenglish/actions/runs/52326813744) and PR [52326825441](https://github.com/madhavanvivek/gabenglish/actions/runs/52326825441) passed API and mobile jobs. Physical Android acceptance remains not run.

### Learner answer-key secrecy
- Added `apps/api/src/stage-one-learner-projection.test.ts` on PR #357 branch, commit `e7fe91f29726b6dc38eb8416da3dfb9e4bd23310`.
- Test loops through all 32 seed lessons and verifies learner projections contain no authoring object, no accepted exercise answers, no internal `stage_one_domain`, and no quick-check reference answer. The projection contract strips unknown/authoring fields and explicitly removes the exercise domain.
- Fixed the shared approval-test fixture to supply required machine-readable `speaking_completion_evidence`, commit `ac6643f546466c71abc3ad6506a331121d253c2c`. The pre-fix API typecheck failure was confirmed in workflow logs: `curriculum-admin.test.ts` fixture lacked the newly required field; mobile passed.

### Curriculum minimum and count correction
- The API curriculum validator caught `ml-en.stage1.family-and-people` below the minimum of three bilingual examples and three guided-practice turns. The branch's subsequent seed update added a third family example/practice turn (a second `This is my ...` variant and a parent/family sentence). All lesson status and editorial review fields remain draft/pending.
- The validator failure on run [52351735756](https://github.com/madhavanvivek/gabenglish/actions/runs/52351735756) was caused by that content minimum; the separate earlier typecheck failure was the missing fixture field. Mobile passed on the affected runs.
- Updated the guided-practice total to 102, guided-practice ID uniqueness expectation to 102, and total mapped exercise blocks to 134. Count correction commits include `e86bd056ebd2f2948af31759d24e2b9ca7a52039` and `6c546d102ef036ab7699f9cdb16b195a1c01d834`; subsequent branch commit `c0f2c36c3bdea4ba4cb1287116bd76a8551ba498` threads the private speaking evidence into teaching policy lesson context.

### Private speaking objective context
- Current implementation reads only bounded, unique machine-readable speaking completion evidence from the authoring-only portion of an approved lesson row, keeping it out of learner-projected content.
- Gabroo teaching policy receives these labels as an internal planning checklist only. The instruction explicitly prohibits showing raw labels, claiming an objective was achieved, scoring, inferring proficiency, marking lesson completion, or treating model/transcript judgement as educator-reviewed evidence.
- Added/updated policy regression coverage verifies bounded unique labels, malformed/absent metadata handling, and that raw labels are not copied into response guidance. The latest related test changes are included in current head `1b51e1b675c19e26d27ea7f4bb7ff0c3112733f5`.

### Exact-head CI
- Current PR #357 exact head `1b51e1b675c19e26d27ea7f4bb7ff0c3112733f5` push workflow [52352174958](https://github.com/madhavanvivek/gabenglish/actions/runs/52352174958) and PR workflow [52352182949](https://github.com/madhavanvivek/gabenglish/actions/runs/52352182949) were in progress at last inspection. Mobile typecheck/unit tests had passed in the PR run and Android bundle export was in progress; API jobs were still running. Do not mark the current head green until both workflows finish with API and mobile jobs successful.
- Earlier run [52352010427](https://github.com/madhavanvivek/gabenglish/actions/runs/52352010427) had curriculum validation and API typecheck passing, API tests in progress, mobile passed; PR run [52352022336](https://github.com/madhavanvivek/gabenglish/actions/runs/52352022336) was still in progress. These are not substitutes for final exact-head runs.
- This handover update is documentation-only; no workflow result for its new SHA is claimed.

### Editorial and release gates
- All 32 Stage 1 lessons remain draft/pending. Recent additions and alignment changes are draft authoring only. Kerala Malayalam naturalness/equivalence, English-language quality, pedagogical progression and objective/task/evidence alignment require qualified human review before approval or publication.
- No staging import, approval, publication, paid provider/API call, provider/voice selection, credentials, R2 activation, learner-data mutation, merge or deployment occurred.
- PR #373 remains CI-green at its recorded head, but physical Android voice acceptance for both learning directions remains outstanding.

### Single next implementation step
- Finish exact-head CI for PR #357 `1b51e1b675c19e26d27ea7f4bb7ff0c3112733f5`; inspect and correct any concrete API/test/validator failure. Keep all Stage 1 content draft until educator, fluent Kerala Malayalam editor, English editor and learning designer approve it.


## Final night checkpoint — 2026-12-28 23:58 IST (current PR #357 head and CI)

- PR #357 current head at this checkpoint: `22cde018bc52f918c043128ea316db870f8f6677`; branch `content/stage1-english-speaking-task-prompts`, base `docs/stage1-speaking-prompt-editorial-audit`; open/draft/mergeable, no submitted reviews or inline threads.
- The all-32-lesson projection secrecy test is present in `apps/api/src/stage-one-learner-projection.test.ts` (commit `e7fe91f29726b6dc38eb8416da3dfb9e4bd23310`). It checks authoring metadata, accepted answers, assessment domain and quick-check reference answers are absent from every learner projection.
- API typecheck identified legacy/manual `GabrooCurriculumContextItem` fixtures that did not supply the newly introduced private speaking objective field. The context type was made optional for legacy/manual fixtures while the approved-row builder still always supplies a validated array; teaching policy defaults missing metadata to empty. The route/policy path retains private-only handling. The policy tests verify bounded unique tags and explicitly prohibit showing raw labels, scoring, claiming achievement or treating model output as educator-reviewed evidence.
- Updated Stage 1 family lesson to meet the validator's three bilingual example and three guided-practice minimum; lesson remains draft/pending review. Updated all derived exercise count assertions to 102 guided-practice items and 134 mapped exercise blocks, including the PostgreSQL importer integration count.
- Predecessor failures were diagnosed and corrected: missing speaking evidence on the curriculum approval fixture; family lesson below the content minimum; stale guided-practice/exercise-count assertions; and required speaking objective field missing from older provider test fixtures. No failure was hidden by weakening assertions.
- Current exact-head push workflow [52352408129](https://github.com/madhavanvivek/gabenglish/actions/runs/52352408129) and PR workflow [52352415759](https://github.com/madhavanvivek/gabenglish/actions/runs/52352415759) are running for `22cde018bc52f918c043128ea316db870f8f6677`. API and mobile jobs are in progress/queued; no final pass is claimed. Mobile typecheck/unit tests had passed in an earlier predecessor run, but the current head must be verified independently.
- PR #373 remains open/draft/unmerged at `9509c5391346fe2e633c40809e06cdac6623dc3b`; its current exact-head push [52326813744](https://github.com/madhavanvivek/gabenglish/actions/runs/52326813744) and PR [52326825441](https://github.com/madhavanvivek/gabenglish/actions/runs/52326825441) passed. Physical Android acceptance remains outstanding.
- Stage 1 remains draft/pending; Kerala Malayalam editorial, English language and learning-design approval are still required. No staging import, approval, publication, paid provider/API use, provider/voice selection, credential generation, R2 activation, merge or production deployment occurred.

### Single next implementation step
- Finish exact-head API and mobile CI for PR #357 `22cde018bc52f918c043128ea316db870f8f6677`; inspect any remaining failure logs and fix only demonstrated issues. Keep all lessons unpublished pending human editorial and learning-design approval.


## Development continuation — 2026-12-29 (verified Stage 1 speaking evidence)

### Current branch checkpoint
- PR #357 remains the active Stage 1 content/assessment branch: `content/stage1-english-speaking-task-prompts` → `docs/stage1-speaking-prompt-editorial-audit`; open, draft, mergeable at last read, no submitted reviews or inline review threads.
- Current code/test head before this handover append: `365a7204f2fe7258dbcbfd281ca7d25106342563`.
- The branch now includes migration `0041_verified_gabroo_stage_assessment_evidence.sql`, which permits `guided_conversation` evidence only when it is linked to the same learner's lesson-bound Gabroo speaking session, Stage 1 English-learning direction, completed session, closed conversation, at least one persisted speaking turn, and a consumed voice receipt whose reviewed transcript hash matches the persisted user message.
- The database trigger also keeps learner-captured `listening_task` and `educator_observation` sources blocked until their separate verified capture/reviewer workflows exist. Guided conversation evidence remains pending and unscored; it does not grant progression.

### Additional fail-closed checks implemented
- Tightened the voice-receipt predicate: a receipt counts only when `consumed_at <= expires_at` and `language_detected IN ('en','mixed')`. This prevents an expired receipt or unknown/non-target-language transcript from being counted as English speaking evidence.
- Updated the database integration test `apps/api/src/placement-postgres.integration.test.ts` to cover:
  - a valid completed lesson-bound Gabroo speaking session with a consumed, hash-matched English voice receipt, producing pending/unscored evidence;
  - a completed session with a speaking turn but no consumed voice receipt being rejected;
  - an unknown-language receipt being rejected;
  - a consumed receipt whose expiry predates consumption being rejected.
- The integration fixture uses the real migration triggers, voice-receipt foreign keys, message hash, speaking turn, lesson context, session ownership and conversation lifecycle. It is gated by the existing PostgreSQL integration test's `DATABASE_URL` configuration.

### Exact-head CI
- Push workflow [52354149133](https://github.com/madhavanvivek/gabenglish/actions/runs/52354149133) and PR workflow [52354156889](https://github.com/madhavanvivek/gabenglish/actions/runs/52354156889) were queued for exact code/test head `365a7204f2fe7258dbcbfd281ca7d25106342563` at last inspection. No pass is claimed; both API and mobile jobs still need completion.
- The integration test's actual database execution therefore remains unverified until the API job completes against its PostgreSQL service.

### Content editorial work observed on the same branch
- The family-and-people example/practice was adjusted to stay within the lesson's assessed objective: introducing one family member rather than adding an unrelated occupation statement.
- The lost-item lesson's Malayalam plural references were aligned with English plural `keys`, including `താക്കോലുകൾ`, `them`, and the prompt's singular/plural distinction.
- The yesterday-and-past lesson gained guided practice sequencing finished actions with `First` and `Then/After that`.
- These remain draft editorial corrections. All 32 Stage 1 lessons still require fluent Kerala Malayalam, English and learning-design review before approval/publication.

### Safety and release gates
- No merge, production deploy, curriculum import/publication, learner evidence insertion in a live environment, provider selection, paid API call, credentials or R2 activation was performed.
- PR #373's earlier exact-head CI pass does not substitute for physical Android voice acceptance in both learning directions.
- Do not mark verified speaking evidence production-ready solely from this integration test; verify API route integration, staging database migration, and physical Android voice receipt flow before enabling learner checkpoint submission.

### Single next implementation step
- Finish exact-head API and mobile CI for `365a7204f2fe7258dbcbfd281ca7d25106342563`. Inspect the PostgreSQL integration test output first; fix only concrete failures, then verify the same voice-evidence path end-to-end on staging and Android before any rollout.


## Automation continuation — 2026-12-29 (Stage 1 speaking-task uniqueness guard)

### Repository and PR checkpoint
- Re-inspected the repository on this run. PR #357, `content/stage1-english-speaking-task-prompts`, remains open and draft; current source/test head before this handover note: `8d8fec66481cadcc11f30364fd0aaf8a9637a613`. No submitted reviews or inline review threads were returned for PR #357.
- Exact-head push workflow [#52449249370](https://github.com/madhavanvivek/gabenglish/actions/runs/52449249370) and pull-request workflow [#52449251928](https://github.com/madhavanvivek/gabenglish/actions/runs/52449251928) were queued when this note was prepared. Do not claim the new validation change is green until both runs complete with API and mobile jobs successful.
- PR #373 remains open/draft/unmerged at `9509c5391346fe2e633c40809e06cdac6623dc3b`; exact-head push [#52326813744](https://github.com/madhavanvivek/gabenglish/actions/runs/52326813744) and PR [#52326825441](https://github.com/madhavanvivek/gabenglish/actions/runs/52326825441) both completed successfully, with API and mobile jobs passed. Physical Android acceptance remains outstanding.
- The branch search returned 100 branches plus a continuation cursor, so this is a partial branch inventory, not an exhaustive list. The open-PR query returned the 30 most recent open PRs; it is likewise not claimed exhaustive.

### Completed source-level change
- `scripts/validate-curriculum.mjs` now rejects duplicate English `speaking_prompt` tasks across the seed lesson set after NFKC normalization, trimming, English-locale case folding and whitespace collapsing. The error identifies the prior lesson ID.
- `scripts/validate-curriculum.test.mjs` now mutates a fixture to duplicate a task using different case and whitespace and asserts the validator rejects it. The current 32 English speaking tasks were checked and are unique under the same normalization.
- Commits: validator `81f49424369d4c3b1b814fa6b2cb64c4394a8ce1`; regression test `8d8fec66481cadcc11f30364fd0aaf8a9637a613`.
- This is a structural copy/paste safeguard only. It does not claim that English tasks are semantically equivalent to Malayalam instructions, nor does it replace editorial review.

### Remaining gates
- PR #357's Stage 1 content remains draft/pending educator, fluent Kerala Malayalam editorial and learning-design review. The editorial audit still records pending alignment findings; no approval or publication is inferred.
- PR #373's bidirectional voice flow still requires physical Android acceptance for `ml_to_en` and `en_to_ml`.
- No provider selection, paid service/API call, voice approval, learner-data mutation, merge or production deployment occurred.

### Single next implementation step
- Finish exact-head CI for the speaking-task uniqueness guard; fix any concrete failures, then continue the Stage 1-to-Gabroo vertical slice by verifying the mapped learner speaking-task projection preserves both language directions and lesson ownership, without treating script validation as semantic approval.

## Automation continuation — 2026-12-29 (Stage 1 speaking-instruction count regression)

- Re-inspected PR #384 (`content/stage1-change-train-ticket`) at head `e22d40166106728958c3daf76a569995098abd7d`. It adds the 39th Stage 1 lesson, a train-ticket change enquiry, with a matching listening script and draft enrichment/review records. PR #384 remains open and draft; no submitted reviews or inline review threads were returned.
- Exact-head CI for PR #384 failed on both push run [#52462516354](https://github.com/madhavanvivek/gabenglish/actions/runs/52462516354) and pull-request run [#52462524621](https://github.com/madhavanvivek/gabenglish/actions/runs/52462524621). Mobile passed in both runs. API failed only in the curriculum validator test `Stage 1 starter pack contains Malayalam speaking guidance for all 39 lessons`: the fixture contained 39 speaking instructions, but the uniqueness assertion still expected 38. All other 86 validator tests passed.
- Corrected the stale uniqueness expectation from 38 to 39 while retaining the uniqueness assertion and its diagnostic message. This strengthens the intended invariant: all 39 lessons must have distinct non-empty Malayalam speaking guidance.
- No lesson text was rewritten, no editorial approval was inferred, and no learner content was published. All new lesson/enrichment material remains draft/pending human review; recording slots remain blocked pending script approval and audio QA.
- No provider selection, paid API call, learner-data mutation, merge or production deployment occurred.
- New exact-head CI must be checked for both push and pull-request events after this correction; no pass is claimed until API and mobile jobs finish successfully.

### Single next implementation step

- Verify exact-head CI for the corrected PR #384 branch. If green, continue the learner-to-Gabroo lesson handoff audit on the existing voice/teaching branch and retain the physical Android acceptance and human curriculum review gates.


## 2026-12-29 — Stage 1 39-lesson CI follow-up
- Exact-head CI for the prior 39-lesson uniqueness assertion correction exposed four remaining stale 38-lesson expectations across the Stage 1 seed, learner projection, PostgreSQL import, and superadmin publish-readiness integration tests.
- Updated the remaining count assertions and publish readiness/state expectations to 39 lessons. The seed import return value is also asserted as 39 on repeat-safe imports; expected exercise and draft totals remain unchanged where the fixtures confirm them.
- Changes are committed on `content/stage1-change-train-ticket`; CI will rerun against the latest head. Do not infer success until both API and mobile jobs complete.
- No learner-facing lesson content was rewritten, no editorial review was approved, and no lesson/course was published. PR remains draft; no merge or deployment performed.
- Next: inspect exact-head CI. If green, continue the learner-to-Gabroo lesson handoff and Android voice acceptance audit; keep educator review and Android acceptance as release gates.


## 2026-12-29 — Stage 1 exercise-count CI follow-up
- The 39-lesson assertions passed, including the superadmin publication-readiness integration test. CI then exposed two further stale exercise totals: the added train-ticket lesson contributes three guided-practice exercises and one quick-check exercise.
- Updated the Stage 1 guided-practice total from 124 to 127, the mapped exercise total from 165 to 166, and the PostgreSQL seed-import exercise count to 166. These updates reflect the actual seed content; lesson content was not altered.
- Latest API and mobile CI must be checked on the newest branch head before marking validation complete. The PR remains draft and no merge, publication, or deployment has occurred.


## 2026-12-29 — Stage 1 vocabulary-total CI follow-up
- Exact-head push run [#52465162716](https://github.com/madhavanvivek/gabenglish/actions/runs/52465162716) and pull-request run [#52465172647](https://github.com/madhavanvivek/gabenglish/actions/runs/52465172647) both completed with mobile jobs passing and API jobs failing in `apps/api/src/stage-one-seed.test.ts`.
- The sole API assertion failure was the aggregate Stage 1 vocabulary total: actual seed content has 118 vocabulary entries, while the test still expected 115. The 39-lesson and 127 guided-practice checks were not the failing assertions; PostgreSQL integration tests and the other API suites passed in that run.
- Updated only the aggregate vocabulary expectation from 115 to 118. No learner-facing content was changed. Commit: `e8c20051c05120fd6f52a5ecc6efaf1e9840c028`.
- Exact-head CI has not yet run to completion for this correction. Do not claim green until both API and mobile jobs pass.
- PR #384 remains draft; no merge, publication, or production deployment was performed. Educator/fluent Kerala Malayalam editorial review remains required.


## 2026-12-29 — Green Stage 1 CI and Gabroo handoff audit
- Verified PR #384 current head `367f9504126082877ef3553dd9532ce667a8ce60`. Exact-head push run [#52465655240](https://github.com/madhavanvivek/gabenglish/actions/runs/52465655240) and pull-request run [#52465664036](https://github.com/madhavanvivek/gabenglish/actions/runs/52465664036) both completed successfully; API and mobile jobs passed. PR #384 remains open, draft, and mergeable. No merge, publish, or deployment performed.
- Rechecked PR #373 current head `d7fec6b63379f87a73848f95b857554a122498e1`. Exact-head push [#52461743419](https://github.com/madhavanvivek/gabenglish/actions/runs/52461743419) and pull-request [#52461748915](https://github.com/madhavanvivek/gabenglish/actions/runs/52461748915) both completed successfully. PR #373 remains open and draft; no submitted reviews or inline review threads were returned.
- Source audit on PR #373 checked the direction-specific teaching policy, conversation-bound recognition language mapping, API ownership/open-conversation and recognition-language validation, and local voice-capture cleanup guards. The policy tests cover both learning directions and ensure lesson-linked speaking transfer does not write lesson progress. The transcription guard suite contains focused coverage for capture exclusivity, late startup cleanup, retryable native/file/audio-session cleanup, and cleanup locking. No source defect was established in this audit.
- The app requires explicit consent, shows the recognised transcript for learner review, and only sends reviewed text to Gabroo after confirmation. The API rejects a recognition language that conflicts with the saved conversation direction before quota/provider use. These are source/test findings, not physical-device acceptance.
- Physical Android acceptance remains NOT RUN and is still required for both `ml_to_en` and `en_to_ml`, including interruption/retry and lesson progress boundaries. Stage 1 curriculum remains draft and requires educator, fluent Kerala Malayalam editorial, and learning-design approval. No production provider call, learner-data mutation, merge, publication, or deployment occurred.

### Next implementation step
- Keep the green PR #384 draft available for human curriculum review. Continue with a dedicated non-production Android acceptance pass for PR #373 using sandbox/mock recognition and a test learner, recording redacted evidence against `docs/qa/GABROO_ANDROID_VOICE_ACCEPTANCE.md`. Do not treat CI success as device evidence or as release authorization.


## 2026-12-29 — Stage 1 inventory and listening-contract audit
- Verified the current Stage 1 seed contains 39 lessons. All 39 have matching listening-script coverage; the listening pack contains 40 scripts because `train-ticket-and-platform` has two variants.
- Audited all 40 listening scripts: each has at least two comprehension checks, exactly three uniquely identified choices per check, a valid answer key, dialogue turns, and remains `script_only`. No learner audio is enabled.
- Audited all 39 lessons for guided-answer and teaching-point duplicate alternatives using the repository validator's NFKC, punctuation-preserving normalization. No duplicate-answer defects were found.
- Confirmed 80 recording slots remain `blocked_pending_script_approval`; the 12 enrichment entries cover lessons 28–39. Review register remains pending for 39 lessons, 40 listening scripts and 52 enrichment entries.
- Updated `content/seed/stage-one-listening-script-pack.json` inventory wording (commit `f0f68db8acd6dafb13ec0caa1646f1fc54307503`), `content/editorial/stage-one-enrichment-batch-10.json` scope wording (commit `c00a2f31e415b8d59e5e7bb4e678e10214e8f9ae`), and `docs/learning/STAGE_1_LISTENING_ASSESSMENT_CONTRACT.md` to match the current authoring inventory (commit `e0daefed414aa88b45ec3d5a4c0431a407458de6`).
- Exact-head push CI for code/inventory checkpoint `c00a2f31` passed: workflow [#52467239394](https://github.com/madhavanvivek/gabenglish/actions/runs/52467239394), API and mobile jobs successful. Pull-request CI for documentation-only head `e0daefed` completed successfully: workflow [#52467428813](https://github.com/madhavanvivek/gabenglish/actions/runs/52467428813), API and mobile jobs passed. The later handover-only head `5b67ca09` has no separate CI run; documentation-only path filters suppress push CI.
- PR #384 remains open and draft, based on PR #383's `content/stage1-library-membership` branch. It is currently mergeable. The upstream stack PRs #379–#383 have diverged branch histories and are not currently mergeable; reconcile them in dependency order before any merge. Do not merge or retarget around the stack.
- No lesson was approved or published; no audio was recorded or exposed; no paid provider, production learner data, merge or deployment was used.

### Next implementation step
- Resolve the stacked curriculum branch history safely, then obtain exact-head CI for the current PR #384 head. Keep human educator/fluent Kerala Malayalam/learning-design review and physical Android acceptance as independent release gates.

## 2026-12-29 listening replay and review-summary checkpoint

- PR #384 head `e96dc5cbe81c5954b037f0cd5ad6c5d23fa04147` adds runtime validation for listening review summaries and malformed attempt-history regression tests.
- Exact-head push workflow #52522131500: API and mobile passed.
- Exact-head pull-request workflow #52522139335: API and mobile passed.
- Replay persistence integration coverage now verifies that a correct first attempt and incorrect replay are stored as two independent rows, and that transcript access remains available after replay.
- Listening summary parsing fails closed for malformed containers or non-boolean `is_correct` values; it does not calculate misleading accuracy from malformed history.
- Gabroo lesson-linked exercise support remains a separate formative coaching path. It does not automatically submit lesson answers or convert speaking practice into formal assessment evidence.
- PR #384 remains draft and unmerged. No curriculum publication, audio approval, paid provider activation, learner-data mutation or production deployment is authorized by this checkpoint.

## 2026-12-29 — Gabroo independent-practice handoff refinement

- Refined `apps/mobile/src/gabroo-independent-practice.ts`: lesson-transfer prompts now include the authored task title, clean and number only non-empty constraints, and retain bounded learner instructions, Malayalam guidance and formative-only safeguards.
- Spaced-review prompts include the lesson title when provided and retain a bounded recall-first instruction. Neither handoff exposes an answer key or turns practice into scored assessment.
- Added regression coverage in `apps/mobile/src/gabroo-independent-practice.test.ts` for task-title inclusion and blank-constraint removal.
- Exact-head push workflow [#52522521114](https://github.com/madhavanvivek/gabenglish/actions/runs/52522521114) and pull-request workflow [#52522529769](https://github.com/madhavanvivek/gabenglish/actions/runs/52522529769) both completed successfully; API and mobile jobs passed on code/test head `28a5b1d0eff1e6ee84b4552d51604b64b9cdd3e3`.
- PR #384 remains open, draft and unmerged. No curriculum publication, recording, provider activation, learner-data mutation or production deployment occurred.

### Next step
- Continue the learner-facing lesson-to-Gabroo handoff audit, especially the listening activity path, and verify that Gabroo receives only task instructions and not transcripts, answer keys or private correction notes. Keep physical Android acceptance and human editorial approval as separate release gates.

## 2026-12-29 — Listening activity to Gabroo handoff

- Added a learner-facing “Practise what you heard with Gabroo” link to listening activities in `apps/mobile/app/lesson/[id].tsx`.
- The handoff sends only the activity title, authored learner instruction and linked comprehension question. It does not send the listening transcript or answer key.
- Added a bounded prompt builder in `apps/mobile/src/gabroo-independent-practice.ts` that asks Gabroo to elicit the learner's own understanding, offer a small hint when needed, and guide one question at a time.
- Explicit safeguards prohibit transcript/answer-key disclosure, answering the comprehension question for the learner, scoring, mastery/CEFR claims and lesson-answer submission.
- Added unit tests for the listening handoff content, guardrails and prompt-length bound.
- Exact-head CI for this handoff change is pending; do not claim validation until push and pull-request API/mobile jobs complete.
- PR #384 remains draft/unmerged. No audio recording, transcript publication, provider activation, learner-data mutation or production deployment occurred.

### Next step
- Verify exact-head CI, then inspect the route-param handling on the Gabroo screen to confirm the new prompt is applied only to the intended lesson-transfer session and cannot leak into a resumed unrelated conversation.

## 2026-12-29 — Listening handoff CI correction

- The first listening-handoff push run [#52523699608](https://github.com/madhavanvivek/gabenglish/actions/runs/52523699608) exposed a mobile typecheck failure: the new listening prompt builder was used in tests but omitted from the test-file import.
- Corrected the import in `apps/mobile/src/gabroo-independent-practice.test.ts` (commit `f749d5d64bc3234779121f2b7f2efd5fbc65edb3`). No runtime behaviour was changed by this correction.
- The previous run's API job remained in progress when inspected; its result must not be inferred.
- New exact-head push workflow [#52523908944](https://github.com/madhavanvivek/gabenglish/actions/runs/52523908944) is running API and mobile jobs. Await both results before treating the listening handoff as verified.
- Audited the Gabroo route application: the initial lesson prompt is bounded to 1,200 characters and is applied only through the existing lesson-transfer prompt gate while no active conversation is loaded. This supports the intended handoff; it is not a substitute for device acceptance.

## 2026-12-29 — Listening handoff playback gate

- The corrected listening handoff head `f749d5d64bc3234779121f2b7f2efd5fbc65edb3` passed both API and mobile jobs in push workflow [#52523908944](https://github.com/madhavanvivek/gabenglish/actions/runs/52523908944).
- Added a learner-facing UX gate: the “Practise what you heard with Gabroo” link appears only after the listening audio reports completion. Before completion, the screen explains that finishing playback unlocks speaking practice.
- This is a client-side navigation affordance only. It does not claim tamper-proof playback evidence or change server transcript authorization.
- Latest head `516b5d5051bf5c66f82af0c0875f93914256ca2f` contains this UI gate; exact-head push workflow [#52524102970](https://github.com/madhavanvivek/gabenglish/actions/runs/52524102970) passed both mobile and API jobs.
- No audio recording, transcript publication, paid provider activation, learner-data mutation, merge or production deployment occurred.

## 2026-12-30 — Persistent listening completion state

- Playback/replay fix `30ec60cbbe47237beb2d0a38168c5d77a67b5bb9` passed both mobile and API jobs in workflow [#52524572338](https://github.com/madhavanvivek/gabenglish/actions/runs/52524572338).
- Follow-up review found the completion flag was held inside the listening child component. A remount could therefore hide the Gabroo handoff despite the parent lesson already remembering the completed activity.
- Moved the durable-in-session completion identity to `LessonBlocks` state and pass the completion flag into `ListeningActivity`. Completion updates are idempotent by activity ID; replay and child remount do not revoke it.
- Added regression coverage for first completion, duplicate completion, multiple activities, and blank IDs.
- New exact-head CI triggered from the flow-helper commit `88c48178592da9de2c69c39a14259f37b8611ead`: workflow [#52682682275](https://github.com/madhavanvivek/gabenglish/actions/runs/52682682275), currently running at handover time. Await both mobile and API before marking this follow-up verified.
- This is client-side lesson-session UX state only; server transcript access remains independently attempt-gated. No persistent playback proof is claimed.
- No merge, production deployment, paid provider activation, learner-data mutation, recording or curriculum publication.
