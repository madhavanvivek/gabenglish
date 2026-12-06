CREATE TABLE learner_vocabulary_challenge_items (
  conversation_id uuid NOT NULL REFERENCES gabroo_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vocabulary_item_id uuid NOT NULL REFERENCES learner_vocabulary_items(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, vocabulary_item_id)
);

CREATE INDEX learner_vocabulary_challenge_items_user_item_created_idx
  ON learner_vocabulary_challenge_items (user_id, vocabulary_item_id, created_at DESC);

CREATE INDEX learner_vocabulary_challenge_items_user_conversation_idx
  ON learner_vocabulary_challenge_items (user_id, conversation_id);
