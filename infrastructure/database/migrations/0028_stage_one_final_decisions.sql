-- Record a separately authorised final Stage 1 educator decision.
-- Completion records Stage 1 only; it never unlocks or advances Stage 2 automatically.
ALTER TABLE learner_stage_assessments
  ADD COLUMN final_decision text
    CHECK (final_decision IN ('stage_1_completed','more_practice_required','deferred')),
  ADD COLUMN final_decision_note text
    CHECK (final_decision_note IS NULL OR length(final_decision_note) <= 2000),
  ADD COLUMN final_decided_by_admin_account_id uuid
    REFERENCES admin_accounts(id) ON DELETE RESTRICT,
  ADD COLUMN final_decided_at timestamptz;

ALTER TABLE learner_stage_assessments
  ADD CONSTRAINT learner_stage_assessment_final_decision_consistency
  CHECK (
    (final_decision IS NULL AND final_decided_by_admin_account_id IS NULL AND final_decided_at IS NULL)
    OR
    (final_decision IS NOT NULL AND final_decided_by_admin_account_id IS NOT NULL AND final_decided_at IS NOT NULL
      AND status IN ('reviewed','closed'))
  );

CREATE INDEX learner_stage_assessment_final_decision_idx
  ON learner_stage_assessments(user_id, final_decided_at DESC)
  WHERE final_decision IS NOT NULL;
