# Stage 1 listening script and audio QA

## Current authoring pack

`content/seed/stage-one-listening-script-pack.json` is a separate, draft-only production pack. The current seed pack contains 33 short listening scripts linked to existing Stage 1 lessons:

Each script has dialogue turns, Malayalam comprehension prompts, answer choices, an answer key, observable evidence tags and production notes. The seed validator checks script shape, answer-key references, Malayalam prompts, unique IDs and lesson links. The review register tracks the 33 scripts separately from the 32 lesson records.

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
- Obtain English, Kerala Malayalam and listening-assessment sign-off before recording. Audio QA is a separate post-recording gate and must be performed only against an actual audio file.
- Only after recording and approval, map the activity into the supported learner lesson-content contract, add API/mobile playback and comprehension handling, and test that learner-safe projections never reveal answer keys early.

## Release gate

No asset in this pack is approved for production. All 33 scripts remain draft, and all 66 recording slots remain blocked pending script approval. A script can pass structural validation while still being linguistically or pedagogically wrong. Structural validation does not replace human review, recording QA, learner-flow implementation or release approval.



## Preparing recording slots safely

The repository command `pnpm stage1:prepare-recordings` reconciles the source review register with the 66 planned recording slots. It validates that each script has exactly one `slow_clear` and one `natural_paced` slot, that slot IDs match their script/profile, and that all three editorial roles have reviewer identity and valid ISO-8601 approval timestamps.

Run it without arguments first. This is a dry run and does not modify the manifest. Only after checking the reported counts should an authorized maintainer run `pnpm stage1:prepare-recordings -- --write` to mark fully approved scripts' two slots as `ready_to_record`. The command never creates audio, changes audio QA status, or marks QA complete.

Automated behaviour tests run with `pnpm test:stage1-recording-gate`. They cover pending approvals, full approvals, invalid timestamps, missing reviewer roles, duplicate slot IDs and mismatched script/profile IDs. CI runs these tests against temporary fixtures; they do not create or approve production assets.

## Learner app integration contract

The learner lesson schema now supports a dedicated `listening` block with:
- A stable activity ID, learner-facing title, and listening instruction
- An HTTPS audio asset URL
- The fixed `hide_until_first_attempt` transcript policy

The Android-first lesson screen renders this block with play/pause controls and unloads the audio player when the activity is removed. The learner projection allowlists only the listening fields, so authoring-only transcript and answer-key fields are not sent to the learner.

This is playback scaffolding, not a completed listening assessment. All 33 script assets still have no recorded audio URL and are not imported into lessons. Before adding a listening activity to a published lesson, the team must record and approve the audio, attach the HTTPS asset, add the comprehension questions as server-graded exercises, and verify that the transcript remains unavailable until the first attempt. Do not use placeholder or example URLs in curriculum seed data.


The detailed implementation boundary, attempt-aware transcript rules, assessment safeguards and automated acceptance tests are specified in [Stage 1 listening assessment integration contract](./STAGE_1_LISTENING_ASSESSMENT_CONTRACT.md). Follow that contract before wiring any of the 33 scripts into published lessons.


## Validating audio release eligibility

Run `pnpm validate:stage1-audio-release` before wiring any recorded asset into learner playback. The validator rejects an asset marked QA-approved unless the manifest also contains an HTTPS audio URL, a lowercase SHA-256 checksum, a positive duration, recording identity and timestamp, an independent QA reviewer and timestamp, and a passing result for every required audio QA check. It also rejects inconsistent approval status fields and keeps all non-approved assets blocked.

The validator is a metadata and release-policy gate only: it does not download audio, calculate the checksum, listen to the recording, or substitute for human QA. The checksum must be calculated from the actual final audio bytes, and the independent reviewer must complete the listening checks. Automated tests run with `pnpm test:stage1-audio-release`; they use temporary fixtures and do not change production manifest data. The current 66 planned slots remain blocked and no audio has been generated or approved.


## Durable recording lifecycle foundation

Migration `0040_stage_one_listening_audio_assets.sql` adds one database record per script/profile slot. It stores a provider-neutral storage backend identifier and object key rather than a vendor-specific URL, along with content type, byte size, SHA-256, duration, speaker provenance, uploader identity and independent QA sign-off. Database constraints prevent a slot from becoming recordable before all three editorial roles approve, prevent QA approval without complete recording metadata and every required check, and prevent the QA reviewer from being the uploader.

The migration also prevents an approved editorial sign-off from being silently reset after a recording slot has advanced beyond its initial blocked state. An audited correction path is required before changing an already-recorded asset's script approval history.

This is the persistence and integrity foundation only. No object-storage provider, upload endpoint, signed URL, recording, or learner playback has been configured. A storage adapter must be selected and tested before any real upload workflow is enabled. The database integration tests exercise approval, provenance, QA and sign-off-protection constraints using disposable test rows.


## Provider-neutral storage adapter contract

`apps/api/src/stage-one-listening-audio-storage.ts` defines the boundary expected of a future private-object-storage adapter:

- Create a short-lived HTTPS `PUT` upload intent for a server-selected object key and exact audio content type.
- Inspect the stored object after upload and return its actual byte size and SHA-256 checksum; never trust client-submitted checksum or size as proof.
- Issue a short-lived HTTPS playback grant only after the API has independently confirmed that the database asset is `qa_approved`.
- Keep object keys, storage credentials and provider-specific SDK details on the server.

The contract validators reject unsafe URLs, unexpected object keys or media types, expired/excessively long grants, oversized objects and malformed checksums. Unit tests use deterministic fake values and do not contact a storage provider.

This is an interface and validation layer only. No provider adapter, credentials, upload endpoint, object upload, or playback endpoint is configured by this change. A storage provider must be selected and configured before any recording can be uploaded. Learner playback must remain unavailable until an independently QA-approved database record exists.
