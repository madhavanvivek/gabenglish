# Android Device Acceptance Checklist

Status: **pending physical-device execution**  
Applies to: Gabenglish Android learner app, especially the learner lesson flow and Gabroo conversation/voice lifecycle.  
Branch context: `foundation/gabroo-postgres-learning-integration`.

This checklist supplements automated CI. An Expo Android bundle export proves that the app can be bundled; it does **not** prove native device behaviour, accessibility, audio correctness or release readiness.

## Test setup and evidence

- [ ] Record device manufacturer/model, Android version, app build/commit SHA and test date.
- [ ] Use a dedicated non-production test account and non-production API/database.
- [ ] Confirm the test account's learning direction, support language, correction preference and entitlement before testing.
- [ ] Use only educator-approved, published test lessons for learner lesson acceptance. Draft curriculum must remain unavailable to learners.
- [ ] Capture screenshots or short recordings only with test data. Do not include passwords, tokens, private learner conversations or personal recordings in issue attachments.
- [ ] Record each result as Pass, Fail or Not run, with a reproducible note for every failure.

## Lesson rendering and navigation

- [ ] Open the Learn screen and start a published lesson; confirm the title, version, learning direction and target language are correct.
- [ ] Verify Malayalam script renders correctly in headings, explanations, examples, vocabulary, exercise prompts and feedback.
- [ ] Verify English and Malayalam text remain readable together, including mixed-script lines and punctuation.
- [ ] Check long lesson content, small screens, display-size changes, portrait orientation and scrolling.
- [ ] Navigate from a lesson to Gabroo using both lesson-level and exercise-level entry points; verify the exact lesson/exercise context is retained.
- [ ] Return from Gabroo to the same lesson and confirm the learner can continue without losing saved progress.

## Exercise integrity and recovery

- [ ] Confirm only the first unanswered exercise is interactive.
- [ ] Submit an incorrect answer; verify the next exercise remains locked and feedback is clear and respectful.
- [ ] Submit a correct answer; verify the next exercise unlocks exactly once.
- [ ] Close and reopen the lesson; verify server-saved correct attempts restore completion and the next unanswered exercise.
- [ ] Disable network access while exercise history loads; verify answering and lesson completion remain blocked and a retry action is available.
- [ ] Restore network access and retry history; verify the saved attempt history is restored without duplicate attempts.
- [ ] Tap Check answer repeatedly while a request is pending; verify only one submission is sent and the visible answer cannot change during checking.
- [ ] Navigate to another lesson while a request is pending; verify the old response cannot change the newly opened lesson's answer, feedback, progress or busy state.
- [ ] Confirm lesson completion remains unavailable until every exercise in the current published lesson version has a correct attempt.
- [ ] Verify a lesson-version change does not incorrectly reuse completion from an older version.

## Progress and vocabulary

- [ ] Save a progress milestone and confirm the displayed percentage and status update from the server response.
- [ ] Simulate a save failure; verify the learner sees an actionable error and the previous saved progress remains visible.
- [ ] Attempt completion while exercise history is unavailable or incomplete; verify completion stays disabled.
- [ ] Save a vocabulary item; verify the UI reflects success only after the API confirms it.
- [ ] Navigate away during a vocabulary save; verify a late response does not alter the next lesson's UI.

## Gabroo conversation and speech lifecycle

- [ ] Open a new Gabroo conversation and an existing conversation; verify the correct history is displayed.
- [ ] Send a message, background the app while it is pending, then return; verify pending-message recovery and server-authoritative history behave as designed.
- [ ] Confirm retry uses the same request identifier for the same unresolved message and does not create a duplicate turn.
- [ ] Change conversations while a response is pending; verify the earlier response cannot appear in the newly selected conversation.
- [ ] Change the saved speech rate and verify the active player uses the selected value; test the minimum, default and maximum supported rates.
- [ ] Start speech playback, navigate away or background the app, then verify playback stops and stale completion cannot clear a newer playback state.
- [ ] Verify segmented Malayalam/English playback stops before starting the next segment after cancellation.
- [ ] Verify microphone permission is requested only after the learner reaches the point of need and sees the purpose.
- [ ] Deny microphone permission, then retry through Android settings; verify the UI reflects the actual permission state.
- [ ] Background the app or navigate away during recording; verify recording stops and temporary audio is removed.
- [ ] Confirm voice capture consent is explicit and expires after an interruption as designed.
- [ ] When no recognition provider is configured, verify transcription upload remains unavailable and the app clearly distinguishes local microphone testing from speech recognition.
- [ ] If a separately approved non-production recognition provider is available, test review, edit, discard and confirm-before-send paths using synthetic test speech only. Never treat an unreviewed transcript as learner-confirmed text.

## Accessibility and Android system behaviour

- [ ] Navigate the lesson and exercise flow using TalkBack; verify meaningful labels, roles, hints and selected/disabled states.
- [ ] Verify text scaling and display scaling do not hide actions or truncate essential feedback.
- [ ] Confirm touch targets are usable and controls are not obscured by the keyboard or system navigation.
- [ ] Test keyboard open/close, app background/foreground, screen lock/unlock and route changes during pending actions.
- [ ] Test a low-memory app restart and verify pending-message recovery and saved lesson progress remain consistent.
- [ ] Verify no unexpected audio continues after leaving Gabroo or locking the screen.

## Release gate

A device-acceptance run is complete only when all applicable checks are marked Pass or have an explicitly accepted, tracked exception. Attach the tested commit SHA and device details to the release review. Any failure affecting learner data isolation, answer-key confidentiality, duplicate message creation, exercise completion integrity, consent, recording cleanup or stale-response handling is a **release blocker**.

Do not mark the app production-ready based only on CI, an Expo export, simulator screenshots or this checklist's existence. Malayalam language quality and beginner lesson correctness also require review by a fluent Kerala Malayalam editor and an English educator before curriculum publication.
