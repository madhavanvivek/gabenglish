# Gabenglish Security and Privacy Baseline

Version 1.0 — requirements for architecture and implementation.

## 1. Principles
Collect only necessary data; protect account, learning, voice and payment information; enforce least privilege; keep secrets out of source/client; log security events without sensitive payloads; define retention before collecting recordings; test authorisation boundaries.

## 2. Identity/access
Implemented foundation: learner registration and sign-in use Node scrypt password hashes; short-lived HMAC-signed bearer access tokens bound to an active refresh-session row; random refresh tokens stored only as SHA-256 hashes; one-time refresh rotation; logout revocation that immediately invalidates the matching access token; authenticated profile/preferences; consent records; and an account deletion-request state that disables sign-in. Login failures are throttled in PostgreSQL using keyed digests of email and request IP, not raw values. `AUTH_TOKEN_SECRET` must be a strong unique secret in production.

Important gaps: email addresses are not verified yet; password reset/recovery, MFA, device/session management UI, distributed abuse monitoring, deletion worker and actual data erasure are not implemented. Registration currently activates an account before email verification; do not use the unverified email for trusted communications or recovery. The access token remains valid for at most 15 minutes but account status is checked on each authenticated request. This foundation is not production-ready until the gaps below are addressed.

Future requirements: verification/recovery protections; stronger abuse detection; role-based admin access; MFA for privileged administration where supported; audit sensitive actions.

## 3. Data protection
TLS in transit; managed encryption at rest where available; restrict production DB access; separate environment secrets; never use production personal data in development; define data classification and access policies.

## 4. Voice/microphone privacy
Explain microphone purpose; request permission only when needed; clearly indicate recording; obtain consent before retention; define transient processing vs storage/deletion; provide deletion handling; do not retain raw recordings indefinitely; review provider data-use/training terms; offer text practice if permission unavailable.

## 5. Payments
Use provider checkout/tokenisation; never store raw card details; verify webhook signatures; deduplicate events; reconcile payment and entitlement server-side; audit transactions; test refunds, cancellation, renewals and failures.

## 6. Application security
Validate input; parameterised DB access; protect against common web/API risks; restrict uploads; use short-lived signed media URLs; apply per-user AI/audio quotas; prevent cross-account access; enforce server-side admin roles; avoid exposing prompts, secrets or stack traces.

## 7. AI safety
Never ridicule/shame learners; avoid stereotypes; treat user content as untrusted; separate system instructions from learner text; do not claim unsupported proficiency or pronunciation precision; use fallback for uncertain evaluation; monitor harmful output.

## 8. Retention and user rights
Define schedules for account records, learning history, transcripts, raw audio, AI usage and financial/audit records. Provide appropriate access, correction, export and deletion subject to legal retention requirements.

## 9. Operations
Dependency/secret scanning; protected main branch; required CI; environment credentials; backup monitoring and restore drills; incident response; access reviews; security alerts.

## 10. Compliance
Before public release, review applicable Indian privacy, consumer, payment, platform and child-safety requirements with qualified counsel. This is an engineering baseline, not legal advice.

## 11. Current learner-auth implementation boundary

The API exposes `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET/PATCH /api/v1/auth/me`, `PATCH /api/v1/auth/me/preferences`, `POST /api/v1/auth/me/consents` and `POST /api/v1/auth/me/deletion-request` when a PostgreSQL pool is configured. Account records and preferences are stored in PostgreSQL. The anonymous placement flow remains separate; placement reports are not yet linked to learner IDs.

Gabroo voice recognition currently supports a consented, temporary mobile recording that is uploaded to the authenticated recognition endpoint for transcription. The API processes audio in memory and does not persist the raw audio or provider transcript; the learner must review/edit the returned transcript and explicitly confirm before it is sent as a conversation message. Recognition status and transcript responses carry `Cache-Control: no-store, private` and `Pragma: no-cache`. Recognition uploads are also limited per verified learner to 10 requests per minute and 60 per hour using atomic PostgreSQL counters shared across API instances; requests over either limit receive HTTP 429. When recognition is requested for an open learner-owned conversation, the API now issues a ten-minute, single-use receipt containing only a hash of the provider transcript, learner/conversation ownership, language metadata, expiry and consumption metadata. The learner-reviewed message consumes the receipt atomically with message persistence; the server records whether the reviewed text differs from the provider transcript. No raw audio or transcript text is retained in the receipt. Unconsumed expired receipts become eligible for pruning after one additional day, and consumed receipt metadata becomes eligible after 30 days. Recognition requests opportunistically delete up to 500 eligible receipts globally using row locks that skip records currently being consumed; this is traffic-driven cleanup, not a guaranteed scheduled deletion deadline. This establishes that the server processed an audio upload and that the learner confirmed a reviewed transcript, not that the spoken words were accurate or that the learner demonstrated pronunciation/speaking proficiency. A transcript, including a learner-confirmed or edited transcript, must not be treated as proof of spoken performance. The separate local microphone test remains device-only and is discarded when stopped. A deletion request disables the account and revokes refresh sessions but does not yet run final deletion or retention cleanup. Do not describe this as complete account erasure.
