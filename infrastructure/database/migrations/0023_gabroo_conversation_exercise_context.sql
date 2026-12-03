-- Pin a specific published lesson exercise when the learner opens Gabroo to practise it.
ALTER TABLE gabroo_conversations
  ADD COLUMN current_exercise_id text;

ALTER TABLE gabroo_conversations
  ADD CONSTRAINT gabroo_conversations_current_exercise_requires_lesson
  CHECK (current_exercise_id IS NULL OR current_lesson_id IS NOT NULL);
