-- Persist learner completion of the first listen for each published listening block.
-- Progress is scoped to the immutable lesson version so republished content starts cleanly.
CREATE TABLE learner_listening_progress (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  lesson_version_id uuid NOT NULL REFERENCES lesson_versions(id) ON DELETE CASCADE,
  listening_block_id text NOT NULL CHECK (length(listening_block_id) BETWEEN 1 AND 64),
  first_listen_completed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id, lesson_version_id, listening_block_id)
);

CREATE INDEX learner_listening_progress_lesson_idx
  ON learner_listening_progress (user_id, lesson_id, lesson_version_id);
