# Stage 1 checkpoint and educator review API

This is a review-gated evidence workflow for the Malayalam-to-English Stage 1 learning path. It does not automatically promote learners or certify proficiency.

## Learner endpoints

All learner endpoints require a verified learner access token.

Published lesson activity sessions use the existing learner-owned `speaking_sessions` identity:
- `POST /api/v1/learning/lessons/:id/sessions` starts a session only for a published lesson version in the learner's selected direction and with an active subscription.
- Exercise attempt requests may include `activity_session_id`; the database verifies that the active session belongs to the learner and matches the exact course, lesson, version, and learning direction.
- `POST /api/v1/learning/sessions/:sessionId/complete` closes an owned lesson session only after at least one exercise attempt. Completion is idempotent. Attempts and session completion serialize on the session row.

These sessions provide trustworthy session references for later educator evidence. They do not automatically create assessment evidence, infer speaking/listening skill, or change learner progression.

## Controlled lesson-exercise evidence

Exercise authoring supports an optional `stage_one_domain` value: `functional_vocabulary`, `grammar_and_patterns`, or `sentence_construction`. Listening and guided conversation are deliberately excluded from text-exercise metadata. A correctly answered exercise creates one pending Stage 1 evidence sample only when all of these are true: the request includes the matching active lesson session, the lesson version is educator-approved and published, the learning direction is `ml_to_en`, the exercise declares a supported domain, and the learner has an active Stage 1 checkpoint. The exercise attempt and evidence insert commit together. The educator still assigns the rubric score and review outcome; incorrect attempts, untagged exercises, unapproved lesson versions, and attempts without an active checkpoint do not create assessment evidence. The domain tag is authoring-only metadata and is stripped from the learner-facing lesson projection.

When an evidence item references a session, the database also checks that its source type, assessment domain, session activity type, and response modality agree. A text lesson exercise cannot be represented as listening or guided-conversation evidence. Evidence without a session may remain pending for review but cannot satisfy the evaluator's distinct-session requirement. The learner evidence endpoint accepts only text lesson-exercise evidence; learner-claimed listening, guided-conversation, and educator-observation sources are rejected. A separate educator-only live-observation endpoint can add a pending guided-conversation sample after an educator has directly observed a completed learner conversation.

- `POST /api/v1/stage-one/assessments` creates a Stage 1 `ml_to_en` checkpoint. Creation locks the learner account row in a transaction so concurrent first-time requests cannot create duplicate active checkpoints.
- `POST /api/v1/stage-one/assessments/reassessment` creates one new practice checkpoint only when the latest final educator decision is `more_practice_required`. It links the new attempt to the prior assessment and returns targeted draft lesson IDs and practice guidance based on reviewed evidence.
- `GET /api/v1/stage-one/assessments/latest` returns the learner's latest checkpoint and evidence, without educator scoring or reviewer identity.
- `GET /api/v1/stage-one/assessments/feedback` returns only reviewed outcomes and learner-facing feedback for the learner's own latest submitted checkpoint. Pending evidence is counted separately; reviewer IDs, source references, and internal identifiers are not exposed.
- `POST /api/v1/stage-one/assessments/:assessmentId/evidence` records a pending evidence item. Learners cannot submit scores, reviewer identity, or review status.
- `POST /api/v1/stage-one/assessments/:assessmentId/submit` requires explicit confidence confirmation and moves the checkpoint to `submitted`. It also requires at least one evidence item; an empty checkpoint returns `409 CHECKPOINT_EVIDENCE_REQUIRED`. The submit transaction locks the learner-owned active checkpoint before checking evidence and changing status, serializing it against concurrent evidence inserts.

Listening and guided-conversation evidence cannot be represented by transcript-only text. A referenced speaking session must belong to the same learner. Evidence cannot be added after submission. Evidence insertion locks the learner-owned active checkpoint in the same transaction as the insert, serializing it against submission so a concurrent write cannot slip into a submitted checkpoint. A learner cannot create a second active checkpoint or bypass a targeted reassessment after a more-practice decision.

## Educator endpoints

Admin-console access uses a separate admin session. The `educator` role must be assigned explicitly; it is not granted to existing administrators by migration 0027.

- `GET /api/v1/admin/educator/stage-one/queue` lists pending evidence for submitted checkpoints.
- `PATCH /api/v1/admin/educator/stage-one/evidence/:evidenceId` records an integer rubric score from 0 to 4, review status (`approved`, `needs_revision`, or `rejected`), and optional feedback.
- `GET /api/v1/admin/educator/stage-one/decision-queue` lists submitted checkpoints, evidence totals, pending-review counts, and learner confidence confirmation.
- `POST /api/v1/admin/educator/stage-one/assessments/:assessmentId/observations` records a pending guided-conversation evidence item from a completed conversation session belonging to that learner, and requires the educator to explicitly attest that they directly observed the learner speaking live. This is an educator attestation, not automated audio verification. The endpoint does not accept audio, transcripts, scores, or review outcomes. The observation is separately scored and approved/rejected through the normal evidence-review endpoint. The attestation is included in the redacted audit event. The action is audit-logged.
- `POST /api/v1/admin/educator/stage-one/assessments/:assessmentId/decision` records one final decision (`stage_1_completed`, `more_practice_required`, or `deferred`) with a required explanation. Completion is rejected unless every domain has at least two distinct educator-approved samples across at least two sessions, average approved rubric score of at least 3/4, and learner confidence confirmation. Evidence marked `needs_revision` or `rejected` remains visible for educator context but never contributes to readiness, regardless of its numeric score. All evidence must be reviewed first.

A reviewer must hold `educator` or `superadmin`. Educator-only accounts do not gain subscription-administration access. Each evidence review records reviewer identity and timestamp and writes an admin audit event. Evidence can be reviewed only once; a correction workflow requires a separately designed audited amendment path.

## Role provisioning

Migration `0027_educator_review_role.sql` creates the role but does not assign it. After an administrator account has been created and verified through the normal provisioning process, an authorised operator can assign the role explicitly:

```sql
INSERT INTO admin_account_roles (admin_account_id, admin_role_id)
SELECT $1, id FROM admin_roles WHERE code = 'educator'
ON CONFLICT DO NOTHING;
```

Use the target administrator UUID as the bound parameter. Do not place credentials or personal data in migration files.

## Safety boundaries

- A learner submission is not an educator decision.
- Only reviewed feedback is returned to the learner; pending items remain a count until reviewed. The learner feedback endpoint also displays the final Stage 1 decision and its explanation, when recorded.
- A final `stage_1_completed` decision records Stage 1 completion only. It does not unlock Stage 2 or change the learner's active curriculum automatically.
- A `more_practice_required` decision permits one linked reassessment attempt. The API identifies domains with rejected, needs-revision, or below-target evidence and returns relevant draft curriculum lesson IDs and practice guidance. The learner must collect new evidence and submit it for another educator review. The linked reassessment is an ordinary `in_progress` checkpoint: the learner records fresh evidence against the child checkpoint using the same evidence endpoint, then submits that child checkpoint using the same confidence-confirmed submit endpoint. The parent decision remains unchanged; the child enters the normal educator queue with no automatic progression. These lesson IDs are curriculum references only: Stage 1 seed items remain draft and are not directly openable in the learner app. The progress screen labels them accordingly and links to the published learning catalogue; only published lessons are served by the learning API.
- Final decisions are immutable through the standard endpoint, record the deciding administrator and timestamp, and write a redacted audit event. Corrections require a separately designed audited amendment path.
- The assessment evaluator remains a decision aid; progression is always `not_made` until a separately authorised educator decision process is implemented.
- The learner-facing response does not expose answer keys or internal educator notes.
- Audio is not stored by this assessment evidence workflow; session references and response-mode metadata are stored instead. Educator-attested live observations reference a completed conversation session and remain pending until educator review assigns the rubric score and outcome. The attestation records the educator's claim of direct observation; it is not a substitute for audio capture or independently verifiable pronunciation evidence.
- Guided-conversation evidence must be explicitly marked as not transcript-only (`transcript_only=false`) before it can count toward the spoken-practice domain. Transcript-only or unknown provenance is excluded even when an educator has approved a high rubric score. This does not itself verify pronunciation or fluency; educators must use an appropriate direct observation method, and the current voice-recognition receipt is not that method.
- Stage 1 seed curriculum remains draft until qualified educator review.
