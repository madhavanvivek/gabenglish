-- Record only learner-explicit retries of a previously flagged Gabroo vocabulary note.
-- A linked retry is activity evidence; its outcome remains model-generated coaching, not mastery.
CREATE TABLE learner_vocabulary_retry_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  original_feedback_id uuid NOT NULL REFERENCES learner_vocabulary_feedback(id) ON DELETE CASCADE,
  vocabulary_item_id uuid NOT NULL REFERENCES learner_vocabulary_items(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES gabroo_conversations(id) ON DELETE CASCADE,
  retry_learner_message_id uuid NOT NULL REFERENCES gabroo_conversation_messages(id) ON DELETE CASCADE,
  retry_assistant_message_id uuid NOT NULL REFERENCES gabroo_conversation_messages(id) ON DELETE CASCADE,
  retry_feedback_id uuid REFERENCES learner_vocabulary_feedback(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (original_feedback_id, retry_learner_message_id),
  CHECK (retry_learner_message_id <> retry_assistant_message_id)
);

CREATE INDEX learner_vocabulary_retry_links_owner_idx
  ON learner_vocabulary_retry_links(user_id, conversation_id, created_at DESC);
