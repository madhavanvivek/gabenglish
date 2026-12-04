-- Link a new Stage 1 practice/reassessment attempt to the educator decision that requested it.
ALTER TABLE learner_stage_assessments
  ADD COLUMN reassessment_of_assessment_id uuid
    REFERENCES learner_stage_assessments(id) ON DELETE RESTRICT;

CREATE UNIQUE INDEX learner_stage_assessment_single_reassessment_idx
  ON learner_stage_assessments(reassessment_of_assessment_id)
  WHERE reassessment_of_assessment_id IS NOT NULL;

CREATE INDEX learner_stage_assessment_reassessment_history_idx
  ON learner_stage_assessments(user_id, reassessment_of_assessment_id, created_at DESC);
