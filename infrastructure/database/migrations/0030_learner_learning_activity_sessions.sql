-- Give published lesson activity a stable, learner-owned session identity.
-- Existing speaking_sessions remain the shared source of learner/session ownership.
ALTER TABLE speaking_sessions
  ADD COLUMN activity_type text NOT NULL DEFAULT 'conversation'
    CHECK (activity_type IN ('conversation','lesson','listening')),
  ADD COLUMN course_id uuid REFERENCES courses(id) ON DELETE RESTRICT,
  ADD COLUMN lesson_id uuid,
  ADD COLUMN lesson_version_id uuid,
  ADD CONSTRAINT speaking_sessions_lesson_version_fk
    FOREIGN KEY (lesson_id,lesson_version_id)
    REFERENCES lesson_versions(lesson_id,id) ON DELETE RESTRICT,
  ADD CONSTRAINT speaking_sessions_activity_context_check
    CHECK (
      (activity_type='conversation' AND course_id IS NULL AND lesson_id IS NULL AND lesson_version_id IS NULL)
      OR
      (activity_type IN ('lesson','listening') AND course_id IS NOT NULL AND lesson_id IS NOT NULL AND lesson_version_id IS NOT NULL)
    );

CREATE INDEX speaking_sessions_lesson_activity_idx
  ON speaking_sessions(user_id,lesson_id,lesson_version_id,started_at DESC)
  WHERE activity_type IN ('lesson','listening');

COMMENT ON COLUMN speaking_sessions.activity_type IS
  'Conversation sessions remain the default; lesson/listening sessions bind to a published course lesson version.';

-- Exercise attempts can now be attributed to the exact lesson activity session.
ALTER TABLE learner_exercise_attempts
  ADD COLUMN activity_session_id uuid REFERENCES speaking_sessions(id) ON DELETE SET NULL;
CREATE INDEX learner_exercise_attempts_activity_session_idx
  ON learner_exercise_attempts(activity_session_id,attempted_at DESC)
  WHERE activity_session_id IS NOT NULL;

CREATE FUNCTION enforce_learner_exercise_activity_session()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE session_owner uuid; session_course uuid; session_lesson uuid; session_version uuid; session_activity text; session_status text; session_direction text;
BEGIN
  IF NEW.activity_session_id IS NULL THEN RETURN NEW; END IF;
  SELECT s.user_id,s.course_id,s.lesson_id,s.lesson_version_id,s.activity_type,s.status,c.learning_direction
    INTO session_owner,session_course,session_lesson,session_version,session_activity,session_status,session_direction
    FROM speaking_sessions s
    LEFT JOIN courses c ON c.id=s.course_id
    WHERE s.id=NEW.activity_session_id FOR UPDATE OF s;
  IF session_owner IS DISTINCT FROM NEW.user_id OR session_activity<>'lesson'
    OR session_status<>'active' OR session_course IS DISTINCT FROM NEW.course_id
    OR session_lesson IS DISTINCT FROM NEW.lesson_id OR session_version IS DISTINCT FROM NEW.lesson_version_id
    OR session_direction IS DISTINCT FROM NEW.learning_direction THEN
    RAISE EXCEPTION 'Exercise activity session owner or lesson context mismatch';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER learner_exercise_activity_session_guard
  BEFORE INSERT OR UPDATE ON learner_exercise_attempts
  FOR EACH ROW EXECUTE FUNCTION enforce_learner_exercise_activity_session();
