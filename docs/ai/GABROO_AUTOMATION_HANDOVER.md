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


## Automation continuation — 2026-12-12 (invalidate stale permission prompts after app interruption)

- Rechecked the repository branch and PR #215. The working branch is `feature/gabroo-approved-lesson-focus-data`; the prior handover commit was `6a823565d42ce81f735cdd973a2a89dcf4ce93ef`. PR #215 remains open and draft, not merged or deployed. GitHub currently reports mergeability as `true` (`unstable`); inspect again before any merge request.
- Verified the previous documentation head's push workflow `48990842278` and PR workflow `48977954715` completed successfully; API and mobile jobs passed. These results do not validate the new code below.
- Source review identified a remaining permission-prompt race: if the app briefly entered the background and returned before the native microphone permission prompt resolved, the late result could still appear current because the screen had not blurred and the app was active again.
- Added provider-independent `isGabrooPermissionRequestCurrent` in `packages/contracts/src/gabroo-speech.ts`, with unit coverage for request-generation invalidation, screen-focus changes and inactive-app state. The Gabroo screen now invalidates the permission request generation on every non-active AppState transition, clears the pending indicator, and uses the shared predicate before applying permission success/error results.
- Helper commit: `a132962eace507d7b0130cc0a0f83f7423e3c56a`; test commit: `98b09af8219ae2c028bf6c2cec86ae5d366fc1d7`; screen change commit: `4f0807f3acca98b778bbde2ee5225e4970df94a4`; argument correction commit: `a969fd5875be730e32f5052fbf81401654003aeb`. The final source was re-fetched and the helper call now supplies the six declared arguments.
- Exact-head CI for `a969fd5875be730e32f5052fbf81401654003aeb` was not yet visible when checked; no test or CI success is claimed for this change. Re-check push and PR workflows for this exact SHA and inspect mobile/API job results.
- No paid service/API calls, provider selection, voice approval, credentials, learner records, answer keys, curriculum publication, migration, production configuration, merge or deployment was changed.
- Physical Android acceptance remains outstanding. CI Android bundle export is packaging validation only, not device acceptance.

### Single next step
- Verify exact-head push and PR CI for `a969fd5875be730e32f5052fbf81401654003aeb`, fix any failures, then continue the learner-to-Gabroo vertical slice with the real-device interruption/resume acceptance checklist. Keep educator review, merge and production deployment as explicit gates.


### CI status refresh — 2026-12-12

- Exact code-head workflows are now visible: push `48991950384` and pull-request `48991954633` for `a969fd5875be730e32f5052fbf81401654003aeb`.
- At the latest poll, API and mobile jobs were still in progress in both workflows. No pass/fail result is claimed yet.
- PR #215 remains open and draft, unmerged. Latest PR head observed: `a969fd5875be730e32f5052fbf81401654003aeb`.



## Night automation continuation — 2026-12-13 (permission interruption CI verification and R2 setup reminder)

- Re-inspected repository branches, recent commit activity, open pull requests, PR #215 metadata/reviews, exact branch head, and workflow runs. The active branch remains `feature/gabroo-approved-lesson-focus-data`; current PR #215 head is `d1e301e8816e71142b4167ccc3622b578c011835`, base `c59f71a09e55026221245662844a566c2e1e8784`. PR #215 remains open, draft, unmerged and not deployed; GitHub reports mergeable=true. No submitted reviews or review comments were found.
- Exact-head CI is now verified for `d1e301e8816e71142b4167ccc3622b578c011835`: push workflow `48991998029` and pull-request workflow `48992004726` both completed successfully. API and mobile jobs passed in both workflows. This validates the current head, not physical Android acceptance.
- Re-read the permission lifecycle implementation and regression tests. The native permission result is accepted only while request generation, screen-focus generation, screen focus and app-active state all still match. AppState interruption invalidates the request generation and clears the busy state; consent reset does the same. Existing contract tests cover stale request IDs, focus changes and inactive-app state. No additional defect was established in this pass; avoid a speculative code change.
- Reviewed the current branch inventory and PR #215 review state. Other open branches/PRs exist for separate Gabroo work; do not stack or cherry-pick unrelated work into this focused PR without reviewing ownership and dependency.
- Delivered the one-time Cloudflare R2 setup reminder on this scheduled run: activate R2 and create private bucket `gabenglish-audio-dev` yourself at https://dash.cloudflare.com/?to=/:account/r2. The checkout shows $0/month with included free allowances; usage beyond those allowances can be billed. No account activation, bucket creation, credential generation or charge was performed. Do not repeat this reminder on later runs unless explicitly requested.
- No paid API/provider calls, provider or voice selection/approval, credentials, learner data, answer keys, curriculum publication, migration, production configuration, merge or deployment changed.
- Physical Android device/emulator acceptance remains outstanding. CI Android bundle export is packaging validation only. Educator review, especially Kerala Malayalam examples, remains required before any beginner curriculum publication.

### Single next step
- Continue the learner-to-Gabroo vertical slice by reviewing the approved-lesson speaking-focus handoff and its learner-visible coaching behavior for target-language correctness and lesson scoping; add a focused regression fix only if a concrete defect is found. Keep educator review, physical Android acceptance, merge and deployment as release gates.


## Night automation continuation — 2026-12-14 (active lesson focus isolation)

- Re-inspected PR #215 and the active branch. Branch head: `6e70b15fcdf48a12c470ee732d287b40ad7292db`; PR #215 base: `c59f71a09e55026221245662844a566c2e1e8784`. PR #215 remains open, draft, unmerged and undeployed; no review submissions or inline review threads were found.
- Verified the previous head `de24e2202ca98b8bba82fbc11baf7d1acf4d6613`: push workflow `49128603858` and PR workflow `49128608496` both passed.
- Found a concrete role-play focus scoping defect: the conversation API retrieves up to three relevant approved lessons, while the provider was deriving speaking focus from every excerpt. That could allow a phrase from a related lesson to become the learner's speaking objective, and could attach a lesson objective to a role-play with no selected lesson.
- Added the server-validated conversation `current_lesson_id` to the provider contract. Provider role-play focus is now derived only from the matching lesson ID; related excerpts remain reference material but cannot supply focus phrases. With no current lesson, no lesson-derived role-play focus is included. Added regression coverage for an unrelated lesson phrase and for role-play without a current lesson.
- Commits: API conversation contract `b4f4f75095c5656d0ba94ee2fb5512cf471eea03`; provider scope `6b53cb814558ffb7dba134b14358f8cf0fc37acb`; existing provider fixture updates `13a5d741b61bad2779c3ff7cc440fe7c8ad0e691`; added regression cases `6e70b15fcdf48a12c470ee732d287b40ad7292db`.
- Exact-head push workflow `49322604150` and PR workflow `49322618498` for `6e70b15fcdf48a12c470ee732d287b40ad7292db` were in progress at the time of this note. No CI pass is claimed for this head until both complete and the API/mobile jobs are inspected.
- Repository review also found open PR #242, “Keep Gabroo role-play focus tied to the selected lesson”, based on PR #240. PR #242 head `20c289d0b8089e6a529cec7f52af07143e6cc17f` has already passed its own exact-head push workflow `49248906908` and PR workflow `49248917016`. It overlaps the selected-lesson focus area and contains a broader series of conversation/mobile guards. Do not create another PR or stack unrelated changes; reconcile this branch's focused fix with that existing PR chain before any merge. No PR was merged or closed.
- No curriculum content was edited or published; no learner data, answer keys, credentials, provider/voice selection, paid API calls, migration, production configuration, merge or deployment changed.
- Physical Android acceptance and educator review (especially Kerala Malayalam examples) remain release gates.

### Single next step
- Verify exact-head CI for `6e70b15fcdf48a12c470ee732d287b40ad7292db`, then reconcile the overlapping selected-lesson focus implementation with open PR #242 before further edits. Preserve device acceptance, educator review, merge and deployment gates.


### CI failure analysis and correction — 2026-12-14

- Exact-head push workflow `49322604150` and PR workflow `49322618498` for `6e70b15fcdf48a12c470ee732d287b40ad7292db` both failed in API typecheck. Mobile jobs passed. The logs identified four provider-test calls that had not supplied the newly required `currentLessonId` field; no runtime test failure was reported before typecheck stopped.
- Added explicit `currentLessonId:null` to unrelated/no-current-lesson provider fixtures and `currentLessonId:"lesson-1"` to the forged-but-selected lesson fixture. The common reverse-direction test fixture carries the selected lesson ID and overrides it to null for the no-selected-lesson case.
- Correction commit: `e450dee3966eaea9e53b6570970abe3ac35de7bd`. Exact-head CI for this correction must be checked before declaring the fix validated.
- Existing PR #242 overlap remains noted above; no new PR, merge or deployment was created.

### Single next step
- Verify push and PR workflows for `e450dee3966eaea9e53b6570970abe3ac35de7bd`; inspect any remaining API failures and reconcile with PR #242 before further code changes.


## Automation continuation — 2026-12-19 (role-play focus regression test correction)

- Rechecked the existing Gabroo speaking-focus branch and PR #215. The prior exact code head recorded in PR #215 was `f9363e71ce2a64678c460e260f56997e40b205a1`; its recorded push and pull-request CI runs both passed. The later follow-up commit `e450dee3966eaea9e53b6570970abe3ac35de7bd` had failing API tests in both triggers while mobile passed.
- Inspected both failed API job logs. The only failing test was `keeps role-play focus guidance scoped to role-play with a matching target-language focus`: it asserted that an unrelated lesson's Malayalam example must not appear anywhere in the provider prompt. That assertion was too broad for PR #215's intended multi-excerpt context, where unrelated approved excerpts may remain reference material while their `roleplayFocus` must be empty.
- Corrected the test to parse the learner-facing curriculum JSON projection and assert that the selected lesson retains its expected Malayalam focus phrase while the unrelated weather lesson has an empty `roleplayFocus`. No production code or learner data changed.
- Test correction commit: `e526b93b57e98a4b3ce6e5ec5fdb27e0524dd196` on `feature/gabroo-approved-lesson-focus-data`. Push CI run `50483477685` was queued at this handover update; a pull-request run was not yet visible. Do not mark this exact head green until both relevant workflow triggers and API/mobile jobs are inspected.
- Reconciled the related selected-lesson isolation work: existing draft PR #242 on `fix/gabroo-roleplay-single-lesson-focus` contains the stronger role-play-only selected-lesson projection and ordinary-history route recovery. Exact head `20c289d0b8089e6a529cec7f52af07143e6cc17f` has successful push run `49248906908` and pull-request run `49248917016`; API and mobile passed in both. Keep PR #215 and PR #242 unmerged; do not duplicate or stack another implementation of the same isolation behavior.
- No provider or voice selected, no paid calls, production database access, curriculum publication, merge or deployment occurred. Physical Android acceptance and qualified Kerala Malayalam/English/pedagogy review remain release gates.

### Single next implementation step
- Verify push and pull-request CI for exact head `e526b93b57e98a4b3ce6e5ec5fdb27e0524dd196`. If green, keep the test-only clarification on PR #215 and continue with the existing PR #242 selected-lesson Android acceptance checklist; do not infer device acceptance from Expo bundle CI.



## Automation continuation — 2026-12-19 (exact-head CI and release-gate refresh)

### Repository and branch state
- Rechecked the existing Gabenglish PR stack; no new project or replacement branch was created.
- PR #215 remains open, draft and unmerged. Its current head is `ca35921083e93b1ea8169a507ee744963a204c65` on `feature/gabroo-approved-lesson-focus-data`, based on `feature/gabroo-stage1-lesson-focus-default`.
- PR #216 remains open, draft and unmerged. Its current head remains `880b829de1d76ecc1739e0a39e05a25baca91c88` on `feature/stage1-listening-script-review`; GitHub reports it is not mergeable. Do not force a merge or retarget it without reviewing its stack dependencies.
- PR #242 remains open, draft and unmerged. Its selected-lesson isolation work remains separate from PR #215; do not duplicate it.

### Exact-head CI
- PR #215 branch-tip commit `ca35921083e93b1ea8169a507ee744963a204c65` passed push workflow #10004 (run ID `50483506873`) and pull-request workflow #10005 (run ID `50483511724`). API and mobile jobs completed successfully in both runs.
- The earlier code-only correction `e526b93b57e98a4b3ce6e5ec5fdb27e0524dd196` also passed push run `50483477685` and pull-request run `50483482329`; both API and mobile jobs passed. The test now checks the selected lesson's role-play focus field rather than incorrectly forbidding unrelated approved reference text from appearing anywhere in the prompt.
- PR #216 head `880b829de1d76ecc1739e0a39e05a25baca91c88` passed push workflow #8157 (run ID `49606277880`) and the subsequent push workflow #8253 (run ID `49983093832`); API and mobile jobs passed in both. This is CI evidence only, not human review or staging acceptance.
- PR #242's previously recorded exact-head push and pull-request workflows passed on `20c289d0b8089e6a529cec7f52af07143e6cc17f`; its Android acceptance checklist remains Not run.

### Release and environment gates
- No physical Android device acceptance was performed. Expo Android bundle export is not device acceptance.
- No disposable Stage 1 review database was provisioned and no staging connection was used. Issue #219 remains open; the runbook requires a dedicated disposable database and explicit operator evidence.
- The 33-script review register remains pending; no human editorial sign-offs were fabricated. Kerala Malayalam fluency, English-language and learning-design review remain required before curriculum publication.
- Private audio storage is still unconfigured. No vendor was selected, no bucket or credentials were created, no paid API/provider calls were made, and no audio was recorded or published.
- No PR was merged, no migration was applied to production, and no deployment or curriculum publication occurred.

### Next implementation step
- Continue from the existing Stage 1 curriculum/review stack: perform source-level consistency checks across the learner-facing lesson, listening script and independent-practice materials; add focused automated validation only where a concrete mismatch is found. Keep the physical Android, human editorial, isolated staging, storage-provider, merge and deployment gates explicit.


### Stage 1 source-pack consistency audit — 2026-12-19
- Read the Malayalam-to-English Stage 1 starter pack, listening-script pack and all ten draft enrichment batches directly from the branch.
- Structural cross-reference check: 32 base Stage 1 lesson IDs; 33 listening audio-script assets; 45 enrichment entries across ten batches.
- All 45 enrichment entries reference an existing Stage 1 lesson; all 33 listening assets reference an existing Stage 1 lesson. No orphan lesson IDs were found in this cross-reference pass.
- Several lessons appear in more than one enrichment batch. This is not currently a validator error: duplicate enrichment IDs are rejected within an individual batch, while the batches remain separate authoring-only drafts. Do not merge or select a preferred enrichment version automatically. Before schema integration, curriculum owners must decide whether repeated entries are alternative revisions, complementary practice variants, or need consolidation.
- All enrichment batches remain draft-only with import blocked pending editorial approval and schema integration. This audit is structural only; it is not Malayalam proofreading, English pedagogy approval, or publication approval.
- No source curriculum JSON was modified.


### Enrichment overlap audit utility — 2026-12-19
- Added `scripts/stage-one-enrichment-audit.mjs`, a deterministic read-only summarizer of repeated lesson IDs across authoring-only enrichment batches.
- Added `scripts/audit-stage-one-enrichment.mjs` and the root command `pnpm audit:stage1-enrichment` to print a machine-readable JSON report.
- Added unit coverage in `scripts/stage-one-enrichment-audit.test.mjs`; included it in `pnpm test:review-validation`.
- The report never merges, overwrites, imports, or chooses a preferred entry. Every repeated lesson is explicitly labelled `editorial_decision_required`.
- Live source-pack audit: 10 batches, 45 entries, 32 unique lesson IDs, 13 lesson IDs repeated across two batches each; no same-batch duplicate was found in the inspected data.
- CI execution for the new utility has not yet been observed on the current branch tip. Do not claim the tests are green until the exact-head API workflow reports success.


## Automation continuation — 2026-12-19 (current-turn vocabulary feedback boundary)

- Re-inspected repository branches, recent commits, open PRs and review state. The newest open PR is #360, “Anchor Gabroo vocabulary feedback to the current learner turn”, branch `fix/gabroo-vocabulary-evaluation-current-turn`, exact head `0016137b169be84779b603c94191b9a2764d8e8e`, base `feature/gabroo-approved-lesson-focus-data` at `12ac6ec4a1caf09bcfac35921e768f20cd9cc78e`. PR remains open, draft, unmerged and mergeable; no submitted reviews or inline review threads.
- Verified exact-head push workflow `50486991479` and pull-request workflow `50487014685`; both completed successfully. API and mobile jobs passed in both workflows.
- Reviewed the API handoff and provider prompt. The API passes the exact parsed current learner message independently from bounded conversation history, and supplies only server-detected eligible vocabulary item IDs and matched terms. The provider contract explicitly excludes older learner turns and assistant text as evaluation evidence, limits evaluation to the latest complete sentence in the current message containing the matched term, labels the message as untrusted data, and preserves normal conversational output when structured JSON is unavailable. Existing regression test uses conflicting older-turn context and checks exact current-message inclusion and JSON structured output.
- Reviewed answer-key boundary: provider curriculum is re-projected to learner-facing fields; hidden answer keys and educator-only fields are excluded. This PR does not persist learner transcripts, assign proficiency/mastery or assessment scores, publish curriculum, or alter learner progress.
- No additional defect was established in this pass; avoid speculative changes. No provider was selected or paid request made by this automation; CI uses test fixtures only.
- No branch merge, production deployment, migration, curriculum publication or learner-data change occurred. Physical Android acceptance and educator review (especially Kerala Malayalam examples) remain outstanding release gates.

### Single next implementation step
- Continue the learner-facing vocabulary transfer flow by inspecting API-side structured feedback validation and its mobile rendering contract for malformed, missing, or mismatched item references; add a focused regression only if a concrete gap is found. Keep answer-key secrecy, educator review and physical-device acceptance gates intact.


## Automation continuation — 2026-12-20 (isolate malformed vocabulary feedback entries)

- Re-inspected repository metadata, latest commits, open PRs, branch inventory and PR review state. Repository default branch is `main`; branch inventory endpoint returned 100 entries (pagination not exhausted). The most recently updated open PR is #360, `fix/gabroo-vocabulary-evaluation-current-turn`, base `feature/gabroo-approved-lesson-focus-data`, exact current head `ffeb0ad5d5dd60474ce530c3883726e26ffffe30`; PR is open, draft, unmerged and mergeable at inspection. The previous handover entry contained stale head `0016137b...`; the live PR head above supersedes it.
- Verified exact-head push workflow 50505630316 and pull-request workflow 50505634696. Both completed successfully: API and mobile jobs passed; mobile typecheck, unit tests and Android bundle export passed. This verifies the current pre-change head only.
- Followed the prior next-step instruction and inspected API validation plus the learner-facing mobile feedback contract. Found a concrete robustness issue: the API parsed the entire model feedback array as one Zod schema, so one malformed or extra-key item caused all otherwise valid feedback entries to be discarded. Since feedback is optional, allow-list-linked coaching, this unnecessarily lost valid feedback for other eligible words.
- Changed validation to parse each entry independently while retaining the hard 25-entry array bound, strict object shape, UUID requirement, dimension enum, 500-character feedback limit, eligible-ID allow-list and first-valid-entry-wins duplicate handling. Non-arrays and oversized arrays still fail closed to an empty result. No raw model item is persisted unless it passes all checks.
- Added regression coverage proving one malformed entry does not erase a separate valid eligible entry; retained malformed-field, overlong feedback, invented-ID, duplicate, non-array and oversized-array cases.
- Mobile rendering continues to display only persisted, server-validated latest feedback and labels it AI-generated and not independently verified. No mobile behavior or learner data changed.
- Provider remains unselected/provider-independent; no paid requests, voice approval, curriculum edits/publication, database migration, merge or deployment occurred.
- Exact-head CI for the new commit must be checked after push; do not infer results from the successful parent workflows.

### Single next implementation step
- Verify exact-head API and mobile CI, then add a route-level regression proving malformed vocabulary feedback is safely omitted while the normal Gabroo reply and conversation transaction still complete. Keep feedback linked only to current-message eligible vocabulary IDs.


## Automation continuation — 2026-12-20 (route-level vocabulary feedback follow-through)

- Re-inspected the live PR and branch after the prior handover. PR #360 remains open, draft, unmerged and mergeable. Exact branch/PR head is now `75a1059548ac87d6b9014d80fea9fdf23acd7c0b` (supersedes the prior `ffeb0ad...` documentation head). Base remains `feature/gabroo-approved-lesson-focus-data` at `12ac6ec4a1caf09bcfac35921e768f20cd9cc78e`. Default branch `main` remains `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`; branch listing returned its first 100 entries and was not fully paginated. Open PR search returned the current top 30 recently updated PRs, with #360 newest in that result; review and inline-comment endpoints for #360 returned no entries.
- Verified exact-head push workflow `50581220531` and pull-request workflow `50581222580` for `75a1059548ac87d6b9014d80fea9fdf23acd7c0b`; both completed successfully. API and mobile jobs passed in both workflows. Earlier parent-head CI is not being used as substitute evidence.
- Re-read the API route handoff, provider prompt, per-entry vocabulary validation and the current mobile/API test inventory. Confirmed the route passes `parsedBody.data.message` as the explicit vocabulary evaluation sentence, while allow-listed vocabulary IDs are produced by server-side matching. Validator isolates malformed entries, rejects arrays above 25 entries, enforces strict item shape and bounds, filters IDs through the eligible allow-list, and keeps the first valid record per ID.
- Attempted to locate a dedicated conversation-route test module in `apps/api/src`; no such file is present in that directory. The existing `app.test.ts` did not expose an obvious vocabulary-conversation route fixture by the searched route/provider identifiers. Avoided adding a guessed route test or altering broad integration scaffolding without understanding its auth, database and provider mocks. No production code change was made in this pass.
- The prior validation change remains covered by unit tests and provider-contract tests on the passing exact head. The specific additional route-level regression requested in the prior handover remains unimplemented; it needs a focused test harness that injects the conversation route with a controlled provider and transactional database mock. This is a test coverage gap, not a confirmed runtime defect.
- No provider or voice selected, no paid calls, no curriculum edits/publication, no learner-data mutation, migration, merge or deployment occurred. Physical Android acceptance and educator review (especially Kerala Malayalam examples) remain outstanding.

### Single next implementation step
- Build or identify a minimal injectable conversation-route test harness and add one route-level regression: a malformed vocabulary feedback entry must be omitted while a valid Gabroo reply still commits and returns successfully; assert no unvalidated feedback is persisted and no unrelated vocabulary ID is accepted. Keep this test on PR #360's existing branch and verify both CI triggers against the resulting exact head.


## Automation continuation — 2026-12-21 (exact-head verification and route-test assessment)

- Re-inspected repository metadata, branch inventory (first 100 entries; pagination not exhausted), recent commits, latest-updated open PRs, PR #360 and its review timeline. Default branch is `main`, latest main commit `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`. PR #360 remains open, draft, unmerged and mergeable; branch `fix/gabroo-vocabulary-evaluation-current-turn`, exact head `8047099ac91f49dad8a6e6a2e8d8d1aecada0ee3`, base `feature/gabroo-approved-lesson-focus-data` at `12ac6ec4a1caf09bcfac35921e768f20cd9cc78e`. No submitted reviews or comments were returned for #360. The open-PR listing returned its first 100 entries, so older open PRs were not exhaustively enumerated.
- Verified exact-head push run `50643984288` and pull-request run `50643989972` for `8047099ac91f49dad8a6e6a2e8d8d1aecada0ee3`; both completed successfully. API and mobile jobs passed in both. Mobile typecheck, unit tests and Expo Android bundle export passed. This is bundle smoke-test evidence, not physical-device acceptance.
- Re-read the current API route and provider boundary. The route validates model feedback against server-detected sentence-attempt vocabulary IDs before inserting any feedback, and inserts it in the same transaction as the user/assistant messages, usage records, receipt consumption, turn count and idempotency completion. Invalid entries are filtered by `validateVocabularyFeedback`; they cannot independently authorize an item ID. The provider's ordinary reply is extracted separately from the optional structured feedback field.
- Inspected the repository test tree: there is no dedicated `gabroo-conversations.test.ts` module. Existing provider and validator unit tests cover prompt isolation and malformed feedback filtering, but there is no isolated route-level test harness in the current source tree. A route integration test would need explicit Fastify/auth/subscription/PostgreSQL transaction fixtures; no safe minimal harness was identified in this pass. Avoided inventing a broad mock that could give false assurance. This remains a test coverage gap, not a confirmed route defect.
- No production code change was justified after inspection: the route already calls the allow-list validator before persistence and wraps message plus feedback writes in one transaction. Existing exact-head CI is green. Do not duplicate existing unit coverage or change transaction logic speculatively.
- No provider/voice selected, paid request made, curriculum changed or published, learner data accessed, migration applied, PR merged or production deployment performed. Physical Android acceptance and educator approvals (especially Kerala Malayalam examples) remain outstanding.

### Single next implementation step
- Add a focused route integration test using the repository's existing Fastify test conventions and a disposable PostgreSQL transaction fixture (not a hand-written SQL mock): supply a normal provider reply with one malformed and one valid vocabulary evaluation, assert the reply and learner/assistant messages commit, only the eligible valid feedback row is stored, and retry/idempotency does not duplicate it. If no reusable test fixture exists, first extract a narrow injectable route dependency seam without changing runtime behavior.

## Automation continuation — 2026-12-21 (current exact-head and review-gate verification)

- Re-inspected the repository's latest-updated open PRs, branch inventory, recent commit search, PR metadata and review timelines. Default branch remains `main` at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`. The branch search returned the first 100 matches and was not paginated to exhaustion; the open-PR search returned its most recently updated results. The two most relevant active review/teaching PRs are #360 and #359; both remain open, draft and unmerged.
- PR #360, `fix/gabroo-vocabulary-evaluation-current-turn`, base `feature/gabroo-approved-lesson-focus-data` at `12ac6ec4a1caf09bcfac35921e768f20cd9cc78e`, is currently at exact head `0d8f4c3108ff60c71ad0cbcc2eaaed6cd49cd965` (supersedes prior handover head `8047099...`). PR metadata reports mergeable. Its review timeline contains one author verification comment and no submitted review or inline review threads. Exact-head push run `50728056457` and pull-request run `50728060356` both completed successfully; API and mobile jobs passed in both workflows. This validates the code head, not any subsequent documentation commit.
- PR #359, `Add reviewer decision recording for speaking alignment findings`, is currently at exact head `5b76622377f1b13494fdf36d70e45fc3b33027e1`, based on `5f32df82d8ae765695e2b0f9da6a22b165534bcb`; PR remains open, draft and mergeable. Exact-head push run `50813473878` and pull-request run `50813483499` both completed successfully (API and mobile jobs). Its latest change adds an isolated temporary-register integration test for the three-role sign-off lifecycle: first/second approvals remain pending, third approval marks the finding approved and increments the approved count, and resetting a reviewer to pending re-blocks it and decrements the count. The test uses a temporary directory and does not record real reviewer decisions. No submitted review or inline thread was found.
- PR #358 remains open/draft at head `d610e7a109c96b877a8a392b8c1706ba2117687a`; its recorded PR workflow #10179 passed API/mobile jobs. It adds a runtime publication gate that fails closed while any speaking-alignment finding lacks all three named, timezone-qualified reviewer sign-offs. No real reviewer approvals have been entered and no lesson has been published.
- Reconfirmed PR #360's current-turn boundary and existing validation: provider receives the exact parsed current learner message separately from conversation history; server-side matched vocabulary IDs remain the allow-list; malformed individual feedback entries are discarded while valid eligible entries survive; oversized arrays, invalid dimensions, strict-shape violations, excessive feedback and unlinked IDs are rejected. The normal reply is separate from optional structured feedback, and persistence remains transactionally grouped with conversation writes.
- The previously identified route-level regression harness gap remains: the current API source has no dedicated conversation-route test module, and no clearly reusable disposable PostgreSQL/Fastify conversation fixture was identified by this repository search. No new production code change was made because route validation and transaction boundaries already appear correct; a hand-written SQL mock would provide weak assurance. The next test should reuse the repository's actual disposable PostgreSQL integration conventions or first extract a narrow dependency seam without changing runtime behavior.
- No provider or voice was selected, no paid API request was made, no learner data was modified, no curriculum was edited or published, and no migration, merge or production deployment occurred. Physical Android acceptance and educator review (especially Kerala Malayalam examples) remain outstanding.

### Single next implementation step
- Inspect the existing API PostgreSQL integration-test setup and transaction helpers in detail, then add a focused route-level test for malformed-plus-valid vocabulary feedback with normal reply persistence and idempotent retry. If no reusable fixture supports this route, extract only the smallest injectable dependency seam needed for that test; keep the runtime path unchanged and verify both CI triggers on the resulting exact head.

 
## Automation continuation — 2026-12-22 (fresh repository verification and PostgreSQL harness discovery)

- Freshly inspected repository metadata, the first 100 branches, the 20 most recently updated open PRs, recent default-branch commits and recent Actions runs. Default branch is `main`, latest default-branch commit remains `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281` (2026-12-07). Branch pagination was not exhausted; the open-PR view below is the 20 most recently updated entries, not a complete inventory.
- PR #360 remains open, draft, unmerged and mergeable. Branch `fix/gabroo-vocabulary-evaluation-current-turn`; exact head `c1bda0c039f45305d5b97b79b07f31b052a3ec65`; base `feature/gabroo-approved-lesson-focus-data` at `12ac6ec4a1caf09bcfac35921e768f20cd9cc78e`. PR #359 remains open/draft at `5b76622377f1b13494fdf36d70e45fc3b33027e1`; #358 remains open/draft at `d610e7a109c96b877a8a392b8c1706ba2117687a`. The latest 20 PRs are predominantly draft work. PR #360 review submissions and inline review threads are empty; its PR metadata includes one author verification comment, not a submitted review.
- Verified exact-head push run `50834242480` and pull-request run `50834251155` for `c1bda0c039f45305d5b97b79b07f31b052a3ec65`. Both completed successfully. API and mobile jobs passed in both workflows; API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests and Android bundle export completed. This is not physical Android acceptance.
- Re-inspected `apps/api/src/gabroo-conversations.ts`, `vocabulary-feedback.ts`, and the provider boundary. The current learner message is passed separately to the provider. Server-detected vocabulary usage candidates and sentence-attempt matches determine the eligible ID allow-list. Feedback validation rejects malformed entries and unlinked IDs before persistence. Valid feedback is inserted with the learner and assistant messages inside the same PostgreSQL transaction; request idempotency stores and replays the completed response.
- Corrected a mistaken assumption in earlier handovers: a reusable real PostgreSQL/Fastify route integration harness does exist in `apps/api/src/learning.postgres.integration.test.ts`. It creates an isolated disposable database, applies migrations, seeds a learner/session/subscription and injects the app with a controlled `GabrooConversationProvider`. That file already exercises Gabroo conversation routes and captures provider inputs. The earlier statement that no suitable fixture had been identified is superseded.
- Inspected the existing harness and route persistence code. A focused test can be added to that integration suite by controlling the provider's optional `vocabularyEvaluations`, inserting learner-owned vocabulary rows, sending a message that matches one eligible term, and asserting that only the eligible well-formed feedback row commits alongside the two messages. Replaying the same request ID should return the stored response without creating a second turn or duplicate feedback. The integration test is gated by `GABENGLISH_RUN_POSTGRES_INTEGRATION_TESTS=true` and `DATABASE_URL`; CI config must be checked to confirm the disposable PostgreSQL suite actually runs.
- No code or database change was made in this pass. The proposed test edit was not safely applied; do not treat it as implemented. No provider or voice selected, no paid calls, no curriculum publication, no merge or production deployment. Educator review (especially Kerala Malayalam examples) and physical Android acceptance remain release gates.

### Single next implementation step
- Extend the existing `learning.postgres.integration.test.ts` provider fixture with a controlled optional feedback response and add the PostgreSQL-backed malformed-plus-valid vocabulary feedback persistence/idempotent-replay regression. Verify CI's PostgreSQL integration environment is enabled, run the API integration suite, and verify both push and pull-request workflows against the resulting exact PR head.


## Automation continuation — 2026-12-22 (latest-sentence evidence regression)

- Fresh repository inspection confirms default branch `main` remains at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`; repository push activity is current through 2026-12-22. Branch inventory returned the first 100 entries and was not fully paginated. The current relevant PR is #361, **Use the latest matching sentence for vocabulary practice evidence**, branch `fix/gabroo-vocabulary-latest-evidence-sentence`, based on PR #360 branch `fix/gabroo-vocabulary-evaluation-current-turn` at base SHA `97540fff347ab3ecfc08977e9d95cc2267a5d3c9`.
- PR #361 exact head: `4258be954faef4787ac34cc4b2e0d3dfa60a7b73`. It is open, draft, unmerged and mergeable. No submitted reviews or inline review comments were returned.
- PR #361 changes `detectVocabularyUsage` to classify a saved term using the latest sentence containing that term, rather than selecting the longest qualifying segment. This prevents an earlier long sentence from making a later short question/mention appear to be an assessable sentence attempt. Sentence length remains a coaching trigger only; it does not determine correctness, mastery or proficiency.
- Added regressions for (a) a long earlier use followed by a short latest mention, which must classify as `mention`, and (b) a latest sentence with enough context, which remains a `sentence_attempt`. The initial test commit `03b80fb299b5003e578ce31043dfb6b2df5b5b5a` failed because the expected token/context counts were incorrect; commit `4258be954faef4787ac34cc4b2e0d3dfa60a7b73` corrected the expectations. The implementation commit is `5ec7b840b3f1329e55bb5215660e8ff4b156efbe`.
- Exact-head CI for `4258be954faef4787ac34cc4b2e0d3dfa60a7b73`: push run `51080186072` and pull-request run `51080200847` both completed successfully; API and mobile jobs passed in both. Earlier failing push/PR runs `51080104951` and `51080147471` targeted the superseded test commit `03b80fb299b5003e578ce31043dfb6b2df5b5b5a`, not the current head.
- PR #360 remains open, draft and unmerged at `97540fff347ab3ecfc08977e9d95cc2267a5d3c9`, based on `feature/gabroo-approved-lesson-focus-data`. PR #361 intentionally builds on #360; do not merge either automatically. PR #361 has no review submissions or inline threads. The current open-PR listing surfaced #361 as the newest relevant PR; branch pagination was not exhausted.
- Re-inspected the PostgreSQL/Fastify integration harness and the Gabroo conversation route. The existing disposable database fixture is in `apps/api/src/learning.postgres.integration.test.ts`; it seeds a learner and subscription, injects a controlled provider, and already exercises conversation routes. The route validates optional vocabulary feedback against server-detected sentence-attempt IDs and writes valid feedback in the same transaction as the learner/assistant messages and idempotency response. This remains a worthwhile integration-test gap; no route-level vocabulary-feedback persistence test was added in this run.
- No provider or voice was selected, no paid provider call was made, no learner data was changed, no curriculum was published, and no PR was merged or production deployment performed. Physical Android acceptance and educator review (especially Kerala Malayalam examples) remain outstanding.

### Single next implementation step
- Extend the existing disposable PostgreSQL/Fastify integration test with controlled provider vocabulary evaluations: one malformed entry, one valid eligible entry and one otherwise well-formed but ineligible ID. Assert that the ordinary Gabroo reply and two conversation messages persist, only the valid eligible feedback row is stored, and replaying the same request ID returns the stored response without duplicating the turn or feedback. Confirm the CI workflow enables the disposable PostgreSQL integration suite, then verify both CI triggers against the resulting exact PR head.


## Automation continuation — 2026-12-22 (vocabulary feedback persistence regression)

- Added a PostgreSQL/Fastify integration regression to `apps/api/src/learning.postgres.integration.test.ts` using the existing disposable database harness and controlled Gabroo provider.
- The test seeds one eligible vocabulary item and one ineligible item. The provider fixture returns a malformed evaluation for the eligible item, a valid evaluation for that same item, and a structurally valid evaluation for the ineligible item.
- The assertions require the API to pass only the sentence-detected eligible item and exact current learner sentence to the provider; persist the ordinary learner/assistant turn; discard malformed and ineligible feedback; persist exactly one eligible feedback row; and record the sentence-use event.
- The test then replays the same request ID and asserts the stored response is returned, the provider is not called again, and message count, turn count, request reservation count and feedback count remain unchanged.
- CI workflow inspection confirms the API job provisions PostgreSQL 16 and sets `GABENGLISH_RUN_POSTGRES_INTEGRATION_TESTS=true` with `DATABASE_URL`, so this integration suite is enabled on both push and pull-request workflows.
- Implementation commit: `f54c290bd2d27aa8204aba182c668ebc6d5a0bb9`. CI must be checked against the exact head before calling this verified.
- No production data was touched, no paid provider was called, no curriculum was approved or published, and no merge or deployment was performed.

### Single next implementation step

- Run exact-head API integration tests and both push/pull-request CI workflows. Fix only failures demonstrated by those runs; keep PR #361 draft and unmerged pending review.


## Automation continuation — 2026-12-23 (isolated vocabulary fixture and CI verification)

- The first PostgreSQL integration run exposed a fixture collision: the existing integration learner already had the pair `santhosham → happiness`. This was test-data reuse, not a product-path failure.
- Updated the new test to generate unique Malayalam source placeholders and unique English target terms per run, then assert the exact generated term is detected in the learner sentence. The SQL insert was corrected to supply all five vocabulary columns explicitly.
- Final branch head: `24f8ec884e5d4c6825fe577574f382d4c67aa0f4`.
- Exact-head push workflow `51155338903`: API and mobile jobs both completed successfully.
- Exact-head pull-request workflow `51155352768`: API and mobile jobs both completed successfully. The API job ran the PostgreSQL integration suite with PostgreSQL 16 enabled.
- The prior failure on `90a3124ebd569f12cc64bb78199bace193009a34` was solely the duplicate vocabulary fixture; it is superseded by the unique-term fixture on the verified head.
- PR #361 remains draft, open, unmerged and mergeable. No deployment, lesson approval, or publication occurred.

### Single next implementation step

- Move from persistence reliability to learner-facing evaluation quality: inspect the current provider prompt and feedback contract, then add narrowly scoped cases that distinguish meaning mismatch, grammatical error, and grammatical-but-unnatural wording. Keep evaluation anchored to the exact current learner sentence and eligible vocabulary IDs; do not let this coaching feedback alter proficiency or mastery state.


## Automation continuation — 2026-12-23 (per-word transfer coaching regression correction)

- Fresh GitHub inspection: default branch remains `main`; latest relevant PR is #365, **Tailor Gabroo vocabulary transfer coaching per word history**, branch `fix/gabroo-independent-vocabulary-transfer-coaching`, based on `fix/gabroo-latest-sentence-phrase-whitespace` at `3e683d14b9cfc07047ca6ac982525ed5d74e27d3`. PR #365 remains open, draft, unmerged and mergeable. No submitted reviews or inline review threads were returned.
- PR #365 code head before this run was `f9093b2fc9c0ad7915ca72c34d6100f586dcc3b5`. Exact-head push run `51263807984` and pull-request run `51263811402` both failed in API tests; mobile passed in both. The API failure was one stale expectation in `apps/api/src/vocabulary-usage.test.ts`: the exposure-only coaching group now intentionally invites a sentence in a “different personal or everyday context”, while the older test still expected “familiar context”. Test summary: 371 passed, 1 failed. API typecheck and all earlier curriculum/editorial checks passed. The PostgreSQL service initialized; no PostgreSQL integration failure was implicated.
- Corrected only the stale test assertion to match the current exposure-only coaching contract. This preserves the distinction between exposure without sentence attempts and prior sentence practice; it does not alter runtime coaching behavior. Commit: `1d21168882c688f00778b57e96b592b838efde28`.
- Exact-head CI for the corrected commit is pending and must be checked independently for both push and pull-request events before claiming success. The prior failing runs apply to `f9093b2fc9c0ad7915ca72c34d6100f586dcc3b5`, not the corrected commit.
- No provider/voice was selected, no paid API call was made, no learner data or curriculum was changed, and no merge or deployment occurred. Educator review (especially Kerala Malayalam examples) and physical Android acceptance remain release gates.

### Single next implementation step

- Verify API and mobile CI for exact head `1d21168882c688f00778b57e96b592b838efde28`; if any job fails, inspect its job log and fix only the demonstrated issue before continuing the learner-to-Gabroo coaching slice.


## Automation continuation — 2026-12-24 (respond to current sentence before scheduling another transfer prompt)

- Fresh repository inspection confirmed main remains the default branch at 49f20dfb9e981cbfc9239d26a5d2f6fa2f597281. Branch search returned 100 matches with a continuation cursor; open-PR search returned the 30 most recently updated PRs. PR #365 is the newest relevant vocabulary-coaching change, open/draft/unmerged/mergeable on fix/gabroo-independent-vocabulary-transfer-coaching; exact reported head before this update was 8bbd2f0395e3209608989bb7ba5d7f5094d4d56d. No submitted reviews or inline review threads were returned.
- Exact-head CI on 8bbd2f0395e3209608989bb7ba5d7f5094d4d56d: push run 51369980855 and pull-request run 51369991439 both completed successfully. This is the verified pre-change baseline.
- Found a coaching conflict: when a previously practised word appeared in a sufficiently long sentence in the current learner message, history grouping could still tell Gabroo to invite a new sentence, rather than respond to the sentence already supplied.
- Updated the cross-conversation coaching path to separate current sentence attempts from short mentions. Existing per-word history tiers now apply to mentions; a current sentence attempt gets a direct instruction to evaluate that actual sentence for meaning fit, grammar and naturalness, offer at most one useful correction, and not request another sentence first. Added a regression for a repeatedly practised word used in a current sentence.
- No provider calls, paid services, curriculum publication, answer-key changes, learner-data writes, merge or deployment were performed. Physical Android acceptance and educator approvals (especially Kerala Malayalam) remain outstanding. Exact commit SHAs, local test results and exact-head push/PR CI outcomes must be recorded after updates.

### Single next implementation step

- Verify both CI workflows against the resulting exact PR #365 head; if green, proceed to physical Android acceptance rather than extending coaching heuristics without observed defects.


### Verification update — 2026-12-24

- Source implementation commit: 9b4b233c857d6f036cb4347d0cfe6cd473503c92.
- Regression test commit: b40ee8ee1c14418e7dab0f22a7f158a138dfb603.
- Handover commit: 67f8a4fb1245e910bb2380f7c48d5e13cfb7478d; this is the PR #365 head confirmed by a fresh PR metadata lookup.
- Fetched the source, test and handover back from that exact head. Confirmed the current-attempt guard, regression test and handover entry are present.
- Exact-head push and pull-request workflow lookups for 67f8a4fb1245e910bb2380f7c48d5e13cfb7478d returned no runs at the time of inspection. No local test runner was available through the repository connector in this run. CI and tests for this new head remain unverified; the successful runs 51369980855 and 51369991439 apply only to the pre-change head 8bbd2f0395e3209608989bb7ba5d7f5094d4d56d.
- PR #365 remains open, draft and unmerged. Mergeability is currently reported false after the update; inspect again after GitHub recalculates it. No review submissions were present at the preceding inspection.

### Single next implementation step

- Obtain exact-head push and pull-request CI for 67f8a4fb1245e910bb2380f7c48d5e13cfb7478d and fix any demonstrated failure; then move to physical Android acceptance if green.


## Automation continuation — 2026-12-24 night (mixed vocabulary signal isolation)

- Fresh repository inspection: default branch `main` remains at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`. The repository branch search returned 100 branch names with a continuation cursor (partial inventory); the updated-time PR search returned the 30 most recently updated open PRs. PR #365 remains open and draft on `fix/gabroo-independent-vocabulary-transfer-coaching`; no submitted reviews or inline review threads were returned. Other current open work includes PRs #364, #363, #362, #361, #360, #359, #335 and older stacks; no merge or deployment was performed.
- Verified prior PR #365 branch head `8bbd2f0395e3209608989bb7ba5d7f5094d4d56d`: push run `51369950946` and pull-request run `51369966022` both completed successfully. Both API and mobile jobs passed, including API typecheck/tests, contracts typecheck/tests, curriculum/editorial validations, mobile typecheck/unit tests and Android bundle export. Earlier corrected code commit `1d21168882c688f00778b57e96b592b838efde28` also has successful push run `51369950946` and PR run `51369966022` as returned by exact-SHA workflow lookup; these run IDs are associated with the prior branch checkpoint and should not be reused as evidence for the new test commit.
- Inspected the current implementation and tests. Per-word history is partitioned into current sentence attempts, repeated-transfer mentions, some-practice mentions and exposure-only mentions. A gap remained in mixed messages: one saved term can be a current sentence attempt while another term is a short mention, so the independent guidance branches need an explicit regression proving the sentence already supplied is evaluated and the other word receives only its own history-tier prompt.
- Added that regression to `apps/api/src/vocabulary-usage.test.ts`. It uses a current sentence attempt for “happiness” and a short meaning question for “look after”, with different prior histories; it asserts the first word is evaluated rather than prompted for another sentence and the second receives only its own lighter new-context coaching. Commit: `06e437ca103e02e6745e9417cc09ee70485b839d`.
- The new test commit has not yet been verified by CI in this run. The handover update that follows it is documentation-only; do not claim CI for either new commit until push and pull-request workflows are looked up against the exact resulting branch head. No local test execution was available through the GitHub connector. The test is therefore a committed regression, not a locally verified pass.
- No provider/voice selection, paid API call, curriculum publication, learner-data write, answer-key change, merge or production deployment occurred. Physical Android acceptance and educator approval (especially Kerala Malayalam examples) remain release gates.

### Single next implementation step

- Verify push and pull-request CI against the new exact PR #365 branch head containing commit `06e437ca103e02e6745e9417cc09ee70485b839d`; inspect any failed job and correct only a demonstrated defect. If green, prioritize physical Android acceptance rather than adding further coaching heuristics without observed learner/device evidence.


## Automation continuation — 2026-12-25 (correct mixed-signal fixture exposed by CI)

- Fresh repository inspection: default branch `main` remains at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`. Branch search returned 100 branches and a continuation cursor (partial inventory). Updated-time open-PR search returned 30 PRs. PR #365 remains open, draft and unmerged; current head before this correction was `04a2134f3ab08b2daac1eb4e72d0874060969ec0`, base `3e683d14b9cfc07047ca6ac982525ed5d74e27d3`, mergeable true. No submitted reviews were returned.
- Exact-head CI for `04a2134f3ab08b2daac1eb4e72d0874060969ec0` failed in both push run `51616002014` and pull-request run `51616012901`: API tests failed (372 passed, 2 failed); mobile jobs passed. The failures were both in the new mixed-signal vocabulary test. The fixture used “I feel happiness when I help my family every day. What does look after mean?” but the phrase “look after” was still in a sentence context? CI showed the matcher classified it as a sentence attempt, not the expected mention. Corrected the fixture by isolating the second phrase as a short question in its own sentence, so the test actually exercises mixed sentence-attempt/mention signals. No production logic was changed to satisfy the test.
- Test correction commit is recorded immediately after this update. The previous failing runs remain failures for the prior exact head; new push and pull-request CI must be checked against the resulting exact branch head. No local runner was available through the connector, so no local test pass is claimed.
- No provider or voice selected, no paid calls, curriculum publication, learner-data changes, answer-key changes, merge or deployment. Educator approvals and physical Android acceptance remain outstanding.

### Single next implementation step

- Verify push and pull-request CI against the corrected PR #365 head; inspect and fix any remaining demonstrated failure, then move to physical Android acceptance if green.


### Fixture threshold correction — 2026-12-25

- The first fixture edit preserved the five-token question “What does look after mean?”, which still meets the existing sentence-attempt threshold (5 total tokens, 3 context tokens). This was not a valid short-mention fixture. Replaced it with “Look after?” (2 tokens), leaving the “happiness” sentence intact. This isolates one sentence attempt and one mention without changing the heuristic or production logic.
- Corrected test commit: 2fc81b0c63d964410c7cd4059dcd30c2aab5b2b4. The prior handover update commit is 3bcceb6336a13f020e8f605ec968ec7060fc1fc5. Exact-head CI is still required; no local test result is claimed.


### Final checkpoint — 2026-12-25

- Final PR #365 head after test and handover commits: `29b48720ee5bf98888ba53478482994dc4d58670`; test correction commit `2fc81b0c63d964410c7cd4059dcd30c2aab5b2b4`; final handover commit `29b48720ee5bf98888ba53478482994dc4d58670`.
- PR #365 remains open, draft, unmerged and currently mergeable; no submitted reviews. Exact-head push and pull-request workflow lookups for `29b48720ee5bf98888ba53478482994dc4d58670` returned no runs at the time of this checkpoint. CI remains unverified.
- Single next step: check both exact-head workflow events for `29b48720ee5bf98888ba53478482994dc4d58670`; if green, proceed to physical Android learner-flow acceptance rather than add more unobserved coaching heuristics.


### Handover self-reference correction — 2026-12-25

- The preceding checkpoint commit was followed by this handover-only commit; the current branch tip is now `7ce6e99e18f52161475eaf663af293f540717fe0`. This is the exact PR #365 head to use for subsequent CI checks. Both push and pull-request workflow lookups still return no runs for this SHA. PR remains open/draft/unmerged; GitHub currently reports mergeable=false (recheck after recalculation; do not merge).

## Automation continuation — 2026-12-25 night (mixed-signal regression CI failure)

- Fresh repository inspection: default branch `main` remains at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`. Branch search returned 100 branch names and a continuation cursor, so the branch inventory is partial. Updated-time open-PR search surfaced PR #365 and other recent drafts; PR #365 remains open/draft/unmerged on `fix/gabroo-independent-vocabulary-transfer-coaching`. No submitted reviews or inline review threads were returned for #365.
- The current PR branch head at inspection was `7ce6e99e18f52161475eaf663af293f540717fe0`. Exact-head push run `51725499907` and pull-request run `51725504488` both completed with failure. In both, mobile passed (typecheck, unit tests and Android bundle export); API typecheck and curriculum/editorial checks passed, but API tests failed at `apps/api/src/vocabulary-usage.test.ts:204`: “keeps a current sentence attempt separate from another word's cross-conversation transfer prompt” expected two coaching guidance entries but received one (373 passed, 1 failed). Contracts checks were skipped after the API test failure.
- Inspected the failing assertion, its fixture and `buildVocabularyUsageCoaching`. The fixture now correctly produces a sentence attempt for “happiness” and a short mention for “look after”; the test's match-kind assertion passes. The implementation appears to push separate guidance for current sentence attempts and some-practice mentions, so the observed one-entry result is inconsistent with the fetched source. Do not weaken the assertion or change production behavior speculatively. The failure is confirmed, but its cause is not yet resolved.
- No local test runner was available through the GitHub connector. No code change was made in this run because the test/source contradiction needs a deterministic reproduction. No provider or voice was selected, no paid call, curriculum publication, learner-data/answer-key change, merge or production deployment occurred.
- Public market check on 2026-12-25: Gabfest's Google Play listing was updated 17 Dec 2026 and advertises real-life AI voice/text conversations, multilingual support including Malayalam and progress tracking; Gabby's App Store listing advertises level-adaptive conversation, gentle corrections, pronunciation feedback and spaced repetition. These are public positioning claims, not independently validated product-quality evidence. The useful product direction remains integrated, level-aware practice and review rather than chat-only novelty.

### Single next implementation step

- Reproduce the exact `buildVocabularyUsageCoaching` mixed-signal test in a local/API test environment and inspect the actual returned guidance strings and runtime source revision; resolve why the second cross-conversation guidance entry is absent, then commit the smallest justified code or fixture correction and verify both CI events against the resulting exact PR head.


## Automation continuation — 2026-12-26 (resolve stale vocabulary coaching expectation)

- Fresh repository inspection: `main` remains at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`. The latest updated open PRs include #365 (vocabulary transfer coaching), #364 (latest-sentence/phrase whitespace), #363 (phrase whitespace), #362 (phrase matching), #361 (PostgreSQL vocabulary-feedback persistence), #360 (current-turn feedback), #359 (reviewer recorder), #358 (speaking-alignment gates), #335 (revision scheduling), and #215 (approved-lesson speaking focus). PR #365 remains open/draft/unmerged; review submissions and inline review threads are empty. Branch search returned 100 names with a continuation cursor (partial inventory).
- Exact head inspected before this correction: `7ce6e99e18f52161475eaf663af293f540717fe0`. Push run `51725499907` and pull-request run `51725504488` both failed in API tests; mobile passed in both. Job logs show 373 API tests passed and one failed: the older test “keeps transfer challenge levels separate for different saved words” expected separate history-tier prompts even though both words were used in current sentence attempts. The newer behavior deliberately prioritizes responding to every current sentence attempt; history tiers apply to mentions, not to sentences already supplied. The mixed-signal regression that tests one sentence attempt plus one short mention passed in the same runs.
- Corrected the stale test contract, not production behavior: renamed the case to state that current sentence attempts take precedence, asserted both matches are sentence attempts, and asserted one combined current-sentence evaluation instruction names both terms without issuing a new transfer prompt. Test update commit: `aec23fefb1fc7472b3076bc3046c9d2fa4233b5d`.
- Exact-head CI for the resulting branch head must be checked for both `push` and `pull_request` events. No local test runner was available through the GitHub connector; no local pass is claimed. The two prior failures apply only to `7ce6e99e18f52161475eaf663af293f540717fe0`.
- No provider/voice selection, paid API call, curriculum publication, learner data or answer-key change, merge, or production deployment occurred. Physical Android acceptance and educator approvals (especially Kerala Malayalam examples) remain release gates.

### Single next implementation step

- Verify both GitHub Actions workflows against the exact new PR #365 head after the handover update. If API and mobile CI pass, proceed to physical Android acceptance of the complete learner-to-Gabroo lesson/speaking/recovery journey rather than adding further unobserved vocabulary heuristics.


## Automation continuation — 2026-12-26 night (stale mixed-signal expectation resolved)

- Fresh connected GitHub inspection confirms the repository default branch is `main`; the default-branch SHA is still `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`. The first branch-search page returned 100 branches and a continuation cursor, so the branch inventory is partial. The updated-time open-PR search returned the 30 most recently updated PRs. PR #365 is open, draft, unmerged and mergeable; branch `fix/gabroo-independent-vocabulary-transfer-coaching`, base `fix/gabroo-latest-sentence-phrase-whitespace` at `3e683d14b9cfc07047ca6ac982525ed5d74e27d3`, exact head `6bde7e3887da5acbeb164f435cdc5e24c99c153d`. No submitted reviews or inline review threads were returned. PR #364, #363, #362, #361, #360, #359 and #358 also remain open/draft/unmerged in the current recent-PR inventory.
- The earlier failure on `7ce6e99e18f52161475eaf663af293f540717fe0` was traced to an outdated test expectation: it expected separate history-tier prompts for two terms even though both terms appeared in current sentence attempts. Current sentence attempts are intentionally grouped for direct evaluation; cross-conversation history tiers apply to mentions, not to sentences the learner has already supplied. The correction is test-contract-only in commit `aec23fefb1fc7472b3076bc3046c9d2fa4233b5d`; the implementation was not weakened.
- A subsequent CI failure on an intermediate head showed the existing some-practice coaching contract also requires the instruction not to restart a basic introduction automatically. That instruction was restored in `da15bb01b8a28041eb4bb804156f647f63a1640f`, preserving independent per-word grouping.
- Latest exact PR #365 head `6bde7e3887da5acbeb164f435cdc5e24c99c153d` is a handover-only commit, and both workflow events now pass on that exact SHA: push run `51897126442` (API and mobile jobs succeeded) and pull-request run `51897130125` (API and mobile jobs succeeded). API job steps included curriculum/editorial validation, API typecheck/tests, and contracts typecheck/tests. Mobile job steps included typecheck, unit tests and Android bundle export. This verifies CI and packaging, not physical Android acceptance.
- Re-fetched `apps/api/src/vocabulary-usage.test.ts` and `apps/api/src/vocabulary-usage.ts` from the current PR branch. The current test contract distinguishes (a) a current sentence attempt from (b) a different word's short mention with prior sentence practice, and expects independent guidance. The implementation has separate current-sentence and mention/history groups. The stale assertion was revised to reflect the actual policy: when all matched terms are current sentence attempts, one combined current-sentence evaluation instruction names both terms and does not ask for another sentence. The mixed sentence-attempt/mention regression remains present. CI on the current exact head is green; no local test execution is claimed.
- PR #365 remains draft and unmerged. No learner data, answer keys, curriculum publication status or production state was changed. No AI provider or voice was selected; no paid provider call was made. Educator approval (especially Kerala Malayalam examples) and physical Android acceptance remain release gates.
- Public lookup on 2026-12-26 surfaced recent language-learning repository/product patterns emphasizing short speaking practice, contextual feedback and spaced review. Treat public product descriptions as positioning only, not validated learning outcomes; no product architecture change was made from these claims.

### Single next implementation step

- Move to physical Android acceptance of the existing learner-to-Gabroo journey (lesson handoff, consent, recording/transcript review, send, response, cancellation/recovery and revision return). Capture reproducible device findings before changing UI or runtime code; CI Android bundle export alone is not device acceptance. If no Android device/runtime is available to the automation, record the missing device evidence and continue with a safe source-level review of the same flow without claiming acceptance.

## Automation continuation — 2026-12-27 (role-play language-direction checkpoint)

- Fresh connected GitHub inspection: default branch `main` remains at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`. Recent commit search shows no newer default-branch commits. Branch search returned 100 entries and a continuation cursor; inventory is partial. The updated-time open-PR search surfaced PRs #372, #371, #370, #369, #368, #367 and #366 as the newest work, all open drafts. PR #371 is “Match Gabroo role-play language guidance to learning direction”; PR #372 adds the five-stage direction matrix. Both have zero submitted reviews and zero inline review threads. PR #368 reports exact-head CI runs 51998536764 (push) and 51998542742 (pull request) passing API and mobile; physical Android lifecycle QA remains outstanding.
- Inspected the PR #371 code branch `fix/gabroo-roleplay-directional-language-guidance`: `apps/api/src/gabroo-teaching-policy.ts` now applies Stage 1 role-play support guidance conditionally by learning direction. Malayalam-speaking English learners receive Malayalam support and beginner English target guidance; English-speaking Malayalam learners receive English support and Malayalam-script target guidance. Shared role-play turn-taking and correction constraints remain separate. PR #372 tests direction isolation, later-stage non-leakage, and authoritative learning-direction normalization across stages 1–5.
- Re-read this durable handover on the PR #371 branch. It contains older checkpoints and still points at PR #365 as the next item; this checkpoint supersedes that next-step pointer. The current GitHub connector search surface did not expose live PR head/base SHAs, so no unverified branch SHA is asserted here. The handover file is maintained on the active PR #371 branch, not on `main`.
- No new runtime code was changed in this run: the current highest-priority runtime correction and its test coverage are already represented by PR #371 and #372. A further code change without a reproduced defect would risk unnecessary stacked work. The next meaningful acceptance work is the actual Android learner flow, especially background/return during transcription upload and the role-play language-direction experience. The automation environment has no attached Android device/emulator; CI bundle export is not physical acceptance.
- No provider/voice was selected, no paid API call was made, no curriculum was published, and no learner data, answer keys, merge or production deployment was changed. Stage 1 remains blocked on English educator, fluent Kerala Malayalam editor and learning-design approval.

### Single next implementation step

- Run the existing learner-to-Gabroo flow on an Android device/emulator and capture evidence for both learning directions, Stage 1 role-play prompts, transcript review, upload interruption/return and retry. Fix only a reproduced device defect with a focused regression on the existing relevant PR branch; do not add another stacked PR merely to extend policy coverage.


## Automation continuation — 2026-12-27 (lesson-linked speaking direction)

- Fresh repository inspection: `main` remains at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`. Open-PR search surfaced PR #373 as the newest change, alongside #372 and #371. Branch search returned 100 entries with a continuation cursor, so the branch inventory is partial. PR #373 is a draft, open and mergeable, with no submitted reviews or inline review threads at inspection time.
- Inspected PR #373, “Match lesson-linked speaking prompts to learning direction” (`fix/gabroo-lesson-speaking-direction`, exact code head `c5543a91016db2f1cc0893c880f6cfe482deadc6`). It fixes a real policy mismatch: lesson-linked topic practice previously always asked in Malayalam and expected English, even for learners acquiring Malayalam. The implementation now derives the practice prompt from the normalized learning direction: ml→en uses Malayalam prompt support and English learner response; en→ml uses English prompt support and Malayalam-script learner response. The focused regression protects the en→ml path while preserving the existing ml→en contract and the rule that this conversation does not mark lesson progress complete.
- Exact-head CI for PR #373 was queried for both push and pull_request events. At inspection both workflow runs were still `in_progress` (push run 52104848873; pull-request run 52104862963). Do not claim this head passed until both complete successfully against the same SHA. PR #372's exact-head pull-request run 51999557072 is completed successfully. PR #371 and #372 remain unreviewed in the current review listing.
- Source-level review of PR #368's transcription capture guard confirms it blocks new capture when consent, recognition, microphone permission, operation, recording ownership, or upload state is not ready. Its async abort/re-entry behavior still requires real Android lifecycle evidence; no device/emulator is attached to this automation environment. No device acceptance is claimed.
- This run did not add another runtime change: PR #373 already addresses the newly identified lesson-linked speaking-direction defect with a focused regression, and additional speculative edits would create unnecessary stacked work. The next action is to wait for exact-head CI on #373, then continue physical Android acceptance of the learner-to-Gabroo flow for both learning directions (consent, capture, transcript review, send, interruption/return/retry and lesson return).
- No paid provider calls, provider/voice selection, curriculum publication, learner data or answer-key changes, PR merge, or production deployment occurred. Stage 1 remains gated on educator, fluent Kerala Malayalam editorial and learning-design approval.

### Single next implementation step

- Verify both PR #373 workflow runs against the exact final head SHA. If green, retain the draft pending review and move to real Android device/emulator acceptance; if red, inspect failing jobs and fix only the demonstrated defect.


## Automation continuation — 2026-12-27 (bidirectional lesson-speaking stage matrix)

- Re-inspected repository state and PR #373. The prior implementation commit `e4f4dadbf93944478f53e1284210bc9e1b1ea102` passed both push and pull-request CI runs (#52104985850 and #52104991943), including API checks and mobile typecheck/unit tests/Expo Android production-bundle smoke test. The subsequent test-only commit `30f261ffadba1b91c6f94a6bb908e425bd225d34` added English-to-Malayalam topic-practice checks across stages 1–5 plus unspecified stage; its CI was observed in progress at inspection.
- Source review confirmed `buildGabrooTeachingPolicy` treats `learningDirection` as authoritative over a stale target-language override. Lesson-linked topic-practice guidance is direction-derived only when lesson context exists and no focused exercise is active; it preserves the guard that conversation practice does not mark lesson progress complete.
- Added a complementary test-only matrix on the same PR branch for Malayalam-to-English topic practice across stages 1–5 plus unspecified stage, including a stale Malayalam target-language override. It asserts Malayalam prompt support, English learner responses, correct normalized target language, and absence of the opposite-direction prompt. Commit: `74129483d1945c9dcbc5e9cc1c9d35d198853f55`. No runtime behavior changed in this iteration.
- At the time of this handover update, the latest commit's workflow runs were not yet returned by the commit-workflow lookup; do not claim this latest test commit passed until CI is verified against exact head `74129483d1945c9dcbc5e9cc1c9d35d198853f55`. PR #373 remains draft, unmerged, and awaiting human review. No submitted reviews or inline threads were present at last review lookup.
- Re-inspected PR #368 transcription lifecycle source and its capture-readiness guard. The guard checks conversation, consent, recognition availability, microphone permission, active operation, recording ownership and upload-in-flight state. Existing source handles abort/re-entry guards, but actual background/foreground and microphone behavior still needs a physical Android device/emulator; none is attached to this automation session. CI Android bundle generation is not device acceptance.
- No paid provider/API call, provider/voice selection, curriculum publication, learner-data or answer-key change, merge, or production deployment occurred. Stage 1 remains blocked on educator review, fluent Kerala Malayalam editorial review and learning-design approval.
 
### Single next implementation step

- Verify API and mobile CI for exact head `74129483d1945c9dcbc5e9cc1c9d35d198853f55`. If green, request human review and move to physical Android acceptance for both language directions; if red, fix only the demonstrated failing assertion or code defect. Do not merge or deploy without explicit authorization.


## Verification follow-up — 2026-12-27

- Rechecked workflow job details for commit `30f261ffadba1b91c6f94a6bb908e425bd225d34`: both API and mobile jobs completed successfully in push run #52105513387 and pull-request run #52105519981. API curriculum/editorial validation, API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests and Expo Android bundle smoke test all passed.
- The complementary test matrix for Malayalam-to-English across stages 1–5 plus unspecified stage was added afterward in commit `74129483d1945c9dcbc5e9cc1c9d35d198853f55`. The GitHub Actions lookup returned no workflow runs for that exact commit at this check, so this new test is not yet CI-verified. The current PR head `3f0abb9422e036cbc5af6c3f13aa0311aee75dcb` is the documentation-only handover commit on top of it. Do not describe the latest complete branch head as fully CI-green.
- PR #373 description was corrected to distinguish the successful earlier exact-head runs from the subsequently added test-only commit awaiting CI. PR #373 remains draft/open/unmerged; no human reviews or inline threads were found.
- No new runtime change was made in this follow-up. The next work remains to obtain CI evidence for the latest test commit, then physical Android lifecycle acceptance. No physical-device evidence is available in this environment.


## Automation continuation — 2026-12-27 (target-language voice transcription)

- Fresh repository inspection: PR #373 remains open/draft/unmerged, head branch `fix/gabroo-lesson-speaking-direction`, based on `fix/gabroo-roleplay-directional-language-guidance`. No human reviews or inline review threads were present. Branch listing returned 100 entries with a continuation cursor and is therefore partial.
- Identified a concrete learner-flow defect in the mobile voice path: `reviewAndTranscribe` always sent `language: "ml-en"` to speech recognition, regardless of the learner's configured learning direction. This used mixed-language recognition even when the learner was specifically practising one target language.
- Implemented a provider-independent direction helper, `getGabrooRecognitionLanguage`: Malayalam acquisition (`en_to_ml`) selects `ml-IN`; English acquisition (`ml_to_en`) selects `en-IN`. Updated the Gabroo recording-review upload to pass this selected language. This aligns with the shared recognition contract, which explicitly supports both `ml-IN` and `en-IN`; no provider selection or paid API call was made.
- Added focused mobile unit tests for both direction mappings. Commits: helper `ce61f856134edad097eb5a70fd9b0a500b37ee6e`; tests `9e1a6342c43488c359f82ee0e2793b1927c9ef78`; screen integration `8675c18341aeb9246b7c4aa4033d982c06952b72`. Latest PR head at handover: `8675c18341aeb9246b7c4aa4033d982c06952b72`.
- CI lookup for this latest exact head returned no workflow runs yet. Earlier CI for commit `30f261ffadba1b91c6f94a6bb908e425bd225d34` passed API and mobile jobs in both push run #52105513387 and pull-request run #52105519981, but that does not verify the newer voice-language changes or the subsequently added opposite-direction stage test. Do not claim latest-head CI passed until exact-head jobs finish.
- Physical Android testing remains outstanding for both directions, including microphone permission, consent, transcript language, transcript review/edit, upload interruption and retry. Android bundle smoke tests do not replace device acceptance.
- No learner data, curriculum, scores, progress, answer keys, publication, provider/voice selection, merge, or production deployment was changed. Stage 1 still requires educator, fluent Kerala Malayalam editorial and learning-design approval.

### Single next implementation step

- Verify API and mobile CI on exact PR head `8675c18341aeb9246b7c4aa4033d982c06952b72`. If green, proceed to physical Android acceptance for target-language recognition in both learning directions; if red, fix only the demonstrated failure.


## Verification follow-up — 2026-12-27 (target-language recognition CI)

- Rechecked the exact current PR #373 head `bc332091b31a8a4a63c57d74aece2c165dc26d98`. Both exact-head workflows completed successfully: push run [#52105863877](https://github.com/madhavanvivek/gabenglish/actions/runs/52105863877) and pull-request run [#52105870380](https://github.com/madhavanvivek/gabenglish/actions/runs/52105870380).
- Both runs passed API and mobile jobs. API included curriculum/review validation, API typecheck/tests and contracts typecheck/tests. Mobile included typecheck, unit tests and Expo Android production-bundle smoke test.
- The passing exact-head CI verifies the target-language recognition helper and Gabroo screen integration in the current branch. It does not verify physical microphone behavior, device lifecycle, real speech recognition quality or actual transcript language on Android.
- Updated PR #373 description with exact-head CI evidence. PR remains draft, open and unmerged. No deployment or curriculum publication.
- Next action remains real Android acceptance for both directions (microphone permission, consent, capture, transcript review/edit, send, interruption/return/retry and lesson return). If no device is available in this automation environment, request device evidence rather than claiming acceptance.


## CI verification and transport coverage — 2026-12-27

- Exact PR head `bc332091b31a8a4a63c57d74aece2c165dc26d98` completed successfully in both workflow events: push run #52105863877 and pull-request run #52105870380. Both API and mobile jobs passed. This verifies the direction-aware recognition helper and screen integration present at that SHA.
- Added an additional mobile API transport regression on the same branch: `apps/mobile/src/auth-api.test.ts` now checks that both `ml-IN` and `en-IN` are preserved in the recognition upload's `x-gabroo-language` header. Commit: `075f28549cdca97ea37d304359fa10da9c7fb68f`.
- The transport-test commit is newer than the successful workflow runs and is not yet CI-verified. Do not describe the latest branch head as green until exact-head CI completes.
- No runtime behavior changed in this follow-up; it strengthens coverage around the just-fixed voice path. No provider selection, paid call, curriculum publication, learner-data change, merge, or deployment occurred.
- Physical Android acceptance remains required for microphone permission, both target-language modes, transcript review/edit, cancellation, background/foreground and retry.

### Single next implementation step

- Verify API and mobile CI for exact current head after the transport test commit. If green, keep PR #373 draft awaiting human review and arrange Android device acceptance; if red, fix only the failing check.


## Exact-head CI confirmation — 2026-12-27

- Latest PR #373 head `80b5b2ad3e2a99e07ca961fd1369eca94206990b` is now verified by both GitHub Actions events: push run #52106148351 and pull-request run #52106155625. Both API and mobile jobs completed successfully.
- This exact head includes the new transport tests in `apps/mobile/src/auth-api.test.ts`, which assert that `ml-IN` and `en-IN` are passed through unchanged in the audio upload language header, along with the direction helper and Gabroo screen integration.
- The source-level review of recording, app-background interruption, upload cancellation, transcript review and explicit send was completed. No source defect was established from this review; avoid speculative lifecycle changes without device evidence.
- Physical Android acceptance remains outstanding. Required checks: microphone permission and explicit consent, capture and stop, correct recognition language for both learner directions, transcript review/edit before send, background interruption, cancellation and retry. CI's Android bundle export is not a substitute.
- PR #373 remains draft/open/unmerged. No provider/voice selection, paid API calls, curriculum publication, learner-data change, merge or production deployment occurred.

### Single next implementation step

- Obtain physical Android device/emulator acceptance evidence for the bidirectional voice flow. If device testing is unavailable, continue with independently testable learner-facing improvements without claiming device readiness; keep PR #373 draft until human review and acceptance gates are met.



## Exact-head CI confirmation — 2026-12-27 (lesson-linked speaking direction)

- Rechecked the current PR #373 head `7bb6a5ccda1a60bae869a6fe3302229fc81287d6`. Both GitHub Actions events completed successfully for this exact SHA: push run #52106322953 and pull-request run #52106327300.
- Both workflows completed successfully, with the API and mobile jobs passing. This verifies the lesson-linked topic-practice direction policy, its stage/direction regression matrix, target-language recognition selection, and audio-upload header tests at the current PR head.
- The mobile workflow's Expo Android production-bundle smoke test is CI evidence only; it does not replace physical Android microphone, permission, interruption, or recognition acceptance.
- PR #373 remains open, draft and unmerged. No submitted human reviews are present in the latest review listing.
- No curriculum publication, learner-data/progress write, paid provider call, provider/voice selection, merge or production deployment occurred.

### Next step

- Keep PR #373 draft pending human review and physical Android acceptance. Continue with an independently testable learner-facing improvement only when source inspection identifies a concrete gap; do not invent or publish Malayalam lesson content without fluent editorial and educator approval.



## Exact-head CI confirmation — 2026-12-27 (recognition provider forwarding)

- Current code head `770b7798a9e5d6315e8ae505af83cd55b2e404ba` adds a server-side regression proving the selected recognition locale is forwarded unchanged to the injected recognition provider for both `ml-IN` and `en-IN`.
- Exact-head push workflow [#52106597585](https://github.com/madhavanvivek/gabenglish/actions/runs/52106597585) and pull-request workflow [#52106603261](https://github.com/madhavanvivek/gabenglish/actions/runs/52106603261) both completed successfully. API and mobile jobs passed in both workflows.
- The recognition test uses an injected provider and does not call a paid external provider. Existing explicit-consent, audio metadata validation and learner transcript review boundaries remain in place.
- PR #373 remains open, draft and unmerged; no submitted human reviews were found. No curriculum publication, learner data/progress write, provider/voice selection, merge or production deployment occurred.
- Physical Android acceptance is still outstanding. CI's Expo Android bundle smoke test does not prove microphone permissions, actual speech quality, device lifecycle or transcription correctness.

### Next step

- Continue with a focused, testable learner-feedback improvement only when a concrete gap is identified in the teaching policy or its integration. Preserve attempt-first feedback, learner meaning, one useful correction at a time, and never expose exercise answer keys.


## Automation continuation — 2026-12-27 (exact-head verification and feedback-policy review)

- Verified exact PR #373 code head `770b7798a9e5d6315e8ae505af83cd55b2e404ba`: push workflow #52106597585 and pull-request workflow #52106603261 both completed successfully. API and mobile jobs passed in both events. The new API regression verifies that `ml-IN` and `en-IN` are forwarded unchanged to the injected recognition provider.
- Re-reviewed the current teaching-policy feedback branches for first attempts, verified correct/incorrect checks, progressive hints, revision attempts, educator-authored feedback categories, and recurring practice themes. The current safeguards preserve attempt-first coaching, avoid answer-key disclosure, distinguish checker-confirmed correctness from conversational feedback, and limit corrections. No reproducible policy defect was established in this source review; no speculative runtime change was made.
- Re-reviewed the voice recognition request path: explicit consent, authenticated learner and entitlement checks, supported MIME/language validation, per-learner quota, abort propagation, learner-owned open-conversation validation, transcript receipt creation, and review-before-send remain enforced in the inspected route/service flow.
- PR #373 remains draft/open/unmerged. Physical Android acceptance remains outstanding for both learning directions, including microphone permission, actual recognition language/quality, transcript review/edit, app interruption, cancellation and retry. CI bundle smoke tests do not substitute for device evidence.
- No external paid provider call, voice/provider activation, curriculum publication, learner data/progress write, merge, or production deployment occurred.

### Next step

- Keep PR #373 draft pending human review and physical Android acceptance. Continue with a new runtime change only when device evidence or a reproducible source/test defect identifies a concrete fix; retain the Stage 1 educator, fluent Kerala Malayalam editorial, and learning-design release gates.


## Exact-head CI confirmation — 2026-12-27 (server-side recognition direction enforcement)

- Current PR #373 code head `337554a8d36791d1f08472416072f6520cdcf2a8` passed both exact-head workflow events: push run [#52108490347](https://github.com/madhavanvivek/gabenglish/actions/runs/52108490347) and pull-request run [#52108492307](https://github.com/madhavanvivek/gabenglish/actions/runs/52108492307).
- Both runs completed successfully with both API and mobile jobs passing. API included curriculum seed/prerequisite validation, Stage 1 editorial-review register/audio gate validation, API typecheck/tests, and contracts typecheck/tests. Mobile included typecheck, unit tests, and Expo Android production-bundle smoke test.
- The new API regression verifies that when a conversation saved as `en_to_ml` receives an `en-IN` recognition locale, the route returns `RECOGNITION_LANGUAGE_MISMATCH` before provider invocation; the test asserts the provider spy remains at zero calls. The server derives the expected locale from the owned open conversation's saved learning direction (`ml_to_en` → `en-IN`; `en_to_ml` → `ml-IN`).
- This closes the client/server consistency gap without changing provider selection or making paid provider calls. Legacy no-conversation `ml-en` behavior remains for compatibility.
- PR #373 remains open, draft and unmerged. No human reviews or inline review threads were present at this check. No production deployment, curriculum publication, learner data/progress mutation, or answer-key change occurred.
- CI Android bundle export is not physical-device acceptance. Real Android testing remains required for microphone permission/consent, capture/stop, both recognition directions, transcript review/edit/send, app background interruption, cancellation/retry and lesson return. Stage 1 curriculum remains draft pending educator, fluent Kerala Malayalam editorial and learning-design approval.

### Next step

- Arrange real Android device/emulator acceptance for the bidirectional voice flow. Keep PR #373 draft until human review and device acceptance gates are met; do not merge or deploy without explicit authorization.


## Exact-head CI confirmation — 2026-12-27 (bidirectional mismatch and quota guard)

- Current PR #373 code head `15ef7f67c13eaf9efc90d215d87371df752c0940` passed exact-head push workflow [#52112515265](https://github.com/madhavanvivek/gabenglish/actions/runs/52112515265) and pull-request workflow [#52112520942](https://github.com/madhavanvivek/gabenglish/actions/runs/52112520942).
- Both workflow runs completed successfully. The API and mobile jobs passed in both events; the mobile workflow included typecheck, unit tests and the Expo Android production-bundle smoke test.
- The API regression now exercises both invalid combinations: an `en_to_ml` conversation receiving `en-IN`, and an `ml_to_en` conversation receiving `ml-IN`. Each must return `RECOGNITION_LANGUAGE_MISMATCH`, invoke no recognition provider, and avoid any write to `gabroo_recognition_rate_limits`. This protects learners from losing a recognition slot when the client submits a locale inconsistent with the saved conversation direction.
- The change is test-only beyond the already-reviewed server-side direction enforcement. No provider selection or paid provider call was introduced.
- PR #373 remains open and draft. At this checkpoint no human reviews or inline review threads were present. No curriculum publication, learner data/progress mutation, merge or production deployment occurred.
- CI's Expo Android bundle smoke test is not physical-device acceptance. Real Android testing is still required for both directions: permission and explicit consent, capture/stop, correct locale, transcript review/edit/send, background interruption, cancellation/retry and lesson return. Stage 1 remains draft pending educator, fluent Kerala Malayalam editorial and learning-design approval.

### Next step

- Obtain physical Android acceptance evidence for the bidirectional learner-to-Gabroo voice flow. Keep PR #373 draft until human review and device acceptance gates are satisfied; do not merge or deploy without explicit authorization.


## Android acceptance runbook added — 2026-12-27

- Added `docs/qa/GABROO_ANDROID_VOICE_ACCEPTANCE.md` on the active PR #373 branch. It is a step-by-step device acceptance checklist for both `ml_to_en` and `en_to_ml`, covering microphone permission vs explicit transcription consent, capture/stop, locale selection, transcript review-before-send, discard, app backgrounding, cancellation/retry, conversation switching, lesson return, and the no-lesson-progress-write boundary.
- The runbook requires a non-production environment, dedicated test learner accounts, and an approved sandbox/mock recognition provider. It explicitly prohibits production learner data, raw audio in evidence, and unapproved paid-provider usage.
- It includes a result record, redacted evidence guidance, defect reproduction template, and release-gate criteria. It does not claim that any physical test has been run.
- Runbook commit: `7d93ae84e6aabf6d0e7c25b8a24d53a6c343cce4`. Exact-head push workflow #52113006251 and pull-request workflow #52113012546 are in progress at the time of this update.
- Physical Android acceptance remains not run. PR #373 remains draft/open/unmerged; no merge, production deployment, curriculum publication, or paid provider activation occurred.

### Next step

- Use the new runbook on a physical Android device against the exact reviewed build and non-production sandbox/mock environment. Record both direction results and any reproducible defect before changing runtime code.


## Voice receipt race regression — 2026-12-27

- Freshly inspected PR #373 at head `c565463a38106bed46702d2db8450ea9c2d94d32`; its exact-head push and pull-request workflows both completed successfully (#52113345927 and #52113352748). No human reviews or inline review threads were present.
- The recognition route validates that the learner owns an open conversation before quota/provider use, then performs a second conditional `INSERT ... SELECT ... WHERE EXISTS` before issuing a receipt. That second check protects against a conversation being closed or otherwise becoming unavailable while recognition is in flight.
- Added a focused API regression in `apps/api/src/app.test.ts` for that race: the initial owned/open conversation lookup succeeds, the injected provider completes, but the conditional receipt insert returns no row as it would if the conversation closed in the meantime. The route must return `409 CONVERSATION_NOT_AVAILABLE`, omit a receipt, and never claim a usable voice session. The test uses an injected provider and makes no external/paid provider call.
- Regression commit: `48b1cbb03b9eb6c8d23869a5daf0e025814e0e4a`. Exact-head CI is pending; do not call it green until both push and pull-request events complete.
- No runtime behavior, curriculum, learner scores/progress, production data, provider selection, paid provider activation, merge or deployment was changed.
- Physical Android acceptance remains outstanding; use `docs/qa/GABROO_ANDROID_VOICE_ACCEPTANCE.md` on a non-production build with an approved sandbox/mock provider. PR #373 remains draft pending human review and Android acceptance.

### Next step

- Verify exact-head CI for the regression commit. If green, retain the regression and continue to require device evidence before declaring the voice flow release-ready.


## Automation continuation — 2026-12-27 night (voice receipt race-test fix verified)

- Re-inspected repository branches (first 100 returned with continuation cursor) and open PR search (up to 100 requested; results are sorted by update time). PR #373 is the active learner-to-Gabroo voice-direction slice; it remains open, draft, unmerged and mergeable, based on `fix/gabroo-roleplay-directional-language-guidance`.
- Exact current PR #373 head: `e004c77641e9e6989346d8815f8787874133d753` on `fix/gabroo-lesson-speaking-direction`. Submitted review list and inline review-thread list are both empty.
- The latest change corrects the race-test SQL mock ordering: the specific voice-receipt INSERT matcher must precede the generic conversation-table matcher, otherwise the latter incorrectly intercepts the INSERT...SELECT and returns the wrong fixture row. This is a test-double correction; the runtime race guard remains unchanged.
- Exact-head push workflow [#52113892291](https://github.com/madhavanvivek/gabenglish/actions/runs/52113892291) and pull-request workflow [#52113896074](https://github.com/madhavanvivek/gabenglish/actions/runs/52113896074) both completed successfully on the exact SHA above. Both API and mobile jobs passed in both events. API steps included curriculum/prerequisite and editorial/audio-gate validation, API typecheck/tests, and contracts typecheck/tests. Mobile steps included typecheck, unit tests and Expo Android production-bundle smoke export.
- The runbook `docs/qa/GABROO_ANDROID_VOICE_ACCEPTANCE.md` exists on this branch and still states physical Android acceptance is not run. Bundle export is not device acceptance.
- No provider was selected, no paid recognition call was made, no curriculum was published, and no learner data/progress or answer keys were changed. No merge or deployment occurred.

### Single next step

- Execute the documented bidirectional Android voice acceptance against a non-production environment and approved sandbox/mock recognizer; record redacted device evidence for permission/consent, capture, recognition locale, transcript review/edit/send, interruption/retry and lesson-return boundaries. Fix only reproducible defects in this existing PR branch.

## Automation continuation — 2026-12-28 (preserve complete role-play focus phrases)

- Repository checkpoint: default branch remains `main` at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`. The active bidirectional lesson-speaking work remains PR #373, open/draft/unmerged on `fix/gabroo-lesson-speaking-direction`, based on PR #371's `fix/gabroo-roleplay-directional-language-guidance` at base SHA `c6a1c6b3f0089f7b3b8de5f4a3a0b45bb14fd00c`. The branch inventory returned 100 entries and was not paginated to completion. The open-PR list returned the current first page; PR #373 is the latest-updated relevant speaking slice. No submitted review or inline review thread was present for #373.
- Exact PR #373 head before this change was `7ae88b98bc465e3fe25e2e14cb2c03654a19190a`. Its pull-request workflow #52130944322 completed successfully on that exact SHA; both API and mobile jobs passed. Mobile included typecheck, unit tests and Android bundle export. The export is not physical Android acceptance.
- Code inspection found `buildGabrooLessonRoleplayFocus` truncated target-language examples/vocabulary phrases at 240 Unicode code points. Although this avoided splitting UTF-16 surrogate pairs, it could still cut a word or sentence and send a misleading fragment to Gabroo. The safe behavior is to omit an overlong anchor and continue considering later complete anchors.
- Implementation commit: `6b54ca1d64a6bb81f6ad6d3dc5885aabe2191540` in `apps/api/src/gabroo-curriculum.ts`. Regression commit: `8b217e36f699567dd9aaa8ecd89a0a8c4a5f39cd` in `apps/api/src/gabroo-curriculum.test.ts`. The test proves an overlong Unicode phrase is omitted intact and a subsequent valid phrase remains eligible.
- No local test command was run in this automation environment. CI for the new code/test commits has not yet been verified; do not carry forward the parent SHA's successful workflow result. The exact current PR head will be the handover commit created immediately after this entry; inspect that SHA's push and pull-request runs before claiming success.
- No curriculum was authored or published, no answer keys or learner data were changed, no provider was selected, and no paid API call, merge or production deployment occurred. The existing physical Android voice acceptance runbook remains not run; use a non-production environment and approved sandbox/mock recognizer only.
 
### Single next step

- Verify exact-head API and mobile CI for the new PR #373 head. If both pass, proceed with the documented physical Android acceptance for both learning directions; fix only reproducible device defects on the existing branch.


## Automation continuation — 2026-12-28 (exact-head voice CI green)

- Rechecked PR #373 from GitHub rather than relying on the previous handover snapshot. It is open, draft, mergeable and unmerged; current head is `cb2138419ef6c00604952f8959217f6c50162c58` on `fix/gabroo-lesson-speaking-direction`.
- Exact-head push workflow [#52225026506](https://github.com/madhavanvivek/gabenglish/actions/runs/52225026506) completed successfully. API and mobile jobs both passed. API curriculum/prerequisite and editorial/audio-gate validations, API typecheck/tests, and contracts typecheck/tests passed. Mobile typecheck, unit tests and Expo Android production-bundle smoke export passed.
- Exact-head pull-request workflow [#52225032112](https://github.com/madhavanvivek/gabenglish/actions/runs/52225032112) also completed successfully with both API and mobile jobs green.
- Earlier runs #52113708465 and #52113710719 on the prior head failed the voice-receipt in-flight-close regression: the test expected 409 but received 200. Those results are superseded by the successful exact-current-head runs above; do not carry forward their failure as current CI status.
- PR #373 body was refreshed with the exact head, both green workflow links and remaining release gates. Submitted human reviews and inline review threads remain empty.
- The successful Android export is a CI smoke test, not physical-device acceptance. The bidirectional Android voice checklist remains not run and must be executed in non-production with a dedicated test learner and approved sandbox/mock recognizer.
- Stage 1 curriculum remains draft pending educator, fluent Kerala Malayalam editorial and learning-design approval. No provider selection/activation, paid provider call, curriculum publication, learner data/progress mutation, merge or production deployment occurred.

### Next step

- Obtain human review and complete the physical Android voice acceptance for both `ml_to_en` and `en_to_ml`; fix only reproducible device defects on this existing branch. Keep PR #373 draft until those gates are satisfied. Merge and production deployment still require separate explicit authorization.


## Automation continuation — 2026-12-28 (shared microphone mutual exclusion)

- Re-inspected PR #373 and the current voice capture implementation. Found a reproducible source-level race in the two microphone entry points: the optional local-only microphone test and speech-transcription capture both use Expo AV's shared audio/recording resources, but their readiness checks did not consistently include the other flow's in-progress asynchronous startup/stop operation.
- The transcription start guard now also blocks while the local microphone test's operation ref is active (in addition to existing recording ownership checks).
- Added a dedicated `canStartGabrooLocalMicrophoneTest` guard. It requires local consent and a ready voice session, and blocks while either local recording operation, transcription capture/stop, transcription review file, or transcription upload owns the shared resources.
- Added table-driven unit tests for each local-test precondition and cross-flow conflict, while retaining the existing transcription guard matrix.
- Runtime/test commits on the existing branch: guard helper and regression tests, followed by app integration commit `e438f4ba7729e47fb28c9108ddc1e9bd54966c4c`. No provider, API contract, curriculum, learner data or lesson progress behavior changed.
- Exact-code-head push workflow [#52243418850](https://github.com/madhavanvivek/gabenglish/actions/runs/52243418850) completed successfully. API and mobile jobs passed; mobile typecheck, unit tests and Android bundle smoke export passed; API typecheck/tests and contracts typecheck/tests passed.
- Exact-code-head pull-request workflow [#52243423473](https://github.com/madhavanvivek/gabenglish/actions/runs/52243423473) completed successfully with API and mobile jobs green.
- PR #373 remains open, draft and unmerged. Human review and physical Android acceptance are still outstanding; CI bundle export is not device acceptance.
- No paid provider calls, provider/voice selection, curriculum publication, learner data/progress mutation, merge or production deployment occurred. Stage 1 remains draft pending educator, fluent Kerala Malayalam editorial and learning-design approval.

### Next step

- Validate the mutual-exclusion fix on Android with the runbook, especially rapid alternation between local microphone test and transcription start, then background/foreground and retry. Fix only device-reproduced defects; keep PR #373 draft pending human review and device acceptance.

## Automation continuation — 2026-12-28 (microphone startup-interruption acceptance)

- Rechecked PR #373 from GitHub: it remains open, draft, mergeable and unmerged. Current branch was based on the last documented head 57313b72ef3a22d6f48a76210370075bb58f8692; no human reviews or inline review threads have been submitted.
- Exact code commit e438f4ba7729e47fb28c9108ddc1e9bd54966c4c has successful push and pull-request workflows (#52243418850 and #52243423473), with both API and mobile jobs green. The later handover commit is documentation-only.
- Re-reviewed the current local-test and transcription guards plus the microphone start/stop/background lifecycle. The new cross-flow guards are wired into both entry points. No additional source-code defect was established from static inspection; do not manufacture a code change without device evidence.
- Strengthened docs/qa/GABROO_ANDROID_VOICE_ACCEPTANCE.md with an explicit startup-interruption test: background immediately after tapping Start while audio-mode setup/native recording creation may still be pending; verify any late-created recording is unloaded/discarded and that returning does not resume it. Repeat and verify both capture modes can start cleanly afterward.
- Documentation commit: cb7dd0178f87cbd3d8b1301ec33a106ebc97cdb8. This changes only the Android QA runbook. The exact code head remains the previously CI-verified e438f4ba7729e47fb28c9108ddc1e9bd54966c4c; the documentation-only commit has no separate CI result unless one is observed.
- Physical Android acceptance is still outstanding. No curriculum publication, provider selection/activation, paid provider call, learner data/progress mutation, merge or deployment occurred.

### Next step

- Run the expanded physical Android checklist against a non-production build and approved sandbox/mock recognizer, paying particular attention to interruption during the asynchronous microphone-start window. Only make further runtime changes for reproducible failures.

## Automation continuation — 2026-12-28 (latest PR-head CI verified)

- Rechecked PR #373 directly: it remains open, draft, mergeable and unmerged on `fix/gabroo-lesson-speaking-direction`, based on `fix/gabroo-roleplay-directional-language-guidance`. Exact current head at this checkpoint: `55cb8d54748a05a42965cb9b8930b49849c1244e`.
- The latest commit `55cb8d5` changes only this handover document. Exact-head push workflow [#52243819096](https://github.com/madhavanvivek/gabenglish/actions/runs/52243819096) and pull-request workflow [#52243824684](https://github.com/madhavanvivek/gabenglish/actions/runs/52243824684) both completed successfully. API and mobile jobs passed in both runs.
- The current PR contains the direction-aware lesson-speaking and recognition changes, conversation ownership/close-race safeguards, microphone mutual-exclusion guards, regression tests, and the Android acceptance runbook. The verified CI includes API and mobile checks and Android bundle export; it is not physical-device acceptance.
- No further runtime defect is established by the latest source review. Avoid speculative code changes until a physical-device failure is reproducible.
- Physical Android acceptance remains not run. Human review remains outstanding. Stage 1 content remains draft pending educator, fluent Kerala Malayalam editorial and learning-design approval. No paid provider activation/calls, curriculum publication, learner progress mutation, merge or production deployment occurred.

### Next step

- Obtain redacted physical Android acceptance evidence for both `ml_to_en` and `en_to_ml` using a non-production build and approved sandbox/mock recognizer. Record failures with exact build SHA and reproduction steps; implement only verified defects. Keep PR #373 draft until human review and device gates pass; merge/deploy still require separate explicit authorization.


## Automation continuation — 2026-12-28 (screen-blur transcription cleanup)

- PR #373 advanced to code head `6828e1b3aab14b482a75b51d2602aa893624334d` with commit `fix(mobile): release transcription refs on screen blur`.
- The mobile cleanup now detaches the transcription recording, temporary URI and conversation association from screen-owned refs before asynchronous blur cleanup, then stops/unloads and deletes the temporary audio. A focused unit test verifies the detach operation clears all three refs immediately.
- Added explicit physical Android acceptance cases for navigation/blur during active recording, pending native recording startup, transcription stop/cleanup and upload. These complement the existing background/interruption cases; CI does not replace device evidence.
- Exact-head push workflow [#52244501547](https://github.com/madhavanvivek/gabenglish/actions/runs/52244501547) and pull-request workflow [#52244504425](https://github.com/madhavanvivek/gabenglish/actions/runs/52244504425) were still running at this checkpoint; do not treat this code head as green until both API and mobile jobs complete successfully.
- PR #373 remains draft, open and unmerged. Physical Android acceptance and human review remain outstanding. No merge, deployment, provider activation, curriculum publication or learner progress mutation occurred.

### Next step

- Finish exact-head CI verification, then run the updated non-production Android checklist on the same build SHA. Implement additional runtime fixes only for reproducible device failures.


## Automation continuation — 2026-12-28 (voice-cleanup CI completion)

- Rechecked code-bearing commit `6828e1b3aab14b482a75b51d2602aa893624334d`: push workflow [#52244501547](https://github.com/madhavanvivek/gabenglish/actions/runs/52244501547) and pull-request workflow [#52244504425](https://github.com/madhavanvivek/gabenglish/actions/runs/52244504425) both completed successfully; API and mobile jobs passed in each.
- The latest branch head remains documentation-only commit `f38909b02d881cdc4da0f8d7c856a4572786e2f1`, which adds the navigation/blur voice-cleanup cases to the Android acceptance runbook and records the code-head result. Its own push workflow [#52244631294](https://github.com/madhavanvivek/gabenglish/actions/runs/52244631294) and PR workflow [#52244633564](https://github.com/madhavanvivek/gabenglish/actions/runs/52244633564) were still running at this checkpoint; mobile jobs passed and API jobs were in progress.
- PR #373 has no submitted human reviews or review threads at this checkpoint. It remains draft/open/unmerged. Physical Android acceptance remains not run; no human sign-off, merge or production deployment is implied.
- No new source-code defect is established by static inspection beyond the already implemented resource detachment. Do not make speculative changes in the absence of device evidence.

### Next step

- Complete latest documentation-head CI verification. Then obtain redacted physical Android results against a non-production build for both learning directions, especially the newly added screen-blur and pending-start cases.


## Automation continuation — 2026-12-28 (screen-blur cleanup exact-head CI green)

- Rechecked PR #373 directly. It remains open, draft, mergeable and unmerged on `fix/gabroo-lesson-speaking-direction`; current head is `f38909b02d881cdc4da0f8d7c856a4572786e2f1`. No submitted human reviews or inline review threads were present.
- Runtime change is at `6828e1b3aab14b482a75b51d2602aa893624334d`: screen-blur cleanup detaches the transcription recording, temporary URI and conversation association before asynchronous native stop/unload and file deletion. A unit test verifies that all three screen-owned refs are immediately cleared while their former resources are returned for cleanup.
- Exact-head push workflow [#52244631294](https://github.com/madhavanvivek/gabenglish/actions/runs/52244631294) completed successfully; API and mobile jobs passed. Exact-head pull-request workflow [#52244633564](https://github.com/madhavanvivek/gabenglish/actions/runs/52244633564) also completed successfully; API and mobile jobs passed. Checks include API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests and Expo Android production-bundle smoke export.
- The Android bundle export is not physical-device acceptance. The expanded runbook includes navigation away during active capture, native startup, stop/cleanup and upload. Physical Android acceptance remains not run.
- Static review of transcription start/stop paths confirms pending native creation checks focus/conversation generation and discards late-created recordings; stop/cleanup rejects stale screen/conversation generations. No additional reproducible source defect was established in this review; no speculative runtime edit was made.
- No paid provider activation/call, curriculum publication, learner progress/data mutation, merge or production deployment occurred. Stage 1 content remains draft pending educator, fluent Kerala Malayalam editorial and learning-design approval.

### Next step

- Run the expanded bidirectional Android acceptance on a non-production build using an approved sandbox/mock recognizer. Record redacted evidence against the exact app SHA and fix only device-reproduced failures. Keep PR #373 draft until physical acceptance and human review pass; merge/deploy remain separate explicit decisions.


## Automation continuation — 2026-12-28 (late native recording-start cleanup)

- Static lifecycle review found a concrete edge case in `startTranscriptionCapture`: if the screen blurred or the app backgrounded while native `Audio.Recording.createAsync` was pending, the late-created recording was stopped and its file deleted, but the conversation ref could remain attached and the audio mode was not explicitly reset after that late-start cleanup.
- Fixed in code commit `1f64ee0144984aea84f4dc481d5e8de1e719ae1d`: clear the matching conversation ref, detach the recording status callback, stop/unload the late recording, delete its temporary URI, and restore non-recording audio mode before returning.
- This is a source-level lifecycle fix; it still requires exact-head CI and physical Android verification. No other audio/provider behavior changed.
- PR #373 remains draft/open/unmerged. No merge, deployment, paid provider activation, curriculum publication or learner progress mutation.

### Next step

- Verify push and PR CI on the exact fix commit. On Android, repeat the pending-native-start interruption case and confirm a fresh local mic test and transcription capture both work after returning to Gabroo.


## Automation continuation — 2026-12-28 (testable late-start cleanup)
- Rechecked PR #373 after a concurrent branch advance: exact parent head `bdbeb0d69ada90b5da79ea96d4805ba208ccac12`. PR remains open/draft/unmerged. The head's push workflow 52245262808 and pull-request workflow 52245271067 were in progress at inspection.
- Extracted late-native-start cleanup into `cleanupAbandonedGabrooTranscriptionStart` in `apps/mobile/src/gabroo-transcription-guards.ts`. The Gabroo screen delegates to this helper when native recording creation resolves after focus/conversation validity is lost.
- Added unit coverage for cleanup ordering: clear only the matching conversation association, detach status callbacks, stop/unload the recording, delete its temporary file, and restore non-recording audio mode. A failure-path test proves audio-mode restoration is still attempted when native unload and file deletion reject.
- No provider, recognition locale, paid service, curriculum, learner progress or answer-key behavior changed. Physical Android acceptance remains not run.

### Next step
- Verify exact-head push and PR CI for this cleanup helper. Then run the bidirectional physical Android checklist against the exact non-production build SHA; implement further audio lifecycle changes only for reproducible device failures.

## Automation continuation — 2026-12-28 (late-start validity regression coverage)

- The documentation checkpoint `60c537bf7fe6bf5059c155c8611610a7e31c75d1` records the late native-start cleanup in code commit `1f64ee0144984aea84f4dc481d5e8de1e719ae1d`. Its push workflow [#52245033141](https://github.com/madhavanvivek/gabenglish/actions/runs/52245033141) and PR workflow [#52245040311](https://github.com/madhavanvivek/gabenglish/actions/runs/52245040311) both completed successfully; API and mobile jobs passed.
- Added a pure validity guard, `isGabrooTranscriptionCaptureCurrent`, and table-driven regression coverage for four stale-start conditions: conversation switch, screen-focus generation change, screen blur and app background. The live capture path now uses the same guard both after audio-mode setup and after native recording creation.
- Test and integration commits: `8a04fdee0274f78a03e2a36eb92106beb66bf15f`, `f5e3a0fa2bc992d679628fabec71ad61d9522955`, and `bdbeb0d69ada90b5da79ea96d4805ba208ccac12`.
- Exact code-head push workflow [#52245262808](https://github.com/madhavanvivek/gabenglish/actions/runs/52245262808) and PR workflow [#52245271067](https://github.com/madhavanvivek/gabenglish/actions/runs/52245271067) both completed successfully. Mobile typecheck, unit tests and Expo Android bundle smoke export passed; API and contracts typechecks/tests passed.
- This verifies the pure interruption-validity logic and the bundled app build, not the native Android runtime. Physical device acceptance is still required for both learning directions.
- PR #373 remains draft, open and unmerged. No paid provider activation, curriculum publication, learner progress mutation, merge or production deployment occurred.

### Next step

- Execute the expanded Android runbook on a non-production device/build with an approved sandbox/mock recognizer. Specifically interrupt `Audio.Recording.createAsync` by navigating away and by backgrounding the app; confirm the late recording is stopped/unloaded, its file deleted, refs cleared, audio mode reset, and a new local mic test plus transcription capture can start afterward.

- Additional ownership regression: late cleanup for conversation A must not clear the active association for conversation B. This is covered by a dedicated unit test on the current branch.


## Automation continuation — 2026-12-28 (late-start cleanup helper and ownership regression)
- PR #373 remains open/draft/mergeable/unmerged. Exact implementation head before this handover update: `78298c794b3effcb85db6e073c34663fa657a033`.
- Commit `f4299a231cd083b80eb10f1a0052824a12cf2887` extracted the late native recording-start cleanup into `cleanupAbandonedGabrooTranscriptionStart`, used by the Gabroo screen after native recording creation resolves for a stale screen/conversation.
- Unit tests verify the ordered best-effort cleanup: clear only the matching conversation association, detach the status callback, stop/unload the recording, delete the temporary URI, and restore non-recording audio mode. A failure-path test verifies audio-mode restoration is attempted when native unload and file deletion fail.
- Commit `78298c794b3effcb85db6e073c34663fa657a033` adds an ownership regression: cleanup from an old conversation must not clear a newer conversation association. The immediately preceding handover checkpoint `cfb2c74c13134eacff44188fff45f47c4b632183` records successful parent-head CI for the stale-start validity guard.
- Exact current-head push workflow [#52245513253](https://github.com/madhavanvivek/gabenglish/actions/runs/52245513253) is in progress; PR workflow [#52245521774](https://github.com/madhavanvivek/gabenglish/actions/runs/52245521774) is queued. Do not claim this new test commit is CI-verified until both complete successfully.
- No local device test was possible in this run. Physical Android acceptance remains not run; use the existing non-production bidirectional runbook with a sandbox/mock recognizer. No paid provider calls, provider selection, voice approval, curriculum publication, learner progress mutation, merge or deployment occurred.

### Next step
- Verify both CI workflows against the final PR head after this handover commit. Then execute physical Android interruption/recovery tests for both `ml_to_en` and `en_to_ml`, recording only redacted evidence and the exact app SHA.


## Automation continuation — 2026-12-28 (recording URI finalization regression)
- Continued from exact PR #373 head `db1d1a572eb825c1f9b6dbaaa93b05b18b5dd9aa`; the PR remains open/draft/unmerged and production branch remains untouched.
- Added a focused regression test for a native recording whose URI is unavailable before `stopAndUnloadAsync` but becomes available after native stop completes. The shared cleanup helper must re-read the URI after stop, delete the finalized temporary file, and restore audio mode.
- This covers the local microphone blur cleanup and transcription cleanup helper's shared behavior without changing capture consent, upload, recognition, or learner message semantics.
- Latest-head CI must be checked after this commit; no result is assumed. Physical Android acceptance remains pending on both learning directions.

### Next step
- Verify the latest-head push and PR workflows, then continue the non-production Android interruption/retry acceptance run.


## Automation continuation — 2026-12-28 (local microphone startup failure cleanup)
- Continued from exact PR #373 head `91b4d29369bf1b25cd14b67670af83287cb8bba2`.
- Replaced the local microphone startup catch path's inline cleanup with the shared best-effort `cleanupGabrooTranscriptionRecording` helper. Previously, a rejected native `stopAndUnloadAsync` could skip the subsequent temporary-URI read and deletion; the shared helper isolates each cleanup step and still restores audio mode.
- Added a regression test proving a known partial-capture URI is deleted and audio mode restored even when native stop rejects.
- This does not change microphone consent, transcription upload, recognition, or message sending. No physical Android acceptance, merge or production deployment is claimed.
- CI for the new code/test head must complete before treating this change as verified.

### Next step
- Verify push and PR workflows for the latest head; then continue Android device interruption/recovery acceptance for both learning directions.


## Automation continuation — 2026-12-28 (cleanup result contract regression)

- Latest verified PR #373 head: `7a7da9f39e983a5ec05481d339e6f3be7d35eff4`. The branch remains open, draft, mergeable and unmerged; no human reviews or inline review threads are present.
- Recent mobile lifecycle commits hardened transcription blur/discard cleanup, orphaned temporary-file cleanup, transcription stop setup, and local microphone-test cleanup. Cleanup now exposes whether recording stop, temporary-file deletion and audio-mode restoration were confirmed; the local microphone test does not report success when any of these conditions is unverified. Transcription upload retains its URI when local deletion fails so the learner can retry cleanup.
- The first test run on `f3f7add295c44bc040a06fbb7c6d690c8cd69f59` caught a stale expectation: `cleanupGabrooTranscriptionAudioFile` now returns an explicit cleanup result rather than `undefined`. Corrected the assertion in commit `7a7da9f39e983a5ec05481d339e6f3be7d35eff4`.
- Exact-head push workflow [#52247047668](https://github.com/madhavanvivek/gabenglish/actions/runs/52247047668) and pull-request workflow [#52247055772](https://github.com/madhavanvivek/gabenglish/actions/runs/52247055772) both completed successfully. API and mobile jobs passed in both workflows, including mobile typecheck/unit tests/Android bundle export and API/contracts typechecks/tests.
- CI does not replace physical Android acceptance. The non-production bidirectional voice runbook remains outstanding for both `ml_to_en` and `en_to_ml`, including blur/background, stop/discard, upload cancellation, cleanup failure and retry. Stage 1 curriculum remains draft pending educator, fluent Kerala Malayalam editorial and learning-design approval.
- No paid provider activation/call, curriculum publication, learner data/progress mutation, PR merge or production deployment occurred.

### Next step

- Run the existing bidirectional Android voice acceptance checklist on a non-production device/build with an approved sandbox/mock recognizer. Record redacted evidence and exact app SHA; address only reproducible device failures. Keep PR #373 draft pending human review and physical-device acceptance.


## Automation continuation — 2026-12-28 (transcription discard retry safety)

- Continued PR #373 on the existing branch; latest code checkpoint at this review is `5b349ce02a843659cbe84fd2ca3c2ba3ca3ded83`.
- Found and fixed a concrete discard-path defect: when the native recording object still existed, cleanup swallowed temporary-file deletion failure and the caller could clear the only URI reference. Cleanup now reports callback detachment, native stop, file deletion and audio-session restoration separately, and returns a retained URI when deletion fails.
- The Gabroo screen preserves the failed recording/URI for retry, exposes a “Discard recording / retry cleanup” action, disables transcription review when no verified file URI exists, and keeps capture blocked while cleanup remains pending. It surfaces distinct notices for file deletion, callback detachment, stop and audio-mode failures.
- Regression tests cover callback-detachment failure, native stop failure, delayed URI availability after stop, successful cleanup, and failed deletion with retained URI. A typecheck regression caused by initially inconsistent cleanup result types was caught by CI and corrected; the result types and returned fields now align.
- Exact-head push workflow [#52249706096](https://github.com/madhavanvivek/gabenglish/actions/runs/52249706096) and PR workflow [#52249711765](https://github.com/madhavanvivek/gabenglish/actions/runs/52249711765) both passed API and mobile jobs, including mobile typecheck/unit tests/Android bundle export and API/contracts typechecks/tests.
- PR #373 remains draft/open/unmerged. Physical Android acceptance is still required for both `ml_to_en` and `en_to_ml`; CI bundle export is not device acceptance. Stage 1 content remains draft pending educator, fluent Kerala Malayalam editorial and learning-design approval.
- No paid provider activation/call, curriculum publication, learner data/progress mutation, merge or production deployment occurred.

### Next step

- Run the existing non-production Android voice acceptance checklist for both learning directions, including delete-failure retry and app blur/background. Keep the PR draft until physical-device evidence and human review are complete.


## Automation continuation — 2026-12-28 (serialized transcription cleanup)

- Latest code/test checkpoint: `3b5f01cb14d8f4a8948fce10f3274edcba56c044` on the existing PR #373 branch.
- Added a shared asynchronous cleanup lock for transcription blur cleanup and learner-triggered discard/retry. A second cleanup attempt is rejected while the first is pending; the lock is released in `finally`, including after a rejected cleanup, so deliberate retry remains possible.
- Both transcription capture and the local-only microphone test now treat cleanup-in-flight as a resource conflict. The Retry cleanup action is disabled while blur cleanup still owns the resources. This prevents a newly focused Gabroo screen from starting a new microphone operation or racing the older cleanup's URI/recording restoration.
- Added regression tests for concurrent cleanup rejection and lock release after failure. Mobile CI first exposed a stale expected operation order in the existing late-start cleanup test; updated the assertion to include the initial URI read performed by the shared cleanup helper.
- Exact-head push workflow [#52255909364](https://github.com/madhavanvivek/gabenglish/actions/runs/52255909364) and PR workflow [#52255915841](https://github.com/madhavanvivek/gabenglish/actions/runs/52255915841) both passed. Mobile typecheck, unit tests and Android bundle smoke export passed; API and contracts checks passed.
- Physical Android acceptance remains outstanding for both `ml_to_en` and `en_to_ml`. CI bundle export is not device acceptance. Stage 1 curriculum remains draft pending educator, fluent Kerala Malayalam editorial and learning-design approval.
- PR #373 remains draft/open/unmerged. No paid provider activation/call, curriculum publication, learner data/progress mutation, merge or production deployment occurred.

### Next step

- Continue targeted review of bidirectional voice interruption/recovery and run the physical Android acceptance checklist with a non-production build and approved sandbox/mock recognizer. Keep PR #373 draft until human review and device evidence are complete.


## Automation continuation — 2026-12-28 (local microphone blur cleanup retry)

- Continued on the existing PR #373 branch. Code commit: `d3f1d0c348f5972fba0c30c95b3af2c98ef17380`.
- Found a concrete local-only microphone cleanup gap: the Gabroo screen-blur path detached the local recording reference and called a generic cleanup helper without inspecting its result. If callback detachment, native stop, temporary-file deletion or audio-mode restoration failed, the learner could return without the recording reference needed by the existing Retry cleanup action.
- Routed blur cleanup through the same `stopAndDiscardLocalCapture` path used by the explicit stop/retry action. It retains the native recording reference unless every cleanup condition is confirmed, and presents the existing retry state when the learner returns. The helper is now a function declaration so the focus cleanup callback can safely invoke it.
- No transcription consent, provider upload, recognition, learner message, lesson progress, curriculum publication or billing behavior changed.
- Exact-head push workflow [#52256904968](https://github.com/madhavanvivek/gabenglish/actions/runs/52256904968) and pull-request workflow [#52256912366](https://github.com/madhavanvivek/gabenglish/actions/runs/52256912366) both completed successfully. Mobile and API jobs passed in both workflows; API/contracts typechecks and tests passed, and mobile typecheck, unit tests and Android bundle smoke export passed.
- Physical Android acceptance remains outstanding for both `ml_to_en` and `en_to_ml`. PR #373 remains draft/open/unmerged; no merge or production deployment occurred.

### Next step

- Verify the local microphone blur/failed-cleanup retry path on a non-production Android build, then continue the bidirectional voice acceptance checklist. Keep the PR draft pending physical-device evidence and human review.


## Automation continuation — 2026-12-28 (microphone busy-state recovery after blur)

- Continued on the existing PR #373 branch. Code commit: `6b6bc1a1f9d4a8acd12a32f0c14fbb4e17ad5b11`.
- Fixed a UI lifecycle edge case in the local-only microphone test: when native cleanup began during screen blur and completed after Gabroo regained focus, the old focus-generation check could skip clearing the recording busy indicator. The operation lock still blocks overlapping capture; the UI busy state now clears when the serialized operation actually releases.
- Applied the same unconditional busy-state release to local microphone startup's finally path, before any follow-up blur cleanup is launched.
- No consent, recording upload, recognition, learner message, lesson progress, curriculum, provider, or billing behavior changed.
- Exact-head CI is pending; do not treat this change as verified until push and pull-request workflows complete successfully.
- Physical Android acceptance remains outstanding for both learning directions. PR #373 remains draft/open/unmerged; no merge or production deployment occurred.

### Next step

- Verify exact-head push and pull-request CI, then test blur/reopen and failed-cleanup retry on a non-production Android build. Keep the PR draft pending physical-device evidence and human review.


## Automation continuation — 2026-12-28 (local microphone audio-reset retry)

- Latest code/test checkpoint: `3af5e8656c7f51e029690bd2c06ba8e6ff416f99` on the existing PR #373 branch.
- Added a regression test for retrying local-only microphone cleanup when the native recording has already stopped, its temporary file has already been deleted, but restoring the shared audio session failed. The retry must re-attempt audio restoration without repeating the successful native stop, callback detach or file deletion. The helper's per-recording cleanup progress cache is verified to make those operations independently retryable.
- Exact-head push workflow [#52257888894](https://github.com/madhavanvivek/gabenglish/actions/runs/52257888894) and PR workflow [#52257897446](https://github.com/madhavanvivek/gabenglish/actions/runs/52257897446) both completed successfully. Mobile typecheck, unit tests and Android bundle smoke export passed; API and contracts typechecks/tests passed in both workflows.
- No voice-provider activation/call, learner data/progress mutation, curriculum publication, merge or production deployment occurred. Physical Android acceptance remains outstanding for both learning directions; PR #373 remains draft/open/unmerged.

### Next step

- Verify local microphone cleanup retry and app blur/background recovery on a non-production Android build, then continue the bidirectional voice acceptance checklist. Keep the PR draft until device evidence and human review are complete.


## Automation continuation — 2026-12-28 (audio-mode restoration after interrupted startup)

- Continued on the existing PR #373 branch. Code checkpoint: `f98e0490bb677757eb54986e8eb788baa568397d`.
- Targeted review found that when the app lost focus while transcription or local microphone audio-mode setup was pending, the pre-native-recording cleanup path swallowed a failed audio-mode reset. That could leave the shared audio session in recording mode without exposing a retry state.
- Added `restoreGabrooAudioMode` to report reset success/failure, route both stale-start paths through it, and set the shared cleanup-pending state when restoration fails.
- Added a retry action that remains visible independently of recognition-provider availability. Retrying cleanup re-attempts audio-mode restoration before another capture can start.
- Added a regression test for a failed audio reset followed by a successful retry. Existing callback, stop, file-deletion and cleanup-retry behavior remains unchanged.
- Exact-head push workflow [#52259383044](https://github.com/madhavanvivek/gabenglish/actions/runs/52259383044) and pull-request workflow [#52259387626](https://github.com/madhavanvivek/gabenglish/actions/runs/52259387626) both completed successfully. Mobile typecheck, unit tests and Android bundle smoke export passed; API and contracts checks passed.
- CI bundle export is not physical-device acceptance. Physical Android acceptance remains outstanding for both `ml_to_en` and `en_to_ml`. Stage 1 curriculum remains draft pending educator, fluent Kerala Malayalam editorial and learning-design approval.
- No paid provider call/activation, learner data or progress mutation, curriculum publication, merge or production deployment occurred. PR #373 remains draft/open/unmerged.

### Next step

- Run the Android voice acceptance checklist on a non-production build, including app background/blur during both microphone setup paths and the visible cleanup-retry action. Keep PR #373 draft until physical-device evidence and human review are complete.

## Automation continuation — 2026-12-28 (local microphone interrupted audio setup retry)

- Continued on the existing PR #373 branch. Code commit: `8e18a65cfd9182ac2cd93daef54c26dff0bed759`.
- Closed a related local-only microphone test gap: if the screen loses focus while `Audio.setAudioModeAsync` is pending, the stale-start branch now uses `restoreGabrooAudioMode` instead of swallowing reset failures.
- A failed reset sets the existing cleanup-pending state and surfaces a retry instruction when Gabroo returns. The capture guard continues to block another microphone operation until cleanup succeeds.
- Push workflow [#52261241388](https://github.com/madhavanvivek/gabenglish/actions/runs/52261241388) and PR workflow [#52261249425](https://github.com/madhavanvivek/gabenglish/actions/runs/52261249425) have mobile jobs completed successfully; API jobs were still running at the time of this update. Do not treat exact-head CI as fully passed until both API jobs finish.
- No provider upload, learner message/progress mutation, curriculum publication, merge or production deployment occurred. Physical Android acceptance remains outstanding for both learning directions; PR #373 remains draft/open/unmerged.

### Next step

- Confirm both exact-head API CI jobs complete successfully, then run the interrupted local microphone startup and retry path on a non-production Android device. Keep PR #373 draft pending physical-device evidence and human review.

## Automation continuation — 2026-12-28 (explicit late local-microphone cleanup guard)

- Follow-up review confirmed the existing `startLocalCapture` `finally` block already discards a recording if native creation resolves after screen blur or app background. The earlier concern was therefore not a missing runtime cleanup path.
- Made that existing condition explicit as `shouldCleanupGabrooLocalMicrophoneTestAfterStartup`, used by the local capture finalizer, and added focused regression tests for blur, background, active-screen, and no-recording cases.
- This is a regression-hardening change, not a newly discovered production defect. It preserves the existing serialized cleanup path and retry behavior.
- Code checkpoint: `e887ecbb25c048053b95f56a7705eb18e93eb45c`. Exact-head push workflow [#52261886043](https://github.com/madhavanvivek/gabenglish/actions/runs/52261886043) and pull-request workflow [#52261892793](https://github.com/madhavanvivek/gabenglish/actions/runs/52261892793) were running when this note was written.
- No provider activation, learner data/progress mutation, curriculum publication, merge or production deployment. Physical Android acceptance remains outstanding.


## Automation continuation — 2026-12-28 (verified checkpoint refresh)

- Current PR #373 branch head: `a20f53ea445e66db71c7a6d2652a8dee58d20c8c`; this latest commit updates this handover document only.
- Latest code-bearing checkpoint recorded on the branch: `e887ecbb25c048053b95f56a7705eb18e93eb45c`. It makes the existing late local-microphone cleanup condition explicit and adds regression coverage for blur, background, active-screen and no-recording states.
- Exact code-head push workflow [#52261886043](https://github.com/madhavanvivek/gabenglish/actions/runs/52261886043) and pull-request workflow [#52261892793](https://github.com/madhavanvivek/gabenglish/actions/runs/52261892793) completed successfully.
- Exact current documentation-head push workflow [#52261938802](https://github.com/madhavanvivek/gabenglish/actions/runs/52261938802) and pull-request workflow [#52261945197](https://github.com/madhavanvivek/gabenglish/actions/runs/52261945197) completed successfully.
- Automated CI is green for the latest code-bearing checkpoint and current docs head. This does not replace physical Android acceptance.
- Physical-device acceptance is still not run for either `ml_to_en` or `en_to_ml`. The checklist requires a non-production build, dedicated test learner, and approved sandbox/mock recognizer. No paid provider call or production learner data is required.
- PR #373 remains draft/open/unmerged. Human review and physical Android evidence remain outstanding. No merge, production deployment, curriculum publication, or learner-progress mutation is authorized by this checkpoint.

### Next step

- Run the bidirectional Android voice checklist on a non-production device/build. Record redacted evidence against the exact tested SHA, fix only reproducible failures, and retain draft status until human review and device acceptance are complete.


## Automation continuation — 2026-12-28 21:00 IST (latest repository and exact-head verification)

- Re-inspected the repository rather than relying on the prior run summary. Default branch `main` remains at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`. Branch listing page 1 and page 2 were inspected; page 1 contains 100 refs and page 2 confirms further branches exist, so the inventory is not claimed exhaustive.
- PR #373 remains open, draft, mergeable and unmerged. Head branch `fix/gabroo-lesson-speaking-direction`, base `fix/gabroo-roleplay-directional-language-guidance`; exact current head `e2b014e0915f85c58585df17c29d574a855bbeb9`. No submitted reviews and no inline review threads. The open-PR listing is paginated/limited and is not claimed exhaustive.
- Latest code-bearing commit remains `e887ecbb25c048053b95f56a7705eb18e93eb45c` (explicit late local-microphone cleanup guard and regression tests). Subsequent commits `a20f53ea445e66db71c7a6d2652a8dee58d20c8c` and `e2b014e0915f85c58585df17c29d574a855bbeb9` update this handover only.
- Exact current-head push workflow [#52262993204](https://github.com/madhavanvivek/gabenglish/actions/runs/52262993204) and pull-request workflow [#52263000748](https://github.com/madhavanvivek/gabenglish/actions/runs/52263000748) both completed successfully against `e2b014e0915f85c58585df17c29d574a855bbeb9`. Both API and mobile jobs passed in both runs. API curriculum/editorial gates, API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests and Android bundle smoke export passed.
- The latest code work also makes busy-state release unconditional when the serialized microphone operation releases, including startup finalization. No provider, recognition, learner message, lesson progress, curriculum, or billing behavior changed in that cleanup-state correction.
- Physical Android acceptance has not been performed in this automation environment. The outstanding run requires a non-production build/device, dedicated test learner, approved sandbox/mock recognizer, and redacted evidence for both `ml_to_en` and `en_to_ml`, including permission/consent, transcript review/edit/send, blur/background during startup and recording, cleanup retry, interruption/retry, and lesson-progress boundaries.
- Stage 1 remains unpublished pending educator, fluent Kerala Malayalam editorial, and learning-design approval. Provider and voice selection remain unapproved. PR #373 remains draft; no merge, production deployment, paid provider activation/call, or learner-progress mutation occurred.

### Next step

- Run the documented bidirectional Android voice acceptance on a non-production physical device/build with the approved sandbox/mock recognition setup; record redacted results against the exact tested SHA and fix only reproducible failures. Keep PR #373 draft until device evidence and human review are complete.


## Automation continuation — 2026-12-29 (voice CI and Stage 1 structural audit)

- Re-verified PR #373 at code head `9509c5391346fe2e633c40809e06cdac6623dc3b`. Push workflow [#52454266960](https://github.com/madhavanvivek/gabenglish/actions/runs/52454266960) completed successfully: API tests and mobile typecheck/unit tests/Android bundle export passed. This is CI evidence only; it is not physical-device acceptance.
- Re-checked `docs/qa/GABROO_ANDROID_VOICE_ACCEPTANCE.md`: the bidirectional physical Android checklist remains **Not run**. No device evidence was available in this development session. Both `ml_to_en` and `en_to_ml` still require non-production device acceptance with the approved sandbox/mock recognizer.
- Separately audited the current Stage 1 seed on PR #357 head `04e4791f57e8aa3054a719be1bb1ed74489947cd`: 32 unique lessons, 106 guided-practice exercises, all 32 lessons draft/pending, no accepted-answer duplicates against primary answers or within accepted alternatives, all speaking frames contain learner-fillable blanks, and all lessons have completion evidence. This is structural validation, not translation, naturalness, pedagogical or audio sign-off.
- PR #357 exact-head workflow [#52454295418](https://github.com/madhavanvivek/gabenglish/actions/runs/52454295418) was still running at this checkpoint; do not mark it green until both API and mobile jobs finish successfully.
- PR #335 and PR #361 remain open drafts with previously successful exact-head API/mobile workflows. No merge, deployment, paid provider activation, curriculum publication or learner-progress mutation occurred.

### Next step

- Continue monitoring PR #357 until its exact-head CI completes. For PR #373, obtain the required physical Android acceptance evidence on a non-production build before changing its draft status. Keep all branches unmerged and unpublished pending explicit review and authorization.


## 2026-12-29 — Per-recording transcription consent reset
- Re-inspected PR #373 at head `d7fec6b63379f87a73848f95b857554a122498e1`. Exact-head push workflow [#52461743419](https://github.com/madhavanvivek/gabenglish/actions/runs/52461743419) and pull-request workflow [#52461748915](https://github.com/madhavanvivek/gabenglish/actions/runs/52461748915) both passed API and mobile jobs. PR remains open/draft; no submitted reviews or inline threads.
- Found a privacy UX gap: the transcription checkbox says consent applies to “this recording”, but the discard/cleanup handler did not clear the checkbox. That could carry consent from a discarded recording into a later capture.
- Updated `apps/mobile/app/gabroo.tsx` so entering the discard/cleanup path immediately clears transcription consent, including when cleanup is already in progress. A subsequent recording therefore requires a fresh explicit opt-in. Commit: `eea186007b04355debefb7d70e046aa37f20d3f7`.
- Updated `docs/qa/GABROO_ANDROID_VOICE_ACCEPTANCE.md` to require checking fresh consent after discard, cancellation and failed recognition. Commit: `5e3ae3cd17d174464b733dc193c2b21ac96e15d5`.
- This is a narrow privacy-state correction; it does not change provider, quota, transcript, or learner-message behavior. Exact-head CI must be checked after the latest code commit. Physical Android acceptance remains NOT RUN and is required for both learning directions with a non-production test account and sandbox/mock recognition.
- No paid provider call, production learner data, merge, curriculum publication or deployment occurred.


## Automation continuation — 2026-12-29 (voice CI recovery and curriculum audit)

- Re-inspected PR #373 after the required conversation ID was added to the mobile recognition API. The first follow-up mobile typecheck exposed stale test calls and a reset fixture that omitted the new receipt field. Updated the recognition test inputs, asserted the conversation header, and kept the successful response fixture consistent. Latest code-bearing commit: `fbb5150a055a82f1c65b1fbc9835fb46792847cb`.
- Exact-head pull-request workflow [#52470519328](https://github.com/madhavanvivek/gabenglish/actions/runs/52470519328) completed successfully: API and mobile jobs passed. API seed/prerequisite validation, editorial register/audio gate validation, strict review timestamp checks, reviewer-command smoke test, API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests, and Expo Android production-bundle smoke export all passed. This is automated CI evidence only, not physical Android acceptance.
- Audited the Stage 1 starter pack on PR #384 branch `content/stage1-change-train-ticket`: 39 lesson items; all passed the focused structural checks for Malayalam explanation, speaking prompt, speaking completion evidence, at least two guided practice items, learner-fillable sentence frame where supplied, unique guided prompts, and no duplicate answer strings within an exercise. The new train-ticket change enquiry includes three guided questions, three speaking evidence points, a matching script with three comprehension checks, independent practice, common-error guidance and spaced review. This audit is structural and does not certify translation naturalness, railway-policy accuracy, pedagogical suitability or audio quality.
- Stage 1 review register remains at 0 approved lessons, 0 approved listening scripts and 0 approved enrichment entries. The lesson and script remain draft/script-only; no audio recording, learner import, curriculum publication or review status was changed.
- Physical Android acceptance remains NOT RUN for both `ml_to_en` and `en_to_ml`. Use the documented runbook with a non-production build, test learner and approved sandbox/mock recognizer. No paid provider call, production learner data mutation, merge or deployment occurred.
- PR #373 remains draft/open/unmerged; PR #384 remains draft/open/unmerged. Human review and physical-device evidence remain outstanding. Merge, production deployment and curriculum publication require separate explicit authorization.

### Next steps

- Continue with the exact-head checks for subsequent code changes, then obtain bidirectional physical Android acceptance evidence.
- Obtain educator, fluent Kerala Malayalam editorial, English-language and learning-design review before Stage 1 approval; keep recording slots blocked until script approval and audio QA.

## Automation continuation — 2026-12-29 (cancellation coverage and exact-head CI)

- Re-verified PR #373 latest head `4a2118791361b49a301c88bb317316c96b8cc2b6`: push workflow [#52470712041](https://github.com/madhavanvivek/gabenglish/actions/runs/52470712041) and pull-request workflow [#52470718414](https://github.com/madhavanvivek/gabenglish/actions/runs/52470718414) both completed successfully; API and mobile jobs passed in both workflows.
- Verified stacked test-only PR #375 current head `d272d1f6b1e96ad8700a86e3394c5f9689ac5b9b`. Push workflow [#52462266505](https://github.com/madhavanvivek/gabenglish/actions/runs/52462266505) and pull-request workflow [#52462274937](https://github.com/madhavanvivek/gabenglish/actions/runs/52462274937) both completed successfully; API and mobile jobs passed.
- Inspected the PR #375 diff: it changes only `apps/api/src/gabroo-recognition-service.test.ts`, adding coverage for request-abort propagation, prompt cancellation when a provider ignores its signal, timeout enforcement, invalid timeout rejection before provider invocation, listener cleanup after success, and already-aborted requests. No production provider, audio, transcript, learner, curriculum, billing, or configuration behavior is changed.
- PR #375 is open/draft/unmerged, stacked on PR #373. No submitted reviews or inline review threads are present. PR #373 and #384 also remain open/draft/unmerged; no merge or deployment was performed.
- Stage 1 remains pending educator, fluent Kerala Malayalam, English-language and learning-design approval. The structural audit is not editorial sign-off. Physical Android voice acceptance remains NOT RUN for both `ml_to_en` and `en_to_ml`; it still requires a non-production build/device, dedicated test learner, approved sandbox/mock recognizer, and redacted evidence.
- No paid provider activation/calls, curriculum publication, production learner-data mutation, merge, or production deployment occurred.

### Next steps

- Keep PR #373 and stacked PR #375 draft until human review and bidirectional physical Android acceptance are complete. Fix only reproducible device defects on a new exact-head branch and rerun CI.
- Continue Stage 1 educator/editorial/learning-design review separately; do not mark lesson or audio assets approved based on structural checks or CI.

## Automation continuation — 2026-12-29 (Stage 1 listening asset audit)

- Audited `content/seed/stage-one-listening-script-pack.json` on PR #384 branch `content/stage1-change-train-ticket`, blob `3e4dabe3923aecf1ff3687eda2bb82a9f479fbb3`.
- Confirmed 40 unique listening asset IDs cover all 39 Stage 1 lesson IDs (the train-ticket-and-platform lesson has two variants). All 40 are explicitly `script_only`; none is an attached or learner-playable recording.
- Structural checks passed across all 40 scripts: each references an existing lesson, has at least two dialogue turns and at least two comprehension checks; each check has unique choice labels, a valid correct-option ID and an evidence tag. Total: 116 comprehension checks, zero structural issues.
- The final train-ticket change enquiry script retains cautious wording: availability/process depend on ticket and booking conditions, and a fee may apply depending on current ticket rules. No universal eligibility, fee or deadline is claimed.
- This is a structural integrity audit only. It does not certify Kerala Malayalam naturalness, English level, audio pronunciation, assessment quality or pedagogical suitability. The listening review register remains 40 pending and approved count remains zero; recording/playback remains blocked pending required educator/editorial/listening-design review, recording and audio QA.
- No listening asset, review status, learner import, curriculum publication, paid provider, production data, merge or deployment was changed.

### Next step

- Keep the listening scripts unavailable to learners until the required reviewers approve the content and the recording/audio QA gate is completed. Continue exact-head CI and Android device acceptance separately.


## HTTP disconnect cancellation integration checkpoint — 2026-12-29
- Added an API integration regression test in `apps/api/src/app.test.ts` that starts a real local HTTP recognition request, waits for the injected provider to begin, aborts the client request, and asserts the provider signal is aborted and no voice receipt is inserted.
- Code commit: `9873e3451ac41e0766ba48a12a8a2dde87e875e0`.
- Exact-head push workflow [#52512797430](https://github.com/madhavanvivek/gabenglish/actions/runs/52512797430) and pull-request workflow [#52512804387](https://github.com/madhavanvivek/gabenglish/actions/runs/52512804387) both completed successfully; API and mobile jobs passed in both.
- This adds automated API route-level coverage; it is not physical-device acceptance and does not establish cancellation behavior on every Android/network stack.
- PR #373 remains draft/open/unmerged. No provider activation, learner-data changes, curriculum publication, merge or deployment.

## Automation continuation — 2026-12-29 (current-branch cancellation regression and CI)

- PR #387 adds mobile cancellation regression coverage on top of the current voice-direction branch. It verifies prompt rejection when the native upload does not settle after cancellation, abort-listener cleanup after success/failure, cancellation during session refresh preventing a second upload, and rejection of a late capture after its conversation association is cleared.
- PR #387 exact head: `968716ed811e1adbe13bd698437360a787bdbd41`. Push workflow [#52516057283](https://github.com/madhavanvivek/gabenglish/actions/runs/52516057283) and pull-request workflow [#52516064871](https://github.com/madhavanvivek/gabenglish/actions/runs/52516064871) both completed successfully; API and mobile jobs passed in both.
- PR #384 exact head: `3815f2403f3a6afaaf6986340c629055b8894cac`. Push workflow [#52516220033](https://github.com/madhavanvivek/gabenglish/actions/runs/52516220033) and pull-request workflow [#52516230159](https://github.com/madhavanvivek/gabenglish/actions/runs/52516230159) both completed successfully; API and mobile jobs passed in both. This head includes the Stage 1 reviewer handoff guide.
- No submitted reviews or inline review threads were found on PR #387 or PR #384. Both remain draft/open/unmerged; PR #373 remains the base voice-direction workstream.
- These checks are CI evidence only. Physical Android acceptance remains NOT RUN for both `ml_to_en` and `en_to_ml`. Stage 1 editorial review register remains pending with no approvals; listening assets remain script-only.
- No paid provider activation/calls, production learner-data mutation, curriculum publication, merge or production deployment occurred.

### Next steps

- Obtain human code review and physical Android acceptance evidence for the voice path using the documented non-production runbook.
- Obtain educator, fluent Kerala Malayalam, English-language and learning-design review for Stage 1; keep recordings blocked until script approval and audio QA.

## Automation continuation — 2026-12-29 (explicit transcript confirmation regression)

- Repository default branch remains `main` at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281` (latest commit observed: remove educator screen from default branch, 2026-12-07). Repository is public; branch inventory returned 100 entries and may be incomplete. The recent commit list and PR listing were checked; there are many open draft PRs and no submitted reviews on the voice PRs inspected.
- The requested handover file is still absent from `main` (404 at `docs/ai/GABROO_AUTOMATION_HANDOVER.md`) but exists on the active voice branch stack. This checkpoint is being recorded on PR #391's branch so continuity remains durable without changing `main`.
- PR #391, `fix(voice): require explicit learner transcript confirmation`, is open, draft, unmerged, mergeable, with no submitted reviews. Exact head before this run: `a015c4513c6103ec616dd83ac5d46871d5724b13`; base `fix/gabroo-lesson-speaking-direction` at `356d9bceb5a79033904dec1813de779e3d548e46`.
- Exact-head CI on `a015c4513c6103ec616dd83ac5d46871d5724b13`: push run `52524397257` and pull-request run `52524401495` both failed in contracts tests. API typecheck/tests and mobile typecheck/unit tests/Android bundle export passed. The one failure was `packages/contracts/src/gabroo-recognition.test.ts` — whitespace-only reviewed text reached Zod and raised its schema error instead of the stable learner-reviewed-transcript validation error expected by the new regression test.
- Fixed the runtime guard in `packages/contracts/src/gabroo-recognition.ts`: normalize only string input, trim it, and reject empty/non-string text before schema parsing. This keeps malformed/blank learner text fail-closed and gives a stable boundary error. Existing regression cases cover whitespace, null, undefined, numeric and object inputs. Commit: `167aed86cda018d5f61238d4be2fa021e55eae73`.
- Exact-head workflow lookup for the new code commit returned no push or PR runs yet. CI is therefore pending/unverified for `167aed86cda018d5f61238d4be2fa021e55eae73`; do not claim it passed. No local checkout/test runner was available in this automation session.
- No provider was selected, no paid API call or audio persistence was made, no learner progression or production data was changed, no curriculum was published, and no merge/deployment occurred.

### Blockers and approvals
- PR #391 needs exact-head push and PR CI to complete successfully, followed by human code review. The PR remains draft/open/unmerged.
- PR #373's bidirectional physical Android voice acceptance remains outstanding; CI bundle export is not device acceptance. Use the documented non-production runbook with an approved sandbox/mock recognizer.
- Stage 1 beginner content remains draft pending English educator, fluent Kerala Malayalam editor and learning-design approval. Do not publish.
- Provider/voice selection, paid usage, merge and production deployment remain explicit user-approval gates.

### Single next implementation step

- Re-check push and pull-request CI for exact head `167aed86cda018d5f61238d4be2fa021e55eae73`; inspect the contracts job result and fix any remaining regression before proceeding with the existing learner-to-Gabroo voice path.

### CI queue observation — 2026-12-29
- Rechecked after the code fix: exact code head `167aed86cda018d5f61238d4be2fa021e55eae73` now has push workflow `52553141165` and pull-request workflow `52553148475` in progress. Neither is complete; no pass is claimed.
- PR #391 branch head is now the handover-only commit `21d9a7c2343b869acf09133cc2efa801e0f832ba`. The code-bearing SHA remains the one CI is validating. No reviews have been submitted; PR remains draft/open/unmerged.


## Automation continuation — 2026-12-30 (verified transcript, assessment and provider safeguards)

### Repository checkpoint
- Rechecked the repository branch inventory, recent commits, open PRs and Actions runs. The branch listing returned a paginated/partial inventory; the open-PR listing shows a large draft stack. Do not treat the branch listing as exhaustive or infer merge readiness from branch existence.
- Repository default branch is `main`; `docs/ai/GABROO_AUTOMATION_HANDOVER.md` is not present there. This continuity update is being committed to the existing PR #391 voice branch, where the handover already exists. Do not create a new stack or move this file to `main` without an authorized integration decision.
- PR #389 (optional Stage 1 common-error guidance) remains open and draft, currently mergeable at `561fd6128f6198b8c8cf6a013b4d7c27d7b062b4`. Exact-head push workflows [#52523665228](https://github.com/madhavanvivek/gabenglish/actions/runs/52523665228) and [#52522150337](https://github.com/madhavanvivek/gabenglish/actions/runs/52522150337), plus PR workflow [#52522162399](https://github.com/madhavanvivek/gabenglish/actions/runs/52522162399), completed successfully for that exact SHA. The provider-boundary sanitizer now revalidates bounded values, checks English coaching fields and Malayalam explanation/retry text after truncation, and continues past malformed entries until it collects up to 18 valid candidates. Regression coverage includes malformed items, valid items after malformed entries, script truncation and Unicode boundaries. This is private authoring/runtime hardening only; do not treat draft guidance as approved learner curriculum.
- PR #390 (assessment evidence identifier normalization) remains open/draft at `674166aeddd1351d76da4febbe3b0284228132e6`. Exact-head push [#52523962118](https://github.com/madhavanvivek/gabenglish/actions/runs/52523962118) and PR [#52523964928](https://github.com/madhavanvivek/gabenglish/actions/runs/52523964928) both completed successfully.
- PR #391 (explicit learner transcript confirmation) remains open/draft/mergeable at `1c4f584a6a9d188c2db707fdd4ea2be54b04b278`. Exact-head push [#52553204864](https://github.com/madhavanvivek/gabenglish/actions/runs/52553204864) and PR [#52553217654](https://github.com/madhavanvivek/gabenglish/actions/runs/52553217654) both completed successfully. The change rejects missing/non-literal confirmation and empty or malformed learner-reviewed transcript text before creating a reviewed transcript. PR #391 had no submitted reviews or inline review comments at inspection.
- PR #389 and #388 share a code head but have different bases; avoid duplicate implementation or merging around the stack. No PR was merged or deployed in this run.

### Learner-to-Gabroo vertical-slice status
- The reviewed-transcript contract now fails closed unless the learner explicitly confirms a non-empty reviewed transcript. This preserves learner ownership of speech-recognition corrections and prevents unreviewed recognition text from being represented as learner-confirmed text.
- The assessment evaluator normalizes sample/session IDs and accepts only literal educator-review and learner-confidence booleans. Malformed evidence records/containers remain insufficient evidence and do not make progression decisions.
- Provider selection remains unset; no paid API calls, credentials, audio provider activation or voice approval occurred.
- CI success above is repository CI only. Physical Android acceptance for both `ml_to_en` and `en_to_ml` remains NOT RUN in this checkpoint. Do not infer microphone, interruption, permission or lifecycle acceptance from typecheck or Android bundle export.

### Approvals and blockers
- PR #389, #390 and #391 remain drafts; human code review is still required.
- Stage 1 content remains unpublished pending educator, fluent Kerala Malayalam, English-language and learning-design review.
- Physical Android acceptance with a sandbox/mock recognizer and test learner remains outstanding.
- Provider/voice selection, paid usage, curriculum approval/publication, PR merge and production deployment remain explicit user-authorization gates.

### Single next implementation step
- Continue the existing PR #391 learner-to-Gabroo path by auditing the mobile confirmation UI and API handoff against the now-green contract: prove that the exact learner-edited transcript and literal confirmation are the only values persisted/sent, with cancellation and lesson/conversation ownership preserved. Add a focused regression only for a demonstrated gap; then run exact-head push and PR CI. Keep Android device acceptance and human curriculum review as separate release gates.


## Automation continuation — 2026-12-30 (reviewed transcript length boundary)

- Continued the existing PR #391 learner-to-Gabroo voice path after rechecking the mobile confirmation UI and the contract boundary.
- Found a concrete UI boundary gap: the reviewed transcript contract allows at most 12,000 characters, but the mobile text editor did not impose that limit. An over-limit edit could reach `confirmGabrooTranscript` and throw before the send handler's guarded persistence block, leaving the learner without an inline validation message.
- Updated `apps/mobile/app/gabroo.tsx` to cap the reviewed transcript editor at 12,000 characters and add a defensive trimmed-length check before confirmation, with a clear learner-facing notice. The exact code commit is `2fc8128672e270e88cbc832008ba63ac6338bbc9`.
- Before this change, PR #391 head `1813360b862316f884be219b324fa3607c1b9acc` had successful push workflow `52679013308` and pull-request workflow `52679018111`. No workflow had appeared yet for the new code commit when checked immediately after the push; exact-head CI is pending and must be rechecked before calling the change verified.
- No provider configuration, paid recognition call, audio persistence, learner progression, curriculum publication, merge, or deployment changed.

### Next step

- Recheck push and pull-request CI for the latest PR #391 head. If both pass, keep PR #391 draft pending human code review and retain physical Android acceptance as a separate release gate.


### CI completion — 2026-12-30

- Rechecked exact code commit `2fc8128672e270e88cbc832008ba63ac6338bbc9` after the previous checkpoint.
- Push workflow [#52685552264](https://github.com/madhavanvivek/gabenglish/actions/runs/52685552264): API passed and mobile passed.
- Pull-request workflow [#52685557875](https://github.com/madhavanvivek/gabenglish/actions/runs/52685557875): API passed and mobile passed.
- PR #391 remains open/draft/unmerged. The subsequent handover-only commit does not change the code tested by these workflows.
- This verifies repository CI for the transcript-length boundary change only. It does not replace physical Android acceptance, human code review, provider approval or release authorization.


## Automation continuation — 2026-12-30 night (transcript handoff lock recovery)

### Repository and exact-head verification
- Repository: `madhavanvivek/gabenglish`; default branch `main` is `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`. The handover remains absent from `main` and is maintained on the existing PR #391 branch.
- PR #391 remains open, draft, mergeable and unmerged; head at the start of this run was `12451516b05ce1e25cacf4df7cc32e3ef9a19bc4`, base `fix/gabroo-lesson-speaking-direction` at `356d9bceb5a79033904dec1813de779e3d548e46`. No submitted reviews or inline review threads were found.
- Push workflow [#52686948322](https://github.com/madhavanvivek/gabenglish/actions/runs/52686948322) completed successfully on exact head `12451516b05ce1e25cacf4df7cc32e3ef9a19bc4`. API typecheck, API tests, curriculum/editorial validators, contracts typecheck/tests, mobile typecheck/unit tests and Android bundle export all passed. This run validates the transcript-length boundary code already present at that head, not the new changes below.
- Branch listing is partial (first 100 entries); do not treat it as exhaustive. The active PR's exact head/base are the continuity refs.

### New focused code change
- Audited `sendReviewedTranscript` after the transcript-length guard was added. Found a real state bug: `messagePersistenceRef.current` was set before the defensive 12,000-character check. Although the text input caps normal UI entry, a rejected over-limit value could return without releasing the persistence lock, preventing subsequent sends in that screen session.
- Moved lock acquisition after the length validation, so rejected text leaves the send path available and no pending message is created.
- Added a contract regression covering the exact 12,000-character accepted boundary and 12,001-character rejection.
- Mobile fix commit: `2aafbc160b8439efb106a1fb63a81bd228c45a93`.
- Contract test commit: `f160520005871cc68d9ea09563263a943eac4085`.
- Exact current branch head must be re-read after these commits; CI for the new head has not yet been verified in this checkpoint. Do not claim the new changes pass until both push and PR workflows finish on that exact SHA.

### Safety and release gates
- Transcript is still learner-reviewed before send; the original provider transcript remains unconfirmed and is not sent automatically. Conversation identity and existing pending-message idempotency checks remain in place.
- No provider was selected, no paid service/API call or credential was used, no audio persistence was added, no curriculum was published, and no PR was merged or production deployment performed.
- PR #391 still needs human code review. Physical Android acceptance remains outstanding; CI Android bundle export is not device acceptance. Stage 1 content remains draft pending educator, fluent Kerala Malayalam editor and learning-design approval.
- Provider/voice choice, paid usage, curriculum approval/publication, merge and production deployment require explicit user authorization.

### Single next implementation step
- Verify push and pull-request CI for the exact current PR #391 head after the two commits above; inspect any failed job and fix it in this same focused PR. Then retain human review and physical Android acceptance as release gates.


## Automation continuation — 2026-12-31 (transcript confirmation UI audit)

### Repository state checked
- Inspected repository branches (first 100 returned; inventory may be incomplete), latest default-branch commits, open pull requests, exact PR heads, workflow runs, and PR #391 review submissions/threads.
- Default branch `main` remains at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`; this handover is not present on `main`. Continue maintaining it on the existing PR #391 branch rather than creating another PR or changing the default branch.
- PR #391 is open, draft, unmerged and mergeable. Before this run it was at `265a368ff53feb63c50c38e424da273f0f8682a8`; no submitted reviews or inline review threads were returned.
- PR #389 remains draft/open at `561fd6128f6198b8c8cf6a013b4d7c27d7b062b4`; exact-head push workflows `52523665228` and `52522150337`, and PR workflow `52522162399`, are successful.
- PR #390 remains draft/open at `674166aeddd1351d76da4febbe3b0284228132e6`; exact-head push workflow `52523962118` and PR workflow `52523964928` are successful.
- PR #391 exact-head `265a368ff53feb63c50c38e424da273f0f8682a8` had successful push workflow `52781736045` and PR workflow `52781743748`.

### New focused code change
- Re-audited the learner-reviewed transcript UI in `apps/mobile/app/gabroo.tsx` against the 12,000-character contract boundary.
- Found a duplicated identical length guard in `sendReviewedTranscript`. Removed the redundant second check without changing the fail-closed behavior or learner-facing validation message.
- Code commit: `e98e17f067bdc2fd9cedcb40bb44fbd4db8d9d29`.
- The latest exact PR #391 head after this commit is expected to be rechecked; no push or PR workflow was returned for `e98e17f067bdc2fd9cedcb40bb44fbd4db8d9d29` at the time of this handover update. Exact-head CI is pending/unverified. Do not claim it passed.
- The duplicate guard was the only code change in this iteration. Existing tests still cover the contract boundary at 12,000 and 12,001 characters; no test source was changed in this iteration.

### Safety, review and release gates
- PR #391 remains open/draft/unmerged and requires human code review. Repository CI success at earlier exact heads does not validate the new commit.
- Physical Android acceptance remains outstanding. CI bundle export does not prove microphone permissions, lifecycle interruptions or device capture behavior.
- Stage 1 content remains unpublished pending educator, fluent Kerala Malayalam, English-language and learning-design review.
- No AI provider was selected, no paid API/service was used, no voice was approved, no curriculum was published, and no PR was merged or production deployment performed.

### Single next implementation step
- Verify push and pull-request CI against the exact current PR #391 head `e98e17f067bdc2fd9cedcb40bb44fbd4db8d9d29`; inspect and fix any failure in the same focused PR before moving to physical Android acceptance.


### Final state recheck — 2026-12-31
- The handover update itself is commit `f9eb9f1fdcebd3a29b032e6097e98d2005e7043a`; this is the current PR #391 branch head at the final recheck.
- Code commit `e98e17f067bdc2fd9cedcb40bb44fbd4db8d9d29` has push workflow `52901678131` in progress (API and mobile jobs). The PR workflow `52901685009` is also in progress against the updated PR head. Neither result is complete; do not claim CI success for the latest code/handover head.
- PR #391 remains open and draft, currently reported non-mergeable while checks are running; no human reviews have been submitted. PR #389 and #390 remain open/draft/mergeable at the exact heads recorded above; their exact-head push and PR workflows passed.
- The next action remains to inspect the two in-progress runs and fix any exact-head failures. No merge, deployment, provider selection, paid service use, voice approval or curriculum publication.


## Automation continuation — 2026-12-31 (single-use voice receipt reservation)

### Implementation
- Rechecked PR #391, which remains open, draft and unmerged on `fix/gabroo-transcript-explicit-confirmation`.
- Continued the server-side learner-reviewed voice handoff audit and confirmed a concurrency gap: separate message request IDs could both pass the initial unconsumed receipt check and invoke the conversation provider before the final transaction serialized consumption.
- Added migration `0039_gabroo_voice_receipt_reservations.sql` with paired `reservation_request_id` and `reserved_at` fields and a partial lookup index. No transcript or audio content is stored by the reservation.
- Added `apps/api/src/gabroo-voice-receipt-reservation.ts`. Its conditional UPDATE atomically reserves a receipt for one request, permits that same idempotent request to reacquire it, and permits recovery after a 60-second stale reservation.
- Updated `apps/api/src/gabroo-conversations.ts` to reserve before invoking the provider; require the same request ID at the final locked receipt check; release reservations on provider failure, invalid provider response, changed/closed conversation, lost entitlement, and write failure; and clear reservation metadata as part of receipt consumption.
- Added `apps/api/src/gabroo-voice-receipt-reservation.test.ts` for one-winner concurrent reservation, same-request reacquisition, and owner-only release.
- Route implementation commit: `8d51cd869be0ea4ce108a1adaa3cd4800b914048`.
- Reservation helper commit: `cdda5600830cb18d74cc44d0eceef1fcebdc3cd1`.
- Reservation tests commit: `6e2badd2edffb2dc3528c4bf68e21051400645a6`.
- Migration commit: `d2dbb83cd5833d4d75263c4e49bf896171783958` (current PR #391 head at checkpoint).
- Exact-head push workflow `52917436796` and PR workflow `52917442281` were in progress when this checkpoint was written. Do not claim CI success until both complete on the exact head. Inspect API typecheck and tests in particular.

### Safety and release gates
- Receipt reservation contains only request identity and timestamp; no raw audio or transcript is written by this change.
- No speech provider was configured or called, no paid usage was incurred, no learner data/progression was changed, no curriculum was published, and no PR was merged or production deployment performed.
- Keep PR #391 draft until exact-head CI and human review. Physical Android acceptance remains outstanding and separate from CI.
- The 60-second stale reservation allows recovery after process interruption; a request still actively executing beyond that lease could theoretically be superseded. The provider timeout is 15 seconds, but this remains a lease-based safeguard rather than a distributed execution guarantee.

### Next step
- Inspect exact-head push and PR CI results for `d2dbb83cd5833d4d75263c4e49bf896171783958`; fix any type/test/migration issue, then update this handover with verified results. Keep merge, provider activation, paid usage, curriculum publication and production deployment behind explicit approval.


### Verification update — 2026-12-31
- The first route edit was caught by API typecheck for an extra closing brace. Corrected in `3a0d2162de6eecd6b77e80eb923ffe7fd1cbe9aa`.
- The first API test run then exposed two compatibility expectations: the PostgreSQL migration inventory omitted migration 0039, and the expired-receipt test expected HTTP 410. Updated the migration inventory assertion, retained the existing 410 / `VOICE_RECEIPT_INVALID` response contract, and extended the PostgreSQL integration test to prove that two different request IDs cannot both invoke the provider with the same receipt.
- Integration coverage also asserts reservation metadata is cleared after successful receipt consumption. Existing unit coverage verifies a single reservation winner, same-request reacquisition, and owner-only release.
- Final code/test head: `85a8d75a899d293760b829bfb9b7996f1e926d56`.
- Exact-head push workflow [#52917916354](https://github.com/madhavanvivek/gabenglish/actions/runs/52917916354): API passed and mobile passed.
- Exact-head pull-request workflow [#52917922406](https://github.com/madhavanvivek/gabenglish/actions/runs/52917922406): API passed and mobile passed.
- The PostgreSQL integration suite, API typecheck, API tests, mobile typecheck/unit tests and Android bundle export passed in these exact-head runs.
- This is repository CI evidence only. It does not replace physical Android acceptance or human code review. PR #391 remains draft/open/unmerged.


## Automation continuation — 2026-12-31 (transcript send-lock recovery)

- Rechecked the mobile reviewed-transcript send path and found the persistence lock was assigned before the 12,000-character validation. A defensive over-limit rejection could therefore leave the screen's send lock held.
- Removed the premature assignment in `apps/mobile/app/gabroo.tsx`; lock acquisition now occurs only after the length check. Existing contract tests continue to cover the accepted 12,000-character boundary and 12,001-character rejection.
- Commit: `4783d81f8b3796d3e37b79a9d818a5e5cb93d750`.
- Exact-head push workflow [#52918898150](https://github.com/madhavanvivek/gabenglish/actions/runs/52918898150): API and mobile passed.
- Exact-head pull-request workflow [#52918905468](https://github.com/madhavanvivek/gabenglish/actions/runs/52918905468): API and mobile passed.
- API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests and Android bundle export passed in both workflows.
- Re-audited API reservation acquisition and final persistence: the receipt is atomically reserved before provider invocation, ownership is checked in the final locked transaction, and successful consumption clears reservation metadata. No additional code gap was confirmed in this pass.
- PR #391 remains open, draft and unmerged. Physical Android acceptance, human code review and editorial approval remain outstanding. No provider configuration, paid recognition calls, curriculum publication, learner progression changes or production deployment.

### Next step
- Continue the Android voice acceptance preparation using the documented non-production/mock-provider checklist. Device-level evidence for both `ml_to_en` and `en_to_ml` is still required; CI bundle export is not device acceptance.


## Automation continuation — 2026-12-31 (voice receipt and pending-message CI verification)

### Exact-head verification
- Rechecked PR #391 on branch `fix/gabroo-transcript-explicit-confirmation`; it remains open, draft, mergeable and unmerged.
- Exact current head at verification: `e17178626bebd710f36c5c88869660d8aadf84f3`.
- Push workflow [#52958197044](https://github.com/madhavanvivek/gabenglish/actions/runs/52958197044) completed successfully: API and mobile jobs passed.
- Pull-request workflow [#52958203893](https://github.com/madhavanvivek/gabenglish/actions/runs/52958203893) completed successfully: API and mobile jobs passed.
- Both workflows completed curriculum seed/prerequisite and editorial-register/audio-gate validators, API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests, and Android Expo bundle export.
- The verified SHA is the current PR head at the time of this check. This is repository CI evidence only; Android device acceptance remains not run.

### Follow-up audit
- Re-read the voice receipt reservation helper and route integration, plus the V3 pending-message storage implementation. Reservation ownership is checked again in the final persistence transaction; cleanup paths release only the owning request's reservation. Pending-message replacement writes a fresh generation before publishing its manifest, preserving the previous generation on write failure.
- No additional defect was confirmed in this narrow review. No speculative code change was made.

### Remaining gates
- Physical Android acceptance remains outstanding for both `ml_to_en` and `en_to_ml`; use the non-production/mock-provider checklist in `docs/qa/GABROO_ANDROID_VOICE_ACCEPTANCE.md`.
- Human code review is still required. Keep PR #391 draft. Do not infer device acceptance from bundle export.
- No provider activation, paid recognition usage, curriculum publication, merge, or production deployment occurred.

### Next step
- Run the documented physical Android voice acceptance against the verified app SHA, capture redacted results for both learning directions, and fix only reproduced defects with focused tests in this same PR.


## Automation continuation — 2026-12-31 (stale voice reservation recovery)

### Exact-head verification
- PR #391 remains open, draft, mergeable and unmerged on `fix/gabroo-transcript-explicit-confirmation`.
- Added PostgreSQL integration coverage for an interrupted voice-receipt request whose reservation is older than the 60-second recovery lease. The test verifies a new request can reserve and consume the receipt, clears reservation metadata, and invokes the provider exactly once.
- Code/test commit: `d3d272a6fc7faeabe8dcb7a36f6fc94af972ab8c`.
- Exact-head push workflow [#52960167229](https://github.com/madhavanvivek/gabenglish/actions/runs/52960167229): API passed and mobile passed.
- Exact-head pull-request workflow [#52960169770](https://github.com/madhavanvivek/gabenglish/actions/runs/52960169770): API passed and mobile passed.
- Both workflows completed API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests and Android Expo bundle export.

### Remaining gates
- Physical Android voice acceptance remains NOT RUN for `ml_to_en` and `en_to_ml`. Use the non-production/mock-provider checklist in `docs/qa/GABROO_ANDROID_VOICE_ACCEPTANCE.md`; CI bundle export is not device acceptance.
- Human code review and curriculum editorial review remain outstanding. PR #391 remains draft.
- No provider activation, paid recognition usage, curriculum publication, merge or production deployment occurred.

### Next step
- Continue with the documented Android voice acceptance preparation and arrange a physical Android/emulator session. Only change code for reproduced defects, with focused regression coverage; preserve all release gates.


## Automation continuation — 2026-12-31 (voice receipt CI close-out)

### Exact-head verification
- Rechecked PR #391 at exact head `267cc616bc6f52424afd239141a9c63647610fb7`; it remains open, draft, mergeable and unmerged.
- Exact-head push workflow [#52961025889](https://github.com/madhavanvivek/gabenglish/actions/runs/52961025889): API and mobile jobs completed successfully.
- Exact-head pull-request workflow [#52961031391](https://github.com/madhavanvivek/gabenglish/actions/runs/52961031391): API and mobile jobs completed successfully.
- API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests, curriculum/editorial validators and Expo Android bundle export passed in both workflows.
- Updated PR #391's validation section to point to these exact-head runs; no application code changed in this documentation/metadata close-out.

### Review and release gates
- PR #391 has no submitted review comments or inline review threads at this check. Human code review is still required.
- Physical Android acceptance remains NOT RUN for `ml_to_en` and `en_to_ml`; the CI bundle export is not device acceptance.
- No provider activation, paid recognition usage, curriculum publication, merge or production deployment occurred.

### Next step
- Arrange the documented non-production Android microphone acceptance session for both learning directions. Keep PR #391 draft and fix only defects reproduced during that session, with focused regression coverage.

## Automation continuation — 2026-12-31 (conversation-scoped transcription consent)

### Repository state and prior verification
- Repository default branch main remains at 49f20dfb9e981cbfc9239d26a5d2f6fa2f597281 (latest commit search on the default branch).
- Existing voice PR #391 is open, draft and unmerged on fix/gabroo-transcript-explicit-confirmation, base fix/gabroo-lesson-speaking-direction at 356d9bceb5a79033904dec1813de779e3d548e46.
- At start of this iteration, PR #391 head was 5eac19f73f0511817c144d2be9b5bf95513b73a5. Exact-head push workflow #52967396668 and pull-request workflow #52967405450 both completed successfully.
- PR #391 has no submitted review records or inline review threads. Keep it draft. Branch search is paginated (first 100 results plus cursor); the inventory is not exhaustive.
- PR #392 (free Class 1 access/device assessment bypass) remains a separate open draft at head 693ab80ac58fa1ba17c2148fa57e4d153ba1f359; do not mix it into this voice PR.

### New learner-privacy fix
- Audited the voice consent lifecycle while preparing the outstanding physical Android acceptance. Found that the transcription consent checkbox could remain selected when a learner switched to a different Gabroo conversation before starting a recording. The capture operation was bound to the new conversation, so a previous conversation's one-recording opt-in could inadvertently carry over.
- Added shouldResetGabrooTranscriptionConsent(previousConversationId,nextConversationId) to the mobile transcription guards. It returns true on any conversation identity change, including leaving a conversation.
- The Gabroo screen now clears transcription consent on conversation changes. This preserves the existing requirement for fresh explicit consent before each recording and prevents consent from crossing conversation boundaries.
- Added focused unit tests for switching conversations, leaving a conversation, and retaining consent while the conversation is unchanged.
- Commits: guard helper b1a85c77130e5c3e041dbc846f384c6963e509d1; regression tests 5e40f0b416d25ee21e25e3e638a172c4614edc26; screen integration c399286aa28aa1df85146734f7681b80f2c44b39.
- GitHub connector file updates succeeded. No local test runner was available in this run; the new tests have not yet been executed here.
- After the code commits, PR #391 head was verified as c399286aa28aa1df85146734f7681b80f2c44b39. Exact-head push and pull-request workflow lookups returned no runs at the immediate post-push check. Do not claim CI passed; recheck once runs are available.

### Release gates and safeguards
- Physical Android acceptance remains NOT RUN for ml_to_en and en_to_ml; use docs/qa/GABROO_ANDROID_VOICE_ACCEPTANCE.md with a non-production environment and approved mock/sandbox mode.
- Human code review remains outstanding. No submitted review or inline review threads were present at this check.
- No AI provider was selected, no paid service/API call was made, no voice was approved, no curriculum was published, no learner progression was changed, and no PR was merged or production deployment performed.
- Stage 1 beginner content remains gated on educator, fluent Kerala Malayalam, English-language and learning-design review.

### Single next implementation step
- Verify the push and pull-request CI workflows against the latest PR #391 head after this handover commit; inspect and fix any failure in the same PR. Then proceed to physical Android microphone/consent acceptance for both learning directions, recording only redacted test evidence.

## Automation continuation — 2027-01-01 (pending voice-message recovery navigation race)

### Repository state at this run
- PR #391 remains open, draft, mergeable and unmerged on `fix/gabroo-transcript-explicit-confirmation`; base is `fix/gabroo-lesson-speaking-direction`.
- Exact current PR head after this implementation: `337295aab34408312ac53558ca17a9bb3e50a968`.
- PR #391 has no submitted GitHub review records. One issue comment contains a prior device-acceptance handoff; it is not an approval review.
- PR #392 remains a separate open draft at `693ab80ac58fa1ba17c2148fa57e4d153ba1f359`; do not mix its free Class 1/device entitlement work into this voice PR.
- Open PR inventory includes #389/#388 (duplicate branch/head with different bases), #387 and numerous older stacked curriculum and Gabroo PRs. Preserve their existing stacks; do not create another PR.
- Branch listing was paginated and this run inspected the first page of 100 branch refs plus the exact active branch. Treat the branch inventory as partial, not exhaustive.
- Repository default branch is `main`; the current voice work remains isolated on the feature branch.

### New vertical-slice fix: stale pending-message recovery
- Re-audited the learner-to-Gabroo recovery path in `apps/mobile/app/gabroo.tsx`. Found a race: the initial screen load could read a saved pending message and await its conversation fetch while the learner opened another conversation. The delayed recovery response checked only the screen-load generation, so it could replace the learner's newly selected conversation with the older pending conversation.
- Added provider-independent `canRestorePendingGabrooMessage` generation guard in `apps/mobile/src/gabroo-pending-message.ts`. Recovery is now allowed only while the original screen-load generation and conversation-action generation are still current and no message-persistence operation is in flight.
- Applied the guard before fetching/restoring the saved conversation and again after the asynchronous conversation fetch. The saved secure pending message remains intact when a newer conversation action supersedes recovery; no stale conversation is activated and no learner message is sent automatically.
- Added unit coverage for the current-load success case and rejection after a newer screen load, learner conversation selection, or message-persistence start.
- Commits:
  - Helper: `87abe3c6227ef8c914a3ce30f61e50798993358f`.
  - Tests: `c146ff83c23b95d392eb9a0bb647b1ce90ae2b13`.
  - Mobile integration: `337295aab34408312ac53558ca17a9bb3e50a968`.
- Exact-head PR workflow `53089000858` and push workflow `53088998182` were queued when checked. The two earlier intermediate push workflows were also queued. Do not claim CI success for this new code head until both exact-head workflows complete and their API/mobile jobs are inspected.
- The immediately preceding PR #391 head `005795792bc0f63b86fe1d1fb9d6408a620e6083` had exact-head PR workflow `52990638379` and push workflow `52990632009`, both completed successfully. Those results do not validate the new commits.

### Existing gates and decisions
- Physical Android acceptance remains NOT RUN for both `ml_to_en` / `en-IN` and `en_to_ml` / `ml-IN`. Follow `docs/qa/GABROO_ANDROID_VOICE_ACCEPTANCE.md` using a non-production environment and approved mock/sandbox recognition only. No device evidence was available in this run.
- Human code review remains pending; keep PR #391 draft.
- Stage 1 beginner curriculum remains gated on educator, fluent Kerala Malayalam, English-language and learning-design review.
- No AI provider or voice was selected or approved, no paid API/service was called, no raw audio or learner transcript was added to QA evidence, no curriculum was published, no learner progress was changed, and no PR was merged or production deployment performed.

### Single next implementation step
- Inspect exact-head push workflow `53088998182` and PR workflow `53089000858` for head `337295aab34408312ac53558ca17a9bb3e50a968`; fix any reproduced type/test failure in this same PR. After CI is green, resume physical Android microphone/consent/recovery acceptance for both learning directions with redacted evidence.

### Verification correction — 2027-01-01
- First CI for the recovery-race change exposed a mobile TypeScript error: the new `canRestorePendingGabrooMessage` helper was used in `gabroo.tsx` but omitted from that file's import list.
- Confirmed the failure from push workflow `53088998182` mobile job `164395919633`; PR workflow `53089000858` mobile job `164395926920` also failed at the mobile typecheck step. This was a real code integration error, not an infrastructure failure.
- Added the missing import in commit `da3b32dad104024e63d4437a5e615e4ed865cc28`.
- New exact code head: `da3b32dad104024e63d4437a5e615e4ed865cc28`. Its push/PR workflows must be checked before claiming the fix passed.
- The handover update itself is documentation-only and must not be used as evidence that application CI passed.

### Single next implementation step
- Verify the mobile typecheck and full API/mobile jobs on the new exact head `da3b32dad104024e63d4437a5e615e4ed865cc28`; inspect and fix any further failures in this same PR, then proceed to physical Android acceptance.


## Automation continuation — 2027-01-01 (pending-message recovery CI close-out)

### Repository and review state
- Active voice work remains on `fix/gabroo-transcript-explicit-confirmation`, PR #391, targeting `fix/gabroo-lesson-speaking-direction`. PR #391 remains open, draft and unmerged.
- The active branch was confirmed by targeted branch search. The current code head for this checkpoint is `da3b32dad104024e63d4437a5e615e4ed865cc28`; the checked-in Gabroo screen includes the missing `canRestorePendingGabrooMessage` import and invokes the guard before and after the asynchronous conversation fetch.
- PR #391 has no submitted review records and no inline review threads at this check. Human review remains outstanding.
- PR #392 remains a separate draft for free Class 1/device assessment access; do not combine it with voice recovery work. Other curriculum/content PRs remain independent and editorially gated.

### Exact-head CI verification
- Queried GitHub Actions for commit `da3b32dad104024e63d4437a5e615e4ed865cc28` by exact commit SHA and trigger event.
- Push workflow [#53089046443](https://github.com/madhavanvivek/gabenglish/actions/runs/53089046443): completed successfully. API and mobile jobs both completed successfully.
- Pull-request workflow [#53089051932](https://github.com/madhavanvivek/gabenglish/actions/runs/53089051932): completed successfully. API and mobile jobs both completed successfully.
- Both workflows passed curriculum seed/prerequisite validation, Stage 1 editorial/audio-gate validation, API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests, and Expo Android bundle export.
- The previous exact-head mobile typecheck failure was caused by the missing import; the import is present on this head and both exact-SHA workflows now pass.
- This is CI/build evidence only. It does not constitute physical Android microphone, consent, interruption or audio-cleanup acceptance.

### Recovery-race implementation confirmed
- The pending-message recovery guard is provider-independent and checks the original screen-load generation, conversation-action generation, and whether message persistence is in flight.
- The Gabroo screen checks the guard after secure pending-message read, before restoring, and again after the asynchronous conversation fetch. If a newer learner action supersedes recovery, the delayed result is ignored and the pending message remains stored; no message is automatically sent.
- Existing unit tests cover a valid current recovery and rejection after a newer screen load, learner conversation selection, or message-persistence start.
- Code/test/integration commits: `87abe3c6227ef8c914a3ce30f61e50798993358f`, `c146ff83c23b95d392eb9a0bb647b1ce90ae2b13`, `337295aab34408312ac53558ca17a9bb3e50a968`; missing import correction: `da3b32dad104024e63d4437a5e615e4ed865cc28`.

### Release gates and safeguards
- Physical Android acceptance remains NOT RUN for `ml_to_en` / `en-IN` and `en_to_ml` / `ml-IN`. Follow `docs/qa/GABROO_ANDROID_VOICE_ACCEPTANCE.md` in a non-production environment with an explicitly approved mock/sandbox mode. CI bundle export is not device acceptance.
- Human code review remains pending; keep PR #391 draft.
- Beginner curriculum remains unpublished pending educator, fluent Kerala Malayalam, English-language and learning-design review.
- No AI provider or voice was selected/approved, no paid service/API call was made, no learner progress was changed, no PR was merged and no production deployment occurred.

### Single next implementation step
- Complete the documented physical Android voice acceptance on the exact tested app head `da3b32dad104024e63d4437a5e615e4ed865cc28` for both learning directions, including the pending-message recovery/navigation race, with a non-production API and approved mock/sandbox recognition. Capture only redacted pass/fail evidence; fix only reproduced defects with focused tests in this same PR.


### Acceptance checklist refinement — 2027-01-01
- Added a physical Android acceptance case for the pending-message recovery/navigation race to `docs/qa/GABROO_ANDROID_VOICE_ACCEPTANCE.md`. The scenario requires a delayed recovery fetch while the learner selects another conversation; it verifies the newer selection stays active, the pending request is neither sent nor cleared, and later retry remains explicit and idempotent.
- Checklist commit: `42eb6cfd6411265fcc53e7ff6c8642d06a06432f`.
- Exact application-code CI remains verified on `da3b32dad104024e63d4437a5e615e4ed865cc28` by push workflow #53089046443 and PR workflow #53089051932, both successful for API and mobile.
- Documentation-only commits `455a99804c7b19353e29f60869f091f45bcc39a0` (handover verification update) and `42eb6cfd6411265fcc53e7ff6c8642d06a06432f` (acceptance checklist case) followed that tested code head. No workflow runs were returned for the first documentation commit when checked; the current branch head after the next handover commit will likewise need its own run lookup. Do not describe documentation-head CI as verified.
- Single next step remains physical Android acceptance on the tested application code head, including the new delayed-recovery case, for both `ml_to_en` and `en_to_ml` in non-production with approved mock/sandbox recognition.


## Automation continuation — 2027-01-01 (secure pending-message cleanup failure)

### New issue found and fixed
- Re-audited the ordinary text-message send path after the voice-receipt terminal-recovery work.
- Found that after Gabroo successfully replied, the mobile screen cleared `pendingMessageRequestRef` and swallowed a failure from `clearPendingGabrooMessage`. If SecureStore failed to delete the manifest, the UI could forget the pending request while its recovery copy remained on disk. A later message could overwrite that unresolved record.
- Updated `apps/mobile/app/gabroo.tsx` so the pending request is cleared from memory only after secure cleanup succeeds. On cleanup failure, the exact original text and request ID remain available; the learner is told to retry that same message rather than edit it or start another. For an idempotent retry, the screen reloads the conversation instead of blindly appending the returned message pair, avoiding a duplicate pair in local UI state.
- Added a SecureStore deletion-failure regression test in `apps/mobile/src/gabroo-pending-message.test.ts`: failed manifest deletion rejects, the saved message remains readable, and cleanup succeeds after the injected failure is removed.
- Implementation commit: `eaa016942bf614259e88651f5379d7e1aa7587ad`.
- Regression-test commit: `4b12f0a2bdd1ebeb2468ae0ff91895404c03ae60`.

### Verification status
- The latest PR #391 head is `4b12f0a2bdd1ebeb2468ae0ff91895404c03ae60`.
- Exact-SHA push and pull-request workflow lookups were made immediately after the commit; neither had returned a workflow run at that time. Do not claim this new change passed CI until both workflows complete and API/mobile jobs are inspected.
- PR #391 remains open, draft and unmerged. No review approvals or inline review threads were present at the preceding check; recheck before any release decision.
- This change does not alter provider selection, paid usage, curriculum publication, learner progression, merge or production deployment.

### Next step
- Verify both exact-head workflows for `4b12f0a2bdd1ebeb2468ae0ff91895404c03ae60`. Fix any type/test failures in the same PR. Then continue physical Android acceptance for both learning directions using the non-production/mock-provider checklist.


### Verification follow-up — 2027-01-01 (workflow IDs discovered after dispatch)
- Rechecked branch and PR after the cleanup regression-test and handover commits. PR #391 is open and draft; current PR head is `1c02b796d2fd42cf9f4c66c5c2e47de26e1c8743`. The immediately preceding application-code/test head is `4b12f0a2bdd1ebeb2468ae0ff91895404c03ae60`.
- Exact code-head workflows for `4b12f0a2bdd1ebeb2468ae0ff91895404c03ae60`: push #53090466818 and pull request #53090469676. Both were still in progress at the latest check. The mobile typecheck had started; no full API/mobile success is claimed.
- Exact current PR-head workflows for `1c02b796d2fd42cf9f4c66c5c2e47de26e1c8743`: push #53090482921 was in progress and pull request #53090487057 was queued at the latest check. These results are not yet known.
- PR #391 has zero submitted review records and zero inline review comments at this check. It remains draft and unmerged. The branch inventory query returned 100 entries on each of its first two pages; this is not an exhaustive branch inventory. The open-PR query returned 100 entries, so treat it as a large, partially inspected PR inventory rather than a confirmed total.
- No device test was run in this environment. The physical Android acceptance gate remains outstanding for `ml_to_en` / `en-IN` and `en_to_ml` / `ml-IN`; use the documented non-production/mock recognition procedure and retain only redacted evidence.
- No provider selection, paid call, voice approval, curriculum publication, PR merge or production deployment occurred.

### Single next implementation step
- Finish inspecting both push and PR CI for code head `4b12f0a2bdd1ebeb2468ae0ff91895404c03ae60` and current PR head `1c02b796d2fd42cf9f4c66c5c2e47de26e1c8743`; fix any reproduced failure in PR #391. Once exact-head CI is green, resume physical Android acceptance for both learning directions.


## Automation continuation — 2027-01-01 (voice-message cleanup retry)

### New issue found and fixed
- Audited the learner-reviewed voice transcript success path after the SecureStore cleanup-failure fix for ordinary text messages.
- Found that when the server had accepted a reviewed voice message but local SecureStore manifest deletion failed, the screen retained the pending request ID but cleared the reviewed transcript and voice receipt from UI state without restoring the exact text to the draft. The normal text retry path also omitted the pending voice receipt ID, which would produce a different idempotency hash and fail to replay the original completed request.
- Updated the normal send path to pass through the pending request's optional voice receipt ID. On voice-message cleanup failure, restore the exact learner-reviewed text to the draft and retain the original pending request and receipt ID. Retrying now reuses the same request identity and receipt context, allowing the API's idempotency response to complete local recovery without creating another learner turn.
- Implementation commit: `2829daa23a3e5423f7da0c2304f7497cb9a81a04`.

### Verification status
- Exact-head push and pull-request CI for this commit must be checked before claiming validation.
- Physical Android acceptance remains outstanding for both learning directions. No provider configuration, paid recognition call, curriculum publication, merge or production deployment was performed.

### Next step
- Run and inspect exact-head API/mobile CI, then continue the voice retry acceptance scenario on a physical Android device using non-production mock recognition.


## Automation continuation — 2027-01-01 (exact-head CI green and curriculum readiness audit)

### Voice recovery CI — verified
- The current PR #391 head at this check is `07f71940cb06259c4264a6bfabadecb26d2542d5`.
- Exact-head push workflow #53090538928 and pull-request workflow #53090542505 both completed successfully.
- Both workflows passed API and mobile jobs. API typecheck, API tests, contracts typecheck/tests, mobile typecheck, mobile unit tests and Expo Android bundle export all completed successfully.
- PR #391 remains open and draft. No submitted review records or inline review comments were present at the latest check. Do not merge or deploy without the required human review and explicit release authorization.
- This supersedes earlier entries in this handover that described the 4b12f0a and 1c02b79 workflows as still running. Those workflows also subsequently completed successfully.

### Stage 1 curriculum readiness snapshot
- Audited the candidate content branch `content/stage1-change-train-ticket`, head `db5e541d7819bc250a1c7ebf5c71837026e11db8`.
- Starter pack contains 39 Stage 1 lessons; all 39 are still marked `draft`.
- Review register contains 39 lesson reviews, 40 listening reviews and 52 enrichment reviews. At this snapshot all 131 items are `pending_review`; the required Malayalam, English and learning-design roles remain pending for lessons/enrichment, and Malayalam, English, listening-assessment and audio-QA roles remain pending for listening scripts.
- Listening recording manifest contains 80 assets; all 80 are `blocked_pending_script_approval`. Script-only entries must not be represented as playable audio.
- The enrichment overlap worksheet contains 13 pending overlap decisions. No merge/retain/replace decision should be inferred from the automated overlap report.
- PR #384 (train-ticket change enquiry, on the content branch) has exact-head push workflow #52967038025 and pull-request workflow #52967045411, both completed successfully; API and mobile checks passed. This is code/schema CI only, not editorial approval or learner-publication authorization.
- Reviewer guide explicitly requires real reviewer identities, exact candidate SHA, ISO-8601 timestamps and substantive notes. Do not invent or backfill human approvals.

### Current release boundaries and next work
- Continue code-level voice recovery work only when a reproducible defect is found. Current PR #391 exact-head CI is green.
- Physical Android acceptance remains outstanding for both `ml_to_en` / `en-IN` and `en_to_ml` / `ml-IN`. It requires a real device and a non-production API with approved mock/sandbox recognition. Do not claim device acceptance from CI.
- Curriculum editorial review is a separate dependency: the 131 review records and 13 overlap decisions require actual reviewers. Do not import or publish draft content, and do not fabricate audio assets.
- No provider or voice was approved, no paid provider call was authorized, no PR was merged and no production deployment occurred.
