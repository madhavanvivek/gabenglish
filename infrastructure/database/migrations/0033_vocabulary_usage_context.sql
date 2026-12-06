ALTER TABLE learner_vocabulary_usage
  ADD COLUMN usage_kind text NOT NULL DEFAULT 'mention'
    CHECK (usage_kind IN ('mention', 'sentence_attempt')),
  ADD COLUMN message_token_count integer NOT NULL DEFAULT 0
    CHECK (message_token_count >= 0),
  ADD COLUMN context_token_count integer NOT NULL DEFAULT 0
    CHECK (context_token_count >= 0);

CREATE INDEX learner_vocabulary_usage_kind_idx
  ON learner_vocabulary_usage(user_id, vocabulary_item_id, usage_kind, detected_at DESC);
