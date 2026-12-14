# Stage 1 listening review — isolated staging validation runbook

This runbook closes the environment-level acceptance gap tracked in issue #219. It is for a **dedicated disposable database only**. Do not point these commands at production, a shared staging database, or a database containing real reviewer decisions.

## Safety boundary

- Use a newly provisioned disposable PostgreSQL database whose owner has confirmed it contains no learner, administrator, or editorial data.
- Keep its connection string in the operator's local environment or approved secret store. Never commit it, paste it into a ticket, or print it in CI logs.
- Use test-only administrator accounts and test-only reviewer identities. Do not assign roles to existing administrators.
- Do not treat test sign-offs as human editorial approval. Do not copy test decisions into `content/review/stage-one-review-register.json`.
- Do not record audio, change the recording manifest, publish curriculum, merge this PR, or deploy services as part of this runbook.

## 1. Prepare a disposable database and recovery point

Set the database URL locally:

```bash
export STAGE1_REVIEW_TEST_DATABASE_URL='postgresql://...'
```

Confirm the database identity without printing credentials:

```bash
psql "$STAGE1_REVIEW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -c \
  "SELECT current_database(), current_user, inet_server_addr(), version();"
```

Stop if the database name/host is not the dedicated disposable target. Before applying migrations, capture a custom-format baseline backup:

```bash
pg_dump --format=custom --no-owner --no-acl \
  --file=/secure/local/path/stage1-review-before.dump \
  "$STAGE1_REVIEW_TEST_DATABASE_URL"
```

Keep the backup outside the repository and restrict its file permissions. Record its checksum and the target database identity in the test evidence.

## 2. Apply migrations and verify the review schema

```bash
DATABASE_URL="$STAGE1_REVIEW_TEST_DATABASE_URL" pnpm --filter @gabenglish/api db:migrate
```

Verify the migration ledger and review tables:

```sql
SELECT filename, checksum
FROM schema_migrations
WHERE filename IN (
  '0039_stage_one_listening_script_reviews.sql',
  '0040_stage_one_listening_audio_assets.sql',
  '0041_stage_one_audio_qa_role.sql',
  '0042_stage_one_audio_recording_revisions.sql'
)
ORDER BY filename;

SELECT to_regclass('public.stage_one_listening_scripts') AS scripts_table,
       to_regclass('public.stage_one_listening_script_reviews') AS reviews_table;
```

The migration runner is checksum-protected and does not provide down-migrations. **Do not manually drop these tables or delete migration-ledger rows to simulate rollback.**

## 3. Import the Stage 1 listening pack twice

Run the actual importer twice against the same disposable database:

```bash
DATABASE_URL="$STAGE1_REVIEW_TEST_DATABASE_URL" \
  pnpm --filter @gabenglish/api curriculum:import:stage1-listening

DATABASE_URL="$STAGE1_REVIEW_TEST_DATABASE_URL" \
  pnpm --filter @gabenglish/api curriculum:import:stage1-listening
```

Verify exactly 33 scripts and 99 pending role rows before test decisions are introduced:

```sql
SELECT count(*) AS script_count
FROM stage_one_listening_scripts
WHERE id IN (
  SELECT id FROM stage_one_listening_scripts
  WHERE id LIKE 'ml-en.stage1.%'
);

SELECT status, count(*)
FROM stage_one_listening_script_reviews
WHERE listening_script_id IN (
  SELECT id FROM stage_one_listening_scripts
  WHERE id LIKE 'ml-en.stage1.%'
)
GROUP BY status
ORDER BY status;
```

Use the importer integration test as the authoritative repeat-import preservation check: it approves a test script, reimports unchanged content and asserts that reviewer decisions and identities remain intact; it then changes source content and asserts all three decisions reset to pending. Do not create real editorial approvals to test this behaviour.

## 4. Verify role-scoped queue and authorization

Use the test-only accounts provisioned for this run, with explicit single-role assignments for:
- `kerala_malayalam_editor`
- `english_language_editor`
- `listening_assessment_designer`

Also use a test-only superadmin account. Do not auto-assign roles to existing accounts.

For each reviewer account, verify:
- The authenticated queue contains all 33 scripts and shows the three required role states.
- The account can see its own reviewer identity, timestamp and notes only.
- A sign-off attempt under either of the other roles returns HTTP 403.
- An account without an explicitly provisioned administrator role is denied sign-in.
- The superadmin can inspect the queue but receives HTTP 403 when attempting to sign off under an editorial role it does not hold.
- A script is not editorially approved with one or two role approvals; all three distinct role approvals are required.

Perform any approval-state transitions only on disposable test records/accounts and label all evidence as synthetic. Do not write those decisions to the source-controlled editorial register.

## 5. Rollback and re-apply verification

There are intentionally no down-migrations for this migration set. The safe rollback test is **database-level restore**, not a hand-written destructive SQL reversal:

1. Confirm no one else is using the disposable test database.
2. Drop and recreate only that disposable database, or restore the pre-migration custom-format backup into a newly created disposable database.
3. Confirm the two review tables are absent and the migration ledger is back at its pre-test state.
4. Re-run `db:migrate`.
5. Re-run the importer and the relevant integration tests.
6. Capture the successful restore/re-apply evidence.

Example restore into a newly created empty disposable database (replace the target name; never use a shared or production target):

```bash
createdb "$STAGE1_REVIEW_RESTORE_DATABASE"
pg_restore --no-owner --no-acl \
  --dbname="$STAGE1_REVIEW_RESTORE_DATABASE" \
  /secure/local/path/stage1-review-before.dump
```

The operator must ensure the restore target is empty and isolated before running `pg_restore`. Keep the original database untouched until evidence is reviewed.

## 6. Capture evidence and clean up

Record:
- database identity (database name and host, with credentials redacted);
- baseline backup checksum;
- migration ledger before/after and successful re-apply;
- importer output for both runs;
- counts for 33 scripts and 99 role rows;
- queue screenshots or sanitized API responses for each role and superadmin;
- authorization outcomes (HTTP status and error code only; no tokens);
- evidence that the synthetic review state was confined to the disposable database;
- cleanup confirmation for test accounts and database.

Destroy the disposable database and securely remove the local backup when the evidence has been reviewed and retention is no longer required. Do not mark issue #219 complete until all evidence is available.
