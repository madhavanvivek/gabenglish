-- Persist only learner-reviewed speech transcripts, never raw audio.
-- A captured attempt is evidence for later review, not an automatic score or completion.
CREATE TABLE learner_lesson_speaking_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_session_id uuid NOT NULL REFERENCES speaking_sessions(id) ON DELETE RESTRICT,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
  lesson_id uuid NOT NULL,
  lesson_version_id uuid NOT NULL,
  learning_direction text NOT NULL CHECK (learning_direction IN ('ml_to_en','en_to_ml')),
  client_attempt_id uuid NOT NULL,
  voice_receipt_id uuid,
  voice_receipt_verified_at timestamptz NOT NULL DEFAULT now(),
  response_text text NOT NULL CHECK (length(btrim(response_text)) BETWEEN 1 AND 2000),
  response_mode text NOT NULL CHECK (response_mode='confirmed_transcript'),
  evidence_tags text[] NOT NULL CHECK (cardinality(evidence_tags) BETWEEN 1 AND 8),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (lesson_id,lesson_version_id)
    REFERENCES lesson_versions(lesson_id,id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX learner_lesson_speaking_attempts_client_attempt_uidx
  ON learner_lesson_speaking_attempts(user_id,client_attempt_id);

CREATE UNIQUE INDEX learner_lesson_speaking_attempts_voice_receipt_uidx
  ON learner_lesson_speaking_attempts(voice_receipt_id);

CREATE INDEX learner_lesson_speaking_attempts_learner_lesson_idx
  ON learner_lesson_speaking_attempts(user_id,lesson_id,lesson_version_id,submitted_at DESC);

CREATE FUNCTION enforce_learner_lesson_speaking_attempt_session()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  session_owner uuid;
  session_course uuid;
  session_lesson uuid;
  session_version uuid;
  session_activity text;
  session_status text;
  session_direction text;
BEGIN
  IF TG_OP='INSERT' AND NEW.voice_receipt_id IS NULL THEN
    RAISE EXCEPTION 'A verified Gabroo voice receipt is required for speaking evidence';
  END IF;
  SELECT s.user_id,s.course_id,s.lesson_id,s.lesson_version_id,s.activity_type,s.status,c.learning_direction
    INTO session_owner,session_course,session_lesson,session_version,session_activity,session_status,session_direction
    FROM speaking_sessions s
    LEFT JOIN courses c ON c.id=s.course_id
    WHERE s.id=NEW.activity_session_id
    FOR UPDATE OF s;
  IF session_owner IS DISTINCT FROM NEW.user_id OR session_activity<>'lesson'
    OR session_status<>'active' OR session_course IS DISTINCT FROM NEW.course_id
    OR session_lesson IS DISTINCT FROM NEW.lesson_id OR session_version IS DISTINCT FROM NEW.lesson_version_id
    OR session_direction IS DISTINCT FROM NEW.learning_direction THEN
    RAISE EXCEPTION 'Speaking attempt session owner or lesson context mismatch';
  END IF;
  IF cardinality(NEW.evidence_tags) NOT BETWEEN 1 AND 8
    OR EXISTS (
      SELECT 1 FROM unnest(NEW.evidence_tags) AS evidence_tag(tag)
      WHERE tag !~* '^[a-z][a-z0-9_]{1,63}$'
    )
    OR cardinality(NEW.evidence_tags)<>(
      SELECT COUNT(DISTINCT tag) FROM unnest(NEW.evidence_tags) AS evidence_tag(tag)
    ) THEN
    RAISE EXCEPTION 'Speaking attempt evidence tags are invalid';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER learner_lesson_speaking_attempt_session_guard
  BEFORE INSERT OR UPDATE ON learner_lesson_speaking_attempts
  FOR EACH ROW EXECUTE FUNCTION enforce_learner_lesson_speaking_attempt_session();

COMMENT ON COLUMN learner_lesson_speaking_attempts.voice_receipt_id IS
  'Verified one-time Gabroo voice receipt reference; intentionally retained after short-lived receipt metadata is pruned.';

COMMENT ON TABLE learner_lesson_speaking_attempts IS
  'Stores only learner-confirmed speech transcripts tied to an active published lesson session; does not award progress, mastery, or certification.';
