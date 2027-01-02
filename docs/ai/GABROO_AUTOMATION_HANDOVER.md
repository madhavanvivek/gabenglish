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

## Automation continuity update — 2027-01-01 21:02 IST

This section supersedes the older repository checkpoint above where branch tips or PR states differ. The earlier historical test records remain historical evidence only.

### Repository and review snapshot

- Active learner PR #392: [Enable free Class 1 access and device assessment bypass](https://github.com/madhavanvivek/gabenglish/pull/392), open, draft, base `foundation/android-device-acceptance`, branch `feat/free-class-one-device-test`. Before this handover update its exact head was `ddfdc82cdb8ff7def033b252f37b069b73bbc90d`; this commit adds a partial multi-chunk SecureStore failure regression test. PR currently has no submitted reviews or inline review threads.
- The preceding exact head `54902b6588f60fddb4ac2d72077424e13f44253d` passed push workflow [#53105902366](https://github.com/madhavanvivek/gabenglish/actions/runs/53105902366) and pull-request workflow [#53105907624](https://github.com/madhavanvivek/gabenglish/actions/runs/53105907624); both API and mobile jobs completed successfully. These runs do **not** validate `ddfdc82`.
- Latest workflow lookup for `ddfdc82cdb8ff7def033b252f37b069b73bbc90d` returned no push or pull-request runs yet. Do not claim CI passed for this commit until runs are discovered and both jobs finish successfully.
- PR #391 remains open/draft; its current observed head is `1ab47b7ff0c15d1ca77d27f1e164a612a663d64a`. It contains the explicit learner transcript-confirmation voice reliability work. Its earlier head and CI results must not be treated as validation of this newer head.
- Other open drafts observed in the repository include PR #393 (assessment evidence normalization), #394 (public website foundation), and multiple Stage 1 curriculum/content branches. Do not stack additional PRs for the pending-message regression; it belongs in #392.
- Branch search confirmed the existing foundation branches, including `foundation/android-device-acceptance`, `foundation/app-skeleton`, `foundation/gabroo-approved-curriculum-context`, and `foundation/gabroo-automation-handover`. The handover file on this active branch remains the continuity source; the file is not present on `main` at this path.

### Completed in this run

- Re-inspected PR #392 metadata, base/head, draft/open/mergeable state, changed-file summary, branch inventory, recent PRs, recent commits, review submissions, review threads and exact-head CI.
- Verified v3 pending-message storage implementation on PR #392: fresh storage IDs keep replacement chunks separate from the currently committed manifest; v2 manifests remain readable and clearable.
- Added a regression test that fails after one replacement chunk has been written. It asserts the original pending message remains readable and the partially written replacement chunk is removed. This exercises the cleanup path beyond a failure on the very first write.
- Commit: [`ddfdc82cdb8ff7def033b252f37b069b73bbc90d`](https://github.com/madhavanvivek/gabenglish/commit/ddfdc82cdb8ff7def033b252f37b069b73bbc90d), `test(mobile): cover partial Gabroo storage write cleanup`.
- No local test command was run in this connector-only environment. CI is pending discovery for this exact commit.

### Remaining blockers and approvals

- Confirm push and PR workflows for `ddfdc82`; inspect API and mobile jobs and fix any failure.
- Physical Android acceptance remains outstanding; CI bundle export is not device evidence.
- Educator review remains required for beginner Malayalam/English curriculum before publication.
- Provider, voice, paid API use, merge and production deployment still require explicit user authorization.

### Single next implementation step

Poll exact-head CI for `ddfdc82cdb8ff7def033b252f37b069b73bbc90d`; if both jobs pass, continue the learner-to-Gabroo teaching slice by reviewing the active voice-confirmation branch's current exact head and its recovery/lesson handoff integration, without selecting a provider or making paid calls.

### CI follow-up — 2027-01-01 21:05 IST

- Handover refresh commit `20601e4511d45bb7eff9c513d8e299a24876cc62` is the PR #392 head at this checkpoint.
- Exact-head push run [#53159449697](https://github.com/madhavanvivek/gabenglish/actions/runs/53159449697) and PR run [#53159454376](https://github.com/madhavanvivek/gabenglish/actions/runs/53159454376) were discovered for `20601e4511d45bb7eff9c513d8e299a24876cc62`. Both were still in progress at the last job poll; API and mobile jobs were running in each. Final conclusions are not yet available.
- PR #391 exact current head `1ab47b7ff0c15d1ca77d27f1e164a612a663d64a` was checked independently. Push run [#53102733661](https://github.com/madhavanvivek/gabenglish/actions/runs/53102733661) and PR run [#53102739736](https://github.com/madhavanvivek/gabenglish/actions/runs/53102739736) both completed successfully, with API and mobile jobs passing in both. PR #391 remains open/draft and unmerged.


## Automation continuity update — 2027-01-02 09:55 IST

### Repository snapshot and exact-head validation
- Active PR #392 is open, draft, unmerged and mergeable; branch `feat/free-class-one-device-test`, base `foundation/android-device-acceptance`.
- Starting head: `b0a217c909aeec1ee921f9696e7eb6054cd7fedb`. No submitted reviews or inline review threads were present.
- Exact-head push workflow [#53159481072](https://github.com/madhavanvivek/gabenglish/actions/runs/53159481072) and pull-request workflow [#53159485708](https://github.com/madhavanvivek/gabenglish/actions/runs/53159485708) completed successfully on `b0a217c909aeec1ee921f9696e7eb6054cd7fedb`; API and mobile jobs succeeded in both.
- The handover file is maintained on this active branch and was not found on `main`; older historical entries above are not current-state assertions unless refreshed here.

### Work completed in this run
- Added a regression in `apps/mobile/src/gabroo-pending-message.test.ts` for the manifest-commit failure boundary: the replacement chunk write succeeds, the manifest write fails, the newly written chunk is removed, and the prior message remains readable.
- This complements the existing partial-chunk-write failure test and covers the final atomic-commit step in V3 SecureStore replacement.
- Test and handover updates are committed together on PR #392. CI for the new commit must be checked separately. No local test runner was available in this connector-only session.

### Current blockers / approvals
- Android device/emulator acceptance remains outstanding for the end-to-end lesson-to-Gabroo flow, Malayalam rendering and lifecycle behaviour.
- PR #391 voice-confirmation work remains a separate open draft; its integration with the current recovery path needs review.
- Beginner Malayalam/English content requires educator, Kerala Malayalam editor and learning-designer review before publication.
- No provider or voice selected; no paid API usage; no merge or production deployment.

### Single next implementation step
- Verify exact-head CI for this new PR #392 commit, then inspect PR #391's current head and its transcript-confirmation handoff against pending-message recovery, keeping the architecture provider-independent.


### Follow-up repository and voice-branch inspection — 2027-01-02 10:02 IST
- Repository branch inventory and open-PR listing were refreshed. The repository has a large number of draft feature/content branches; this run kept the active learner recovery change on PR #392 rather than creating another stack.
- PR #392 new head `73b8f062349eeb54b5d65672117e60f1cfa64e9c` is open/draft and currently reported mergeable. Exact-head push run [#53248063169](https://github.com/madhavanvivek/gabenglish/actions/runs/53248063169) and PR run [#53248069047](https://github.com/madhavanvivek/gabenglish/actions/runs/53248069047) were created; at the last poll both API and mobile jobs were still in progress. Do not claim these checks passed.
- PR #391 remains open/draft, head `1ab47b7ff0c15d1ca77d27f1e164a612a663d64a`, base `fix/gabroo-lesson-speaking-direction`. Its exact-head push run [#53102733661](https://github.com/madhavanvivek/gabenglish/actions/runs/53102733661) and PR run [#53102739736](https://github.com/madhavanvivek/gabenglish/actions/runs/53102739736) both passed API and mobile jobs.
- Integration gap identified: PR #391's pending-message model carries optional `voiceReceiptId` and tight UUID/length validation; PR #392's current model does not yet carry that field and uses a different storage-ID validation policy. Because #391 is based on a different speaking-direction branch, do not merge or blindly cherry-pick it. Reconcile the contract deliberately with regression tests before enabling the combined voice-recovery path.
- New regression on PR #392 covers failure after replacement chunks are written but before the manifest is committed. It verifies rollback of the new chunk and continued readability of the old message. No local test execution was available; CI is the next verification source.

### Updated single next implementation step
- First poll both workflows for `73b8f062349eeb54b5d65672117e60f1cfa64e9c` to completion. If green, implement and test the minimal compatible `voiceReceiptId` persistence/validation contract on the active learner branch, preserving provider independence and not consuming or exposing receipts prematurely.

## Automation continuity update — 2027-01-02 21:02 IST

### Repository snapshot
- PR #392 remains open, draft, unmerged, base `foundation/android-device-acceptance`, head branch `feat/free-class-one-device-test`.
- Exact current head after this run's code/test commits: `75690352c174191140fbd54f31fcffe7f9c38dc0`.
- PR #392 has no submitted review and no inline review threads at this checkpoint.
- PR #391 remains open/draft/unmerged at `1ab47b7ff0c15d1ca77d27f1e164a612a663d64a`; it is the separate explicit-transcript-confirmation branch. No attempt was made to merge or transplant that branch.
- Recent repository inventory includes open PRs #391–#394 plus a large set of earlier curriculum and UI drafts. This run continued on #392 and created no new PR.

### Completed in this run
- Re-read the current #392 pending-message implementation and tests, and compared the pending-message contract with PR #391's current branch.
- Added optional `voiceReceiptId` to the provider-independent pending-message model. If present, it must be a UUID; malformed receipt identifiers are rejected before SecureStore writes. Existing text-only pending messages remain compatible.
- Added tests for receipt metadata round-trip through the existing v3 chunk manifest and rejection of malformed receipt metadata.
- Commits:
  - [`e8130ee8734d107f4342385b005cb5dc5f6856dc`](https://github.com/madhavanvivek/gabenglish/commit/e8130ee8734d107f4342385b005cb5dc5f6856dc) — `feat(mobile): preserve validated Gabroo voice receipt in pending messages`.
  - [`75690352c174191140fbd54f31fcffe7f9c38dc0`](https://github.com/madhavanvivek/gabenglish/commit/75690352c174191140fbd54f31fcffe7f9c38dc0) — `test(mobile): cover Gabroo voice receipt recovery metadata`.
- The current #392 code still does not create or consume voice receipts in the UI; this is deliberately only a backward-compatible storage contract. Full transcript/receipt send and terminal-receipt recovery integration must be reconciled against PR #391's API and UI contract before use.
- No local test command was run in this connector-only environment.

### Exact-head CI
- For exact head `75690352c174191140fbd54f31fcffe7f9c38dc0`, push workflow [#53318016492](https://github.com/madhavanvivek/gabenglish/actions/runs/53318016492) and pull-request workflow [#53318020543](https://github.com/madhavanvivek/gabenglish/actions/runs/53318020543) were discovered.
- Both runs were still in progress at the latest job poll. API and mobile jobs had started; package installation was still running in the mobile job and API containers were initializing. No pass is claimed for this head.

### Blockers and approvals
- Verify both exact-head workflows through completion and inspect any failed job logs.
- Physical Android acceptance remains outstanding for lesson-to-Gabroo handoff, Malayalam rendering, transcript confirmation, pending recovery and interruption/lifecycle behaviour.
- PR #391's receipt reservation/terminal-error semantics still require a deliberate integration review before the optional receipt field is wired into the learner send path.
- Beginner curriculum requires educator, fluent Kerala Malayalam editor and learning-designer review before publication.
- Provider/voice selection, paid API use, merge and production deployment remain unauthorized and untouched.

### Single next implementation step
- Poll push run #53318016492 and PR run #53318020543 for exact head `75690352c174191140fbd54f31fcffe7f9c38dc0`; fix any API/mobile failure, then review PR #391's exact current receipt lifecycle and wire the receipt through the #392 learner send/recovery path only if the API contract can be integrated without changing provider selection or exposing receipt data.
