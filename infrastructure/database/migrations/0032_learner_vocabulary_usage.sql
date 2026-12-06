-- Record learner-authored use of saved target-language vocabulary in Gabroo replies.
CREATE TABLE learner_vocabulary_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vocabulary_item_id uuid NOT NULL REFERENCES learner_vocabulary_items(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES gabroo_conversations(id) ON DELETE CASCADE,
  conversation_message_id uuid NOT NULL REFERENCES gabroo_conversation_messages(id) ON DELETE CASCADE,
  matched_term text NOT NULL CHECK (length(btrim(matched_term)) BETWEEN 1 AND 240),
  detected_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (vocabulary_item_id, conversation_message_id)
);
CREATE INDEX learner_vocabulary_usage_owner_idx
  ON learner_vocabulary_usage(user_id, detected_at DESC);
CREATE INDEX learner_vocabulary_usage_item_idx
  ON learner_vocabulary_usage(vocabulary_item_id, detected_at DESC);
