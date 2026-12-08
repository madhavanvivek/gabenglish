# Educator audio review: privacy and implementation contract

**Status:** design specification; not an enabled recording feature.

## Purpose

Allow a learner to explicitly submit a short speaking sample for an authorised educator to review pronunciation, intelligibility, fluency and task completion. This is separate from Gabroo speech recognition and separate from educator-attested live observation.

The existing Gabroo recognition endpoint processes audio in memory and returns a transcript for learner review. It does not retain audio. A recognition receipt proves only that a provider processed audio and the learner reviewed the resulting transcript; it is not pronunciation evidence. Do not reuse recognition receipts as audio-review evidence.

## Non-negotiable learner controls

1. Recording is opt-in for each submission. Do not infer consent from microphone permission, subscription, prior recordings, or a general terms acceptance.
2. Before capture, show the purpose, who can listen (educator roles), whether the sample is stored, the retention period, and how to withdraw/delete it.
3. Provide a clear cancel path. A cancelled or failed upload must not create a review record.
4. Do not record in the background, while the app is locked, or outside the learner's explicit recording action.
5. Do not make audio submission mandatory for ordinary lesson completion. Offer an equivalent non-recorded practice path.
6. Learners must be able to view submission status and request deletion. Deletion must also invalidate access and remove the underlying object, including scheduled/replicated copies where supported.

## Proposed lifecycle

`not_started -> consented -> uploaded -> queued -> reviewed`

Terminal/exception states: `cancelled`, `upload_failed`, `withdrawn`, `expired`, `deleted`.

- Consent is recorded against one upload attempt and one declared purpose.
- Uploads are private objects, never public buckets or guessable public URLs.
- API issues short-lived, single-purpose upload/download grants after authenticating the learner or educator.
- Educator playback requires an active educator/superadmin session, an assigned/authorised learner relationship, and a still-active review record.
- Every playback/download is audited with actor, sample, purpose, timestamp and outcome; never log signed URLs, audio bytes, transcript text or credentials.
- Educator review stores rubric scores and concise feedback separately from the audio object.
- A sample cannot be used as a Stage 1 approved evidence item until educator review is explicitly completed and accepted under the assessment rubric.

## Storage and security requirements

- Use private object storage with encryption in transit and at rest; use a separate bucket/container from public lesson audio.
- Validate MIME type, file signature, duration and byte size server-side. Reject unsupported formats and malformed files.
- Generate opaque object keys server-side. Never accept a learner-supplied storage path or public URL.
- Apply per-user quotas, request rate limits and bounded upload sizes.
- Do not put audio in application logs, analytics, crash reports, support exports or database bytea columns.
- Keep database metadata minimal: owner, lesson/session association, consent version and timestamp, purpose, object key, checksum, byte size, duration, lifecycle status, expiry and deletion timestamps.
- Use least-privilege service credentials. Educators must not receive bucket credentials or unrestricted object-store access.
- Use short-lived playback grants and enforce authorisation again when the grant is issued.
- Prevent cross-learner access in every query; verify ownership and session/lesson association at the API boundary and in database constraints where practical.

## Retention and deletion policy decision required

Do not enable persistent audio capture until the product owner and privacy/legal reviewer approve:
- the exact retention duration;
- whether retention differs for minors;
- the applicable learner/guardian consent wording and age/guardian flow;
- the deletion SLA and backup/replica deletion behaviour;
- permitted educator roles and assignment rules;
- the storage region and vendor/subprocessor disclosure.

The implementation must enforce an approved retention duration automatically. It must not silently choose indefinite retention or treat a database metadata cleanup as deletion of the underlying audio object.

## API shape to implement after policy approval

- `POST /api/v1/learning/audio-review/consents`: create a purpose-bound, versioned consent record for a specific lesson/session and upload attempt.
- `POST /api/v1/learning/audio-review/uploads`: validate active consent and issue a short-lived private upload grant.
- `POST /api/v1/learning/audio-review/uploads/:id/complete`: verify object existence, metadata and checksum; transition to queued.
- `GET /api/v1/admin/educator/audio-reviews`: list only samples the educator is authorised to review.
- `POST /api/v1/admin/educator/audio-reviews/:id/playback-grant`: issue short-lived read-only playback access and audit the request.
- `POST /api/v1/admin/educator/audio-reviews/:id/review`: submit rubric outcome and feedback; no raw audio in the request.
- `DELETE /api/v1/learning/audio-review/uploads/:id`: learner withdrawal/deletion, revoke access immediately and enqueue object deletion.

These are proposed contracts, not live endpoints. Do not expose them in the app until storage, consent, retention and deletion are implemented end-to-end.

## Required test cases

- No consent, stale consent, wrong purpose or wrong lesson/session cannot upload.
- Learner A cannot list, complete, play or delete learner B's sample.
- Educator without assignment/authorisation cannot list or play the sample.
- Expired, withdrawn, deleted or already-revoked samples cannot issue playback grants.
- Invalid MIME/signature, oversized files, excessive duration and checksum mismatch are rejected.
- Upload cancellation/failure leaves no reviewable sample.
- Every successful playback grant creates an audit record; logs contain no audio, transcript or signed URL.
- Retention job deletes the private object and metadata; retries are safe and observable.
- Audio-review evidence is not interchangeable with transcript-only recognition receipts or live-observation attestations.

## Release gate

No production recording or storage is permitted until all policy decisions above are approved, private object storage and deletion are verified, educator access is audited, learner withdrawal is tested, and the complete API/mobile flow passes CI and security review.
