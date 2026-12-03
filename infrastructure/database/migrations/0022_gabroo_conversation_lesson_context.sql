-- Pin a Gabroo conversation to a published lesson when it is launched from the lesson view.
-- The lesson is revalidated against the learner's current direction before it enters model context.
ALTER TABLE gabroo_conversations
  ADD COLUMN current_lesson_id uuid REFERENCES lessons(id) ON DELETE SET NULL;

CREATE INDEX gabroo_conversations_current_lesson_idx
  ON gabroo_conversations(current_lesson_id)
  WHERE current_lesson_id IS NOT NULL;
