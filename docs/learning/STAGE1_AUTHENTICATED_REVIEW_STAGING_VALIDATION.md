# Stage 1 authenticated review staging validation

This runbook closes the operational checks tracked by issue #219. It is deliberately separate from CI: CI already exercises the 33-script import and authenticated role queues against disposable PostgreSQL, and applies the migration set twice. This runbook covers the remaining operator-controlled staging checks without creating approvals or publishing content.

## Safety preflight

- Use a dedicated staging project/database or a disposable clone. Never point these commands at production.
- Confirm the database host, database name, and application environment before running any write command. Record the environment identifier in the evidence log; do not record credentials or full connection strings.
- Take a restorable database snapshot immediately before the test. Confirm that the snapshot can be restored to a separate disposable database.
- Use dedicated test accounts for the three editorial roles and a separate superadmin. Do not change or auto-assign roles on existing reviewer accounts.
- Keep all scripts and lessons in draft/pending status. Do not record sign-offs, approve audio QA, import learner-facing content, or publish.
- If any preflight item cannot be verified, stop. Do not proceed against an uncertain database.

## 1. Migration apply, restore, and reapply

The API migration runner is pnpm --filter @gabenglish/api db:migrate. It applies pending migrations transactionally, records checksums in schema_migrations, and safely skips already-applied migrations whose checksums match.

There are currently no down-migrations. Therefore, do not attempt an improvised SQL rollback or delete rows from schema_migrations. Validate rollback/reapply using the approved database snapshot procedure:

1. Apply migrations to the disposable staging database:
   ~~~bash
   DATABASE_URL="$STAGE1_STAGING_DATABASE_URL" pnpm --filter @gabenglish/api db:migrate
   ~~~
2. Confirm the command reports migrations up to date and capture the migration ledger (version, checksum, applied_at only).
3. Restore the pre-test snapshot into a separate disposable database, not over the shared staging database.
4. Re-run the same migration command against that restored clone.
5. Confirm it reaches the same schema version and that the migration ledger contains one row per migration, with no checksum mismatch.
6. Run the migration command a second time. It must complete without applying duplicate schema changes.

If the organisation's staging provider cannot restore a snapshot to a separate clone, the rollback/reapply acceptance criterion remains unverified; escalate rather than simulating a rollback by editing the ledger.

## 2. Importer idempotency and reviewer-decision preservation

Run the Stage 1 importer twice against the disposable database:

~~~bash
DATABASE_URL="$STAGE1_STAGING_DATABASE_URL" pnpm --filter @gabenglish/api curriculum:import:stage1
DATABASE_URL="$STAGE1_STAGING_DATABASE_URL" pnpm --filter @gabenglish/api curriculum:import:stage1
~~~

Before the second run, record a read-only snapshot of each script's reviewer decision fields (role, status, reviewer identity, reviewed timestamp, and notes). Use only synthetic test decisions created in this disposable environment if a preservation test requires a non-pending value; label them clearly as test fixtures and remove them by restoring the snapshot afterwards. Do not create real approvals.

After the second run, compare the fields. Existing decisions must be unchanged, and the queue must still contain exactly 33 Stage 1 listening scripts. Capture counts and a redacted comparison; never include credentials or personal reviewer data in the evidence bundle.

## 3. Authenticated queue and role isolation

Use four dedicated staging identities: one account assigned to each of the three editorial roles, plus a superadmin account. Provision roles only through the normal authorised staging administration process. Verify the assignment before testing.

For each of the three reviewer accounts:

- Sign in and open the Stage 1 listening-script review queue.
- Confirm all 33 scripts are visible.
- Confirm the account sees its own role's pending/sign-off state and does not receive another role's private reviewer identity, notes, or timestamps.
- Attempt a sign-off under a role not assigned to that account. The operation must be rejected and must not change any review record.
- Sign out and repeat with the next assigned role.

For a staging account with no editorial role, verify the expected access policy (including sign-in denial where that is the configured policy). Do not grant it a role merely to make the queue test possible.

For the superadmin account:

- Confirm it can inspect all 33 scripts and all three role statuses.
- Confirm it cannot sign off under any editorial role it does not explicitly hold.
- Confirm it can inspect reviewer identity, notes, and timestamps as permitted by the superadmin policy.

## 4. Three-party approval gate — non-mutating verification

The automated PostgreSQL integration suite already verifies that three distinct editorial roles are required before a script reaches editorially approved status, and that concurrent final sign-offs observe the aggregate state. In staging, verify the gate without approving real content:

- Use an isolated synthetic script/review fixture if the staging workflow supports one.
- Verify one and two distinct role decisions do not satisfy the three-role gate.
- Verify duplicate decisions from the same role do not count as a second role.
- Verify the gate's aggregate status only becomes approved when all three distinct roles approve.
- Restore the disposable snapshot immediately after the test. Do not run this sequence against a real Stage 1 script.

If a synthetic fixture cannot be created safely through supported staging tooling, record this criterion as covered by automated integration tests and not manually repeated.

## 5. Evidence checklist

Store evidence in the restricted staging QA location. Use timestamps in UTC and redact emails, tokens, session cookies, connection strings, and other personal data.

| Evidence | Required result |
|---|---|
| Environment and snapshot ID | Non-production target and restorable snapshot confirmed |
| Migration first pass | All pending migrations applied successfully |
| Restore/reapply | Restored clone reaches the same migration version and checksum ledger |
| Migration second pass | No duplicate application or checksum mismatch |
| Importer run 1 and run 2 | Both complete; script count remains 33 |
| Decision preservation | Existing test decision fields unchanged by second import |
| Three role queues | Each assigned role sees 33 scripts and correct per-role status |
| Unassigned/cross-role checks | Rejected; no review record changed |
| Superadmin inspection | Can inspect all roles but cannot sign off without holding the role |
| Three-party gate | Distinct-role requirement verified using synthetic fixture or marked automated-only |
| Final state | No real approvals, audio QA approvals, or published learner content created |

## Completion rule

Issue #219 is complete only when every staging-dependent row has evidence and the final database is restored to its pre-test state. Mark any unavailable or unsafe check as not verified; do not infer success from CI. This runbook itself does not execute migrations, import content, assign roles, record decisions, or publish lessons.
