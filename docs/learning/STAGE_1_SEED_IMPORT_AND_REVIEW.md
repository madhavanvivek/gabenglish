# Stage 1 curriculum seed import and educator review

The Stage 1 Malayalam-to-English starter pack is stored in `content/seed/ml-en-stage1-starter-pack.json`. It now contains 32 draft lessons, 96 guided exercises and 96 vocabulary entries. Practical scenarios include introductions, daily routines, needs and wants, questions, polite requests, food, shopping, directions, family, past actions, descriptions, places and weather, feelings, plans, opinions, transport, work and study, phone conversations, permissions and availability, apologies and clarification, appointments, restaurant ordering, hotel check-in, simple problems, returns and exchanges, lost items, delayed buses, deliveries, opening hours, clothing sizes and colours, payment methods and receipts, and buying train tickets and finding platforms. All records are draft editorial source material, not published curriculum.

A separate draft listening-script pack is maintained at `content/seed/stage-one-listening-script-pack.json`. It contains 33 short comprehension scripts linked to Stage 1 lessons in its `audio_assets` collection. The pack is intentionally excluded from the lesson importer: it contains scripts only, no recorded audio, and is not learner-ready. The recording manifest tracks 66 planned slots (one `slow_clear` and one `natural_paced` version per script); all remain blocked until script approval. See `content/review/STAGE-ONE-LISTENING-RECORDING.md` for recording, assessment and release gates.

## Import into a development database

From the repository root, configure `DATABASE_URL` for a disposable PostgreSQL database and run:

```bash
pnpm --filter @gabenglish/api db:migrate
pnpm --filter @gabenglish/api curriculum:import:stage1
```

The importer is transactional and repeat-safe. It creates or resolves the Stage 1 course/module, then creates draft lessons and immutable version 1 records. It refuses to overwrite a lesson version whose stored content differs, or to modify a lesson that has entered review/publication. Increment the source content version and add a new lesson version through a reviewed workflow rather than editing an imported version.

The import never publishes a course, lesson or version. It does not apply migrations to production or call a hosting provider. The current 32-lesson seed is version 1.3.0; every lesson remains draft pending qualified Kerala Malayalam, English-language and learning-design review. Listening scripts have a separate editorial register and recording/QA gates; audio QA is performed only after a real recording exists.

## Educator review API

- `GET /api/v1/admin/educator/curriculum/review-queue` lists draft Malayalam-to-English lesson versions.
- `POST /api/v1/admin/educator/curriculum/lesson-versions/:versionId/review` accepts `in_review`, `approved`, or `rejected` with optional notes (rejection requires notes).

Only authenticated educator or superadmin accounts can use these routes. Approval requires valid learner-safe lesson blocks, at least one guided exercise, and valid authored answer keys for every exercise. The review decision and notes are audited. An approval is an editorial decision only: the course, lesson and version remain draft, and learners cannot retrieve them.

- `GET /api/v1/admin/curriculum/publishable-courses` lists draft courses and their release readiness for superadmins; the admin console shows the release control only to superadmins.
- `POST /api/v1/admin/curriculum/courses/:courseId/publish` is a separate superadmin-only release action. It publishes the entire course atomically only when every lesson has a valid, educator-approved draft version. The action is audited; incomplete courses, pending/rejected lessons and courses with previously published versions are rejected. Publishing is not triggered by educator approval.

Every Stage 1 lesson now carries 1–8 unique, machine-readable `speaking_completion_evidence` tags describing observable learner output. The curriculum validator rejects missing, duplicate or malformed tags; these tags are review criteria, not automatic proof of mastery or lesson completion.

Each lesson now includes three contextual vocabulary entries with an English term, Malayalam meaning, English example sentence (`example`) and Malayalam example translation (`example_ml`). The importer preserves both example fields in the learner-facing vocabulary block; the mobile lesson screen displays the Malayalam translation beneath the English example and provides playback for the English term and example. Learners can save useful words for later review. The seed schema requires at least three entries per lesson.

Teaching-point alternatives are carried into learner-facing example blocks as optional `alternatives` arrays and displayed alongside the main phrase. These are natural alternatives, not exercise answer keys; they help learners recognise more than one valid way to express the same meaning. Quick-check reference answers and exercise accepted-answer keys are stored in authoring content but stripped by the learner-safe projection. The learner API must never return those answer keys.

## Editorial review register and listening production gates

`content/review/stage-one-review-register.json` tracks the human sign-offs for all 32 lessons and 33 listening scripts. Lesson sign-offs require a Kerala Malayalam editor, English-language editor and learning designer. Listening-script sign-offs require a Kerala Malayalam editor, English-language editor and listening-assessment designer. The `audio_qa` role is a post-recording check, not a prerequisite for script approval; requiring it before recording would create a circular gate. Reviewer identity and ISO-8601 timestamps are required for approvals.

The JSON register and the authenticated listening-script queue serve different purposes and must not be treated as two independent sign-off systems:

To transfer genuine database-backed decisions into the source-controlled recording gate, use the read-only-by-default synchronisation command:

```bash
pnpm --filter @gabenglish/api curriculum:sync:stage1-listening-reviews
pnpm --filter @gabenglish/api curriculum:sync:stage1-listening-reviews -- --write
pnpm validate:stage1-review
```

The first command reads all 99 reviewer rows from PostgreSQL and prints the resulting approval count without changing files. The `--write` form updates the listening-script entries in the JSON register using the authenticated account email, database decision, timestamp and notes. Database pending rows explicitly clear any previous source-register sign-off, so a reset or revoked approval cannot survive synchronisation. The command refuses incomplete imports, missing reviewer rows, unknown scripts or roles, and active decisions without reviewer identity/timestamp. It never changes the recording manifest or marks audio as recorded/QA-approved. Run the validator after a write; only a separately reviewed manifest update can advance recording slots.

- The authenticated **Listening scripts** queue is the operational source of truth for live listening-script decisions. It records the signed-in administrator account, role, decision, timestamp and audit event in PostgreSQL. Use this workflow for reviewer sign-offs when the application database is provisioned.
- The JSON register remains a source-controlled planning/structural record used by `pnpm validate:stage1-review` to verify script coverage, reviewer-role requirements and recording-manifest gates. It is not automatically synchronised with PostgreSQL.
- Do not record the same live sign-off separately through the CLI and the admin console. Doing so can create conflicting records. The CLI remains available for source-controlled/offline review-register maintenance; it does not authenticate reviewer identity and does not write PostgreSQL.
- The admin console's separate **Curriculum review** tab continues to review imported lesson versions; it is not the listening-script queue.

Recording slots must be updated only with real recording provenance and completed post-recording QA evidence. The validator checks source-to-register coverage, sign-off rules, script-to-lesson mapping, recording slot identities, and recording/QA status consistency. Structural validation never substitutes for human editorial approval.

### Recording editorial sign-offs

Use the repository command to record a real reviewer decision in the source-controlled register:

```bash
pnpm stage1:record-review -- --kind lesson --id ml-en.stage1.introductions --role kerala_malayalam_editor --status approved --reviewer "Reviewer full name" --notes "Reviewed Kerala Malayalam wording and register."
pnpm validate:stage1-review
```

For listening scripts, use `--kind listening_script` and the exact script ID, with one of the three required editorial roles. Supported statuses are `in_review`, `changes_requested`, `approved` and `pending`. A reviewer identity is required for active decisions; a reason is required for `changes_requested`. Use `--dry-run` to inspect the resulting register without writing it. The command derives the item-level decision and approval counts from the role-level reviews. Do not enter a review on behalf of another person or mark a review approved without that person's completed review.

The `audio_qa` role is intentionally excluded from this editorial command. Audio QA is recorded against each real recording slot only after the file exists; it cannot be used to approve a script before recording. The manifest validator enforces recording provenance, all required QA checks, and the post-recording gate.

## Checks

```bash
pnpm --filter @gabenglish/api test
pnpm --filter @gabenglish/api typecheck
pnpm --filter @gabenglish/contracts test
pnpm --filter @gabenglish/contracts typecheck
pnpm validate:curriculum
```

Malayalam, English register, pedagogy and audio QA still require qualified educator review before any publication decision.

## Authenticated listening-script review workflow

The listening-script pack is imported separately from lesson content:

```bash
pnpm --filter @gabenglish/api curriculum:import:stage1-listening
```

Run database migrations first. Validate the source pack without database access using `pnpm --filter @gabenglish/api curriculum:import:stage1-listening -- --dry-run`. The importer upserts the 33 source scripts and creates three independent review rows per script. Re-importing identical content preserves reviewer decisions. If a script's source version or content changes, the importer resets all three sign-offs for that script to pending so an approval can never carry over to revised wording.

The administration console exposes a Listening scripts queue to accounts assigned one of these explicit roles: `kerala_malayalam_editor`, `english_language_editor`, or `listening_assessment_designer`. The API enforces the assigned role on every sign-off; a reviewer cannot submit another role's approval. Superadmins may inspect the queue but cannot sign off under a role they do not hold.

Each reviewer can mark their own review in progress, request changes with notes, or approve. A script is editorially approved only after all three distinct role records are approved. This does not publish the script or unblock audio automatically. The separate recording manifest remains authoritative for recording readiness, and audio QA is performed only after real audio has been recorded.

Provisioning a reviewer requires explicitly assigning the matching role in `admin_account_roles`; no existing administrator is granted these roles automatically by the migration. The reviewer account must be provisioned through the established administrator provisioning process.

For an already provisioned administrator, an authorised database operator can assign one reviewer role explicitly (replace the example email and role):

```sql
INSERT INTO admin_account_roles(admin_account_id,admin_role_id)
SELECT a.id,r.id
FROM admin_accounts a
JOIN admin_roles r ON r.code='kerala_malayalam_editor'
WHERE a.email_normalized=lower('reviewer@example.com')
ON CONFLICT DO NOTHING;
```

Use one of the three exact role codes above. Grant only the role that matches the person's editorial responsibility.
