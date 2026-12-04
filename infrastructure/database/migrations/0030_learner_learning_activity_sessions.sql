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
