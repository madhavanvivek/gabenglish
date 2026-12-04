-- Support bounded, direction-scoped recent-attempt discovery and latest-outcome lookups
-- used by Gabroo's cross-exercise coaching context.
CREATE INDEX learner_exercise_attempts_recent_focus_idx
  ON learner_exercise_attempts(user_id,learning_direction,attempted_at DESC,lesson_id,exercise_id);
CREATE INDEX learner_exercise_attempts_latest_focus_idx
  ON learner_exercise_attempts(user_id,learning_direction,lesson_id,exercise_id,attempted_at DESC,id DESC)
  INCLUDE (lesson_version_id,is_correct);

CREATE INDEX learner_revision_attempts_recent_focus_idx
  ON learner_revision_attempts(user_id,learning_direction,attempted_at DESC,lesson_id,exercise_id);
CREATE INDEX learner_revision_attempts_latest_focus_idx
  ON learner_revision_attempts(user_id,learning_direction,lesson_id,exercise_id,attempted_at DESC,id DESC)
  INCLUDE (lesson_version_id,is_correct);
