-- Track verified voice turns made while practising a published lesson with Gabroo.
-- This is practice activity, not automatic Stage 1 assessment evidence.
ALTER TABLE speaking_sessions
  DROP CONSTRAINT speaking_sessions_activity_type_check,
  ADD CONSTRAINT speaking_sessions_activity_type_check
    CHECK (activity_type IN ('conversation','lesson','listening','speaking'));

ALTER TABLE speaking_sessions
  DROP CONSTRAINT speaking_sessions_activity_context_check,
  ADD CONSTRAINT speaking_sessions_activity_context_check
    CHECK (
      (activity_type='conversation' AND course_id IS NULL AND lesson_id IS NULL AND lesson_version_id IS NULL)
      OR
      (activity_type IN ('lesson','listening','speaking') AND course_id IS NOT NULL AND lesson_id IS NOT NULL AND lesson_version_id IS NOT NULL)
    );

ALTER TABLE gabroo_conversations
  ADD COLUMN learning_session_id uuid UNIQUE
    REFERENCES speaking_sessions(id) ON DELETE CASCADE;

CREATE INDEX speaking_sessions_gabroo_lesson_activity_idx
  ON speaking_sessions(user_id,lesson_id,lesson_version_id,started_at DESC)
  WHERE activity_type='speaking';

CREATE FUNCTION enforce_gabroo_conversation_learning_session()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  session_owner uuid;
  session_activity text;
  session_course uuid;
  session_lesson uuid;
  session_version uuid;
  lesson_direction text;
BEGIN
  IF NEW.learning_session_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT s.user_id,s.activity_type,s.course_id,s.lesson_id,s.lesson_version_id,c.learning_direction
    INTO session_owner,session_activity,session_course,session_lesson,session_version,lesson_direction
    FROM speaking_sessions s
    JOIN courses c ON c.id=s.course_id
    WHERE s.id=NEW.learning_session_id;
  IF session_owner IS DISTINCT FROM NEW.user_id
    OR session_activity<>'speaking'
    OR NEW.current_lesson_id IS NULL
    OR session_lesson IS DISTINCT FROM NEW.current_lesson_id
    OR lesson_direction IS DISTINCT FROM NEW.learning_direction
    OR session_course IS NULL OR session_version IS NULL THEN
    RAISE EXCEPTION 'Gabroo speaking session owner or lesson context mismatch';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER gabroo_conversation_learning_session_guard
  BEFORE INSERT OR UPDATE OF user_id,learning_direction,current_lesson_id,learning_session_id
  ON gabroo_conversations
  FOR EACH ROW EXECUTE FUNCTION enforce_gabroo_conversation_learning_session();


COMMENT ON COLUMN gabroo_conversations.learning_session_id IS
  'Learner-owned speaking activity session for verified voice turns in a lesson-bound Gabroo conversation; not assessment approval.';
