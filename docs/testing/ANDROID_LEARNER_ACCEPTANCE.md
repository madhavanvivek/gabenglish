# Android learner lesson acceptance checklist

Status: **Prepared; execution pending a real Android emulator/device**

This checklist is for the Gabenglish learner lesson vertical slice. A successful Expo Android bundle export is only a packaging smoke test and does not satisfy any device acceptance item below.

## Test setup

- Use a non-production API environment and disposable learner accounts.
- Seed one published beginner lesson with at least three sequential exercises, vocabulary items and Malayalam text in native script.
- Ensure a second learner has separate lesson history.
- Record app build/commit, Android version, device model, screen density, API environment and test account IDs (do not store credentials).
- Use a network proxy or controlled connectivity toggle only in the test environment; do not capture learner secrets.

## Acceptance cases

| ID | Scenario | Expected result | Status |
|---|---|---|---|
| AND-01 | Open a lesson containing Malayalam native script | Malayalam glyphs, conjuncts and vowel signs render legibly without clipping or broken shaping | Pending |
| AND-02 | Open the same lesson with optional romanisation | Native script remains primary; romanisation is supplementary and does not replace it | Pending |
| AND-03 | Submit an incorrect first exercise answer | Feedback appears; later exercises remain locked | Pending |
| AND-04 | Submit the correct first exercise answer | Exercise is marked complete and the next exercise becomes active | Pending |
| AND-05 | Complete all exercises and mark lesson complete | Completion is accepted and persisted; progress reflects the completed lesson | Pending |
| AND-06 | Leave and reopen a partially completed lesson | Server attempt history restores completed exercises and the correct next active exercise | Pending |
| AND-07 | Force history restoration to fail, then retry | Exercise entry and lesson completion stay disabled until history is restored; retry recovers without skipping or repeating completed work | Pending |
| AND-08 | Navigate away while an answer request is pending | The old response does not change the newly opened lesson's answers, feedback, history or busy indicators | Pending |
| AND-09 | Navigate away while progress or vocabulary save is pending | The old response does not change the new lesson's progress, saved-word state, status message or busy indicator | Pending |
| AND-10 | Toggle airplane mode during lesson load/save, then recover | A clear recoverable error is shown; retry/reopen does not corrupt saved progress or exercise order | Pending |
| AND-11 | Save a vocabulary item and reopen the vocabulary/review view | Saved item appears once with the expected source, target and example | Pending |
| AND-12 | Play Gabroo/audio content and adjust speaking speed | Playback uses the approved voice only, speed control behaves consistently, and no overlapping playback occurs | Blocked: voice approval pending |
| AND-13 | Use screen-locked/audio-only conversation mode | Screen remains appropriately dark while audio interaction continues and exits safely | Pending product/device validation |
| AND-14 | Repeat lesson flow on a smaller Android screen and larger font setting | Controls remain reachable, text wraps, and no critical action is obscured | Pending |

## Exit criteria

- All applicable cases pass on at least one physical Android device and one supported emulator profile.
- Record evidence and any defects against the exact tested commit.
- Re-test affected cases after fixes.
- Voice-dependent cases remain blocked until the user explicitly approves a voice/provider; do not substitute an unapproved voice.
- Do not mark the release device-accepted based solely on CI, typecheck, unit tests or bundle export.

## Defect report template

- Case ID:
- App commit/build:
- Device and Android version:
- Reproduction steps:
- Expected:
- Actual:
- Frequency:
- Screenshot/video reference (remove tokens and personal data):
- Severity:
