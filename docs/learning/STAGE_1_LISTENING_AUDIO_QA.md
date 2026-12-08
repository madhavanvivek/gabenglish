# Stage 1 listening script and audio QA

## Current authoring pack

`content/seed/stage-one-listening-script-pack.json` is a separate, draft-only production pack. Version 0.1.0 contains five short listening scripts linked to existing Stage 1 lessons:

- Buying a notebook — recognise the requested item and stated price.
- Finding the bus station — follow a direction and identify a landmark.
- Checking a train platform — recognise a platform number and departure time.
- Changing an appointment — distinguish the original and confirmed times.
- Ordering a meal — identify an order and a follow-up choice.

Each script has dialogue turns, Malayalam comprehension prompts, answer choices, an answer key, observable evidence tags and production notes. The validator checks script shape, answer-key references, Malayalam prompts, unique IDs and lesson links.

**Important:** these are scripts, not recordings. They are not part of the learner lesson import and must not be exposed as playable assets or counted as completed listening curriculum. The pack remains `draft` and every asset remains `script_only`.

## Learner listening sequence

1. Play the natural-paced recording once without showing the transcript.
2. Let the learner answer the Malayalam comprehension checks.
3. Offer one replay at slow-clear speed, without changing the spoken wording.
4. Let the learner answer again; retain first-attempt and replay results separately.
5. Reveal the transcript only after the attempt and use it to notice one useful phrase.
6. Hand off one short phrase to Gabroo for optional repeat-and-say practice.

Do not convert a multiple-choice guess into proof of speaking ability. Listening evidence and speaking evidence remain separate.

## Recording and editorial checklist

- Kerala Malayalam prompts are reviewed by a fluent Kerala Malayalam educator.
- Spoken English is natural, beginner-appropriate and consistent with the target lesson.
- Speakers use clear, neutral delivery; do not imitate or exaggerate regional accents.
- Record clean speech first. Background ambience is optional and must never obscure consonants, numbers, directions or time expressions.
- Produce slow-clear and natural-paced versions from the same approved script; do not paraphrase between versions.
- Check names, prices, numbers, times, place names and answer keys against the script.
- Check clipping, noise, volume consistency, turn boundaries and playback on a low-end Android device with ordinary speakers and earphones.
- Verify transcript-hidden behaviour, replay controls and transcript reveal after the first attempt.
- Obtain English, Malayalam, learning-design and audio QA sign-off before import.
- Only after recording and approval, map the activity into the supported learner lesson-content contract, add API/mobile playback and comprehension handling, and test that learner-safe projections never reveal answer keys early.

## Release gate

No asset in this pack is approved for production. A script can pass structural validation while still being linguistically or pedagogically wrong. Structural validation does not replace human review, recording QA, learner-flow implementation or release approval.


## Learner app integration contract

The learner lesson schema now supports a dedicated `listening` block with:
- A stable activity ID, learner-facing title, and listening instruction
- An HTTPS audio asset URL
- The fixed `hide_until_first_attempt` transcript policy

The Android-first lesson screen renders this block with play/pause controls and unloads the audio player when the activity is removed. The learner projection allowlists only the listening fields, so authoring-only transcript and answer-key fields are not sent to the learner.

This is playback scaffolding, not a completed listening assessment. The five script assets above still have no recorded audio URL and are not imported into lessons. Before adding a listening activity to a published lesson, the team must record and approve the audio, attach the HTTPS asset, add the comprehension questions as server-graded exercises, and verify that the transcript remains unavailable until the first attempt. Do not use placeholder or example URLs in curriculum seed data.


The detailed implementation boundary, attempt-aware transcript rules, assessment safeguards and automated acceptance tests are specified in [Stage 1 listening assessment integration contract](./STAGE_1_LISTENING_ASSESSMENT_CONTRACT.md). Follow that contract before wiring the five scripts into published lessons.
