# Gabroo Android acceptance checklist

Status: **Not run — physical Android evidence required**

This checklist is the release-acceptance record for the Gabroo learner journey. GitHub typecheck, unit tests and Expo Android bundle export are automated checks; none proves native microphone, audio playback, permission, lifecycle or Malayalam rendering behaviour on a device.

## Test setup and evidence

Record one run per tested build. Use a non-production test learner and approved test content only. Do not use real learner recordings or personal information as fixtures.

| Field | Record |
|---|---|
| Tester and date/time | |
| App commit SHA / build identifier | |
| Android device model | |
| Android version / security patch | |
| App install type (development build / APK) | |
| API environment and build | |
| Learner test account identifier (non-sensitive alias) | |
| Learning direction | |
| Selected approved lesson ID / title | |
| Result summary | |

For each case, record **Pass / Fail / Blocked / Not run**, the observed result, and attach a short screen recording or redacted screenshot where useful. Never include auth tokens, raw audio, transcripts containing personal data, or secret environment values in evidence.

## A. Install, navigation and learner direction

- [ ] Fresh install opens without a crash; sign-in and learner profile load.
- [ ] Gabroo loading state is shown until learner direction and profile are resolved; no incorrect direction prompt flashes first.
- [ ] Malayalam-to-English (ml_to_en) lesson-transfer opens in Role-play and explains the scene in natural Kerala Malayalam before asking for one short spoken-English response.
- [ ] English-to-Malayalam (en_to_ml) lesson-transfer opens in Role-play and explains the scene in simple English before inviting a Malayalam-script response.
- [ ] A role-play linked to a lesson uses only the selected lesson's approved content; it does not expose a related lesson's phrase as the scene focus.
- [ ] A lesson with no eligible target-language focus phrase still receives direction-appropriate neutral scene framing and does not invent a lesson phrase.
- [ ] Ordinary lesson support and general conversation still open in their expected modes.

## B. Lesson identity and conversation history

- [ ] Start a lesson-transfer conversation from Lesson A; confirm its conversation is attached to Lesson A.
- [ ] Reopen that same conversation from Lesson A; it succeeds and remains in Role-play.
- [ ] From Lesson B, attempt to open the Lesson A conversation; the app rejects it with a clear message and does not replace the active conversation.
- [ ] Attempt to open a conversation with no lesson association from a lesson-transfer route; it is rejected.
- [ ] Open the same Lesson A conversation from the ordinary Gabroo history route; normal history behaviour remains available.
- [ ] Navigate rapidly between two lessons; no stale lesson ID or previous lesson's conversation is used for a newly started session.

## C. Malayalam text and Gabroo speech playback

- [ ] Malayalam glyphs render correctly in scene instructions, conversation messages, lesson phrases and transcript review; no missing-glyph boxes or broken combining marks.
- [ ] English text, punctuation and mixed-language messages remain readable.
- [ ] Tap to play a Malayalam Gabroo response; audio starts, completes and can be replayed.
- [ ] Tap to play an English response; pronunciation is understandable for the configured voice.
- [ ] Change speech speed; the next playback uses the selected speed without overlapping the previous audio.
- [ ] Navigate away or change conversation during playback; old audio stops and late completion callbacks do not change the new screen's state.
- [ ] Test with device silent mode, media volume low and Bluetooth disconnected; confirm the UI communicates playback state and does not claim sound played when it did not.

Record the actual voice/provider and locale used for this build. Do not treat a device's generic system voice as approval of the intended Gabroo persona or Kerala Malayalam quality.

## D. Microphone permission, recording and consent

- [ ] First microphone use requests Android permission at the expected moment and explains why it is needed.
- [ ] Deny permission; the app remains usable for text and playback, explains the limitation, and offers a safe route to Android settings where appropriate.
- [ ] Grant permission; a learner can start and stop a local validation recording.
- [ ] Revoke permission in Android settings while the app is backgrounded; return to Gabroo and verify recording cannot start until permission is restored.
- [ ] Start recording, then withdraw consent; capture stops, temporary audio is discarded, and the UI returns to a safe non-recording state.
- [ ] Leave the Gabroo screen while recording; native capture stops and temporary audio is cleaned up.
- [ ] Background the app while recording; capture stops safely and no recording continues unexpectedly.
- [ ] Attempt a recording longer than the configured 15-second local capture limit; it stops at the guard and does not create a longer capture.
- [ ] Repeatedly tap record/stop quickly; no overlapping native recording operation, stuck busy state or orphaned recording appears.

## E. Transcription upload and transcript review

Run these only in a configured non-production test environment with the required recognition service enabled and consented test audio.

- [ ] Start a transcription recording only after the explicit consent step.
- [ ] Stop and upload; show a clear uploading state and prevent duplicate submission.
- [ ] On successful recognition, show the transcript for learner review; do not send it to Gabroo until the learner explicitly confirms.
- [ ] Edit or reject the transcript; unconfirmed text is not submitted as a learner message.
- [ ] Withdraw consent during recording; stop capture and discard the temporary audio.
- [ ] Withdraw consent during upload; abort the request where supported, wait for abort/cleanup to settle, and discard the local audio.
- [ ] Withdraw consent during transcript review; clear the unconfirmed transcript and receipt so it cannot later be confirmed accidentally.
- [ ] Withdraw consent while a reviewed transcript is being saved for secure message recovery; verify the matching pending item is cleared and no transcript message is dispatched.
- [ ] Simulate network loss or recognition failure; show a recoverable error, do not silently submit text, and do not leave an orphaned recording.
- [ ] Navigate away during upload; cleanup is serialized, the UI does not falsely report idle while native upload/capture work remains active.
- [ ] Return to Gabroo after interruption; no stale transcript, upload result or recording from the previous conversation is applied to the new one.

Do not save raw audio or real transcript content in test evidence. Record only request outcome, state transitions and redacted diagnostic identifiers.

## F. Conversation recovery and duplicate protection

- [ ] Send a text message, interrupt network connectivity, and verify the pending message is preserved for safe retry.
- [ ] Retry the same pending message; the same request identity prevents a duplicate turn.
- [ ] Navigate away while a message is being persisted; no second message can be submitted until the first request is resolved.
- [ ] Reopen the conversation after app restart; message history and pending-recovery instructions remain consistent.
- [ ] Switch learner account; pending message data from the previous account is not shown or sent in the new account.

## G. Release decision

A case is accepted only with an observed result and attributable build/device evidence. A blocked provider-dependent test must remain **Blocked**, not Pass. Any data loss, cross-learner leakage, wrong-lesson context, recording without consent, unconfirmed transcript submission, or duplicate message is a release blocker.

| Gate | Decision | Evidence / issue reference |
|---|---|---|
| Core lesson-to-Gabroo journey | Not run | |
| Both learning directions | Not run | |
| Malayalam rendering and speech | Not run | |
| Native recording and permissions | Not run | |
| Consent withdrawal and cleanup | Not run | |
| Transcript review and confirmation | Not run | |
| Background/foreground recovery | Not run | |
| Conversation and account isolation | Not run | |
| QA reviewer sign-off | Pending | |

Do not mark this checklist complete from CI results alone. Keep the release candidate unapproved until physical-device testing and required human language/editorial review are complete.
