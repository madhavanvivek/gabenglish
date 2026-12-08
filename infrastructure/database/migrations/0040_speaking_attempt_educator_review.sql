-- Add an explicit educator review state for learner-confirmed speaking evidence.
-- Reviews are auditable feedback only; they never award lesson progress or mastery.
ALTER TABLE learner_lesson_speaking_attempts
  ADD COLUMN review_status text NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending','reviewed','revision_requested')),
  ADD COLUMN review_feedback text
    CHECK (review_feedback IS NULL OR length(review_feedback) <= 2000),
  ADD COLUMN reviewed_by uuid REFERENCES admin_accounts(id) ON DELETE RESTRICT,
  ADD COLUMN reviewed_at timestamptz,
  ADD CONSTRAINT learner_lesson_speaking_attempts_review_state_check CHECK (
    (review_status='pending' AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_feedback IS NULL)
    OR
    (review_status IN ('reviewed','revision_requested') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
  );

CREATE INDEX learner_lesson_speaking_attempts_review_queue_idx
  ON learner_lesson_speaking_attempts(review_status,submitted_at,id);
