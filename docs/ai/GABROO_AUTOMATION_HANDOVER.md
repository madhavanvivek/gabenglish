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

## Automation continuation — 2026-12-09 morning

### Fresh repository and review snapshot
- Repository: `madhavanvivek/gabenglish`. The recent default-branch query reports `main` at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281` (`Remove educator screen from default branch; continue on feature branch`). The first 100-branch page is not a complete branch inventory; many feature branches remain.
- The latest open PRs relevant to the current teaching flow are #216, #215, #214 and #213. All are open, draft and unmerged. PR #216 is based on `feature/gabroo-approved-lesson-focus-data` (PR #215's branch); PR #215 is based on the approved-lesson-focus default branch. No submitted reviews, inline review threads or requested reviewers were returned for #215 or #216.
- PR #215 current exact head: `1256aa3c0862781db23b2a7f16f3e924364c84a4`. Exact pull-request workflow run `48093966351` completed successfully. This supersedes an earlier failed run `48004471870` on the older head `fd2ee9738aa7d14ea8f47697e143b5cedc01bfc2`; do not carry that old failure forward as the status of the current head.
- PR #216 current exact head: `396f0cca7d8d117ef37f2f29928933b5a67f86f2`. Exact pull-request workflow run `48069469178` completed successfully. API and mobile jobs both passed. API checks included curriculum/review validation, API typecheck/tests, disposable PostgreSQL migrations, Stage 1 listening import, authenticated listening-review synchronization, recording-readiness gate tests, audio-release gate tests, and contracts typecheck/tests. Mobile typecheck, unit tests and Android Expo bundle export smoke test passed. This is not physical-device acceptance.
- PR #216 has 78 commits and 24 changed files and remains a substantial stacked draft. Keep it unmerged pending human review; do not create another stack on top without a concrete defect.

### Coherent learner-to-Gabroo and listening progress
- PR #215 now carries direction-aware structured role-play anchors derived only from the learner-safe projection of published, educator-approved lesson examples and vocabulary. The provider context identifies whether the target language is English (`ml_to_en`) or Malayalam (`en_to_ml`), preventing Gabroo from confusing the support-language gloss with the target phrase. It also includes non-persistent voice-session word/duration estimates; these are analytics estimates, not vendor billing units. No provider or paid TTS was selected or called.
- PR #216 adds authenticated editorial review of all 33 Stage 1 listening scripts. It imports scripts into database-backed records, preserves existing decisions on refresh, scopes sign-off to assigned reviewer roles and requires three distinct editorial roles. Superadmins can inspect but cannot impersonate a reviewer role. Editorial approval remains separate from recording, audio QA and learner playback.
- PR #216 CI also exercises PostgreSQL-backed import and review synchronization on a disposable CI database. The repository recording manifest remains a separate gate; no audio was created or approved by these checks.
- The earlier provider test failure on the obsolete PR #215 SHA was explicitly inspected: the provider test expected a serialized `roleplayFocusLanguage` value that was missing from that old run's prompt. The current PR #215 head has a later exact-head successful workflow; only that current run is treated as validation.

### Release blockers and approvals
- No human editorial sign-offs were returned. Stage 1 lesson/listening content must remain unpublished until an English educator, fluent Kerala Malayalam editor and learning designer approve the relevant content; listening scripts additionally require listening-assessment review. Do not infer approval from CI or database import.
- Audio remains script-only until script approval, recording and independent audio QA. No paid TTS/AI provider, voice, or provider credentials have been selected or used.
- Physical Android device/emulator acceptance remains unverified; bundle export is only a packaging smoke test.
- No PR merge, production deployment, curriculum publication or production data mutation was performed. Explicit user authorization remains required.

### Single next implementation step
- On the existing PR #216 stack, inspect and exercise the end-to-end reviewer lifecycle with provisioned non-production reviewer accounts for each of the three roles: verify each role sees only its own sign-off action, cannot sign as another role, approved decisions survive an importer refresh, and recording readiness remains blocked until all three distinct approvals. Add a focused regression test for any reproducible gap; do not fabricate reviewer identities or approvals.


## Automation continuation — 2026-12-10 morning

### Repository / PR / review / CI snapshot
- Repository: `madhavanvivek/gabenglish`; default branch observed at `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`. The branch listing endpoint returned a large first page; this is not an exhaustive branch inventory.
- Active listening review PR: [#216](https://github.com/madhavanvivek/gabenglish/pull/216), branch `feature/stage1-listening-script-review`, base `feature/gabroo-approved-lesson-focus-data`. At inspection its head was `d0a0d149305d5efaa8fa1eb4875c3d508a6978da`, open, draft, unmerged and mergeable. No submitted reviews, inline review comments or requested reviewers were returned.
- Exact-head pull-request workflow `48365434667` for `d0a0d149305d5efaa8fa1eb4875c3d508a6978da` completed successfully. API and mobile jobs passed. API included curriculum validation, admin-console syntax check, importer dry-run, API typecheck/tests, disposable PostgreSQL migration/import/review synchronization, recording-readiness and audio-release tests, and contracts checks. Mobile typecheck, unit tests and Android Expo bundle export passed. This is CI/package evidence, not physical-device acceptance or human editorial approval.
- PR #215 remains open/draft/unmerged at branch head `c19aa693a662595579c67b2be4c2f5af3b4fd85f`; its PR description records successful exact-head validation at `3cd29bbffcf73211882189fc892875942e85913c`. Re-check its current exact-head CI before relying on that older SHA. PR #216's successful run is the current listening-review baseline.

### Code change: make review-reset semantics directly testable
- Inspection confirmed the importer preserves sign-offs for unchanged content and clears sign-offs when the source version or script JSON changes. The comparison logic had been embedded in the CLI, leaving its most important review-preservation policy without focused unit tests.
- Added `apps/api/src/listening-script-import-policy.ts` with a pure, deterministic JSON canonicalizer and `shouldResetListeningScriptReviews` policy.
- Added `apps/api/src/listening-script-import-policy.test.ts` covering unchanged content, JSON key-order differences, source-version changes, actual script-content changes, and first import with no prior sign-offs.
- Updated `apps/api/src/import-stage1-listening.ts` to call the tested policy; transactional upsert and reset behaviour are unchanged.
- Commits on the existing PR #216 branch: `b53b91a1ba50e521acd61a38281f924ac3202dbc` (policy), `b6ced2edad5477de44a317f716dca22b182f0fb6` (tests), `57fa5b5e6af96b4f5dcac6f817c3e5b9670ff73c` (importer integration).
- These three commits are not yet CI-validated in this checkpoint. The successful run above validates the previous PR head only. Wait for and inspect CI on the final handover-updated head before marking the change verified.

### Release blockers / approvals
- No reviewer accounts or human sign-offs were provisioned or fabricated in this run. The integration test uses temporary test accounts only in CI and removes its records after the test.
- Stage 1 lessons/listening scripts remain unpublished pending qualified English educator, fluent Kerala Malayalam editor and learning-design review; listening scripts also require listening-assessment sign-off.
- Audio remains script-only until approved scripts are recorded and independently QA-reviewed. No provider, voice or paid service was selected or used.
- Physical Android device/emulator acceptance remains outstanding. No merge, production deployment, production data mutation or curriculum publication occurred.

### Single next implementation step
- Verify API and mobile CI against the exact final PR #216 head after this handover update. If green, next strengthen the importer integration test to execute an actual refresh after three approved sign-offs and prove unchanged source preserves all three while changed source resets all three; do not create reviewer approvals outside disposable test fixtures.


## Automation continuation — 2026-12-10 afternoon

### Fresh repository / PR / CI inspection
- Repository: `madhavanvivek/gabenglish`; default branch `main`. Branch search returned a paginated first page; it is not a complete branch inventory. The continuity handover remains on `feature/stage1-listening-script-review`, not on `main`.
- PR #216, `feature/stage1-listening-script-review` → `feature/gabroo-approved-lesson-focus-data`, remains open, draft and unmerged. Before this iteration its exact head was `762ef25354af731d2d891c22d65625f5c831f511`; no submitted review records were returned. Exact-head push run `48472940590` and pull-request run `48472946783` both completed successfully with API and mobile jobs passing.
- Related PR #215 (approved-lesson speaking focus) remains open/draft/unmerged. Its prior PR description reports successful validation on `3cd29bbffcf73211882189fc892875942e85913c`; re-check its live head before relying on that historical result.
- New implementation commits on PR #216:
  - `94fc2758a4c826cb29ff95657a08bed69f95c61d`: extract reusable transactional importer `apps/api/src/stage-one-listening-import.ts`.
  - `7a099b7ab95a974fe6e7134dca1445e39ff574da`: route the CLI importer through the shared transactional implementation.
  - `dec8af825189b873cde85d7f639aa87f8293d154`: extend PostgreSQL integration coverage to run the actual importer after three authenticated role sign-offs, prove unchanged source preserves all three approvals, and prove changed script content resets all three approvals and reviewer metadata.
- Current PR #216 head after these commits: `dec8af825189b873cde85d7f639aa87f8293d154`. At handover update time, push workflow `48474108257` was queued and no pull-request workflow had yet appeared for this exact SHA. Do not claim the new implementation is CI-verified until both jobs complete on this exact head. GitHub temporarily reported mergeable=false while checks were being created; do not attempt merge.

### Implementation and safety details
- The importer policy is now exercised through the same function used by the CLI and the PostgreSQL integration test, rather than duplicating its SQL logic in the test.
- The integration fixture creates only disposable, uniquely named reviewer accounts and script records, uses three distinct roles, and cleans up sessions, role grants, audit rows, reviews and script rows.
- The test keeps the source version constant for the changed-content case so it specifically proves content-based invalidation. The existing pure policy tests continue to cover source-version invalidation and JSON key-order stability.
- No real reviewer approvals were created. No curriculum was published, no audio recorded or approved, and no learner data was changed.

### Release blockers / approvals
- Human review remains outstanding for the beginner lessons and listening scripts, including Kerala Malayalam naturalness and listening assessment. Database/test approvals are not educator approvals.
- Physical Android device/emulator acceptance remains outstanding; Android bundle export is not device acceptance.
- No AI provider or voice selected, no paid API/service calls, no merge, production migration, production deployment or curriculum publication.
- PR #216 remains draft and unmerged; explicit user authorization remains required for merge/deployment/provider/voice decisions.

### Single next implementation step
- Verify API and mobile push and pull-request workflows against exact head `dec8af825189b873cde85d7f639aa87f8293d154`; inspect job logs and fix any concrete failure. If green, continue with the first provisioned non-production reviewer-account lifecycle check and Android device acceptance when hardware is available.


## Automation continuation — 2026-12-10 evening

### Repository / PR / exact-head CI
- Active repository: `madhavanvivek/gabenglish`. Continue on the existing Stage 1 stack; do not start a replacement project.
- PR #216, `feature/stage1-listening-script-review` → `feature/gabroo-approved-lesson-focus-data`, remains open, draft and unmerged. Current implementation head for this checkpoint: `c9f7bdcb5c34ce5752647c9ef574a0a5e0f3c152`.
- Exact-head push workflow `48474411552` completed successfully. API and mobile jobs both passed.
- Exact-head pull-request workflow `48474417313` completed successfully. API and mobile jobs both passed.
- API CI includes typecheck/tests and the disposable PostgreSQL integration suites after applying migrations. Mobile CI includes typecheck, unit tests and Android Expo production bundle export. The bundle export is not physical-device acceptance.
- PR #216 remains draft/unmerged; no merge or deployment was performed.

### New end-to-end private audio lifecycle regression
- Added `apps/api/src/stage-one-listening-audio-lifecycle.integration.test.ts` (commit `c9f7bdcb5c34ce5752647c9ef574a0a5e0f3c152`).
- The PostgreSQL-backed test provisions disposable superadmin and independent audio_qa accounts, inserts a script with all three editorial sign-offs, and creates a recordable audio slot.
- It exercises the real HTTP routes for upload-intent creation, recording finalisation using storage-inspected metadata, private QA preview, and all-twelve-check independent QA approval.
- A deterministic in-memory private storage adapter simulates the signed upload and stored object. No external storage provider, credential, network upload or paid service is used.
- It verifies that the approved-playback grant service rejects the asset before QA, that QA preview/decision responses do not enable learner playback, and that a playback grant can be issued only after the database records independent QA approval.
- It checks uploader/reviewer identity separation, persisted checksum/provenance, and audit events for upload intent, finalisation, QA preview and approval. Test accounts, sessions, audit rows and audio/script fixtures are cleaned up.
- Exact-head push and pull-request CI both passed with this integration test included.

### Current implementation boundary and blockers
- The storage interface and lifecycle are provider-neutral. Production `buildApp` still injects no storage adapter, so recording routes remain safely unavailable (503) until an explicitly selected and configured private provider is implemented.
- Do not select a storage vendor, create credentials or incur paid service usage without user authorization. Next storage implementation should follow an explicit provider choice and security review.
- No actual Stage 1 audio was recorded, no human QA approval was made, and no learner playback was enabled by this test.
- All 33 listening scripts and 66 recording slots remain subject to their existing editorial/recording/QA gates. CI fixtures are not human editorial sign-offs.
- Physical Android device/emulator acceptance remains outstanding.
- No merge, production migration/import, production deployment, curriculum publication, provider selection or paid service call occurred.

### Next implementation step
- Continue the recording/QA administration experience against the now-tested lifecycle: inspect the admin-console UI and API wiring for recording upload, independent QA preview and decision handling; add focused UI/API contract tests without selecting a production storage provider. Once the user selects a private storage provider, implement its server-side adapter and run the same lifecycle suite against it.


## Automation continuation — 2026-12-10 late evening

### Latest Stage 1 recording desk implementation
- PR #216 remains open, draft and unmerged on `feature/stage1-listening-script-review`; no merge or deployment was attempted.
- Added authenticated `GET /api/v1/admin/educator/curriculum/listening-scripts/audio/recording-queue`, restricted to superadmin. It returns only slots in `ready_to_record` and omits private object keys and storage metadata.
- Added API tests for the recording queue's role restriction and safe response projection.
- Added a superadmin-only Recording tab to `apps/admin-console/index.html`. It lists approved recording slots, accepts M4A files up to 8 MiB and a speaker identifier, requests the server-generated short-lived upload intent, uploads using the exact signed method/headers, then calls finalisation. It does not store signed URLs or provider credentials in the console.
- The existing independent Audio QA tab remains separate: QA reviewers must load the short-lived private preview, complete all twelve checks, and submit a distinct QA decision. The UI expires the preview state and requires a fresh preview before submission. QA approval still does not publish audio or enable learner playback.
- Extended `scripts/validate-admin-console.mjs` to syntax-check the inline console script and assert recording queue, signed upload, finalisation, preview-expiry and QA-review wiring.
- Related commits: `34e74f8aaba274a5e7f387bbc07445185bb49f45` (recording queue route), `081a5ddf9898f2631bb2cbcee15cbeb6b7486017` (route tests), `db52083725399fe47c0b58ddd90c6d7a13b3be8b` (recording desk UI), `c630e26d2ff8c042893ce8f7db59c593e0a382e3` / `37212a476d348d8c8e45c406b043e4e819128dfd` / `f75e8ed3c9356821f7bd2ee6e4b4d589748cf41e` (console validation assertions and correction).
- CI exposed a pre-existing mobile transcription interruption-handler declaration defect while these changes were being verified. The faulty self-reference/order was corrected in the existing branch; the latest exact-head workflows validate the corrected mobile TypeScript.

### Exact-head verification
- Latest inspected branch head: `9c9e5e4fb0a3c544e6d7023d7f9e6de1cc1ee82b`.
- Push workflow `48475114975`: completed successfully; API and mobile jobs passed.
- Pull-request workflow `48475122135`: completed successfully; API and mobile jobs passed.
- API checks include the PostgreSQL-backed upload → finalisation → independent preview → twelve-check QA → approved playback-grant lifecycle test, recording-queue route tests, and admin-console syntax/wiring validation.
- Mobile checks include TypeScript, unit tests and Android Expo production bundle export. The export is not physical-device acceptance.

### Provider and release boundary
- The admin recording desk and API contract are ready for a compatible private-storage adapter, but production still injects no adapter. Recording upload/finalisation therefore remains unavailable in production until a provider is selected and securely configured.
- Do not choose a storage vendor, create production credentials, enable CORS policies, or incur paid service usage without the user's explicit provider decision and security review.
- The E2E storage adapter is in-memory test infrastructure only. No real audio was recorded or uploaded, no human QA decision was made, and no learner playback was enabled.
- Stage 1's 33 listening scripts and 66 recording slots remain gated by actual editorial approval, recording and independent QA. Physical Android device/emulator acceptance remains outstanding.
- No production import/migration, curriculum publication, PR merge or deployment occurred.

### Next implementation step
- Obtain the user's explicit choice of private object-storage provider. Then implement its server-side adapter (create-only signed uploads, private object inspection/checksum/duration probing, short-lived playback grants, and CORS policy), run the existing PostgreSQL E2E lifecycle suite against that adapter, and keep learner playback blocked until real independent QA evidence exists.
