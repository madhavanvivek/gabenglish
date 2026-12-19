-- Once a Gabroo conversation is linked to a lesson speaking session, its
-- identity/context must not be changed underneath the conversation.
CREATE FUNCTION prevent_linked_gabroo_speaking_session_context_change()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM gabroo_conversations c
    WHERE c.learning_session_id=OLD.id
  ) AND (
    NEW.user_id IS DISTINCT FROM OLD.user_id
    OR NEW.activity_type IS DISTINCT FROM OLD.activity_type
    OR NEW.course_id IS DISTINCT FROM OLD.course_id
    OR NEW.lesson_id IS DISTINCT FROM OLD.lesson_id
    OR NEW.lesson_version_id IS DISTINCT FROM OLD.lesson_version_id
  ) THEN
    RAISE EXCEPTION 'Linked Gabroo speaking session context is immutable';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER linked_gabroo_speaking_session_context_guard
  BEFORE UPDATE OF user_id,activity_type,course_id,lesson_id,lesson_version_id
  ON speaking_sessions
  FOR EACH ROW
  EXECUTE FUNCTION prevent_linked_gabroo_speaking_session_context_change();

CREATE FUNCTION prevent_gabroo_speaking_session_detachment()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.learning_session_id IS NOT NULL AND NEW.learning_session_id IS NULL THEN
    RAISE EXCEPTION 'A lesson-bound Gabroo speaking session cannot be detached';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER gabroo_speaking_session_detachment_guard
  BEFORE UPDATE OF learning_session_id ON gabroo_conversations
  FOR EACH ROW
  EXECUTE FUNCTION prevent_gabroo_speaking_session_detachment();
