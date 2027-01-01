# Gabroo Android voice acceptance checklist

Status: **Not run — physical Android evidence required**

This checklist validates the learner-facing voice path on a physical Android device (or a clearly identified emulator where microphone input is supported). CI typechecks, unit tests and Expo bundle export do **not** satisfy these checks.

## 1. Test controls and preconditions

- [ ] Record the exact app commit SHA and build identifier. Test the same code SHA proposed for review.
- [ ] Use a non-production API environment and a dedicated test learner account. Never use production learner accounts or production data.
- [ ] Confirm the test learner has the required test entitlement and has one active conversation for each learning direction.
- [ ] Use an approved sandbox/mock recognition provider. Do not enable a paid provider or incur vendor charges as part of this checklist without explicit authorization.
- [ ] Confirm the app's API base URL points to the test environment, not production.
- [ ] Use short, harmless test phrases. Do not record personal, confidential, or third-party speech.
- [ ] Capture logs and request metadata only after redacting tokens, cookies, account identifiers, audio bytes, and transcript content that is not needed for the finding.
- [ ] Do not upload raw audio as QA evidence. Record pass/fail, timestamps, redacted request IDs, and observed behavior instead.

**Required direction mapping**

| Learner's configured direction | Target language | Expected recognition locale |
|---|---|---|
| `ml_to_en` — Malayalam speaker learning English | English | `en-IN` |
| `en_to_ml` — English speaker learning Malayalam | Malayalam | `ml-IN` |

The server must validate the locale against the saved direction of the learner-owned open conversation. A conflicting locale must be rejected before quota consumption and provider invocation.

## 2. Permission and consent

Run the following independently for both learning directions.

- [ ] Fresh-install / permission-not-yet-requested state is clear to the learner.
- [ ] Denying Android microphone permission prevents capture and displays a useful explanation; the app does not loop permission prompts.
- [ ] Granting microphone permission makes capture available, but does not silently grant Gabroo audio-transcription consent.
- [ ] The learner must explicitly opt in to audio transcription before capture/upload. Consent wording explains the purpose.
- [ ] Revoking permission in Android settings and returning to the app disables capture safely and presents a recoverable state.
- [ ] No audio is uploaded when permission or explicit consent is absent.

## 3. Capture, stop, and transcript review

For each direction, use a short test utterance in the target language.

- [ ] Start capture once; the UI clearly indicates recording and elapsed time.
- [ ] Stop capture; recording state ends and the app enters transcription/review without sending a learner message.
- [ ] The recognition request uses the expected locale from the mapping above.
- [ ] A successful response is associated with the active learner-owned conversation and returns a receipt.
- [ ] The transcript is shown for review. The learner can edit it before sending.
- [ ] No transcript is sent to Gabroo automatically when recognition completes.
- [ ] Explicit Send sends the reviewed text once. Verify there is one learner message and one corresponding Gabroo turn.
- [ ] Discard/cancel removes the local capture and returns to a safe idle state; it does not send a message.
- [ ] After discard, cancellation or a failed recognition attempt, the per-recording transcription consent is cleared; a fresh explicit opt-in is required before the next recording can start.
- [ ] Empty, unsupported, too-long, or failed recognition responses produce a clear recovery path without fabricating transcript text.

## 4. Interruption, cancellation, and retry

Run these cases separately; reset to a clean conversation state between cases.

- [ ] Background the app while recording. Capture stops or is discarded safely; returning does not resume an old recording.
- [ ] Navigate away from Gabroo while a transcription recording is active. The screen must detach its recording/temporary-file references before asynchronous cleanup, stop and unload the recording, delete the temporary file, and never revive the old capture when Gabroo is reopened.
- [ ] Navigate away from Gabroo while the local-only microphone test is recording. The same stop/delete cleanup path must run; if callback detachment, native stop, file deletion or audio-mode restoration fails, the recording reference must remain available and Retry cleanup must be offered when Gabroo is reopened.
- [ ] Navigate away while microphone startup is still awaiting native audio setup/recording creation. If a recording is created after the screen loses focus, it must be unloaded and deleted; reopening Gabroo must start with no stale recording, URI, conversation association, or busy state.
- [ ] Navigate away during transcription stop/cleanup and during an upload separately. The old screen must not update the reopened screen; uploads must be aborted/invalidated and temporary audio must be cleaned up without duplicate submission.
- [ ] Background the app immediately after tapping Start, while Android audio-mode setup or native recording creation may still be pending. If startup resolves after backgrounding, the app must discard/unload that late-created recording; returning must not show an active or resumable old recording.
- [ ] Repeat the startup-interruption case several times, then start a fresh local microphone test and a fresh transcription capture independently to confirm the audio session is recoverable.
- [ ] Background the app while transcription is in flight. The request is aborted/invalidated; a stale response is not shown as the current transcript.
- [ ] Switch conversations during recording or transcription. The old capture/response cannot attach to the newly selected conversation.
- [ ] Rapidly tap Start twice. Only one recording session is created.
- [ ] Rapidly tap Stop / retry around a state transition. No overlapping capture, duplicate upload, or duplicate learner message occurs.
- [ ] Simulate network loss during upload. The learner sees a recoverable error and can retry deliberately.
- [ ] Exercise pending-message recovery navigation race: create a recoverable pending message after a transient send failure, reopen Gabroo, and (using a controlled test delay if needed) select a different conversation before the saved conversation fetch resolves. The newer learner selection must remain active; the delayed recovery must not replace it, send the saved message, or clear/overwrite the secure pending request. Confirm the learner can later review and explicitly retry the pending message without creating a duplicate Gabroo turn.
- [ ] Inject a SecureStore manifest-deletion failure after a reviewed voice message has been accepted by the API. Verify the exact reviewed text is restored to the draft and the pending request retains its original voice receipt ID. Retry the same text and confirm the API idempotency response completes local cleanup without a second learner message or Gabroo turn.
- [ ] In a test build, inject one temporary-file deletion failure during Discard recording. Verify the URI remains available for retry, the UI shows Retry cleanup, and starting another capture is blocked until cleanup succeeds. Restore deletion, retry cleanup, and confirm a fresh capture can start.
- [ ] Repeat the temporary-file deletion failure during the local-only microphone test, including after navigating away from Gabroo. Verify the retained recording reference supports Retry cleanup on return and that a fresh transcription or local capture remains blocked until cleanup succeeds.
- [ ] Verify a failed callback-detachment or native-stop cleanup result never displays a successful cleanup message; retry or safe-restart guidance remains visible and no new capture starts while the resource is still owned.
- [ ] In a test build, inject one audio-session restoration failure after transcription capture has stopped and its temporary file has been saved. Verify the app blocks another capture and shows Retry audio cleanup; restore audio-session reset, retry, and confirm cleanup succeeds without attempting to delete the already-deleted file again or showing a false success before reset succeeds.
- [ ] Return from Android settings after changing microphone permission. The screen reflects the new permission state without requiring a stale session to be reused.

## 5. Lesson handoff and progress boundaries

For each learning direction:

- [ ] Open a Stage 1 lesson and start its lesson-linked speaking practice.
- [ ] Confirm the prompt support language and learner response language match the configured direction.
- [ ] Complete a short speaking exchange and return to the lesson.
- [ ] Confirm the speaking conversation itself does not mark a lesson exercise complete or write a lesson score.
- [ ] Confirm the learner can resume the lesson and its actual exercise checker remains the authority for lesson completion.
- [ ] Confirm the other learning direction's prompt language does not leak into this conversation.

## 6. Result record

Do not mark the overall checklist passed until every required case above has evidence for both directions.

| Field | Record |
|---|---|
| Test date / time (timezone) | |
| Tester | |
| Device model | |
| Android version / build | |
| App commit SHA | |
| App build identifier | |
| API environment (non-production) | |
| Recognition provider mode (sandbox/mock) | |
| Test account reference (non-identifying) | |
| `ml_to_en` result | Not run / Pass / Fail |
| `en_to_ml` result | Not run / Pass / Fail |
| Interruption / retry result | Not run / Pass / Fail |
| Lesson handoff / progress boundary | Not run / Pass / Fail |
| Redacted evidence references | |
| Defect IDs / notes | |

### Defect report template

For each failure, record:
1. Exact app commit SHA, device/Android version, and test case.
2. Preconditions and numbered reproduction steps.
3. Expected behavior and actual behavior.
4. Timestamp and redacted request/correlation ID, if available.
5. Whether it reproduces after a clean app restart.

Never attach access tokens, session cookies, raw audio, or private learner data.

## 7. Release gate

- [ ] All required checks pass for both learning directions.
- [ ] Any failures have linked issues and are fixed/retested on a new exact commit SHA.
- [ ] A reviewer has inspected the redacted evidence.
- [ ] Human code review is complete.

Passing this checklist is device evidence for the tested build and device only. It does not constitute curriculum editorial approval, production authorization, or permission to publish Stage 1 content. Stage 1 still requires educator, fluent Kerala Malayalam editorial, and learning-design approval. Merge and production deployment require separate explicit authorization.
