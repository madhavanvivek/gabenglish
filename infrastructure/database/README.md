# Database Migrations

## Current migrations
- `0001_initial_foundation.sql` establishes the first PostgreSQL schema for identity, preferences, consent, curriculum foundations, lesson progress, assessment attempts, speaking sessions/turns/feedback, vocabulary saves, AI provider usage, subscriptions, regional prices, payments and admin audit foundations.
- `0002_placement_sessions.sql` adds short-lived Gabroo placement sessions, initially as a prototype. Session state and answers are retained only while the assessment is active, with a 30-minute expiry; expired rows are purged when a new session starts.
- `0003_auth_login_throttling.sql` adds a short-retention authentication attempt table. It stores keyed digests of email and request IP rather than raw values; the API prunes entries older than 30 days during sign-in attempts.
- `0004_passwordless_otp.sql` adds passwordless OTP challenge storage (channel, purpose, normalized destination, keyed code digest, IP digest, expiry, attempt count, consumption and delivery state) and a verified-contact registry with uniqueness constraints. The API now implements request/verify logic, but delivery is unavailable until an adapter/provider is configured.
- `0005_placement_owner.sql` adds a learner foreign key to placement sessions. New placement sessions are bound to verified accounts; anonymous placement is disabled and response requests must belong to the authenticated owner.
- `0006_free_diagnostic_reports.sql` stores completed free analysis reports against learner accounts, with a uniqueness constraint per placement session and a user/created-time index. Reports remain accessible without a paid subscription.

## Stage 1 assessment evidence — migration 0026

Migration `0026_stage_one_assessment_evidence.sql` adds learner-owned Stage 1 checkpoint records and domain evidence references for Malayalam-to-English learners. It stores learner confidence confirmation and a short optional reflection, stable sample IDs, source/session references, response mode, educator review status, integer rubric score and reviewer audit fields. It does not store raw audio or infer listening/speaking ability from transcripts. Evidence linked to a Gabroo speaking session is checked against the assessment owner's learner ID. Scores and reviewer metadata must be present together only after an educator review; pending evidence has no score. No progression or stage-advancement field is stored. This migration is schema foundation only: learner-facing API routes and educator review workflows are not yet implemented. Apply through the checksum-verified migration runner in a controlled environment; it has not been applied to production.

## Vocabulary contextual feedback — migration 0035

Migration `0035_learner_vocabulary_feedback.sql` stores structured Gabroo-generated meaning-fit, grammar, and context/naturalness feedback linked to a saved vocabulary item and the exact learner/assistant conversation messages. It is a coaching record only: model output is schema-validated and linked to a server-detected sentence-context attempt, but it is not independently verified assessment and must not update mastery, proficiency, or spaced repetition. The migration is additive and must be applied through the checksum-verified migration runner after review and CI validation; it has not been applied to production.

## Requirements
- PostgreSQL 15 or later.
- `pgcrypto` extension permission for UUID generation.
- Apply to a new, empty development database first.
- Use the API migration runner (`pnpm --filter @gabenglish/api db:migrate`) in a controlled environment; do not apply production SQL manually from a developer workstation.

## Local review procedure
1. Create a disposable PostgreSQL database.
2. Apply the migration inside a transaction where supported by the migration runner.
3. Inspect tables, constraints, indexes and foreign keys.
4. Run schema-level tests for uniqueness, ownership and restricted deletion behaviour.
5. Test a clean rollback strategy using a disposable database restore; do not improvise destructive down migrations for production data.
6. Record migration checksum and deployment release in the migration ledger.

## Placement session persistence
The API uses PostgreSQL for placement sessions whenever `DATABASE_URL` is configured and the `0002_placement_sessions.sql` migration has been applied. Without a configured database pool, automated tests use the in-memory fallback; that fallback is not restart-safe and must not be used as a production persistence strategy.

The repository now includes a checksum-verified migration runner at `apps/api/src/migrate.ts`. Run it with `DATABASE_URL` set using `pnpm --filter @gabenglish/api db:migrate`. It acquires a PostgreSQL advisory lock, applies each ordered SQL migration in its own transaction, records the filename and SHA-256 checksum in `schema_migrations`, skips unchanged applied migrations, and fails if an already-applied migration file has been modified. Add a new migration instead of editing an applied migration. The runner has PostgreSQL integration coverage for first application and safe re-run. It has not been run against a production Gabenglish database; no production database is provisioned as part of this change.

## Important limitations
This is not yet the complete application schema. It does not include every entity in the logical ERD, all exercise types, media storage workflow, notifications, recommendation evidence, complete admin content authoring, or every subscription entitlement detail. Add these with subsequent reviewed migrations.

The migrations are executed against an ephemeral PostgreSQL 16 service in GitHub Actions. This validates the initial schema and runner in CI only; it does not mean a production database has been provisioned or migrated.


## Verified subscription entitlement ledger — migration 0008

Migration `0008_verified_subscription_entitlements.sql` restricts the initial commercial model to Monthly (30 days) and Yearly (360 days), INR, and adds the verified-payment entitlement ledger and active-entitlement read view. It does not seed plans, prices, transactions or entitlements and does not integrate a payment provider. Entitlement rows must only be created by a future server-side payment verification flow after signed-event and server-to-server verification. Do not expose paid features until server-side entitlement gates are implemented and tested.


## Stage 1 educator decisions and reassessment — migrations 0028–0029

Migration `0028_stage_one_final_decisions.sql` records a separately authorised final educator decision, explanation, reviewer identity and timestamp. A completion decision is constrained by the API evaluator and does not automatically unlock Stage 2.

Migration `0029_stage_one_reassessment_links.sql` links one new practice checkpoint to the prior Stage 1 decision that requested more practice. The unique partial index prevents more than one reassessment child per prior decision. The link cascades with learner checkpoint deletion. The API returns targeted lesson IDs and practice guidance based on reviewed domain evidence; learners must submit new evidence for another educator review.

Neither migration has been applied to production. Apply through the normal reviewed migration release process after validating against a disposable PostgreSQL database and the complete CI suite.


## Gabroo multi-word vocabulary challenges — migration 0037

Migration `0037_learner_vocabulary_challenge_items.sql` records the two or three saved vocabulary items selected for a Gabroo conversation. It links the conversation, learner and vocabulary item, and cascades when any parent record is deleted. The challenge report is derived from the existing conversation-scoped vocabulary usage and contextual-feedback events; this table stores only the selected-word association, not duplicate practice or assessment events.

The API verifies conversation ownership, active vocabulary ownership and learning direction before registering a challenge. Challenge reports are scoped to the authenticated learner and conversation. The migration has not been applied to production; deploy it through the reviewed migration process before enabling the corresponding API release.


## Curriculum educator review notes — migration 0038

Migration `0038_curriculum_review_notes.sql` adds reviewer notes to immutable lesson versions and an index for the draft curriculum review queue. The educator API can mark a draft version in review, approve it, or reject it. Approval requires learner-safe lesson structure and valid authored answer keys, is recorded with reviewer identity and timestamp, and does not publish the course, lesson or version. The importer and review API must first be exercised against a disposable PostgreSQL database; do not apply migrations or import seed content directly to production.
