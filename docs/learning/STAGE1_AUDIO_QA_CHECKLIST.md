# Stage 1 Audio QA Checklist — Release Gate

Status: draft checklist for educator and device QA. Completing this checklist does not approve or publish curriculum.

Audience: Kerala Malayalam editor, English-language educator, learning designer and Android QA reviewer.

## 1. Script and language review

For every dialogue and lesson phrase:

- [ ] English wording is natural for the intended everyday situation and beginner level.
- [ ] Malayalam support uses natural spoken Kerala Malayalam; avoid literal translations that sound unnatural.
- [ ] Speaker turns, names, places, amounts, dates and times are unambiguous.
- [ ] Contractions and polite forms are spoken naturally (for example, “I'm”, “I'd like”, “Could you...?”).
- [ ] Acceptable alternatives preserve the intended meaning and register.
- [ ] The comprehension check tests the stated listening objective, not memory of an exact translation.
- [ ] The speaking follow-up asks the learner to create a new response rather than repeat the recording verbatim.

Record reviewer, date, script version and corrections. Any script correction must be made in source content before audio is regenerated.

## 2. English audio review

- [ ] Use the intended Indian English locale (en-IN) for English teaching examples.
- [ ] Check pronunciation of names, Kerala place names, Indian currency, dates, times, abbreviations and contractions.
- [ ] Verify sentence stress and pauses preserve meaning, especially in questions and polite requests.
- [ ] Ensure punctuation does not create awkward pauses or split a phrase unnaturally.
- [ ] Replay at the default rate and the slow learner-selected rate; both remain intelligible.
- [ ] Confirm line-by-line playback follows the same order and wording as the visible transcript.

## 3. Malayalam audio review

- [ ] Use the intended Malayalam locale (ml-IN) for Malayalam explanations and support.
- [ ] Verify Malayalam pronunciation, word boundaries and natural phrase rhythm with a fluent Kerala Malayalam reviewer.
- [ ] Check borrowed English words and place names for intelligibility without forcing an artificial accent.
- [ ] Confirm mixed Malayalam-English text is segmented in the correct order and does not omit punctuation or words.
- [ ] Confirm the learner can replay Malayalam support independently where the screen offers it.

## 4. Learner experience and accessibility

- [ ] The first-listen flow clearly explains that the learner must play the complete dialogue before confirming the first listen.
- [ ] The confirmation control remains disabled until the platform reports that full-dialogue playback has completed; starting playback alone must not unlock confirmation.
- [ ] Transcript reveal and listening comprehension checks remain locked until the learner confirms the first listen.
- [ ] Both normal and revision API endpoints reject linked comprehension attempts without a saved first-listen record for the exact learner, lesson version, and listening block; direct API requests must not bypass the mobile gate.
- [ ] After the first listen is saved, both normal and revision attempts work and remain separate in their respective attempt histories.
- [ ] Comprehension checks unlock in the intended order, and the speaking transfer remains locked until every linked comprehension check is completed.
- [ ] Leaving and reopening the lesson is tested explicitly: first-listen confirmation is restored from learner-owned server progress for the exact published lesson version and listening-block ID.
- [ ] Confirm a republished lesson version does not inherit first-listen completion from the previous version.
- [ ] Confirm another learner cannot see or reuse this learner's listening progress.
- [ ] The saved first-listen flag records the learner's confirmation only after the playback completion callback; interrupted or failed playback must not unlock it.
- [ ] Existing correct exercise attempts are restored from the learner's saved attempt history and do not need to be repeated after reopening the lesson.
- [ ] Learners can replay the full dialogue and individual turns.
- [ ] Playback controls expose clear labels and accessible focus/selection states.
- [ ] Starting a new phrase stops the previous phrase; leaving the screen stops playback.
- [ ] Changing speech rate affects subsequent lesson playback consistently.
- [ ] Audio failure shows a recoverable message and does not erase learner answers or saved lesson progress.
- [ ] If speech playback cannot start, fails, or is interrupted before completion, the first-listen confirmation remains unavailable and the learner can retry playback.
- [ ] The exercise remains usable with sound muted by providing an accessible transcript/support path.

## 5. Device and regression checks

- [ ] Test on at least one physical Android device, not only the Expo bundle-export smoke test.
- [ ] Test with headphones and device speaker at a comfortable volume.
- [ ] Test app backgrounding, incoming interruption, navigation away and return.
- [ ] Confirm no audio continues after leaving the lesson or conversation.
- [ ] Confirm repeated taps do not overlap audio or create duplicate submissions.
- [ ] Record Android model, OS version, app build, locale, speech rate and test result.

## 6. Editorial acceptance record

For each reviewed asset, record:

| Field | Required value |
|---|---|
| Asset ID and version | Exact lesson/dialogue identifier and content version |
| English reviewer | Name or reviewer account and date |
| Kerala Malayalam reviewer | Name or reviewer account and date |
| Audio QA reviewer | Name or reviewer account and date |
| Device QA | Device, Android version and build |
| Outcome | Pass, corrections required, or blocked |
| Notes | Exact phrase/segment and reproducible issue |

## Release rule

A lesson or listening dialogue remains draft until the required language and audio checks are complete. Device TTS output is prototype playback, not a substitute for educator review or a claim of professionally recorded audio. Do not publish or import production content merely because this checklist exists or CI passes. Curriculum approval and the separate superadmin course-publication action remain mandatory.
