-- Scope learner speaking transcripts to explicitly assigned educators.
CREATE TABLE educator_learner_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  educator_account_id uuid NOT NULL REFERENCES admin_accounts(id) ON DELETE RESTRICT,
  learner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_by uuid NOT NULL REFERENCES admin_accounts(id) ON DELETE RESTRICT,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  revoked_by uuid REFERENCES admin_accounts(id) ON DELETE RESTRICT,
  revoked_at timestamptz,
  CHECK ((revoked_at IS NULL AND revoked_by IS NULL) OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL))
);

CREATE UNIQUE INDEX educator_learner_assignments_active_unique
  ON educator_learner_assignments(educator_account_id,learner_user_id)
  WHERE revoked_at IS NULL;
CREATE INDEX educator_learner_assignments_learner_idx
  ON educator_learner_assignments(learner_user_id,educator_account_id)
  WHERE revoked_at IS NULL;

COMMENT ON TABLE educator_learner_assignments IS
  'Explicit, revocable authorization for educator accounts to review learner speaking transcripts. Superadmins retain global review access.';
