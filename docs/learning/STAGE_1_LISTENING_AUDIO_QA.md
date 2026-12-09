# Stage 1 Listening Audio QA and Recording Operations

learner lesson-content contract, add API/mobile playback and comprehension handling, and test that learner-safe projections never reveal answer keys early.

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

This is the persistence and integrity foundation only. No object-storage provider or production credentials have been selected. The database integration tests exercise approval, provenance, QA and sign-off-protection constraints using disposable test rows.

## Provider-neutral upload and verified finalisation

`apps/api/src/stage-one-listening-audio-storage.ts` defines the boundary expected of a future private-object-storage adapter:
- Create a short-lived HTTPS `PUT` upload intent for a server-selected object key and exact audio content type.
- The signed upload must be create-only (`If-None-Match: *`) so a still-valid URL cannot overwrite the bytes after finalisation.
- Inspect the stored object and return its actual byte size, SHA-256 checksum and independently probed duration in milliseconds; never trust client-submitted metadata.
- Issue a short-lived HTTPS playback grant only after the API has independently confirmed that the database asset is `qa_approved`.
- Keep object keys, storage credentials and provider-specific SDK details on the server.
- Declare a stable `backendId` that exactly matches the persisted `storage_backend` identifier.

The provider-neutral `createStageOneRecordingUploadIntent` service creates an upload intent only when the database slot is already `ready_to_record`. It derives the object key from the script ID and recording profile, fixes the media type to `audio/mp4`, caps the upload at 8 MiB, limits the signed upload intent to five minutes, and validates the returned HTTPS URL, method, object key, content-type header, create-only condition and expiry.

An authenticated HTTP route exposes this at `POST /api/v1/admin/educator/curriculum/listening-scripts/:scriptId/audio/:profile/upload-intent`. Until a dedicated recording-admin role and assignment workflow exist, it is restricted to the existing `superadmin` role. The production server injects no storage adapter, so this route remains unavailable with `503 AUDIO_STORAGE_UNAVAILABLE`.

After the upload, the same role can call `POST /api/v1/admin/educator/curriculum/listening-scripts/:scriptId/audio/:profile/finalize` with the recording speaker identifier (`recorded_by`). The API derives the expected object key, inspects the private stored object, rejects missing, oversized or malformed metadata, and persists the adapter-reported content type, byte size, SHA-256 and probed duration. The database update is conditional on the slot still being `ready_to_record`, preventing concurrent finalisation from silently overwriting a prior result. Recording provenance, the uploading admin and the audit event are committed in one database transaction, so a successful finalisation cannot be left without its audit record.

Successful finalisation changes the slot only to `recorded_pending_qa`. It never marks QA complete or enables learner playback. A separate human QA reviewer must inspect the actual recording and approve all required checks; the QA reviewer cannot be the uploader. No provider adapter, credentials, production upload, recording or learner playback is configured by this change. Learner playback remains unavailable until an independently QA-approved database record exists.

## Independent audio QA sign-off

Migration `0041_stage_one_audio_qa_role.sql` registers the dedicated `audio_qa` administrator role. It does not create reviewer accounts or assign the role to anyone; an authorised administrator must provision reviewer access separately.

The endpoint `POST /api/v1/admin/educator/curriculum/listening-scripts/:scriptId/audio/:profile/qa-review` accepts a complete result for all twelve required audio checks. Only an authenticated admin with the `audio_qa` role can submit a review. The reviewer must be different from the uploader. If every check passes, the database moves the slot to `qa_approved`; if any check fails, a non-empty correction note is mandatory and the slot moves to `qa_changes_requested`.

The QA decision, reviewer identity, checks, notes and redacted audit event are saved in one transaction. The database's existing constraints remain authoritative: approval cannot succeed without complete recording provenance, a distinct reviewer and all twelve checks passing. A successful QA decision still does not by itself add an audio activity to a published learner lesson or enable learner playback.


## Re-recording after QA changes

Migration `0042_stage_one_audio_recording_revisions.sql` adds a monotonically increasing recording revision and an immutable history table. When QA requests changes, an authenticated superadmin can call `POST /api/v1/admin/educator/curriculum/listening-scripts/:scriptId/audio/:profile/reopen-for-recording`. The endpoint archives the rejected take's storage reference, checksum, duration, speaker provenance and QA decision, then clears the active slot and advances its revision in one transaction.

Every new upload uses a distinct create-only object key of the form `stage-one/{scriptId}/{profile}/revision-{n}.m4a`. This prevents a new take from overwriting the rejected audio and preserves the exact prior revision for audit. Reopening is allowed only from `qa_changes_requested`; an approved recording cannot be silently replaced. The new take must pass the same independent inspection and QA process again.
