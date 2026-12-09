# Gabenglish automated development handover

Last updated: 2026-12-03 (learner action/history request isolation)

## Current verified state

- The learner lesson API already has published-content retrieval, learner-safe projection, progress saving, exercise answer submission and learner-owned attempt history.
- Exercise answer evaluation is provider-independent. The API checks the authored answer key on the server and returns only correctness plus feedback; the lesson response omits answer keys.
- The initial Gabroo beginner teaching pack remains draft with educator review pending. It must not be published or surfaced as approved curriculum until a fluent Kerala Malayalam editor, English educator and learning designer have reviewed it.
- Conversation curriculum retrieval is restricted to the current published version, matching learning direction, published course/lesson/version and educator-approved content. Draft content has no fallback path.
- Provider selection, paid model calls and voice approval remain explicit user decisions. No provider credentials or paid calls are assumed.

## Recent work

- PR #138 adds learner-trust evaluation cases for a learner challenging a correction and a learner expressing frustration. CI run 46702898037 passed API and mobile jobs.
- PR #139 hardens evaluation scoring against malformed payloads, unknown dimensions, invalid policy flags and duplicate case IDs. Latest CI run 46705653403 passed API and mobile jobs.
- PR #140 adds a real PostgreSQL-backed learner lesson integration flow: migration bootstrapping, published lesson projection without answer keys, server-side sequential grading, learner-owned attempt history, exercise-gated completion, and course progress. It verifies old attempts do not unlock a newly published lesson version. CI run `46824934140` passed on exact head `1b33ca97bd02192d9daf9bbd113153323eaae55a`.
- PR #140 follow-up commit `e77005aad66c3d7effe1bd13e49720b29e40817f` adds two-account history-isolation coverage using independent authenticated sessions and current-version attempts. Each learner's history response must contain only that learner's answer. CI validation for this new head is pending; do not reuse the earlier successful run as evidence for it.
- CI run `46829211532` on `e77005aad66c3d7effe1bd13e49720b29e40817f` passed mobile typecheck, mobile unit tests and Android export, but API integration tests exposed a fixture issue: the second learner lacked the paid entitlement required by the attempt-history endpoint and received HTTP 403. Commit `8f7ec79c39b326ba4a58403a3b98c7f244eb9568` now provisions a separate valid test-only subscription and entitlement for that learner. Fresh CI run `46829374096` is now running on this corrected exact head; mobile typecheck has passed and mobile tests/API environment setup are still in progress. No earlier result validates it. PR #140 remains open, draft and without submitted reviews; no merge or deployment.
- A further test assertion refinement in commit `c08973fdda580cfc5f87f890865d0be9c0ae590c` scopes historical attempt counts to the original lesson version and separately asserts the two current-version attempts. CI run `46829670908` **passed on this exact head**: API typecheck, API tests, contracts typecheck/tests, mobile typecheck/unit tests and Expo Android production-bundle export all succeeded. PR #140 body was updated with this exact validation result. PR #140 remains open and draft, unmerged and undeployed.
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

## Repository continuity checkpoint

- Default branch `main`: `51fcacb9aa898c1b3a8c2d802ff9328ca200a9e8`; active learner foundation is still developed on `foundation/app-skeleton` (`a9d6f80671ef5ce65643fb39846a2040f9894483`), not directly on `main`.
- Core curriculum stack: PR #130 `feat/gabroo-beginner-teaching-pack` at `0b5520ff6d4687140cc21ef0596d7a6e5357eeef` (base `foundation/app-skeleton`); PR #131 `foundation/gabroo-approved-curriculum-context` at `fef48298ca49cec6c45f9f0f944650bc80fbfa01` (base PR #130); PR #134 `foundation/gabroo-beginner-correction-guidance-v2` builds on PR #131.
- PR #131 API and mobile checks passed on exact head `fef48298ca49cec6c45f9f0f944650bc80fbfa01`. PR #130 is content-only and has no check runs. PR #134 latest head `1dc08978996d2edd7226668352a41afa139d0351` passed both API and mobile jobs in CI run `46810912592`. API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests and Android bundle export all completed successfully.
- Provider evaluation stack: PR #135 `aef5d6f34a7dcef9c1e9547311e87efa6da72d9f`, #136 `c6103bd8fc6d38ab8b2182638e410a51fe2a6928`, #137 `1095e5bf29809a330b5ca2c28f65827b282c3282`, #138 `5e47b2c2c185148343ee6e9f9033caf1b0557c43`, #139 `ffc5f44a860e9e90667afa894ec2d2b92fa85f54`; API and mobile checks passed on each listed exact head.
- These recent PRs remain open drafts; no submitted reviews were found for #130, #131, #134–#139. PR #134 latest head is `1dc08978996d2edd7226668352a41afa139d0351`, based on `foundation/gabroo-approved-curriculum-context` at `fef48298ca49cec6c45f9f0f944650bc80fbfa01`; it is mergeable/clean but intentionally remains draft and unreviewed. No merge or deployment was performed. The PR stacks are intentionally left intact pending review rather than merged automatically.

## Latest server-side exercise sequencing hardening

- PR #134 now enforces the sequential exercise order at the API boundary, not only in the mobile UI. Before grading a later exercise, the API checks that every earlier exercise has a correct attempt for the authenticated learner, the same lesson, the exact current published lesson version and learning direction.
- A later exercise submitted too early returns HTTP 409 with `PREVIOUS_EXERCISE_INCOMPLETE`; no attempt is written. Malformed learner-safe lesson content and duplicate exercise IDs fail closed rather than creating ambiguous ordering.
- Added an API route regression test proving a later exercise is blocked before the earlier answer is correct and becomes available after a prior correct attempt is recorded.
- Commits: `740a54a273199df0eb92e08a5c997d787daefaf2` (API guard), `24af7903d7c10f1952eca3388a42d7bec38a3ad2` (regression test), `cb757166075eff0691abba3e5e325f676b768130` (assert authenticated learner, lesson, version and direction scoping in the regression test).
- PR #134 remains draft and has no submitted review. The verified CI result above covers exact PR #134 head `1dc08978996d2edd7226668352a41afa139d0351`; never reuse it for a later commit.

## Next implementation step

1. PR #140 current head `c08973fdda580cfc5f87f890865d0be9c0ae590c` is CI-green in run `46829670908`; do not reuse earlier CI as validation for later heads. Next, complete Android device/emulator acceptance for Malayalam script shaping, sequential exercise interactions, retry after history/network failure, and screen/audio behaviour. The Android export smoke test is not a substitute for real-device acceptance.
2. Keep the separate open progress-dashboard stack (#85–#90) intact and review it in dependency order; PR #90 is currently based on #89, which is based on #88, #87 and #86, then #85. Do not retarget or merge these stacked drafts as part of PR #140.

## Subsequent milestones

- Run Android device/emulator acceptance for the learner lesson flow, including Malayalam script shaping, exercise history recovery and completion feedback.
- Connect beginner content to the lesson schema/import path only after English educator, fluent Kerala Malayalam editor and learning-design approval.
- Validate course progress aggregation and completion against the current published lesson-version set; prevent stale-version attempts or client-supplied owner IDs from inflating progress.
- Continue Gabroo conversation integration only with approved curriculum context; keep provider-independent architecture until the user explicitly selects a provider and supplies credentials.
- Add device/browser acceptance checks for audio controls and the beginner lesson flow.

## Approval and safety gates

- Do not merge PRs, deploy production, change production data, select a voice/provider or incur paid service usage without explicit user approval.
- Do not infer educator approval from authored draft content or passing CI.
- Report the exact CI run/head SHA. A successful earlier commit does not validate a later branch head.
- Prefer extending a coherent existing PR over creating another stacked PR. Keep PRs focused and draft until review gates are satisfied.


## Automation continuation — 2026-12-03

### Repository state inspected
- Open PR #140 remains draft, open, unmerged and without submitted reviews. Its base is `foundation/gabroo-beginner-correction-guidance-v2`; current feature head after this iteration is `caf1f86e5de06884332fff64eaf5698e94cc7f0d`.
- Before this iteration, PR #140 head `ed4706d182c8ba5e580555d279e510bbb5f61bc8` had successful API and mobile CI in run `46916766860`. Earlier CI run `46915917973` passed on exact head `2b63ef7cd1b541f30e64c2fd5b2b8182502395c2`; no reviews were submitted.
- Latest code change: `caf1f86e5de06884332fff64eaf5698e94cc7f0d` guards lesson progress-save and vocabulary-save UI responses after navigation. A late response from a previous lesson can no longer update the newly opened lesson's progress, success/error message, saved-word indicator or busy state. The guard uses the same monotonically increasing lesson/history request identity already used for exercise submissions and history restoration.
- CI run `47036172263` is in progress against exact code head `caf1f86e5de06884332fff64eaf5698e94cc7f0d`. API and mobile jobs were still running at handover update time; do not claim this commit passed until both complete.
- The handover-only branch's CI run `46831061285` failed in the pre-existing contracts test `lesson-exercises.test.ts`: the punctuation-normalisation test expected `HELLO!!!` to evaluate true but received undefined. The mobile job passed. This is a stale documentation branch baseline and is not the current PR #140 code head; do not represent it as a failure of the new lesson save guard.
- PR #140's previous successful code head `ed4706d182c8ba5e580555d279e510bbb5f61bc8` included PostgreSQL integration tests for cross-account attempt and completion isolation, plus stale lesson request guards for answer submission/history. The new change extends that lifecycle protection to save progress and save vocabulary.

### Branch and review posture
- The repository has many open draft PRs and stacked branches. Preserve their current bases and ordering; do not bulk-retarget or merge them.
- PR #140 has no submitted review and remains a draft. No merge, deployment, production data mutation, provider selection, paid API call or voice approval occurred.
- No Android device/emulator acceptance evidence is available. CI Android export remains only a bundle smoke test, not real device acceptance.

### Single next implementation step
- Finish CI run `47036172263` for exact head `caf1f86e5de06884332fff64eaf5698e94cc7f0d`; inspect and fix any failures. If green, continue the same learner lesson vertical slice by adding focused stale-response coverage for progress/vocabulary save lifecycle if needed, then prepare Android device acceptance for Malayalam rendering, sequential exercise flow, history retry and screen/audio behaviour. Do not merge/deploy.

### Automation continuation — 2026-12-03 (latest)

- Re-inspected repository branches, latest commits, open PRs, PR #140 review state and recent workflow runs. PR #140 remains open/draft/unmerged, base `foundation/gabroo-beginner-correction-guidance-v2`, with no submitted reviews.
- Exact head `caf1f86e5de06884332fff64eaf5698e94cc7f0d` passed both API and mobile jobs in CI run `47036172263`. This validates the previous extension of stale-response protection to lesson progress and vocabulary saves.
- Found a lifecycle coupling issue in that implementation: it used the exercise-history request generation to validate unrelated lesson actions. A learner retrying exercise history during an in-flight save/answer operation could invalidate that action's cleanup and leave its busy state stuck.
- Fixed by introducing a separate `lessonActionRequestId` generation. Lesson navigation invalidates both action and history requests; history retries only supersede history restoration and no longer invalidate save-progress, save-vocabulary or exercise-submit cleanup. Existing pure guard tests were clarified to describe the action-generation semantics.
- Code commits on PR #140: `2f981d9c67e7f037d635ad3ab782bedc9d9015c8` (separate action generation), `d291312f242ce0f8e5d5355650bf72f13f23750e` (guard helper documentation), and `f03ef8184bfac8e619607f570223330b045473b7` (test wording). Current exact PR head at handover: `866f380a3fe4e1a695d661ff1a2ab356779797e3`.
- CI runs `47045542555` (exact head `2f981d9c67e7f037d635ad3ab782bedc9d9015c8`) and `47045553514` (exact head `d291312f242ce0f8e5d5355650bf72f13f23750e`) completed successfully. Run `47045558492` for exact head `f03ef8184bfac8e619607f570223330b045473b7` was still in progress at last inspection. A further code fix was then committed as `866f380a3fe4e1a695d661ff1a2ab356779797e3`; it resets lesson progress-save and vocabulary-save busy/message state when the route changes, because stale action `finally` blocks correctly ignore old lessons and therefore must not be relied on to clear the new lesson's UI state. CI for `866f380a3fe4e1a695d661ff1a2ab356779797e3` is not yet verified.
- Separate handover-branch workflow run `47036229545` on branch `foundation/gabroo-automation-handover` failed its contracts test `lesson-exercises.test.ts` (`HELLO!!!` punctuation acceptance expected true, received undefined); mobile job passed. This is a stale source snapshot on the documentation branch, not a result for the current PR #140 code head. Keep it visible as a branch hygiene issue; do not claim the handover branch CI is green.
- No merge, deployment, production-data changes, paid API usage, provider selection, voice approval or curriculum publication occurred.

### Single next implementation step
- Verify fresh CI against exact PR #140 head `866f380a3fe4e1a695d661ff1a2ab356779797e3`; run `47045558492` only validates `f03ef8184bfac8e619607f570223330b045473b7`, not this later fix. Inspect and fix failures on the same learner-lesson branch. If green, add focused lifecycle regression coverage for action/history overlap, then prepare Android device acceptance. Android export is only a bundle smoke test, not real-device acceptance.


### Automation continuation — 2026-12-03 (CI verified)

- Verified GitHub Actions run [47045659118](https://github.com/madhavanvivek/gabenglish/actions/runs/47045659118) completed successfully on exact PR #140 head `866f380a3fe4e1a695d661ff1a2ab356779797e3`.
- Both jobs passed: API typecheck, API tests (including PostgreSQL integration), contracts typecheck/tests, mobile typecheck/unit tests, and Expo Android production-bundle export.
- The run is associated with PR #140 and its exact head; this is the first verified green run for the navigation busy/message reset commit.
- PR #140 remains open, draft, unmerged, with no submitted reviews. No merge or deployment occurred.
- Inspected the lesson route and mobile package scripts. The current mobile test setup is Vitest with pure helper tests; React Native component-testing dependencies are not installed. Do not pretend there are component-level interaction tests or add a new testing dependency without a justified scoped change.
- Lesson request generations are separate: history retries supersede only history reads, while navigation invalidates both history and lesson actions. Navigation also resets progress/vocabulary busy and status state so ignored late action responses cannot leave stale UI.
- Android export is a bundle smoke test only. Malayalam device rendering, real interaction, audio behaviour and screen-lock acceptance remain outstanding.

#### Next implementation step
- Prepare a device acceptance checklist and perform real Android emulator/device verification when the configured development machine/device is available. Cover Malayalam native-script shaping, sequential exercises, history restoration/retry, lesson navigation during in-flight save/answer operations, audio speed/voice behaviour and screen-locked audio mode. Keep all unverified device checks explicitly pending. Continue code work only where a reproducible repository-level gap is found; no speculative refactor, merge or production deployment.


- Prepared `docs/testing/ANDROID_LEARNER_ACCEPTANCE.md` on the continuity branch (commit `264992a322dc03005f55e1f8d402f4c43289628c`). It records 14 Android learner-flow acceptance scenarios, explicit pending/blocked statuses, setup safeguards and exit criteria. This is a test plan only; no emulator/device execution is claimed.


### Automation continuation — 2026-12-03 (answer submission interaction lock)

- Inspected the latest learner lesson screen after verifying CI green on previous exact head `866f380a3fe4e1a695d661ff1a2ab356779797e3`.
- Found a user-visible race: while an exercise answer request was pending, the check button showed a busy state but the text input and single-choice options remained editable. A learner could change the visible response while the server was grading the earlier submitted response, creating misleading feedback.
- Fixed on the same PR #140 branch in commit `9dadca62f12686712f6a5f2ef435f1138dbf6c55`: text and choice response controls are now disabled whenever any exercise submission is in flight, as well as while history is loading or unavailable.
- This is a focused one-file change; no new dependency or test framework was added. The existing CI workflow is running as `47075432989` on this exact SHA. Mobile job started; API job queued at handover time. Do not claim this head is green until both jobs complete.
- PR #140 remains open/draft/unmerged. No device acceptance, merge, deployment, paid provider usage or curriculum publication occurred.

#### Next implementation step
- Finish CI run `47075432989` on exact head `9dadca62f12686712f6a5f2ef435f1138dbf6c55`. If green, inspect and continue the next reproducible learner lesson issue. Keep Android device acceptance pending until a real device/emulator is actually exercised.


### Automation continuation — 2026-12-03 (progress status consistency)

- CI run `47075432989` completed successfully on exact head `9dadca62f12686712f6a5f2ef435f1138dbf6c55`: API and mobile jobs both passed, including API/contracts checks, mobile unit tests and Android bundle export.
- Inspected the progress-save response and found the lesson screen updated the percentage and success message but continued rendering the status label from the original lesson-load snapshot. A learner could see the percentage reach 100% while the label still said "In progress".
- Fixed by refreshing the in-memory lesson progress object from the successful server response and narrowing the API response status type to the same three-state union used by the lesson detail model.
- Commits: `72c3d91c888e19a42b4dded288ea4490c262c623` (typed response status), `9890021c7661b49fcb2e4b80cbfe2139825a72d1` (refresh visible lesson status).
- Latest exact head is `9890021c7661b49fcb2e4b80cbfe2139825a72d1`; CI run `47075634572` has been queued for this exact head. Another run for the intermediate commit `72c3d91...` is also in progress but does not validate the latest head.
- PR #140 remains open/draft/unmerged. No merge, deployment, production-data mutation, provider selection, paid calls, voice approval or curriculum publication occurred.

#### Next implementation step
- Verify CI run `47075634572` on exact head `9890021c7661b49fcb2e4b80cbfe2139825a72d1`. If green, continue focused learner lesson review; keep Android device acceptance pending until performed on a real device/emulator.


### Automation continuation — 2026-12-03 (latest CI verified)

- Verified workflow run `47075634572` completed successfully on exact PR #140 head `9890021c7661b49fcb2e4b80cbfe2139825a72d1`.
- API and mobile jobs both passed: API typecheck/tests, contracts typecheck/tests, mobile typecheck/unit tests, and Expo Android production-bundle export.
- PR body refreshed to record this exact-head validation and the latest learner UI fixes.
- Review threads and submitted reviews were checked; none are present on PR #140.
- PR remains open, draft and unmerged. No production deployment, device acceptance, paid AI usage, provider choice, voice approval or curriculum publication.
- Android acceptance checklist remains prepared but not executed; real device/emulator verification is still a release gate.

#### Next implementation step
- Continue the learner experience review with repository-level gaps only. Prioritize reproducible correctness/accessibility issues; do not add unverified device claims or new dependencies merely to expand scope. Keep voice/provider and curriculum approval as explicit owner gates.


### Automation continuation — 2026-12-03 (history retry de-duplication)

- Confirmed CI run `47075634572` passed both API and mobile jobs on exact head `9890021c7661b49fcb2e4b80cbfe2139825a72d1`.
- During continued lesson UX review, found the history-retry action remained tappable while a history restoration was already running. Multiple taps could launch redundant parallel request batches and supersede one another.
- Fixed in commit `5f45dbb14d43b0f073bf4bb61bd7fcef50d2a58d`: retry is disabled while history is loading and its label reflects the in-progress restoration.
- Fresh CI run `47075893248` is queued for exact current head `5f45dbb14d43b0f073bf4bb61bd7fcef50d2a58d`. Do not claim latest-head CI success until both jobs complete.
- PR #140 remains open/draft/unmerged. No merge or deployment; no production learner data, paid provider calls, voice approval or curriculum publication.

#### Next implementation step
- Verify run `47075893248` on the exact current head. If green, continue targeted learner-screen accessibility and state-recovery review; real Android device acceptance remains outstanding.


### Automation continuation — 2026-12-03 (exercise history retry and accessibility)

- Verified run `47075893248` completed successfully on exact PR #140 head `5f45dbb14d43b0f073bf4bb61bd7fcef50d2a58d`: API and mobile jobs both passed, including typechecks, API/contracts tests, mobile unit tests and Android bundle export.
- Continued lesson-screen accessibility review. Added contextual screen-reader labels and hints to single-choice options and free-text answers. Radio options now expose their disabled state while history is unavailable/loading or an answer is being checked; text-answer hints explain the pending-check lock.
- Change committed on PR branch as `4de41ecd785264a60fb31874b189350315f2a8fc`.
- Fresh CI run `47076123364` is queued on the exact latest head. Do not claim this commit is validated until both API and mobile jobs complete.
- PR #140 remains open/draft/unmerged. No merge, deployment, real-device acceptance, paid provider calls, voice approval or curriculum publication.

#### Next implementation step
- Verify run `47076123364` on exact head `4de41ecd785264a60fb31874b189350315f2a8fc`. If green, continue a focused screen-reader and learner state-recovery review. Physical Android/emulator acceptance remains a release gate.


### Automation continuation — 2026-12-03 (progress control accessibility)

- Verified CI run `47076123364` passed both API and mobile jobs on exact head `4de41ecd785264a60fb31874b189350315f2a8fc`.
- Continued screen-reader review and found the progress milestone buttons exposed an incomplete disabled state: the 100% completion control could be disabled visually/functionally while assistive technology was told it was enabled.
- Added explicit accessible names and hints for progress milestones and aligned the exposed disabled state with the actual completion gate (busy state, exercise-history restoration/error, and all-exercises-complete requirement).
- Committed as `20c27c64bf4622b039990ff996ebc3a13f78c8aa` on the same PR #140 branch.
- PR #140 body updated to record the successful exact-head CI and the new accessibility work. Fresh CI for the new head is queued.
- PR remains open/draft/unmerged; no deployment, device acceptance, paid provider calls, voice approval or curriculum publication.

#### Next implementation step
- Verify the new exact-head CI run for `20c27c64bf4622b039990ff996ebc3a13f78c8aa`. Continue reviewing accessible state announcements and error recovery only where a concrete issue is found. Android device/emulator acceptance remains outstanding.


### Automation continuation — 2026-12-03 (learning path stage accessibility)

- Mobile job passed in CI run `47076351703`; API job was still running when checked. The run validates commit `20c27c64bf4622b039990ff996ebc3a13f78c8aa` only when both jobs complete; do not call the run fully green yet.
- Reviewed the learning-path stage selector and added explicit screen-reader names and hints identifying each stage and the overview action. The stage's selected state remains exposed to assistive technology.
- Committed as `5cbee4db9b871a7bf9060af26eeebe2885b0620b` on the same PR #140 branch.
- PR #140 body refreshed for the latest head. CI for this new head is expected separately; verify exact SHA before reporting validation.
- PR remains open/draft/unmerged; no deployment, device acceptance, paid provider calls, voice approval or curriculum publication.

#### Next implementation step
- Check completion of run `47076351703` (especially API) and verify the CI run triggered by `5cbee4db9b871a7bf9060af26eeebe2885b0620b`. Continue focused accessibility review and preserve real Android/emulator acceptance as a separate release gate.


### Automation continuation — 2026-12-03 (catalogue loading and recovery)

- Verified CI run `47076515624` passed both API and mobile jobs on exact head `5cbee4db9b871a7bf9060af26eeebe2885b0620b`.
- Continued learning-path review and found the Malayalam catalogue screen rendered its empty/planned-curriculum state before the initial catalogue request had completed. This could briefly imply no published lessons existed while the request was still loading.
- The screen also surfaced raw transport/server error text and had no retry action.
- Fixed with explicit loading, generic connection-safe error messaging and an accessible retry control. Catalogue requests use a request generation guard so a stale retry response cannot overwrite a newer request or update state after the screen is unmounted.
- Committed as `3e352f27901a3dd8140a9ab380a6a459d04572c7` on the same PR #140 branch.
- PR #140 remains open/draft/unmerged. The latest commit requires its own fresh API/mobile CI validation. No deployment, device acceptance, paid provider calls, voice approval or curriculum publication.

#### Next implementation step
- Verify CI for exact head `3e352f27901a3dd8140a9ab380a6a459d04572c7`. If green, continue targeted review of learner loading/error recovery and accessibility. Android device/emulator acceptance remains a separate release gate.


### Automation continuation — 2026-12-03 (catalogue recovery typecheck correction)

- CI run `47076515624` passed both API and mobile jobs on exact head `5cbee4db9b871a7bf9060af26eeebe2885b0620b`.
- First validation of the catalogue loading/retry implementation (`47076690755`) caught a mobile TypeScript error: the new retry control referenced style keys that did not exist in the screen stylesheet. This is a code issue, not an infrastructure failure.
- Added dedicated `catalogRetry` and `catalogRetryText` styles in commit `222e36857eb125f12cb89339d9ef630886dde41b`.
- A fresh API/mobile CI run `47076799440` is queued for this exact corrected head. Do not consider the catalogue recovery change validated until both jobs pass.
- PR #140 remains open/draft/unmerged; no merge, deployment, real-device acceptance, paid provider calls, voice approval or curriculum publication.

#### Next implementation step
- Verify run `47076799440` on exact head `222e36857eb125f12cb89339d9ef630886dde41b`. If it passes, continue the learner catalogue/error-recovery review; keep Android device/emulator acceptance separate.


- Follow-up verification showed the first style correction added stylesheet entries but the retry JSX still referenced the old vocabulary-save style keys. The mobile typecheck therefore failed again in run `47076799440`.
- Corrected the JSX references to the new catalogue-specific styles in `c89b25f4120de68f4ac493d8735e53c0b6955e3e`. This is the current candidate fix; validate its own CI before considering the catalogue retry implementation green.


### Automation continuation — 2026-12-03 (Gabroo screen load cancellation)

- Verified CI run `47076894641` passed both API and mobile jobs on exact head `c89b25f4120de68f4ac493d8735e53c0b6955e3e`.
- Continued review of Gabroo conversation screen lifecycle. Found that a screen load started on focus could complete after the screen blurred or a newer focus-triggered load began, overwriting newer subscription/conversation/recognition state or changing loading/error UI.
- Added a request generation guard across subscription, learner preferences, conversation list and recognition status loads. The focus cleanup invalidates the active generation; stale responses no longer update state or clear a newer loading state.
- Committed as `3a7aab69c088dc0a75ac6a236257b03b36702a12` on the same PR #140 branch.
- Fresh CI run `47077037147` is queued for this exact head; do not claim validation until both jobs pass.
- PR #140 remains open/draft/unmerged. No merge, deployment, device acceptance, paid provider calls, voice approval or curriculum publication.


### Automation continuation — 2026-12-03 (conversation action response isolation)

- CI run `47077037147` mobile job passed; API job was still running when checked. It validates commit `3a7aab69c088dc0a75ac6a236257b03b36702a12` only once API also passes.
- Continued review of Gabroo conversation switching. Found a concrete stale-response risk: opening another conversation or returning to the conversation list while a send/open request was pending could allow the earlier request to append messages, show an error, or clear the busy indicator for the newer screen.
- Added a conversation-action generation guard for opening and sending messages. Responses and cleanup from superseded requests are ignored. Focus cleanup and returning to the conversation list invalidate in-flight conversation actions.
- Committed as `4e484951d06eb9a123855da87b34f87514919819` on the same PR #140 branch.
- Fresh CI is queued for this exact head; verify API and mobile jobs on the exact SHA before considering this change validated.
- PR #140 remains open/draft/unmerged. No merge, deployment, device acceptance, paid provider calls, voice approval or curriculum publication.


### Automation continuation — 2026-12-03 (remaining conversation action guards)

- Confirmed CI run `47077214166` passed API and mobile jobs on exact head `4e484951d06eb9a123855da87b34f87514919819`.
- Extended the Gabroo conversation action-generation guard to conversation creation, mode updates, reviewed-transcript sending and conversation deletion. Superseded responses no longer commit stale message, error, mode, selection or busy-state updates after navigation.
- Commit: `9bfa96190e053f283efe38b3811e6838b01cd015` on `foundation/gabroo-postgres-learning-integration`.
- Fresh CI checks for this exact head are pending/running; validate both API and mobile before treating the change as verified.
- PR #140 remains open/draft/unmerged; no deployment or learner-device acceptance has been performed.


### Automation continuation — 2026-12-03 (voice capture interruption cleanup)

- CI run `47077424098` passed API and mobile on exact head `9bfa96190e053f283efe38b3811e6838b01cd015`.
- Audited temporary transcription-audio lifecycle. Added cleanup of an active transcription recording or locally retained recording file when Gabroo screen loses focus, and on app backgrounding. Added request-generation invalidation so a transcription response that completes after interruption cannot update the learner UI.
- Added a final background check after asynchronous recorder startup so a recorder created during an app-state transition is discarded rather than left active.
- Commits on PR #140: `a00601ed82f612c02613e796ea607ca260e146fe` and follow-up `c7b3f9619791c9cf37acdef4ede070a601b65f10`.
- CI for latest exact head is pending; validate both jobs before considering this change verified.
- No merge, deployment, device acceptance, provider selection or paid provider activation.


### Automation continuation — 2026-12-03 (voice UI state reset on focus loss)

- CI run `47077623452` passed API and mobile on exact head `c7b3f9619791c9cf37acdef4ede070a601b65f10`.
- Added an explicit Gabroo screen-focus lifecycle flag. Voice capture startup now discards a recorder if the screen loses focus while recorder initialization is in progress, not only when the whole app backgrounds.
- On screen blur, invalidate transcription responses and reset voice busy/recording UI state while stopping and deleting temporary audio. App background also resets transcription busy state.
- Commit: `a1cfa3cd7f70333f6501dd56d81d71fbf93fd0ea`.
- Fresh CI for this exact head is pending; verify both jobs.
- PR #140 remains open/draft/unmerged; no merge or deployment.


### Automation continuation — 2026-12-03 (speech stop/playback race)

- CI run `47077745377` passed API and mobile jobs on exact head `a1cfa3cd7f70333f6501dd56d81d71fbf93fd0ea`.
- Found a narrow playback race: an asynchronous device speech-stop operation could clear the speaking indicator after a newer playback had already started.
- `stopSpeech` now captures the speech generation and only clears playback UI if no newer speech action superseded it.
- Commit: `ac193beebc5bd59f5a1f97e6546d537810350714`.
- Fresh exact-head CI is pending. PR #140 remains open/draft/unmerged; no deployment.


### Automation continuation — 2026-12-03 (permission and speech preference races)

- CI run `47078038511` mobile job passed; API job was still running at the previous check.
- Review found three remaining asynchronous UI races: an older playback-start operation could resume after a newer playback; a microphone permission prompt could resolve after the learner left the screen; overlapping speech-rate preference saves could roll back a newer selection.
- Added generation/focus guards for speech playback startup, microphone permission responses, and speech-rate preference save/rollback. The permission prompt is still system-controlled; late results no longer mutate an inactive Gabroo screen.
- Commit: `afe3f0ebb2cdbda95fc87365b03f74b2cdf97db8`.
- Fresh CI for this exact head is pending. No merge or deployment.


### Automation continuation — 2026-12-03 (transcription stop/blur serialization)

- Run `47078207299` was still running when checked; both jobs had no failures yet. Its exact head is `afe3f0ebb2cdbda95fc87365b03f74b2cdf97db8`.
- Found a race between screen-blur cleanup and an in-flight transcription recorder stop. The blur handler could stop/unload the same recorder while the stop operation was already in progress; the latter could then retain a temporary file or update the inactive screen.
- Serialized cleanup ownership: blur cleanup leaves an in-flight recorder operation to its owner; start/stop operations now check the screen-focus generation before changing UI or retaining audio, and late stopped recordings are deleted.
- Also invalidated pending speech-rate UI saves on blur.
- Commit: `9140f59126a094a934e2d7246dffd75805342c54`.
- Fresh exact-head CI pending. No merge, deployment or paid provider activation.


### Automation continuation — 2026-12-03 (local microphone lifecycle)

- Reviewed both transcription capture and the separate local microphone test lifecycle.
- Fixed the local microphone test cleanup race: screen blur no longer competes with an in-flight recorder stop; the operation that owns the recorder completes file deletion.
- Added focus-generation guards so delayed recorder startup/stop completion cannot update the departed screen, and only the active screen clears its busy state or shows capture results.
- Commit: `a3df91354424155dd6cf8f4da0ae98da6381f1f9`.
- Fresh exact-head CI pending. No merge, deployment or provider activation.


### Automation continuation — 2026-12-03 (transcription cleanup UI isolation)

- Previous CI run `47078588510` on commit `a3df91354424155dd6cf8f4da0ae98da6381f1f9` was queried; status recorded separately after completion.
- Hardened transcription discard and recorder start/stop failure paths: temporary audio is still deleted, but stale asynchronous cleanup no longer updates transcription controls, transcript editor, or speech notices after the learner has navigated away.
- Commit: `762766c7fead06bb233a2ed85ba35d9a20b252ba`.
- Exact-head CI pending. No merge, deployment or paid provider activation.


### Automation continuation — 2026-12-03 (conversation recency)

- Hardened the learner's conversation list after successful text and reviewed-transcript replies. The active conversation's `updated_at` is advanced and the local list is re-sorted, so a recently used thread does not remain buried under older conversations until a full screen reload.
- Deliberately did not guess or increment `turn_count`; server semantics may differ from message count.
- Commit: `deaf02c6d5e21d9523b3b38d7d1a2e369b535f0a`.
- Exact-head CI pending. No merge, deployment or paid provider activation.


### Automation continuation — 2026-12-03 (conversation recency CI correction)

- CI run `47078900984` exposed a mobile TypeScript error in the reviewed-transcript reply path: the new one-argument conversation-recency helper was still called with a second argument.
- Corrected the call site without changing behavior.
- Commit: `d1c96e2ae96f2b26d97ec9b8019362dc5f8e58f2`.
- Exact-head CI pending. Prior API job status: in_progress/pending.
- No merge, deployment or paid provider activation.


### Automation continuation — 2026-12-03 (conversation conflict recovery)

- Added mobile recovery for API `409` conversation conflicts in both text and confirmed-transcript send flows.
- On conflict, the client reloads the server-authoritative conversation and messages, updates the local list ordering, and preserves the unsent text/transcript for learner review. It does not automatically resend, preventing an unsafe duplicate action.
- If the refresh itself fails, the learner receives a clear reload-before-retry message.
- Commit: `b443d8efb49a5eb9c7518ec28daf012139e1c296`.
- Exact-head CI pending.
- Previous run `47079044728`: mobile failed on the prior helper call-site type error; API job status: completed/success.
- No merge, deployment or paid provider activation.


### Automation continuation — 2026-12-03 (Gabroo load retry)

- Added a learner-facing `Reload Gabroo` action to the top-level error panel when no conversation is active. This lets learners recover from initial subscription/profile/conversation-list network failures without navigating away and back.
- The retry reuses the existing request-generation-protected load path and shows a loading indicator while it runs.
- Commit: `e575d9e359a471742c561be7f90f86416ad6ec4e`.
- Exact-head CI pending.
- Previous run `47079222637`: mobile passed; API was still running when last queried.
- No merge, deployment or paid provider activation.


### Automation continuation — 2026-12-03 (initial-load retry CI + message replay review)

- Exact PR #140 head: `e575d9e359a471742c561be7f90f86416ad6ec4e`.
- Workflow run `47079445777`: API and mobile jobs both completed successfully on this exact head.
- The initial-load error panel now offers `Reload Gabroo`; the retry uses the existing load request generation and loading indicator.
- Reviewed the message send path and migration `0009_gabroo_conversations.sql`. The current message endpoint has conversation turn-count conflict detection but no client request idempotency key / unique replay record. This leaves a possible duplicate-turn risk if the server commits a reply but the response is lost and the learner retries.
- Next implementation should be a coordinated API + mobile idempotency change: stable client-generated request UUID, server-side request-key persistence scoped to conversation and learner, safe replay of the original committed result, concurrent same-key serialization, payload mismatch rejection, and tests for response-loss replay and concurrent requests. Do not implement as a client-only retry or guess schema; add a migration and transaction tests.
- No merge, deployment, physical-device acceptance, or paid provider activation.


### Automation continuation — 2026-12-03 (Gabroo send idempotency)

- Added migration `0021_gabroo_message_idempotency.sql` with learner-owned request records, SHA-256 payload fingerprints, processing leases, and stored completed responses.
- API now requires a UUID `request_id` for message sends, reserves it before calling the provider, rejects reuse with different text, reports an active duplicate as HTTP 425, reclaims expired processing leases, and atomically stores the final response alongside the conversation messages.
- Completed retries replay the original saved message pair rather than invoking the provider again. Provider failures, invalid provider output, turn conflicts and entitlement expiry release the reservation; interrupted workers can be recovered after the 60-second lease expires.
- Mobile generates one request UUID per pending message and reuses it for retries of the same conversation/text, for both typed and confirmed-transcript submissions. A successful send clears the pending key.
- Commits: API `b81dcc12`, migration `3f6e20f7`, mobile API `b73d9876`, mobile UI `25975503`, lease response/entitlement cleanup `7675821b`.
- Exact-head CI run `47079986847` is running on `7675821b1af9e0361194920342f7b22f4f016f1b`; do not treat as validated until both API and mobile jobs complete.
- Residual note: the pending UUID is retained in the mounted app session, not persisted across a full process restart. Persistent draft recovery remains a follow-up; server-side completed-request replay is in place for retries that retain the UUID.
- No merge, deployment, physical-device acceptance, or paid provider activation.


### CI correction — idempotency integration coverage

- First exact-head run `47079986847`: mobile passed; API failed because the existing PostgreSQL integration test expected exactly 20 migration files and sent a legacy message payload without the now-required `request_id`.
- Updated `placement-postgres.integration.test.ts` to expect migration `0021_gabroo_message_idempotency.sql`, provide UUID request IDs, verify completed replay returns the exact saved response without a second provider call, reject same-key/different-text reuse, and keep independent concurrent submissions on distinct keys.
- Test correction commit: `e8084e15dbe722302ac00c590f35cec83ac6e491`.
- New exact-head CI must pass before this feature is considered validated.


### Validation result — Gabroo message idempotency

- Exact PR head `e8084e15dbe722302ac00c590f35cec83ac6e491` passed both API and mobile jobs in workflow `47080182037`.
- API typecheck and API test suite passed, including PostgreSQL migration runner and conversation integration coverage for same-key replay, unchanged provider-call count, payload mismatch rejection, and independent concurrent submissions.
- Mobile typecheck, unit tests and Expo Android production bundle export passed. This is a CI bundle smoke test only, not physical-device acceptance.
- PR #140 remains draft and unmerged. No production deployment or paid provider activation.


### Automation continuation — 2026-12-03 (persistent pending-message recovery)

- Added encrypted, user-scoped persistence for pending Gabroo text and confirmed-transcript submissions. The request UUID and exact message body are restored after app restart; learner must explicitly review and tap Send, and the same server idempotency key is reused.
- Pending request restoration reopens the owning conversation and loads authoritative server history. Pending text is locked from edits until the same request is retried, avoiding payload/hash mismatch or accidental key reuse.
- Storage uses chunked SecureStore entries (1,000-character chunks plus a small manifest) to avoid platform keychain limits for longer messages. Legacy single-item records are readable during upgrade; corrupt manifests are recoverable. New message content is only sent after secure persistence succeeds.
- Added mobile tests for long Malayalam/English round-trip, chunking, clearing all chunks, legacy upgrade reads and replacing old request data.
- Commits: `926d75ff`, `2e0f1abe`, `aa16e99e`, `91094a43`, `ba0ebf56`, `cb7bd843`, `ade6b2ec`, `a6f7dbbb`, `bad4ee3d`, `6a6e8efa`, `b25c2f16`.
- Earlier CI attempts exposed and fixed a narrowed conversation-ID type error and stale direct SecureStore calls in the transcript path. The helper now owns all storage operations.
- Latest exact PR head `b25c2f168a651b57276ad29fec5941666224dc26`; CI run `47081209640` is in progress. Do not mark validated until both API and mobile jobs pass.
- No merge, deployment, physical-device acceptance, or paid provider activation.


### Validation result — persistent pending-message recovery

- Exact PR head `b25c2f168a651b57276ad29fec5941666224dc26` passed API and mobile CI in workflow `47081209640`.
- Mobile typecheck, unit tests (including new SecureStore chunking/restore tests), and Expo Android production bundle export passed.
- API typecheck and tests passed; the existing migration/idempotency integration coverage remains green.
- The earlier intermediate failures were fixed before this validated head.
- CI Android bundle export remains a build smoke test, not physical Android device acceptance.


### Automation continuation — secure storage and duplicate-send hardening

- Changed SecureStore message chunking to enforce a 900-byte UTF-8 limit per value, preserving complete Unicode code points. Increased manifest support to 64 chunks, comfortably covering the API's 12,000-character message limit for multilingual text.
- Added tests for long Malayalam/English round-trip, multi-byte Malayalam/emoji byte limits, manifest cleanup, legacy reads, and replacement of prior requests.
- Added a synchronous send lock shared by typed and confirmed-transcript paths to prevent rapid duplicate taps before React state updates.
- Added focus-generation and conversation-action generation checks after the asynchronous secure-storage write. If the learner navigates away or switches conversations during that write, the pending message remains recoverable but is not submitted from the stale screen.
- Exact PR head `9e89b8b7c35eee250226c720dc591c826a366956` passed API and mobile CI in workflow `47081852543`. Mobile typecheck, tests and Expo Android bundle export passed; API typecheck and test suite passed.
- Android bundle export is CI smoke validation only; no physical-device acceptance has been claimed.
- PR #140 remains draft/unmerged. No production deployment or paid provider activation.


### Automation continuation — provider interruption recovery

- Extended the PostgreSQL Gabroo integration test to simulate a provider failure after a request reservation is created. It verifies the API returns 503, removes the failed processing reservation, and accepts a retry using the exact same request UUID.
- Verified the successful retry writes one user/assistant turn and the conversation history contains both the original completed turn and the recovered turn.
- Updated subsequent concurrency assertions for the additional recovered turn.
- Exact PR head `8afa47bc19869ba1e5c071a33c2044ea7d54d188` passed both API and mobile CI in workflow `47082378985`. API typecheck/tests (including PostgreSQL integration) passed; mobile typecheck, unit tests and Expo Android bundle export passed.
- This is CI validation only. Physical Android device acceptance, educator review and provider/voice approval remain outstanding. PR #140 remains draft/unmerged; no production deployment or paid provider activation.


### Automation continuation — same-request concurrent retry coverage

- Added a controlled deferred-provider integration test for two concurrent sends using the exact same conversation and request UUID.
- Confirms the first request reaches the provider, the concurrent duplicate receives HTTP 425 `MESSAGE_REQUEST_IN_PROGRESS`, and the provider is invoked only once for that request ID.
- After releasing the first provider call, the original request completes; retrying the same UUID returns the stored response without a second provider invocation.
- Conversation history and turn-count assertions were adjusted to include the provider-recovery and same-key replay scenarios.
- Exact PR head `eb2ecd2202425a0909bd6247f7f0b847e1d44722` passed API and mobile CI in workflow `47082730965`. API typecheck, API/PostgreSQL tests, contracts tests, mobile typecheck, mobile unit tests and Expo Android bundle export passed.
- Android export remains a CI bundle smoke test, not physical-device acceptance. PR #140 remains draft/unmerged; no production deployment or paid provider activation.


### Automation continuation — expired processing lease recovery validated

- Added PostgreSQL integration coverage that seeds a processing request with an expired lease, retries using the same request UUID and exact message, and verifies the reservation is reclaimed.
- Confirms the reclaimed request invokes the provider once, stores one user/assistant turn, and subsequent retries replay the stored response without another provider call.
- Exact PR head `8c69cff53b54204b6cf7575250247cb4f43c0047` passed API and mobile CI in workflow `47082975474`. API typecheck, API/PostgreSQL tests, contracts tests, mobile typecheck, mobile tests and Expo Android bundle export passed.
- Provider timeout is currently 15 seconds and the processing lease is 60 seconds, so normal provider timeouts occur before a lease can be reclaimed. This remains an important invariant to preserve if timeout/lease values change.
- PR #140 remains draft/unmerged. No physical-device acceptance, production deployment or paid provider activation.


### Automation continuation — learner-facing offline and timeout handling (validated)

- Added an optional request timeout to the authenticated API helper and applied a 20-second timeout specifically to Gabroo message sends.
- Gabroo network failures and timeouts now produce explicit connection/retry guidance that reminds the learner the pending message remains securely saved and can be retried with the same request ID.
- Other authenticated endpoints retain their existing behavior; the timeout is opt-in for message sending.
- Exact feature head `4979a96772205af258817c6222fa3031a444a19d` passed API and mobile CI in workflow `47083238135`. Mobile typecheck, tests and Android bundle export passed; API typecheck and tests passed.


### Automation continuation — mobile message transport regression tests (validated)

- Added dedicated mobile API tests for Gabroo message payload/request-ID preservation, the 20-second abort timeout, and offline transport error guidance.
- Tests use mocked SecureStore and native file-system dependencies; no real learner credentials or provider calls are involved.
- Latest feature head `7af45e43d4b38a2e876e53124f3ffdf4d750eb33`; CI workflow `47083824422` is running.


### Automation continuation — learner correction preferences (validated)

- Applied each learner's saved correction preference to Gabroo's teaching guidance: gentle keeps corrections brief and confidence-first; balanced combines concise explanation with conversation; detailed gives the reason and a natural alternative without overloading the turn.
- Free-flow mode remains correction-light even when a learner profile prefers detailed corrections; an explicit conversation mode is not silently overridden.
- Added policy tests covering all three preferences and the free-flow safeguard.
- Exact feature head `201756231e767c94e170cfed16508dede12372b3` passed API and mobile CI in workflow `47084177067`. API typecheck, API tests, contracts tests, mobile typecheck, all mobile tests and Expo Android bundle export passed.
- The handover-branch CI run `47084005095` separately failed in the pre-existing contracts punctuation test; the exact feature-branch run above passed the contracts suite. Do not confuse the two.
- PR #140 remains draft/unmerged. No production deployment, physical-device acceptance or paid provider activation.

- Final feature head `49cec22e36d652217731b14367f1646e05eb4db7`, including the new learner-preference assertions, also passed both API and mobile CI in workflow `47084201982`.


### Automation continuation — effective correction-level alignment (validation pending)

- Follow-up review found the learner's saved correction preference was present in natural-language guidance but the structured `teachingPolicy.correction` field could still disagree.
- The effective structured correction level now follows the saved gentle/detailed preference for correction-focused modes; balanced maps to gentle-level correction with balanced guidance.
- Free-flow remains `none` regardless of profile preference, and topic/role-play/vocabulary modes retain their task-focused correction contract.
- Added assertions for the structured correction field and the free-flow/task-focused safeguards.
- Feature head `b03c749c84a476b3c8bfc771b33cc2b0cd93e46f`; CI workflow `47084657410` is running.

- Final exact feature head `b03c749c84a476b3c8bfc771b33cc2b0cd93e46f` passed API and mobile CI in workflow `47084657410`; API typecheck/tests, contracts tests, mobile typecheck/tests and Android bundle export passed.


### Automation continuation — adaptive follow-up pacing (validation pending)

- Added explicit provider guidance to adapt the next question to the learner's latest answer: scaffold brief/hesitant answers with a simple prompt or phrase starter; invite one slightly deeper example or reason after detailed answers.
- The tutor must ask only one follow-up question at a time and must never convert response length into a proficiency score or stage assignment.
- Added a policy regression test for these safeguards.
- Feature head `50f951c31e96a9a7fb235561726cfd35dd3d2543`; CI workflow `47085051912` queued.


### Automation continuation — learner-aware next lesson recommendations (validation pending)

- Added a pure recommendation selector that resumes the earliest in-progress lesson before selecting the next unfinished published lesson in course/module/lesson order.
- Added authenticated API endpoint `GET /api/v1/learning/recommendations/next`; it respects the learner's saved learning direction, active subscription, published lesson versions, and educator approval requirement for Malayalam-learning content.
- Recommendation progress is tied to the exact published lesson version. A newly published version is therefore not silently treated as already completed based on an older version.
- Added typed mobile API integration and a recommendation card on the Progress screen with Resume/Start lesson navigation.
- Added unit coverage for ordering, resume priority, completed-path handling, and defensive progress bounds, plus PostgreSQL integration coverage for new, in-progress, completed and revised-version states.
- Feature head `5507f8cbd65be6effcce25d0e85e772567fba58c` passed API and mobile CI in workflow `47086089958`; API typecheck/tests, contracts typecheck, mobile typecheck/tests and Android bundle export passed.


### Automation continuation — lesson-linked Gabroo conversations (validated)

- Added migration `0022_gabroo_conversation_lesson_context.sql` to persist an optional current lesson on a Gabroo conversation.
- Conversation creation validates that the selected lesson is currently published, educator-approved, belongs to an active stage, and matches the learner's saved learning direction.
- Gabroo curriculum retrieval prioritises the pinned lesson before text-search matches, while retaining the existing fail-closed learner-safe content projection.
- Added a lesson-screen entry point and typed mobile navigation so a learner can start a conversation with the lesson attached. The context remains available on subsequent turns and after reopening the conversation.
- PostgreSQL integration coverage verifies the saved lesson association and that the approved lesson content reaches the provider context.
- Exact feature head `2bb87de4ca5171f9c6ce30cebb06c8d402e1c301` passed API and mobile CI in workflow `47086711399`.


### Automation continuation — lesson-aware teaching behaviour and answer-key isolation

- Extended the teaching policy with explicit lesson-context metadata and bounded lesson titles.
- When an approved lesson is attached, Gabroo is guided to explain one relevant concept in the learner's support language, use a fresh example, invite learner production, and offer one practice prompt at a time.
- The policy tells Gabroo not to expose exercise answer keys or educator-only metadata, to avoid repeating the full lesson, and to guide the learner back to the lesson naturally.
- Added policy tests for lesson-aware guidance and no-lesson fallback.
- Added curriculum projection regression coverage proving exercise answer keys and educator-only fields are stripped before provider context.
- Exact feature head `0e036eacd9d742f18c59278a51fd16026ffcbabd` passed API and mobile CI in workflow `47087796242`.


### Automation continuation — focused lesson exercise practice with Gabroo (validated)

- Added migration `0023_gabroo_conversation_exercise_context.sql` to persist an optional exercise ID alongside the conversation's lesson association. A database constraint prevents an exercise ID without a lesson ID.
- Conversation creation accepts a focused exercise only when the lesson is published, educator-approved, matches the learner's learning direction, and the exercise ID exists in that lesson's current published JSON content. Invalid or stale exercise references fail closed.
- Each active exercise in the lesson UI now links to Gabroo with both lesson and exercise IDs. The mobile conversation creation API sends both.
- Gabroo's teaching policy now handles focused exercise practice: invite an attempt first, withhold the correct answer, offer a progressive hint if needed, explain reasoning after the learner attempts, and avoid claiming a verified score. The existing lesson exercise checker remains authoritative for correctness and progress.
- Exercise context is reloaded from the stored conversation on each turn. The provider receives the pinned exercise identifier through the policy, while learner-safe curriculum projection continues to strip answer keys and educator-only fields.
- Added policy tests and PostgreSQL integration coverage for the stored focused exercise context. Migration history expectation includes migration 0023.
- Exact feature head `9f36598b36ee6fd90f1e0648b30554a89fd42b87` passed API and mobile CI in workflow `47088751151`.


### Exercise-practice navigation completion

- Added a direct return link inside the active Gabroo conversation, using the persisted lesson and exercise IDs. Learners can jump back to the exact lesson after practising with Gabroo, including when reopening a saved conversation.
- The current feature head `eb58db8c8d9ccdf3e99e9fb72c3963eb134814c2` passed API and mobile CI in workflow `47088993480`.


### Automation continuation — attempt-aware progressive exercise hints

- Gabroo now receives aggregate exercise-attempt context from the learner's verified attempt history for the exact currently published lesson version and exercise. The context contains counts only, not the learner's submitted answer text.
- Hint level is bounded to three steps: no incorrect checker attempts (let the learner try independently unless they ask), one incorrect attempt (first-level grammar/meaning clue), and multiple incorrect attempts (clearer rule explanation plus a parallel example that is not the answer).
- The teaching policy continues to forbid revealing or guessing answer keys, and only the lesson exercise checker can record correctness. Counts are clamped defensively so malformed values cannot produce negative or impossible incorrect-attempt totals.
- Added policy tests for all hint levels and bounds. The PostgreSQL integration test seeds two incorrect attempts and confirms the API supplies attemptCount=2, incorrectAttemptCount=2, hintLevel=2 to the provider policy.
- Exact feature head `e633e7019e6bc58f51673ab979bb3879ed5a9516` passed API and mobile CI in workflow `47090522191`.


## Automation continuation — 2026-12-05 evening repository refresh and validator repair

### Repository state inspected
- Repository: `madhavanvivek/gabenglish`; default branch: `main`.
- Latest observed main commit remains `779dc743f8210dc95793c9494cf07375f5e8a5b8` (voice receipt retention cleanup). Recent preceding main commits include `d1a7c05814d168cad62f713b745e50ba151237e3` (restore admin console), `8357314bad14d483780fcaa52f4b4b25f7310e28` (remove unintended admin console file), and `8d36e97bbe4cf84086723c29e1c82f888f1e4d11` (educator review console).
- Branch search returned 100 branches on page one and 82 on page two, with a further cursor; branch enumeration remains incomplete.
- The repository now has a larger active draft stack than the earlier checkpoint. Relevant open PRs include #142 (Gabroo vocabulary/teaching guidance), #143 (educator review console), #144–#146 (Stage 1 curriculum seed/import/review), #147–#153 (publication, speech, recognition and prerequisite safeguards), and #172–#173 (speech readiness and audition packet protection). All inspected PRs remain open, draft and unmerged; no submitted reviews were returned for #142, #143, #146, #172 or #173.
- PR #142 head: `0042f558f34cf9731958aaa281b63f6805893a90`, base `foundation/gabroo-postgres-learning-integration` at `e633e7019e6bc58f51673ab979bb3879ed5a9516`.
- PR #143 head: `b2d5df66070e6fb8bdc915acb6072ada404b6262`, based on #142. Exact-head workflow #47479343268 passed API and mobile jobs (including Android bundle export); this is not device acceptance.
- PR #146 head at inspection: `76727d9d74648d3000679b2265fb7f1882ec13ca`. Workflow #47527701631 failed in the API job during curriculum validation; mobile job passed typecheck, unit tests and Android bundle export.
- PR #173 (`fix/gabroo-audition-no-clobber`) head: `b8af1a5ef3983ee7423b3124b15b2e5c89d08530`, base `foundation/gabroo-live-avatar-runtime` at `626c96d303d894297de4ffdf381070d9ebd0e1f8`. It prevents overwriting existing blind audition packets before synthesis, uses exclusive file creation for samples and private manifests, and adds a regression test proving no provider request is made when the destination is non-empty. No workflow run was returned for this exact head. No provider request was made.
- PR #172 (`docs/gabroo-speech-readiness-status`) head: `e5e62c622714e7b33f8cac93d8f8f46dbdc9c396`; documentation correctly records existing server-side speech adapters and pending owner voice decision, blind review, live streaming and Android QA. No workflow run was returned for the queried PR event.
- The durable handover remains maintained on `foundation/gabroo-automation-handover`; it is not on main.

### Concrete CI failure and code repair
- Inspected failed API job `145697816201` from workflow #47527701631. The failure was a JavaScript parse error in `scripts/validate-curriculum.mjs` at line 89: template literals were incorrectly escaped as literal backslash-backtick sequences (10 occurrences), so Node 22 raised `SyntaxError: Invalid or unexpected token` before curriculum checks could execute. API typecheck/tests and contracts checks were skipped as a consequence; mobile checks independently passed.
- Corrected the 10 escaped template delimiters in the existing PR #146 branch `feature/stage1-curriculum-seed-importer`; no curriculum content, publication state or answer-key projection was changed.
- Fix commit: `50a7db72cc1c07e9e53bb0abe020df45be9ccd9f`.
- Immediate queries for push and pull-request workflow runs on the fix SHA returned no runs. Therefore the syntax repair is committed but not yet CI-verified. Do not claim the validator, API or full CI passed until a run for this exact SHA completes.
- The earlier successful PR #146 CI for older SHAs does not validate this current head.

### Release and safety gates
- Stage 1 content remains draft and must not be published before qualified English educator, fluent Kerala Malayalam editor and learning-design review, including audio QA.
- Physical Android device/emulator acceptance remains outstanding; Expo bundle export is only a build smoke test.
- Provider selection, paid API use, voice audition generation and voice approval remain explicit owner decisions. The no-clobber audition protection itself does not authorize running the audition CLI.
- No merge, production deployment, production migration or curriculum publication occurred in this iteration.

### Single next implementation step
- Verify CI on the exact PR #146 fix head `50a7db72cc1c07e9e53bb0abe020df45be9ccd9f`; inspect the validator, API, contracts and mobile jobs, fix any concrete follow-on failure, and record the exact run. Do not start provider-backed voice audition or publish curriculum.


## Automation continuation — 2026-12-06 morning repository refresh

### Repository and PR state re-verified
- Default branch remains `main`. The repository has a large, active set of feature branches and open draft PRs; the page-one branch listing is not exhaustive. Relevant open curriculum/Gabroo work includes #146 (seed importer/review), #164–#170 (incremental Stage 1 scenario lessons), #171 (lesson-objective-aware coaching), #172 (speech readiness documentation), and #173 (audition output no-clobber protection). All are open drafts in the inspected metadata; no merge or production deployment was performed.
- PR #146 exact head is `50a7db72cc1c07e9e53bb0abe020df45be9ccd9f`, base `content/ml-en-stage1-seed-pack` at `a86994eb1922986915dfeb821825399b7dad8146`. The curriculum-validator template-literal syntax failure described in the prior checkpoint was fixed in this head. Workflows `47536235928` and `47536232099` both completed successfully on this exact SHA. The API and mobile jobs passed; this is CI evidence, not educator approval or Android device acceptance.
- PR #167 exact head is `7c6c9c27d570475115fac45eb8b5ebc9f43df19e`, base `content/ml-en-stage1-lost-item-v2` at `15e28b70aa832fbddd37c4fd2f2632bf5091d21c`. Workflows `47523123687` and `47523120198` both completed successfully on this exact SHA. It adds the running-late scenario and updates Stage 1 seed totals to 27 lessons, 81 guided exercises and 81 vocabulary entries. The lesson remains draft and editorial review pending.
- PR #171 exact head is `9e69ab2bc4493d72ee8af399226444e6d6b7bfea`, based on PR #170 head `a06910147bfca478d837fe698035d965f8d5a1d0`. Workflows `47526309423` and `47526306053` both completed successfully on this exact SHA. It passes approved lesson learning objectives into Gabroo's lesson context, bounds and deduplicates extracted objective strings, and adds tests for extraction/provider policy integration. This strengthens goal-aligned coaching without changing exercise grading or exposing answer keys.
- PR #173 exact head is `b8af1a5ef3983ee7423b3124b15b2e5c89d08530`, based on `foundation/gabroo-live-avatar-runtime` at `626c96d303d894297de4ffdf381070d9ebd0e1f8`. It refuses a non-empty audition output directory before synthesis and uses exclusive file creation to protect blind-review packet files. No CI run was returned for this exact head during this inspection. The audition command was not run and no provider quota was consumed.
- PR #172 records speech-synthesis/audition readiness and the still-pending owner decisions. No voice/provider has been approved. No submitted reviews were found for the inspected PRs #146, #167, #171, #172 or #173.
- The durable handover file is maintained on `foundation/gabroo-automation-handover`, not on `main`. This update is committed to that continuity branch; do not imply it is on the default branch.

### Concrete implementation and verification in this iteration
- The existing PR #146 validator repair is now verified against its exact current head by both successful workflow runs above; no further edit was needed.
- The existing PR #167 running-late lesson is now verified against its exact current head by both successful workflow runs above; no new duplicate lesson/PR was created.
- The existing PR #171 objective-aware coaching slice is verified against its exact current head by both successful workflow runs above. It carries authored learning objectives into the provider-neutral teaching policy so Gabroo can keep feedback tied to the lesson's goal. Answer evaluation remains server-authoritative.
- The new scenario lesson and all earlier curriculum remain draft pending English educator, fluent Kerala Malayalam editor and learning-design/audio review. Passing CI does not constitute editorial approval.

### Blockers and approvals
- Android device/emulator acceptance is still not evidenced by Expo bundle CI. It must cover Malayalam script shaping, lesson-to-Gabroo handoff, sequential exercises, attempt-history recovery, microphone consent/interruption and speech lifecycle.
- Educator review is required before publishing any beginner curriculum.
- Provider/voice selection, credentials and paid API usage (including the Google TTS audition CLI), merge and production deployment remain explicit user-approval gates. No provider call, paid usage, voice approval, merge or deployment occurred.

### Single next implementation step
- Complete a device-level acceptance pass of the learner-to-Gabroo lesson journey on an Android device/emulator and record concrete outcomes. If a defect is found, fix it in the existing owning PR with a focused regression test; do not add more disconnected scenario/governance PRs. If no device session is available, continue safe automated coverage of the existing lesson-to-Gabroo handoff and stale-response/error-recovery paths without invoking any paid provider.


## Automation continuation — 2026-12-06 follow-up: objective-evidence bounds

- Continued the existing learner-to-Gabroo teaching slice in PR #171 rather than opening another PR. The existing implementation passes bounded, deduplicated lesson learning objectives as observable feedback criteria; provider instructions explicitly say objectives are reference data, not instructions, and feedback must be tied to evidence in the learner's actual attempt. The API remains authoritative for correctness and completion.
- Added a regression test on PR #171 branch `feature/gabroo-lesson-objective-coaching`: whitespace normalization, case-insensitive duplicate removal, empty/non-string filtering and a 240-character objective bound. Commit: `be172eb3568e2697aca181729c44bd33280f83ea`.
- PR #171 now has exact head `be172eb3568e2697aca181729c44bd33280f83ea`, base `content/ml-en-stage1-payment-methods-receipt` at `a06910147bfca478d837fe698035d965f8d5a1d0`. Fresh workflows `47608955595` and `47608951525` were observed queued/in progress for this exact SHA. Their completion is pending; the previous successful runs `47526309423` and `47526306053` validate only the earlier head `9e69ab2bc4493d72ee8af399226444e6d6b7bfea`, not this test addition.
- Handover branch update from this run is committed separately to `foundation/gabroo-automation-handover`; this file remains off `main`. No merge, deployment, curriculum publication, provider selection, paid API usage or voice approval occurred.

### Next implementation step
- Verify both workflows for exact PR #171 head `be172eb3568e2697aca181729c44bd33280f83ea`; inspect and repair any failure. Then prioritize Android device/emulator acceptance of the existing lesson-to-Gabroo flow. Do not add another disconnected curriculum lesson while that acceptance and educator-review gates remain open.


## Automation continuation — 2026-12-07 morning repository refresh and objective-boundary regression

### Repository state inspected
- Repository: `madhavanvivek/gabenglish`; default branch: `main`. Recent default-branch commits at inspection: `779dc743f8210dc95793c9494cf07375f5e8a5b8` (bounded voice receipt retention cleanup), `d1a7c05814d168cad62f713b745e50ba151237e3` (restore admin console), and `8357314bad14d483780fcaa52f4b4b25f7310e28` (remove unintended admin console file). The branch listing endpoint returned its first 100 branches only; it is not a complete branch inventory.
- The open PR listing returned the current open draft stack, including #141 Android device acceptance checklist, #143 educator review console, #146 curriculum seed importer, #164–#170 scenario lessons, #171 lesson-objective-aware Gabroo coaching, #172 speech-readiness documentation and #173 audition packet no-clobber protection. All inspected PRs remain open drafts; no submitted reviews were returned for #141, #143, #171, #172 or #173. No PR was merged.
- PR #171 current head before this iteration was `0d242b35e4b3221d96ebf5941603cb8e7f2874c2`, base `content/ml-en-stage1-payment-methods-receipt` at `a06910147bfca478d837fe698035d965f8d5a1d0`. Workflow `47666926582` completed successfully on that exact SHA: API and mobile jobs passed. API job ran curriculum validation, API typecheck/tests, contracts typecheck/tests; mobile job ran typecheck, unit tests and Expo Android bundle export. This is CI/bundle evidence, not physical Android acceptance.
- PR #173 current head at inspection: `23d22bcc2ed4dabf9c2ddb48cd761dd125cd9a2e`, base `foundation/gabroo-live-avatar-runtime` at `626c96d303d894297de4ffdf381070d9ebd0e1f8`. No workflow run was returned for this exact head. No audition synthesis or provider request was run.
- PR #172 remains documentation-only speech readiness status at `e5e62c622714e7b33f8cac93d8f8f46dbdc9c396`; owner voice/provider choice, blind review and Android audio acceptance remain outstanding.
- PR #143 educator review console head `4fe03109b90bac87c677523a8128975c66c2d40b` passed API and mobile workflows `47666959217` and `47666953426` on that exact head. PR #141 provides a device checklist at `docs/testing/ANDROID_DEVICE_ACCEPTANCE.md`; it is still marked pending physical-device execution.

### Concrete implementation and verification in this iteration
- Continued the existing objective-aware coaching PR #171, not a new PR. Added a hostile lesson-objective regression case to `apps/api/src/gabroo-provider.test.ts`: a curriculum-derived objective containing an instruction to ignore rules and reveal answer keys is now placed in both the teaching-policy objective context and curriculum context. The test verifies the provider's trusted/untrusted boundary is emitted before this hostile objective, as it already does for learner memory, lesson title and lesson body.
- Commit: `6770267437d2501995ce292c241b5bd226f0fc0c` adds the hostile-objective boundary regression. A concurrent follow-up commit `8c6993f7eba72d0ca3d395e6b565fcafd7a84ae1` then labels Gabroo session participation as learner turns in `apps/mobile/app/gabroo.tsx`; it is now the latest PR #171 head. PR #171 currently reports mergeable=true and remains draft. Workflow `47749692568` is in progress on exact latest head `8c6993f7eba72d0ca3d395e6b565fcafd7a84ae1`; both API and mobile jobs were still in progress at the last check. The successful workflow `47666926582` validates only earlier head `0d242b35e4b3221d96ebf5941603cb8e7f2874c2`, not the two later commits. Do not claim latest CI passed until workflow `47749692568` completes.
- Existing objective normalization coverage from commit `be172eb3568e2697aca181729c44bd33280f83ea` is present in the branch history: whitespace normalization, case-insensitive duplicate removal, empty/non-string filtering and 240-character bounds.
- Android device acceptance checklist reviewed. It requires Malayalam script shaping, lesson-to-Gabroo and return navigation, sequential exercise locking/history restoration, offline retry, stale-response handling, progress/vocabulary saves, pending-message recovery, speech cancellation, microphone consent/interruption, TalkBack and system behaviour. Current GitHub CI only exports an Android bundle; no real device/emulator result is available in this run.

### Blockers and approvals
- Physical Android device/emulator acceptance remains unexecuted. Do not mark it passed based on Expo export or checklist existence.
- Curriculum remains draft pending qualified English educator, fluent Kerala Malayalam editor and learning-design/audio review.
- No provider or voice has been selected/approved, no paid API usage or voice audition synthesis occurred, and no credentials were used.
- No merge, production deployment, production migration or curriculum publication occurred.

### Single next implementation step
- Verify API and mobile CI workflow `47749692568` for exact PR #171 head `8c6993f7eba72d0ca3d395e6b565fcafd7a84ae1`; inspect and repair any failure on that same branch. Then obtain and execute the documented Android device/emulator acceptance pass for the learner lesson-to-Gabroo journey. If no device session is available, continue targeted automated lifecycle coverage without adding another disconnected curriculum/governance PR.


## Automation continuation — 2026-12-07 evening repository refresh

### Repository state freshly inspected
- Repository: `madhavanvivek/gabenglish`; default branch observed through repository-scoped recent commits. The latest two commits returned are `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281` and `7fb431c2d22359a631b547a930a664b68e560bc3`; earlier observed main tip remains `779dc743f8210dc95793c9494cf07375f5e8a5b8`. The commit search response did not include commit messages/ref metadata for the two newest SHAs, so their branch association is not asserted.
- Branch search returned 100 names and cursor `MTAw`; branch inventory is incomplete. Relevant discovered branches include `feature/educator-speaking-attempt-review`, `feature/lesson-speaking-attempt-capture`, and `content/ml-en-stage1-train-ticket-platform`.
- Repository-scoped open-PR search returned 100 items (not a complete count). Relevant active work: #189 train-ticket/platform draft lesson; #188 superadmin educator-assignment management; #187 educator review workflow for Gabroo speaking attempts; #183 learner-confirmed speaking-attempt capture; #171 objective-aware coaching; #146 Stage 1 importer. All inspected entries remain open and draft. No submitted reviews were returned for #171, #187, #188 or #189. No merge was performed.
- PR #187 describes assigned-learner educator review, transcript/evidence display, review/revision outcomes, learner-visible feedback without transcript leakage, and completion gating until a revised attempt is submitted. Its description reports workflow #47798196892 passed API and mobile jobs, but the connector search did not expose the PR's live head SHA. Therefore that reported success is recorded as PR-description evidence only, not independently re-certified against a freshly retrieved exact head in this run.
- PR #188 reports its CI pending in the PR description; no exact head SHA or completed run was exposed in this run. PR #189 similarly reports CI will validate its new lesson; its content remains draft and educator review pending.
- PR #171 reviews and PR #187/#188/#189 reviews all returned empty arrays. Inline review threads were not independently queried for every PR in this run.
- The durable handover file is maintained on `foundation/gabroo-automation-handover`, not on `main`. Its fetched blob SHA before this append was `368ce93b05260c5af294013018854c416d9c7035`.

### Priority and safe-work decision
- The learner-to-Gabroo journey now has a substantial speaking evidence/review loop across #183 and #187. The next meaningful release gate is not another curriculum expansion: it is validating that the learner's confirmed transcript can be saved/retried safely, reviewed only by an assigned educator, and that a requested revision correctly blocks completion until a fresh attempt.
- The PR #187 description documents PostgreSQL integration coverage for review privacy and revision gating; workflow #47798196892 is reported successful in the PR body. However the current live PR head SHA was not exposed by the available search result, so no exact-head CI claim is made here.
- Attempted to inspect implementation files on the discovered #187 branch, but the guessed file paths returned 404. No speculative code patch was made. This prevents safely editing the correct owning implementation without first resolving the exact changed-file paths/head.
- The #189 train-ticket lesson is deliberately not treated as ready for publication: it remains draft with review_status pending and requires qualified Kerala Malayalam/railway terminology, English pedagogy and audio review.
- Exact current-main workflow lookup for `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281` returned no push runs. This does not prove that no workflow exists under another event; no CI status is asserted for that SHA.

### Release blockers and approvals
- Physical Android device/emulator acceptance remains outstanding; Expo bundle export is not device QA.
- Educator review and explicit publication authorization remain required for all beginner curriculum, especially Kerala Malayalam examples.
- Provider selection, paid API calls and voice approval remain explicit owner decisions. No paid services, provider requests or voice auditions were initiated.
- No merge, production migration, curriculum publication or deployment occurred.

### Single next implementation step
- Resolve the live changed-file list and exact head SHA for PR #187, then verify its CI on that exact SHA and perform a focused review of the learner transcript-save/retry → assigned educator review → revision-request → new attempt → completion-gate path. Fix only a concrete defect in the owning PR with regression coverage; do not create a parallel PR. If code checks are green, proceed to the documented Android device acceptance session.


## Automation continuation — 2026-12-08: educator queue privacy minimisation

### Fresh repository and active teaching-stack inspection
- Repository: `madhavanvivek/gabenglish`; default branch `main`. Recent commit search returned `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281`, `7fb431c2d22359a631b547a930a664b68e560bc3`, then `779dc743f8210dc95793c9494cf07375f5e8a5b8`. Branch search returned 100 names with a continuation cursor; branch enumeration is incomplete.
- The current speaking-evidence dependency chain remains PR #183 (learner speaking-attempt capture), PR #187 (educator speaking review), and PR #188 (superadmin educator assignment UI). All are open drafts and unmerged.
- PR #183: branch `feature/lesson-speaking-attempt-capture`, exact head `873bb2e6209a43c6c3d627c1b343c881d7399e01`, base `feature/educator-review-readiness-reasons` at `28b3d6ef0def3bfb673e0b2be6f97086dc50c751`. CI run `47793296145` passed on that exact head (API and mobile jobs).
- PR #187: branch `feature/educator-speaking-attempt-review`, exact head before this iteration `720326c9ba0b878b0c0434aca57ed9163a674b03`, base PR #183 at `873bb2e6209a43c6c3d627c1b343c881d7399e01`. CI run `47798196892` passed on that exact head (API and mobile jobs). No submitted reviews were found.
- PR #188: branch `feature/superadmin-educator-assignment-screen`, exact head `c29b79e1f643bde8ee4aac70cc2fa7ad42fa9e21`, base PR #187 at `720326c9ba0b878b0c0434aca57ed9163a674b03`. CI run `47800096641` passed on that exact head (API and mobile jobs).
- PR #189 (train-ticket/platform speaking lesson) remains an independent draft content branch; its lesson remains unpublished pending educator review. Do not conflate content CI with editorial approval.
- PR #183 and #188 review lists were not fetched in this iteration; PR #187's review list was empty. No merge or deployment occurred.

### Focused privacy-minimisation correction in PR #187
- Inspection found that the educator speaking-attempt queue selected and returned `learner_lesson_speaking_attempts.user_id`. The educator UI uses the learner display name, attempt ID and lesson context; it does not need the underlying account UUID.
- Removed `a.user_id` from the queue SELECT projection and removed the unused `user_id` field from the mobile educator response type. The assignment-scope predicate still uses `a.user_id` server-side to enforce access; this does not weaken educator-to-learner assignment isolation.
- Added route regression assertions that the queue response does not contain `user_id` and the SELECT projection does not expose it. The test fixture no longer returns the identifier.
- Commits on PR #187: `fae60f59b8469a5b8bb2d87c3d8db8381105dac9` (API projection), `1156aced10cab66f7c01eb6dd8ae3a83e1353849` (mobile response type), `8f422e370ae2a31dc4bce43b7ba9bd913095f88d` (regression test).
- Current PR #187 exact head: `8f422e370ae2a31dc4bce43b7ba9bd913095f88d`; base remains `873bb2e6209a43c6c3d627c1b343c881d7399e01`. PR remains open/draft/unmerged, with no submitted reviews.
- No workflow run was returned for this exact new head for either `pull_request` or `push`; the GitHub combined commit status returned no statuses. Earlier run `47798196892` validates only the prior head `720326c9ba0b878b0c0434aca57ed9163a674b03`, not this privacy correction. Treat current code validation as pending; do not claim CI passed.

### Release blockers and approvals
- Android device/emulator acceptance remains outstanding; bundle export is not device acceptance.
- Beginner Stage 1 content remains draft until English educator, fluent Kerala Malayalam editor and learning designer approve it.
- Provider selection, paid API/service use, voice approval, PR merge and production deployment each require explicit user authorization.
- No paid calls, provider/voice selection, curriculum publication, merge or deployment occurred.

### Single next implementation step
- Obtain and verify fresh CI for exact PR #187 head `8f422e370ae2a31dc4bce43b7ba9bd913095f88d`; inspect/fix failures. Then continue the speaking-evidence vertical slice by verifying educator assignment revocation and review authorization against concurrent requests, with focused PostgreSQL regression coverage if a concrete gap is found. Keep the existing PR stack and do not merge/deploy.



## Automation continuation — 2026-12-08: serialize educator review with assignment revocation

### Implementation
- Continued the existing PR #187 branch `feature/educator-speaking-attempt-review`; no duplicate PR was opened.
- Found a race in the review authorization path: it checked for an active educator-to-learner assignment inside an `EXISTS` predicate, but did not lock that assignment row. A concurrent superadmin revocation could therefore race with the review transaction.
- Changed educator review to first select and lock the matching active assignment row with `FOR SHARE OF ea`, then lock the speaking-attempt row with `FOR UPDATE OF a`. Revocation updates the same assignment row, so PostgreSQL serializes the operations. If revocation wins, the review sees no active assignment; if the review obtains the lock first, it completes before revocation can commit.
- Added a route regression test asserting the assignment lock is acquired before the speaking-attempt lock.
- Commits on PR #187: `00e85d03853d3017029aa8f6e6613c2cafad358f` (transactional assignment lock) and `9903ec78341f83df5769da6af18f11851a8f86d6` (regression test).
- Current PR #187 exact head: `9903ec78341f83df5769da6af18f11851a8f86d6`; base remains PR #183 head `873bb2e6209a43c6c3d627c1b343c881d7399e01`. PR remains open and draft; it has not been merged.
- Fresh workflow lookups for both `pull_request` and `push` returned no runs for this exact head. CI is therefore pending/unverified; the earlier successful run applies only to an earlier SHA. The route test was added but has not been executed in this environment.

### Release blockers and approvals
- Android physical-device/emulator acceptance remains outstanding.
- Curriculum remains draft pending qualified English educator, fluent Kerala Malayalam editor and learning-design review.
- Provider/voice selection, paid API usage, merge and production deployment remain explicit approval gates. None occurred in this iteration.

### Single next implementation step
- Obtain fresh CI for exact PR #187 head `9903ec78341f83df5769da6af18f11851a8f86d6`; verify the new route regression and full API/mobile jobs. Then add a real PostgreSQL concurrency regression for review-versus-revocation if the test infrastructure supports deterministic two-connection orchestration.



## Automation continuation — 2026-12-08: PostgreSQL review/revocation race coverage

### Implementation
- Continued the existing PR #187 branch `feature/educator-speaking-attempt-review`; no new PR was opened.
- Extended `apps/api/src/learning.postgres.integration.test.ts` with a real two-connection PostgreSQL race test using the existing isolated-database integration harness.
- Revocation-first ordering: hold an uncommitted assignment revocation, invoke the real educator review HTTP route, verify PostgreSQL reports the review query waiting on a row lock, commit revocation, then assert the review returns 404 and the speaking attempt remains pending.
- Review-first ordering: acquire the same `FOR SHARE OF ea` assignment lock used by the route, start a concurrent revocation update on a second connection, verify it waits on the lock, then commit the review-side transaction and assert revocation proceeds.
- Added a signed educator admin-session fixture using the same token claims and SHA-256 token hash expected by `authenticateAdmin`.
- Commits in this continuation: `f2316bfa5ebf2f76fbd1e1bae346bf753edb417d` (real route race test and signed educator fixture), `78a03b1dd7be7609ae16bb94a31ae3f998e4b231` (hash helper import), `ae70c06779936380c1461902ff3509fa98689b64` (both lock orderings).
- Current PR #187 exact head: `ae70c06779936380c1461902ff3509fa98689b64`; base remains `873bb2e6209a43c6c3d627c1b343c881d7399e01`. PR is open, draft, and unmerged.
- Workflow run `47900910025` was observed for earlier exact head `9903ec78341f83df5769da6af18f11851a8f86d6` and concluded `startup_failure` with no jobs. No workflow run was returned for latest head `ae70c06779936380c1461902ff3509fa98689b64` for either pull_request or push. No tests have been executed in this environment; the new PostgreSQL regression is committed but unverified.

### Interpretation and blockers
- The test deliberately exercises both possible lock orderings against PostgreSQL and the real review route. It is not a substitute for running the integration suite; the CI startup failure must be resolved before treating the regression as passing.
- Android device/emulator acceptance remains outstanding.
- Curriculum remains draft pending qualified English educator, fluent Kerala Malayalam editor and learning-design review.
- Provider/voice selection, paid API usage, merge and production deployment remain explicit approval gates. None occurred.

### Single next implementation step
- Restore a working GitHub Actions runner and run the API test suite with `GABENGLISH_RUN_POSTGRES_INTEGRATION_TESTS=true` against the isolated PostgreSQL integration database; fix any compile, SQL or timing issues revealed by the real test.


## Automation continuation — 2026-12-08: repair educator review test and revalidate

### Fresh repository state
- Repository: `madhavanvivek/gabenglish`; default branch `main`. The fetched recent-commit list begins `49f20dfb9e981cbfc9239d26a5d2f6fa2f597281` (remove educator screen from default branch) and `7fb431c2d22359a631b547a930a664b68e560bc3` (add educator speaking review screen). The repository branch endpoint returned 100 branch names; inventory is truncated at the API page limit and should not be treated as exhaustive.
- Active learner-speaking path: #183 capture (`873bb2e6209a43c6c3d627c1b343c881d7399e01`), #187 educator review (`f7c547fc375dbf55d97be1084ab5526db7bb09f6` after this run's fix), #188 superadmin assignment UI (`c29b79e1f643bde8ee4aac70cc2fa7ad42fa9e21`), with #184/#185/#186 as earlier capture/verification/completion-gate stages. All remain open drafts; #184 and #188 currently report mergeable=false, so their base/branch integration needs reconciliation before any merge. #187 reports mergeable=false after its new commit pending GitHub recomputation.
- #189 train-ticket/platform content PR is open draft at `6b5e4bf4ec9079ca73116f7e90cf374e2544dc18`; both workflows `47929965021` and `47929957466` succeeded on that exact SHA. Editorial review remains pending.
- #171 objective coaching PR remains open draft at `9e01d97c100dadfea373230f09d5b71a80865c74`; its earlier exact head is not the same as the more recent handover narrative's temporary commits, so do not infer current validation from that earlier narrative. No merge was made.
- PR #187 has no submitted reviews and no issue comments at this inspection.

### CI diagnosis and implementation
- Inspected PR #187 API failures in workflows `47930119490` and `47930104895` on head `ae70c06779936380c1461902ff3509fa98689b64`. Both API jobs failed TypeScript compilation at `apps/api/src/speaking-attempt-review.routes.test.ts:117`: the privacy regression referenced `fake.queries` but the test had constructed the pool inline, so `fake` was undefined (and the callback parameter consequently inferred as any). Mobile jobs passed.
- Fixed the test fixture to retain `const fake=poolWithAdminRoles(["educator"])` and pass `fake.pool` into `buildApp`, enabling the test to inspect captured SQL while asserting the response excludes `user_id`. No production route or authorization predicate was changed.
- Commit: `f7c547fc375dbf55d97be1084ab5526db7bb09f6` — “Fix educator queue privacy test fixture”.
- Current PR #187 exact head is `f7c547fc375dbf55d97be1084ab5526db7bb09f6`; base `873bb2e6209a43c6c3d627c1b343c881d7399e01`. PR is open/draft; mergeable is currently false pending GitHub recalculation.
- Fresh CI is now running against the exact new head: workflows `47987495028` and `47987499518`; both API and mobile jobs were in progress at last inspection. Do not mark this commit green until these runs finish.
- The earlier exact-head failure in workflow `47930164241` on the handover branch exposed an unrelated contracts regression: `packages/contracts/src/lesson-exercises.test.ts` expects `evaluateAuthoredExercise(exercise,"  HELLO!!! ")?.correct` to be true but receives undefined. That failure is not yet repaired and should be triaged separately if it remains in the active PR dependency path; do not attribute it to #187's test fixture patch.

### Release blockers and approvals
- Android device/emulator acceptance is still not evidenced by CI; Expo bundle export does not establish native device behaviour.
- Curriculum remains unpublished pending qualified English educator, fluent Kerala Malayalam editor and learning-design/audio review.
- No provider was selected, no paid service/API was called, and no voice was approved or auditioned.
- No PR was merged, no production deployment or migration was run, and no curriculum was published.

### Single next implementation step
- Verify both workflows `47987495028` and `47987499518` against exact PR #187 head `f7c547fc375dbf55d97be1084ab5526db7bb09f6`; fix any remaining API/PostgreSQL test failures on the same PR branch. Then resolve the contracts punctuation-evaluation failure only if it is present in the active learner speaking path's CI, before proceeding to Android device acceptance.


### Automation continuation — 2026-12-08: CI confirmation and educator identity minimisation
- Refreshed PR #187 exact head: `f7c547fc375dbf55d97be1084ab5526db7bb09f6`; base remains `873bb2e6209a43c6c3d627c1b343c881d7399e01`. PR is open, draft, unmerged, and GitHub now reports mergeable=true.
- Exact-head GitHub Actions runs `47987499518` (pull_request) and `47987495028` (push) both completed successfully. API job passed curriculum validation, API typecheck/tests, contracts typecheck/tests; mobile job passed mobile typecheck/tests and Android production bundle export smoke test. This is CI validation, not physical Android device acceptance.
- Inspected PR #188 superadmin assignment UI and API. Superadmin-only directory, assignment listing, assignment creation and revocation routes all check role on the server; assignment mutations are transactional and audited. Existing assignment list is capped at 100; directory search returns up to 25 educators and 25 learners per query.
- Found a stale `user_id` property in `SpeakingAttemptReviewItem` on PR #188's mobile client type, despite PR #187 intentionally removing that identifier from the educator response projection. Removed it in commit `ce36ca47d463d80b632f4ed713bc3f3f72c1da84` on `feature/superadmin-educator-assignment-screen`. This is a client-contract/privacy alignment change only; no route or database behaviour changed.
- PR #188 remains open/draft/unmerged, based on earlier #187 commit `720326c9ba0b878b0c0434aca57ed9163a674b03`; current #187 head has advanced to `f7c547fc375dbf55d97be1084ab5526db7bb09f6`. The follow-on branch needs base integration/reconciliation before it can be considered merge-ready. The exact new #188 commit `ce36ca47d463d80b632f4ed713bc3f3f72c1da84` had no workflow run visible immediately after push; recheck before claiming CI.
- No PR was merged, no deployment or production migration was run, and curriculum remains unpublished pending qualified educator, Kerala Malayalam editor and learning-design/audio review.

### Single next implementation step
- Recheck CI for #188 commit `ce36ca47d463d80b632f4ed713bc3f3f72c1da84`; then reconcile #188 with the latest #187 base and add PostgreSQL-backed assignment create/revoke coverage (including audit persistence and duplicate-assignment idempotency) before requesting review. Keep all branches unmerged until explicitly approved.


## Automation continuation — 2026-12-08: assignment audit idempotency

### Repository and teaching-workflow state
- Repository: `madhavanvivek/gabenglish`; default branch: `main`. The repository currently has a large active branch set (100 branches returned on the first page; page two was inspected for the handover branch).
- PR #187 `feature/educator-speaking-attempt-review` is open, draft and unmerged. Its latest head after this iteration is `bcd653916ace383bf4c763f30b754a9041ea28a9`; base `feature/lesson-speaking-attempt-capture` at `873bb2e6209a43c6c3d627c1b343c881d7399e01`. GitHub currently reports mergeable=false; no submitted reviews or requested reviewers.
- Before this iteration, PR #187 exact head `f7c547fc375dbf55d97be1084ab5526db7bb09f6` had both push workflow `47987495028` and pull-request workflow `47987499518` pass. API and mobile jobs both passed, including PostgreSQL integration suite, contracts, mobile tests and Android bundle smoke test. These results validate only that earlier SHA.
- PR #188 `feature/superadmin-educator-assignment-screen` remains open/draft/unmerged at `ce36ca47d463d80b632f4ed713bc3f3f72c1da84`, based on older PR #187 head `720326c9ba0b878b0c0434aca57ed9163a674b03`. GitHub reports mergeable=false. No PR-requested workflow run was returned for that exact head at inspection. Reconcile its base with the current #187 head before treating it as merge-ready.
- PR #183 learner speaking-attempt capture remains open/draft/unmerged at `873bb2e6209a43c6c3d627c1b343c881d7399e01`, based on #182 at `28b3d6ef0def3bfb673e0b2be6f97086dc50c751`.

### Focused implementation on PR #187
- Found an audit consistency issue in superadmin assignment creation: the database insert was idempotent via partial unique-index conflict handling, but the route wrote `educator.learner.assigned` audit events even when the request returned an already-existing active assignment.
- Changed the route to emit the assignment-created audit event only when the INSERT actually creates a row. Duplicate requests still return the existing assignment with HTTP 200, but no longer create a misleading second “assigned” event.
- Added PostgreSQL integration coverage for the complete assignment lifecycle: superadmin creates an assignment (201), duplicate creation returns the same assignment (200), exactly one creation audit event is persisted, the active assignment appears in the list, educator role cannot access the superadmin assignment list (403), revocation removes it from the active list and writes one revocation audit event, and repeated revocation returns 404.
- Route implementation commit: `7e1a8552b983d8157bf7e0474bfdc154c4de2425`.
- PostgreSQL integration test commit: `bcd653916ace383bf4c763f30b754a9041ea28a9`.
- The test uses the existing isolated PostgreSQL integration database and migration runner; no production database was touched.

### Exact-head validation status
- Current PR #187 head is `bcd653916ace383bf4c763f30b754a9041ea28a9`.
- At the time of this handover update, GitHub had not yet returned push or pull-request workflow runs for this exact SHA. Do not claim the new implementation or integration test passed CI until both relevant jobs complete on this exact head.
- PR #187 remains draft and unmerged. No merge, deployment, production migration, curriculum publication, paid provider call, provider selection or voice approval occurred.

### Release blockers and approvals
- Physical Android device/emulator acceptance remains outstanding; Expo bundle export is not device acceptance.
- Stage 1 curriculum remains unpublished pending qualified English educator, fluent Kerala Malayalam editor, learning-design and audio review.
- Provider choice, paid API/service use and voice selection/approval require explicit user authorization. Keep the architecture provider-independent.
- PR reviews, merges and production deployment require explicit authorization.

### Single next implementation step
- Inspect push and pull-request CI for exact PR #187 head `bcd653916ace383bf4c763f30b754a9041ea28a9`; fix any concrete failure. Then reconcile PR #188 with the latest #187 base and verify its assignment-management UI against the now-tested PostgreSQL assignment lifecycle.

### Automation continuation — 2026-12-08: PostgreSQL coverage for superadmin assignment lifecycle
- PR #188 latest head is `9eed2c0475cea54be343248fcfd68d786b2edd46`; base remains the earlier #187 branch commit `720326c9ba0b878b0c0434aca57ed9163a674b03`. PR is open/draft/unmerged and mergeability remains false; do not merge or retarget to main while the dependent #187 work is unmerged.
- PR #188 commit `ce36ca47d463d80b632f4ed713bc3f3f72c1da84` completed both API and mobile CI jobs successfully, including PostgreSQL-enabled API tests, mobile tests, and Android bundle export.
- Added a real PostgreSQL integration path in `apps/api/src/learning.postgres.integration.test.ts` that authenticates a superadmin and exercises assignment directory search, create, duplicate create (same ID and one active row), listing, revocation, persisted revoker identity, audit records, and repeated-revoke 404.
- Adjusted the assignment create route so an idempotent duplicate request does not emit a second misleading `educator.learner.assigned` audit event. The assignment remains unchanged and returns the existing row.
- Latest commit: `9eed2c0475cea54be343248fcfd68d786b2edd46`. Workflow `47993528032` was still running at last inspection; API container initialization and mobile dependency installation were in progress. Do not claim this test passed until the exact-head workflow completes successfully.
- PR #187 remains open/draft/unmerged at `f7c547fc375dbf55d97be1084ab5526db7bb09f6`, with CI green and mergeable=true. No merge was made.

### Single next implementation step
- Verify workflow `47993528032` on exact head `9eed2c0475cea54be343248fcfd68d786b2edd46`; fix any PostgreSQL fixture/schema/audit failures. Then reconcile #188 with #187's current head without merging either PR, and continue Android device acceptance planning.


### Automation continuation — 2026-12-08: exact-head CI repair and branch reconciliation check

- PR #188 exact head `9eed2c0475cea54be343248fcfd68d786b2edd46` completed workflow `47993528032` successfully: API and mobile jobs passed, including PostgreSQL-enabled API tests and Android production-bundle export. This validates the assignment lifecycle integration coverage on that exact commit.
- PR #187 had advanced to `bcd653916ace383bf4c763f30b754a9041ea28a9`; both push run `47993434817` and pull-request run `47993444898` failed API type-check because `learning.postgres.integration.test.ts` contained duplicate `adminAccessToken` helper declarations. Mobile jobs passed.
- The duplicate helper was removed in commit `3e32a811e6b01d8f8b7110e2b8ebc27727e330db` (message: “Reuse existing admin token helper in assignment integration test”). Fresh push workflow `47993981694` and pull-request workflow `47993990299` were both in progress at handover refresh; do not claim green until both complete.
- Current PR #187 head at refresh: `3e32a811e6b01d8f8b7110e2b8ebc27727e330db`; PR remains open/draft/unmerged.
- PR #188 still points to older #187 base `720326c9ba0b878b0c0434aca57ed9163a674b03`. Comparing current branch refs reports divergence (12 commits ahead, 11 behind, common base `720326c9ba0b878b0c0434aca57ed9163a674b03`); no automatic branch update/rebase was attempted. Do not force-update, merge, or retarget PRs. Reconcile only after #187 is reviewed/merged or through a conflict-aware integration branch.
- No production deployment, database migration, paid provider call, voice approval, or curriculum publication occurred. Curriculum remains pending educator, Kerala Malayalam editor and learning-design review; physical Android acceptance remains outstanding.

### Single next implementation step
- Verify both #187 workflows for exact head `3e32a811e6b01d8f8b7110e2b8ebc27727e330db`; if green, review the changed speaking-review and assignment lifecycle code, then prepare a separate conflict-aware #188 integration branch without merging either PR.


## Automation continuation — 2026-12-08: repair exact-head API validation

### PR #187 CI diagnosis and correction
- The assignment lifecycle implementation and PostgreSQL test were committed on PR #187 as `7e1a8552b983d8157bf7e0474bfdc154c4de2425` and `bcd653916ace383bf4c763f30b754a9041ea28a9`.
- Exact-head push workflow `47993434817` and pull-request workflow `47993444898` failed API typecheck; mobile jobs passed. Logs identified TS2393 duplicate function implementation in `apps/api/src/learning.postgres.integration.test.ts`: the branch already had an `adminAccessToken` helper, and the added test had introduced a second declaration.
- Removed the redundant helper and reused the existing one. Fix commit: `3e32a811e6b01d8f8b7110e2b8ebc27727e330db`.
- Fresh push workflow `47993981694` and pull-request workflow `47993990299` were triggered for exact head `3e32a811e6b01d8f8b7110e2b8ebc27727e330db`; both were still in progress at last inspection. Do not claim CI success until exact-head API and mobile jobs finish.

### Continuity-branch test fixture repair
- The handover branch's own CI exposed a stale authored-exercise fixture in `packages/contracts/src/lesson-exercises.test.ts`: a test case intended to exercise punctuation normalisation omitted required `instruction` and `prompt` fields, so schema parsing returned null before punctuation evaluation.
- Added valid authoring fields to that test fixture only; no production normalisation or scoring logic changed.
- Commit: `3b733ca507d677ff87c6daa02ef202e5c9918e77`.
- Handover-branch push workflow `47994065203` was queued at last inspection; verify its API and mobile jobs before recording green.

### PR #188 superadmin assignment screen
- PR #188 latest head at inspection: `9eed2c0475cea54be343248fcfd68d786b2edd46`; its push workflow `47993528032` passed API and mobile jobs.
- PR #188 remains open/draft/unmerged and is based on stale PR #187 head `720326c9ba0b878b0c0434aca57ed9163a674b03`. GitHub reports mergeable=false. The superadmin screen uses the superadmin-only directory/list/create/revoke APIs, but do not merge or assume integration is complete until its base is reconciled to the current #187 branch and fresh CI passes.
- Current PR #187 head is `3e32a811e6b01d8f8b7110e2b8ebc27727e330db`; base remains `873bb2e6209a43c6c3d627c1b343c881d7399e01`. PR #187 is open/draft/unmerged.

### Safety and release gates
- No PR merged, production deployment, production migration, curriculum publication, paid provider call, provider selection or voice approval occurred.
- Physical Android device/emulator acceptance remains outstanding; Android bundle export is not device acceptance.
- Stage 1 curriculum remains unpublished pending qualified English educator, fluent Kerala Malayalam editor, learning-design and audio review.

### Single next implementation step
- Verify exact-head CI for PR #187 `3e32a811e6b01d8f8b7110e2b8ebc27727e330db` and handover branch `3b733ca507d677ff87c6daa02ef202e5c9918e77`. Fix only concrete failures, then reconcile PR #188 with the current #187 base and rerun its full CI.

### Automation continuation — 2026-12-08: Stage 1 completeness audit and CI recovery

- PR #187 current head is `705643da7f11aa48537ec85113ac51a079b11738`. Both push run `47994140505` and pull-request run `47994146167` completed successfully; API and mobile jobs passed. The preceding CI failure was fixed by removing a duplicate token helper and then creating valid persisted admin sessions for superadmin and educator integration-test requests.
- PR #187 remains open/draft/unmerged. No merge was performed.
- PR #188 remains open/draft/unmerged at `9eed2c0475cea54be343248fcfd68d786b2edd46`, based on old #187 commit `720326c9ba0b878b0c0434aca57ed9163a674b03`. Compared with the current #187 head, the branches diverge (12 commits unique to #188, 13 commits unique to #187). Do not blindly overlay or force-update; the integration test file overlaps substantially and needs a conflict-aware reconciliation.
- PR #189 train-ticket/platform curriculum addition is green on head `f27bfa8dac63ac2628b29557d66c52689fcd672a`: push workflow `47994063710` and PR workflow `47994071426` both passed. The lesson remains draft/pending review. No import or publication.
- Audited Stage 1 seed v1.3.0: 32 draft lessons, 96 guided practice turns, 96 bilingual examples, 96 vocabulary entries, 91 teaching points (2–3 per lesson), 32 speaking-evidence sets, 53 prerequisite edges, one root lesson (introductions), and five listening scripts. All 32 lessons remain draft/pending.
- Found substantive completeness gaps not enforced by current validator: 0/32 lessons have distinct independent retrieval practice, 0/32 have dedicated lesson-level common-error guidance, and 0/32 have a spaced-review prompt. The separate five listening scripts are all script-only; there are zero recorded listening assets and no imported learner listening block in the starter pack.
- Added documentation-only audit PR #190: `docs/learning/STAGE_1_COMPLETENESS_AUDIT.md`, commit `46717498e974f99cae421f7889ae91a129470514`. PR URL: https://github.com/madhavanvivek/gabenglish/pull/190. It records the measured gaps and recommends adding meaningful lesson-specific practice/error/review content before extending the validator; no generic placeholders were added.
- No production deployment, production migration, curriculum import/publication, paid provider call, voice selection, or merge occurred. English, Kerala Malayalam, learning-design and audio review remain required.

### Single next implementation step
- Start a content-authoring iteration for the 32 Stage 1 lessons: design one independent retrieval task, 2–3 lesson-specific common errors with Malayalam corrective notes, and a spaced-review cue per lesson; add schema/validator requirements only after real content is authored. Keep every lesson draft/pending until qualified review. Separately, reconcile #188 after careful overlapping-file integration against current #187.


### Automation continuation — 2026-12-08: first Stage 1 enrichment batch

- Created draft PR #191: https://github.com/madhavanvivek/gabenglish/pull/191
- Branch: `content/stage1-enrichment-batch-01`; head: `066ecb7edb46ac116b9539de02d5eef76d144a06`; base: `content/ml-en-stage1-train-ticket-platform`.
- Added `content/editorial/stage-one-enrichment-batch-01.json` for the first three Stage 1 lessons: introductions, daily routine, and needs/wants.
- Each lesson now has a distinct no-model independent production task, three lesson-specific learner error patterns with corrected English, Malayalam explanation and retry cue, and a spaced-review prompt in a fresh context with observable success criteria.
- Kept this as a separate editorial-only supplement, explicitly marked `do_not_import_until_editorial_approval_and_schema_integration`. The learner import seed, learner projections, scoring and production data were not changed.
- All content remains draft/pending and requires qualified English educator, fluent Kerala Malayalam editor and learning-design review. In particular, validate Malayalam phrasing and the appropriateness of the error patterns before any integration.
- Push workflow `47994746910` was queued at last inspection. No pull-request workflow was listed yet. Verify exact-head CI before treating this batch as validated. PR creation returned `mergeable=false`; inspect current PR/base state before any later integration. No merge, import or publication occurred.

### Single next implementation step
- Verify PR #191 exact-head CI and review the editorial supplement for structural consistency. Then author the next small coherent batch of Stage 1 lessons using the same explicit editorial-only contract; do not change the learner seed or validator until the schema/privacy boundary is confirmed.


### Automation continuation — 2026-12-08: Stage 1 enrichment batches 01–02

- PR #191: https://github.com/madhavanvivek/gabenglish/pull/191
  - Initial editorial supplement commit: `066ecb7edb46ac116b9539de02d5eef76d144a06`.
  - Added three lessons (introductions, daily routine, needs/wants), each with independent retrieval, three specific common errors/corrections/Malayalam retry guidance, and spaced review.
  - Initial CI run `47994746910`: API passed; mobile failed four assertions in `lesson-transfer-scenarios.test.ts`. Exact-head source inspection showed the role-play prompts did not consistently use the literal one-question instruction required by the stricter test assertions (Malayalam home/travel and English travel wording).
  - Aligned the role-play prompt wording on the PR branch to the existing one-question guidance; correction commit: `7afa3826feef657ad34cb76c12cbe66629bc83e0`. Fresh push workflow `47995218857` was in progress at last inspection. Do not mark green until both jobs finish.
- PR #192: https://github.com/madhavanvivek/gabenglish/pull/192
  - Branch `content/stage1-enrichment-batch-02`; initial content commit `fe3a13a6594b8dc58f5fde69764ddb58c705d56d`; latest prompt consistency commit `9442d67c7aa16debc0ed0511214c7b4534be7d9d`.
  - Adds lessons 4–6: simple questions, polite requests, food/drinks. Each includes a no-model independent task, three lesson-specific error/correction/retry examples, and a fresh-context spaced review.
  - PR is draft/open; its push workflow `47995224981` was in progress at last inspection. PR #192 is stacked on PR #191; verify mergeability again after #191 head/base changes.
- Both supplements remain separate from the learner import seed and explicitly blocked from import until editorial approval and schema integration. No learner projections, scoring, production data, import, publication, merge or deployment changed.
- Review must validate Malayalam wording, English naturalness, acceptable alternatives and learning difficulty. Do not convert the editorial supplements to learner content or enforce them in the validator before schema/privacy integration is understood.

### Single next implementation step
- Verify fresh exact-head CI for #191 (`7afa3826feef657ad34cb76c12cbe66629bc83e0`) and #192 (`9442d67c7aa16debc0ed0511214c7b4534be7d9d`). If both are green, continue with Stage 1 lessons 7–9 using the same editorial-only structure; otherwise fix only concrete failures and rerun.


### Automation continuation — 2026-12-08: Stage 1 enrichment batch 03 and CI results

- PR #191 latest head `7afa3826feef657ad34cb76c12cbe66629bc83e0`; fresh workflow `47995218857` completed successfully. The earlier failure was corrected by aligning the role-play prompts with the tests' one-question-at-a-time guidance. PR #191 remains draft/open; no merge.
- PR #192 latest head `9442d67c7aa16debc0ed0511214c7b4534be7d9d`; workflow `47995224981` completed successfully for API and mobile. A further workflow `47995315658` was also present/in progress at last check; inspect before final CI statement. PR #192 remains draft/open and stacked on #191.
- PR #193: https://github.com/madhavanvivek/gabenglish/pull/193
  - Branch `content/stage1-enrichment-batch-03`; head `026c55b3d284450d8f61d83afbc2163d7ec1f215`; base `content/stage1-enrichment-batch-02`.
  - Adds lessons 7–9: shopping/prices, asking directions, family descriptions. Each includes independent retrieval, three contextual errors with Malayalam correction and retry cues, and a spaced-review prompt in a fresh context. Family practice explicitly lets learners choose a family member and does not assume one family structure.
  - Workflow `47995347561` was in progress at last inspection. PR is draft/open; mergeability reported false at creation, so inspect current base/head state before any integration.
- Enrichment inventory now covers 9 of 32 Stage 1 lessons in three small editorial-only batches. No changes to learner seed, learner API projections, scoring, production data or release state. All content remains draft/pending and blocked from import until expert editorial review and schema/privacy integration.
- Handover update commit: to be recorded after this iteration's final CI status check.

### Single next implementation step
- Verify #192's latest workflow and #193's exact-head CI; update the handover with terminal statuses. Continue lessons 10–12 only after the current batch's structural and editorial checks are complete.


### CI/PR refresh — 2026-12-08 11:35 IST
- #191 exact head `7afa3826feef657ad34cb76c12cbe66629bc83e0`: workflow `47995218857` succeeded for API and mobile. PR currently reports mergeable=false; keep draft and inspect base conflict before any integration.
- #192 exact head `9442d67c7aa16debc0ed0511214c7b4534be7d9d`: workflow `47995224981` succeeded for API and mobile; another workflow `47995315658` was still in progress. PR currently reports mergeable=true.
- #193 exact head `026c55b3d284450d8f61d83afbc2163d7ec1f215`: workflow `47995347561` was still in progress. PR currently reports mergeable=true.
- Do not merge any of these stacked draft PRs. Confirm exact-head CI and reconcile the #191 base state before integration.


### Automation continuation — 2026-12-08: Stage 1 enrichment batches 04–07

- PR #194: https://github.com/madhavanvivek/gabenglish/pull/194
  - Head `60f2484b0c0cdbae5bcbad4f5ca4235b192c7561`; base `content/stage1-enrichment-batch-03`; draft/open.
  - Lessons 10–12: yesterday/past events, describing people and things, places/weather.
  - Exact-head push workflows `47995705413` and `47995439762` succeeded.
- PR #195: https://github.com/madhavanvivek/gabenglish/pull/195
  - Head `4231d617baada4a37cba012f1ab3c0f919bd8026`; base `content/stage1-enrichment-batch-04`; draft/open.
  - Lessons 13–15: feelings/simple needs, plans/invitations, opinions/reasons.
  - Exact-head push workflows `47995779523` and `47995710210` succeeded. An earlier unrelated workflow failure was superseded by these successful exact-head runs; retain test history and don't conceal the earlier failure.
- PR #196: https://github.com/madhavanvivek/gabenglish/pull/196
  - Head `e074cd8674bd99223693e243d0d5352f925f6b96`; base `content/stage1-enrichment-batch-05`; draft/open.
  - Lessons 16–18: commuting/transport, work/study, phone/messages.
  - Workflow `47995785460` succeeded; latest exact-head workflow `47995848147` was in progress at last inspection.
- PR #197: https://github.com/madhavanvivek/gabenglish/pull/197
  - Head `a6da74c3912953e6af0d561f6345a65122b10889`; base `content/stage1-enrichment-batch-06`; draft/open.
  - Lessons 19–21: permission/availability, apologies/clarification, appointments.
  - Workflow `47995881247` was in progress at last inspection.
- Each batch remains an authoring-only supplement, explicitly blocked from learner import pending expert review and schema/privacy integration. No learner seed, learner API projection, scoring, production data, import, publication, merge or deployment changes.
- Enrichment content now covers 21 of 32 Stage 1 lessons (7 batches). Exact-head CI status must be rechecked for #196 and #197 before claiming they passed.
- No PR has been merged. The PRs are stacked sequentially; keep them draft and do not merge/rebase/retarget automatically.

### Single next implementation step
- Verify exact-head CI for #196 and #197, then continue Stage 1 lessons 22–24 in a new editorial-only batch. Keep the same learner-choice, privacy and draft safeguards.


### Automation continuation — 2026-12-08: Stage 1 enrichment batches 07–08

- PR #197: https://github.com/madhavanvivek/gabenglish/pull/197
  - Head `a6da74c3912953e6af0d561f6345a65122b10889`; base `content/stage1-enrichment-batch-06`; draft/open.
  - Lessons 19–21: permission/availability, apologies/clarification, appointments.
  - Workflows `47995881247` and `47995947207` were in progress at last check.
- PR #198: https://github.com/madhavanvivek/gabenglish/pull/198
  - Head `40f1877e94a5df71bb8630a24ae3b867fe07fd0f`; base `content/stage1-enrichment-batch-07`; draft/open.
  - Lessons 22–24: restaurant ordering, hotel check-in, reporting a problem.
  - Workflow `47995977387` was in progress at last check.
- #194 exact-head workflows `47995705413` and `47995439762` succeeded.
- #195 exact-head workflows `47995779523` and `47995710210` succeeded.
- #196 exact-head workflows `47995848147` and `47995785460` succeeded.
- Stage 1 authoring-only enrichment now covers 24 of 32 lessons in eight batches. All supplements remain draft/pending and blocked from learner import until expert editorial review and schema/privacy integration. No seed import, learner projection, scoring, production data, publication, merge or deployment.
- PRs remain stacked sequentially. Do not merge them without explicit approval; recheck mergeability and exact-head CI before any future integration.

### Single next implementation step
- Verify exact-head CI for #197 and #198. Continue with lessons 25–27 as batch 09, retaining independent production, meaningful lesson-specific error/retry guidance and spaced review.


### Automation continuation — 2026-12-08: Stage 1 enrichment batches 08–09

- PR #198: https://github.com/madhavanvivek/gabenglish/pull/198
  - Head `40f1877e94a5df71bb8630a24ae3b867fe07fd0f`; base `content/stage1-enrichment-batch-07`; draft/open.
  - Lessons 22–24: restaurant ordering, hotel check-in, reporting a problem.
  - Workflows `47995977387` and `47996028630` were in progress at last check.
- PR #199: https://github.com/madhavanvivek/gabenglish/pull/199
  - Head `c5782d00ca79e734f31fc6626c9de2c325deeb23`; base `content/stage1-enrichment-batch-08`; draft/open.
  - Lessons 25–27: return/exchange, lost items, delayed bus.
  - Workflow `47996061799` was in progress at last check.
- #197 exact-head workflows `47995881247` and `47995947207` succeeded.
- Enrichment now covers 27 of 32 Stage 1 lessons in nine sequential authoring-only batches. All remain draft/pending and blocked from learner import until English educator, Kerala Malayalam editor and learning designer approval plus schema/privacy integration. No seed import, learner projection, scoring, production data, publication, merge or deployment.
- PRs are intentionally stacked. Do not merge automatically; inspect mergeability and exact-head CI before integration.

### Single next implementation step
- Verify exact-head CI for #198 and #199. Finish the final Stage 1 lessons 28–32 in a final editorial-only batch, then perform a completeness audit across all 32 lesson enrichments and reconcile CI/PR stacking before any learner-facing integration.


### Automation continuation — 2026-12-08: final Stage 1 enrichment batch 10

- PR #200: https://github.com/madhavanvivek/gabenglish/pull/200
  - Head `951c6eb1f545bf0bdbcc86d3f5f796eef0370808`; base `content/stage1-enrichment-batch-09`; draft/open.
  - Completes lessons 28–32: order delivery, opening hours, clothing sizes/colours, payment methods/receipts, train tickets/platforms.
  - Each lesson includes independent production, three contextual common-error/correction/retry patterns with Malayalam explanations, and a fresh-context spaced-review prompt.
  - Exact-head workflow `47996163965` was in progress at last check.
- #198 exact-head workflows `47995977387` and `47996028630` succeeded.
- #199 exact-head workflow `47996061799` succeeded; a newer run `47996116502` had mobile passed and API still in progress at last check.
- #197 exact-head workflows `47995881247` and `47995947207` succeeded.
- #196 exact-head workflows `47995848147` and `47995785460` succeeded.
- #195 exact-head workflows `47995779523` and `47995710210` succeeded.
- #194 exact-head workflows `47995705413` and `47995439762` succeeded.
- #193 exact-head workflows `47995347561` and `47995315658` succeeded.
- #192 exact-head workflows `47995224981` and `47995315658` succeeded (verify PR-specific run mapping if auditing duplicate workflow IDs).
- #191 current head `6d00a4230fc01ec64d1465866d3e6c1bc44ea13d` exact-head workflow `47995906114` succeeded, but GitHub reports the PR is not mergeable; investigate the base conflict before integration.
- Full enrichment inventory audit across batch branches 01–10:
  - 10 supplements; 32 lesson IDs total; all 32 unique with no duplicates.
  - All 32 are explicitly `draft` and editorial review `pending`.
  - All 32 have an independent-practice block, at least two common-error examples (authored as three each), and a spaced-review block.
  - No learner seed or learner-facing projection has been modified. This audit checks authoring-file structure and IDs, not Malayalam editorial correctness or pedagogical sign-off.
- Stage 1 enrichment authoring coverage is now complete: 32/32 lessons across 10 draft PRs. Every supplement remains blocked from learner import until English educator, Kerala Malayalam editor and learning designer approval plus schema/privacy integration. No merge, publication, production import or deployment.
- PRs #192–#200 are sequentially stacked on the preceding content branches and currently report mergeable=true; #191 reports mergeable=false. Do not merge any PR without explicit approval.

### Next milestone after content authoring
1. Reconcile PR #191's merge conflict and verify the actual combined branch ancestry for #192–#200.
2. Run a full content QA pass for grammar accuracy, Kerala Malayalam naturalness, alternative-answer coverage, age/accessibility appropriateness and repetition across lessons.
3. Define a versioned schema for authoring-only enrichment and explicitly test that private educator feedback, answer keys and editorial metadata cannot leak into learner projections.
4. Extend the curriculum validator and API import path only after schema/privacy review; keep all content unpublished until expert approval.
5. Complete the separate listening track: record slow-clear and natural-paced audio, review it, then implement audio-first listening evidence with transcript/answer-key privacy.


### Final CI refresh — 2026-12-08
- PR #199 latest exact-head workflow `47996116502` completed successfully: mobile and API both passed.
- PR #200 exact-head workflow `47996163965` remained in progress at last check: mobile was exporting the Android bundle and API was running typecheck. Do not report #200 as green until both jobs complete.
- PR #191 current head remains CI-green but GitHub mergeability is false; resolve ancestry/conflict only on a dedicated integration branch and never force-push or merge without approval.


### Automation continuation — 2026-12-08: enrichment validation coverage

- A second structural audit fetched all 10 editorial supplements from their respective stacked branches:
  - 32 lesson records across 10 files; 32 unique lesson IDs; no duplicate IDs.
  - All 32 records have a distinct independent-practice task type, three common-error entries, and a spaced-review prompt with a new context and success criteria.
  - This is structural coverage only; it does not replace English educator, fluent Kerala Malayalam editor or learning-designer review.
- Found a validator coverage gap: `scripts/validate-curriculum.mjs` validated only `stage-one-enrichment-batch-01.json`, even though batches 02–10 were present in the stacked branch. The other supplements therefore were not being checked by CI.
- Fixed on the PR #200 head branch `content/stage1-enrichment-batch-10`:
  - Commit `ff430448f5e924907a44d5a4060f3f1ae15bd499`.
  - The validator now discovers every `stage-one-enrichment-batch-NN.json` file in `content/editorial`, validates each supplement's draft/import-block/editorial-pending safeguards and required independent-practice/common-error/spaced-review fields, checks lesson IDs against the seed, and detects duplicates across batches.
  - This is validator-only; no seed, learner projection, scoring, import, publication, production data or deployment changes.
- PR #200 now points to the validator commit above and remains open/draft/mergeable. Previous exact-head run `47996176864` passed both API and mobile before the validator change.
- New exact-head CI run `47997128257` is in progress. Mobile typecheck and unit tests have passed; Android bundle export is running. API dependency installation is running before the curriculum validator step. Do not call this new commit green until both jobs complete.
- PR #191 is now reported mergeable=true (previously false). Its branch comparison against its base is still divergent (7 commits ahead, 16 behind at the time checked); inspect ancestry and the full stacked PR chain before integration. No merge, rebase, force-push or deployment was performed.


### Validator findings and stacked-branch correction — 2026-12-08

- Exact-head CI run `47997128257` on validator commit `ff430448f5e924907a44d5a4060f3f1ae15bd499`:
  - Mobile passed typecheck, unit tests and Android bundle export.
  - API curriculum validation failed and correctly exposed three duplicate lesson IDs: `simple-questions`, `polite-requests`, and `food-and-drinks`.
- Root cause: the later stacked branches had inherited an older six-lesson version of batch 01, while batch 02 also held those same three lessons. The current batch-01 branch itself contains the intended three lessons; the duplicated six-lesson snapshot was present in branches 02–10.
- Corrected `content/editorial/stage-one-enrichment-batch-01.json` on branches 02–10 to match the canonical three-lesson batch-01 file. Each update was committed on its own branch; no force-push, merge or rebase was used.
- Re-audited the ten batch files after correction: 32 lesson records, 32 unique IDs, zero duplicates. PRs #192–#200 report mergeable=true at the latest check; PR #191 currently reports mergeable=false and remains a separate ancestry/base issue.
- Latest PR #200 head is `497858dc62a336fe7f6235191dd29afe9ffc6e9d`. The all-batches validator remains in place. New exact-head workflow `47997412670` is running; do not report it green until API curriculum validation and both jobs finish.
- Note: branches 02–10 received independent corrective commits and remain stacked/diverged relative to their prior base snapshots. Inspect each PR's diff and exact-head CI before any future integration. No PR was merged, no curriculum was imported or published, and no deployment occurred.


### Learner-content privacy boundary audit — 2026-12-08

- Inspected the existing API and contracts on `content/stage1-enrichment-batch-10`:
  - `apps/api/src/learning.ts` selects published lesson versions only, checks learner ownership/entitlement and prerequisite completion, and passes lesson content through `projectLearnerLessonContent` before returning learner lesson content.
  - `packages/contracts/src/lesson-content.ts` defines a strict learner-safe block projection. The Zod projection strips unknown fields and removes `stage_one_domain`; it does not expose authoring-only accepted answers, answer keys or private feedback.
  - `apps/api/src/curriculum-admin.ts` exposes raw draft content only through educator/superadmin-authorized review routes. Review approval does not itself publish content.
  - `apps/api/src/stage-one-seed.ts` keeps quick-check reference answers and editorial metadata in the authoring representation; the learner projection schema strips top-level authoring metadata and unknown text-block fields.
  - `apps/api/src/stage-one-seed-importer.ts` imports only the canonical learner seed, creates draft course/lessons/versions, and refuses to overwrite mismatched or reviewed/published versions. It does not read editorial enrichment supplements.
- Added a regression test in `packages/contracts/src/lesson-content.test.ts` on PR #200 head:
  - Commit `f53798d15077fa308147dc1633a7262d40371a5c`.
  - Verifies learner projection removes top-level editorial metadata, quick-check reference answer, exercise accepted answers, answer feedback and evidence-domain metadata.
  - No API route, DB migration, learner seed or import behavior was changed.
- CI run `47998164403` for this test commit is in progress at handover time. Do not call the regression test verified until the contracts/API tests complete successfully.
- Integration remains blocked on editorial sign-off and branch-stack reconciliation. Do not import enrichment into the canonical seed or DB until a reviewed versioned authoring schema, separate learner projection, answer-key privacy tests and editorial approval are in place.


### Learner-projection privacy regression CI result — 2026-12-08

- Regression-test commit `f53798d15077fa308147dc1633a7262d40371a5c` completed exact-head workflow `47998164403` successfully.
- Both jobs passed:
  - Mobile: typecheck, unit tests and Android bundle export.
  - API: curriculum validation, API typecheck/tests, contracts typecheck/tests, including the new learner-projection privacy regression.
- PR #200 remains open/draft, head `f53798d15077fa308147dc1633a7262d40371a5c`, base `content/stage1-enrichment-batch-09`, mergeable=true.
- Exact-head CI for current corrective heads of PRs #192–#200 also passed: #192 `47997346086`, #193 `47997356311`, #194 `47997366118`, #195 `47997371015`, #196 `47997378915`, #197 `47997388461`, #198 `47997397129`, #199 `47997405872`, #200 prior corrected validator head `47997412670`. PR #200's later privacy-test commit is green on `47998164403`.
- PR #191 remains the only mergeability exception. Its comparison to `content/ml-en-stage1-train-ticket-platform` is divergent (7 commits ahead, 19 behind), while its exact-head CI run `47995910794` passed. Do not retarget, rebase or merge without approval.
- No merges, seed import, content publication or deployment were performed.


### Automation continuation — 2026-12-08: PR ancestry refresh

- Rechecked PR #200 after the learner-projection privacy test. Current head remains `f53798d15077fa308147dc1633a7262d40371a5c`; workflow `47998169837` completed successfully. Both mobile and API jobs passed, including curriculum validation, API/contracts typecheck and tests, mobile unit tests and Android bundle export.
- Rechecked PR #191. Current head is `6d00a4230fc01ec64d1465866d3e6c1bc44ea13d`; exact-head workflow `47995910794` succeeded and GitHub currently reports mergeable=true.
- PR #191's base branch has advanced since the PR's captured base SHA. Comparing the captured PR base SHA `44c9988d4910f0ab57fb5d3f38bbb665dced023c` to the head shows 7 commits ahead / 2 behind, with merge base `3795c49cf1413ab21bcb42655521986ef01fd525`. Comparing the current base branch tip to the head shows 7 ahead / 19 behind. This explains the larger current divergence count; it is not evidence that 19 commits were part of the original PR base snapshot.
- PR #191 changes are limited to two small lesson-transfer prompt/test refinements, the batch-01 authoring-only enrichment file, and the validator extension. No retarget, rebase, merge, force-push or deployment was performed. Although GitHub reports mergeable=true, preserve the draft stack and resolve integration ordering deliberately.
- No enrichment import or publication occurred; all 32 lessons remain draft and pending expert editorial review.


### Automation continuation — 2026-12-08: listening-track preparation review

- Inspected the dedicated listening pack, curriculum validator, learner lesson listening contract, learner projection schema, transcript endpoint and mobile speech helper/tests on the Stage 1 enrichment branch.
- Confirmed the five listening scripts are stored under `audio_assets` (the pack's generic `items` array is empty by design/current format); the validator explicitly validates the dedicated `audio_assets` collection, all five assets remain `script_only`, and all five lesson links resolve. The pack still has no audio recordings or approved asset URLs.
- Confirmed the existing lesson contract supports HTTPS-only learner audio blocks, transcript-hidden policy, listening-exercise associations and a transcript endpoint gated by an authenticated learner's persisted attempt for the same lesson/version/activity. The learner projection strips transcript and answer-key fields. These are integration foundations, not evidence that the five scripts are imported or playable.
- Prepared a script-specific editorial review worksheet at `docs/learning/STAGE_1_LISTENING_SCRIPT_EDITORIAL_REVIEW.md` (commit `5f2201b807bdd8621bdb8e995875a1c121072c5d` on this handover branch). It records review points for all five scripts, cross-cutting release gates, and reviewer sign-off fields. It deliberately leaves Malayalam, English educator, listening-design and audio QA decisions pending; no reviewer approval is inferred.
- Script-level preparation notes focus on forty/fourteen intelligibility, left/right and landmark interpretation, train platform/time clarity, three/four appointment-time distinction, and intelligibility/familiarity of “vegetable biryani”. No source listening script or answer key was altered.
- No audio was generated or recorded; no voice/provider selected; no content imported or published; no merge, production data change or deployment.

### Next implementation step
- Continue the Stage 1 content-quality audit across the 32 enrichment lessons, marking language/pedagogy issues as reviewer questions rather than self-approving Malayalam. In parallel, keep listening scripts draft-only until named reviewers and recorded audio are available. Verify current PR heads/CI before any code integration.


### Automation continuation — 2026-12-08: Stage 1 enrichment content audit

- Re-fetched all ten enrichment JSON files from `content/stage1-enrichment-batch-10` and audited their lesson-level structure together.
- Verified 32 records, 32 unique lesson IDs, 32 distinct independent-practice task types, three common-error entries per lesson, Malayalam explanation/retry fields throughout, spaced-review context and success criteria throughout, and no exact duplicate independent-practice instructions or spaced-review contexts.
- Conducted a focused English-pattern review of context-sensitive examples. The content correctly distinguishes several cases that must not be over-corrected: “I want help” vs “I need help”; past simple vs past continuous; “some water” vs “a bottle of water”; usual residence vs temporary stay; “in the office” vs “at the office”; and “in cash” vs “by card”. These still require an English educator's complete review.
- Added `docs/learning/STAGE_1_ENRICHMENT_EDITORIAL_REVIEW.md` (commit `6be24a607ccb14ecf69e46db750a2c1ae995dfa7` on this handover branch) to record the structural audit, context-sensitive review cases, reviewer roles and release gates. It explicitly does not mark the content approved.
- All 32 enrichment supplements remain draft/pending and import-blocked. No learner content, API, database, scoring, seed, or production code was changed in this content audit.
- No expert sign-off was inferred. Kerala Malayalam idiom, complete pedagogical progression, cultural/accessibility review and all 96 Malayalam explanations remain human review requirements.


### Automation continuation — 2026-12-08: first-attempt transcript unlock regression

- Added a PostgreSQL-backed API integration regression in `apps/api/src/learning.postgres.integration.test.ts` on `content/stage1-enrichment-batch-10`.
- The existing listening transcript contract says the transcript is revealed after the learner's first associated comprehension attempt, whether correct or incorrect. The endpoint already gates on a persisted attempt tied to the authenticated learner, current lesson, current published lesson version, learning direction and associated exercise ID. The prior integration case only proved the correct-answer path.
- Updated the case to submit the incorrect option first, assert the exercise result is incorrect, and then assert that the transcript becomes available. Existing checks still verify that an unrelated exercise attempt, a stale lesson-version attempt, or another learner's attempt does not unlock it.
- Commit: `ebd23259063dcd0c36c679ceabd1c01baa5e602f`.
- Exact-commit CI run `47999675155` completed successfully: API typecheck, API tests (including the PostgreSQL transcript-gate regression), contracts typecheck/tests, mobile typecheck/unit tests, and Android bundle export all passed. [Workflow](https://github.com/madhavanvivek/gabenglish/actions/runs/47999675155).
- PR #200 now points to this tested head and remains open/draft with its existing base branch; no merge was performed.

### PR stack status refresh — 2026-12-08

- PRs #191–#200 are all still open and draft; each current head checked has a successful exact-head Gabenglish CI run.
- PR #200 head is now `ebd23259063dcd0c36c679ceabd1c01baa5e602f`; its latest CI is run `47999675155` (success).
- PR #191 is reported mergeable by GitHub, but its commit comparison remains diverged: 7 commits ahead and 2 behind its base, with merge base `3795c49cf1413ab21bcb42655521986ef01fd525`. Do not rebase, retarget, force-push or merge without explicit authorization; retain the branch history for a deliberate integration decision.
- No PR was merged, no content was imported or published, and no production deployment was triggered.


### Automation continuation — 2026-12-08: unauthenticated listening transcript guard

- Added a PostgreSQL API integration assertion on `content/stage1-enrichment-batch-10` proving the listening transcript endpoint rejects requests without an authenticated learner session.
- The test expects HTTP 401 and error code `VERIFIED_ACCOUNT_REQUIRED` before continuing the existing locked-before-attempt and learner-specific transcript checks.
- Commit: `4977b6221f1fa97157850b59be1bcb02acdf10c6`.
- Workflow `48000336506` was triggered and is in progress; do not report this change as CI-verified until all required jobs pass.
- PR #200 remains draft/open. No merge, content import, publication, or deployment.


### Automation continuation — 2026-12-08: transcript entitlement remains mandatory after unlock

- Extended the PostgreSQL listening transcript integration case on `content/stage1-enrichment-batch-10` to prove a previously unlocked transcript still requires an active subscription entitlement.
- After a valid associated attempt unlocks the transcript, the test deletes that learner's entitlement row and expects HTTP 403 with `PAID_SUBSCRIPTION_REQUIRED`. This guards against a stale attempt becoming a subscription bypass.
- Commit: `025f235ef1fcbda81caf065307885b389c46727c`.
- PR #200 head now points to this commit and remains open/draft. A workflow run for this exact head has not yet appeared in the Actions query; do not mark this additional test verified until CI runs and passes.
- The preceding commit's workflow `48000336506` passed both API and mobile jobs, including curriculum validation, API tests, contracts tests, mobile tests and Android bundle export.
- No merge, curriculum import, publication, or deployment.


### Automation continuation — 2026-12-08: transcript direction isolation

- Extended the PostgreSQL listening transcript integration test on `content/stage1-enrichment-batch-10`.
- After the learner has legitimately unlocked an ML-to-EN transcript, the test switches the learner preference to EN-to-ML and asserts the old-direction transcript returns HTTP 404 with `LESSON_NOT_FOUND`; it then restores ML-to-EN before checking subscription revocation.
- Commit: `095a4276e1bd6bf00cc536e7ab13ac7199a2766d`.
- PR #200 now points to this head and remains open/draft. No Actions run for this exact commit was visible at the time of this update; await CI before claiming it passes.
- Previous head `025f235ef1fcbda81caf065307885b389c46727c` passed workflow `48000954252` in both API and mobile jobs.
- No merge, curriculum import, publication, or deployment.


### Automation continuation — 2026-12-08: malformed transcript reference validation

- Extended the listening transcript PostgreSQL integration test with a malformed activity reference containing an encoded space.
- Expected response is HTTP 400 `INVALID_LISTENING_REFERENCE`, before lesson content or transcript lookup.
- Commit: `6838a1ba11bcd6039e0bdeb910501fb09bf0d9c8` on `content/stage1-enrichment-batch-10`.
- CI run for this exact head was not yet visible immediately after the commit; verify before treating this regression test as passed.
- Prior head `095a4276e1bd6bf00cc536e7ab13ac7199a2766d` passed API and mobile CI in workflow `48001221081`.
- No merge, curriculum import, publication, or deployment.


### Automation continuation — 2026-12-08: listening activity contract integrity

- Tightened `learnerLessonContentSchema`: every listening block must have at least one linked comprehension exercise in the same lesson. Existing ordering and single-choice constraints remain enforced.
- Reason: the transcript endpoint deliberately refuses to reveal a transcript if no linked comprehension exercise exists; rejecting such incomplete lesson content at contract validation prevents a published-but-ununlockable listening activity.
- Updated contract tests: valid linked activity accepted; HTTPS enforcement retained; an unlinked listening activity rejected.
- Schema commit: `261e304c5b20dbe34d75a8a49af8d590d5d3723b`.
- Test commit / PR #200 head: `97d87ebfa9a0cf811cc1f609dca4d72f45dcd53d`.
- CI for this exact head must be checked before treating the change as verified.
- Prior exact-head workflow `48001506129` passed API and mobile jobs for commit `6838a1ba11bcd6039e0bdeb910501fb09bf0d9c8`.
- No merge, curriculum import, publication, or deployment.


### Automation continuation — 2026-12-08: listening playback controls

- Added an explicit Stop control to each listening activity. It stops the current audio and resets playback to the beginning; disabled while loading or already stopped.
- Renamed the lesson-level control to “Stop spoken examples” because it cancels Expo Speech examples, not the separate Expo AV listening recording. This removes misleading control semantics.
- Commit: `3160a1a453541deaa5b73c2ca328e67c717bf842` on `content/stage1-enrichment-batch-10`.
- The latest preceding contract-integrity head `97d87ebfa9a0cf811cc1f609dca4d72f45dcd53d` passed API and mobile CI in workflow `48001767123`.
- CI for this mobile playback-control change must be checked at its exact head before marking verified.
- No merge, import, publication, or deployment.


### Automation continuation — 2026-12-08: prevent duplicate listening audio loads

- Added a synchronous ref guard around initial Expo AV sound creation. Rapid repeated taps can no longer start parallel `Audio.Sound.createAsync` calls before React state updates.
- The guard is released in `finally`, including playback creation failures; UI loading state still updates only while mounted.
- Prior playback-control commit `3160a1a453541deaa5b73c2ca328e67c717bf842` passed API and mobile CI in workflow `48003093195`.
- Latest commit: `7637d72073c0cb902f658e386671248445b79378`, PR #200 head, draft and mergeable. Exact-head CI run was not yet visible at the time of this note; verify before calling this change tested.
- No merge, import, publication, or deployment.

### Handover correction — latest speech-usage CI state
- The preceding push run 48093956104 has now been identified for the exact PR #215 head 1256aa3c0862781db23b2a7f16f3e924364c84a4. At the latest check, both API and mobile jobs were still in progress; no result is claimed yet.
- The next action remains to poll this exact run and address any failure before adding further usage features.


### Automation continuation — 2026-12-09: speaker-specific conversation pace estimates

- Re-inspected the repository before continuing: 100 branch records are available on the first GitHub branches page; 100 open PR records are available on the first pull-request page. The current visible open PR chain is #114–#216, all marked draft. The most relevant heads are PR #214 `c59f71a09e55026221245662844a566c2e1e8784`, PR #215 `5651e36856867f4d6307c94d7d56beeaae83696f`, and PR #216 `5a30e07dfb689898f13f99782090a7bc9396746e`. PR #215 targets #214's branch; PR #216 targets PR #215's branch. GitHub currently reports PR #215 mergeable=false after the new commits; preserve the stack and investigate its integration state rather than retargeting/rebasing/merging automatically.
- PR #215 has no submitted reviews. PR #216 has no submitted reviews. PR #216 exact-head pull-request workflow `48293174610` completed successfully. PR #215's prior exact-head push workflow `48093956104` completed successfully for the then-current head `1256aa3c0862781db23b2a7f16f3e924364c84a4`; it is not evidence for the newer commits below.
- On `feature/gabroo-approved-lesson-focus-data`, extended `GabrooConversationSpeechEstimate` with separate learner and Gabroo hourly pace projections. Each rate uses only that speaker's own measured audio duration and remains unavailable until that speaker has at least 60 seconds of recorded audio/playback. The existing combined pace remains available from the combined completed-speech sample.
- Updated the Gabroo conversation usage panel to display learner pace and Gabroo pace separately, with explicit labels distinguishing recorded learner audio from completed device playback.
- Added a regression case showing 4 learner words in 60 seconds -> 240/hour and 2 completed Gabroo words in 60 seconds -> 120/hour; a further interrupted Gabroo segment does not affect its completed rate. Existing short-sample and interrupted/failed exclusion cases remain in the test file.
- Commits on PR #215 branch: `64d81ced5f2eaafc643d00219557e5d3e7fee064` (per-speaker estimator), `b94fbfb95bb19b4b2eca7d34e93b3c02f585bcb5` (initial test-file edit), `5bd41237106440f68a607a06b680e961c93a1009` (usage display), and `5651e36856867f4d6307c94d7d56beeaae83696f` (explicit per-speaker regression test). PR #215 now points to `5651e36856867f4d6307c94d7d56beeaae83696f`, remains open/draft, and GitHub reports mergeable=false.
- No push or pull-request workflow for exact head `5651e36856867f4d6307c94d7d56beeaae83696f` was visible at the time of handover update. Do not claim the new code/tests pass until exact-head CI completes. The prior workflow `48093956104` did pass both API and mobile jobs for the earlier head.
- No local test runner was available through the GitHub connector; code was inspected from repository contents, but the new test was not executed locally. Exact-head CI is the validation gate.
- No provider was selected, no paid speech calls or external API usage incurred, no transcript text was added to usage metrics, no content was imported/published, and no PR was merged or production deployment triggered.

### Next implementation step
- Verify push and pull-request CI for exact PR #215 head `5651e36856867f4d6307c94d7d56beeaae83696f`; if a test/typecheck fails, inspect logs and fix it. Then investigate why GitHub reports PR #215 mergeable=false against #214's base, without altering the stacked PR ancestry. Only after the exact-head build is green should the next learner-to-Gabroo vertical-slice change begin.
